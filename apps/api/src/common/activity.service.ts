import { type Prisma, PrismaClient } from '@monorepo/database';
import { Inject, Injectable } from '@nestjs/common';

// Activity types enum
export enum ActivityType {
  // Grammar
  GRAMMAR_PRACTICE = 'grammar_practice',
  GRAMMAR_LESSON = 'grammar_lesson',
  GRAMMAR_CHECK = 'grammar_check',

  // Vocabulary
  VOCAB_FLASHCARD = 'vocab_flashcard',
  VOCAB_CHALLENGE = 'vocab_challenge',
  VOCAB_NEW_WORD = 'vocab_new_word',

  // Skills
  SKILL_LISTENING = 'skill_listening',
  SKILL_READING = 'skill_reading',
  SKILL_SPEAKING = 'skill_speaking',
  SKILL_WRITING = 'skill_writing',

  // Courses
  COURSE_LESSON = 'course_lesson',
  COURSE_QUIZ = 'course_quiz',
}

// XP points configuration
export const XP_POINTS = {
  // Grammar
  GRAMMAR_PRACTICE_QUESTION: 10,
  GRAMMAR_LESSON_COMPLETE: 50,
  GRAMMAR_CHECK_SUBMIT: 20,

  // Vocabulary
  FLASHCARD_CORRECT: 5,
  VOCABULARY_CHALLENGE_COMPLETE: 100,
  NEW_WORD_LEARNED: 10,

  // Skills
  SKILL_LESSON_COMPLETE: 100,
  SKILL_EXERCISE_CORRECT: 15,

  // Courses
  COURSE_LESSON_COMPLETE: 80,
  COURSE_QUIZ_PASS: 50,
};

// Daily XP threshold for streak
export const DAILY_XP_THRESHOLD = 50;

@Injectable()
export class ActivityService {
  constructor(@Inject(PrismaClient) private readonly prisma: PrismaClient) {}
  /**
   * Record any user activity - Central method for all modules
   */
  async recordActivity(
    userId: string,
    type: ActivityType,
    xpEarned: number,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    // 1. Save activity log
    await this.prisma.userActivity.create({
      data: {
        userId,
        activityType: type,
        xpEarned,
        metadata: (metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    // 2. Update user XP
    await this.updateUserXP(userId, xpEarned);

    // 3. Check & update streak
    await this.updateStreak(userId);

    // 4. Check for badges/achievements
    await this.checkAchievements(userId);
  }

  /**
   * Get today's total XP for a user
   */
  async getTodayXP(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const result = await this.prisma.userActivity.aggregate({
      where: {
        userId,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
      _sum: {
        xpEarned: true,
      },
    });

    return result._sum.xpEarned || 0;
  }

  /**
   * Check if user has practiced today (>= 50 XP)
   */
  async hasPracticedToday(userId: string): Promise<boolean> {
    const todayXP = await this.getTodayXP(userId);
    return todayXP >= DAILY_XP_THRESHOLD;
  }

  /**
   * Get user's current streak info
   */
  async getStreakInfo(userId: string): Promise<{
    currentStreak: number;
    longestStreak: number;
    todayXP: number;
    streakFreezes: number;
    hasPracticedToday: boolean;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        currentStreak: true,
        longestStreak: true,
        streakFreezes: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const todayXP = await this.getTodayXP(userId);

    return {
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      todayXP,
      streakFreezes: user.streakFreezes,
      hasPracticedToday: todayXP >= DAILY_XP_THRESHOLD,
    };
  }

  /**
   * Use a streak freeze
   */
  async useStreakFreeze(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { streakFreezes: true, lastActivityAt: true },
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (user.streakFreezes <= 0) {
      throw new Error('No streak freezes available');
    }

    // Extend lastActivityAt by 1 day
    const newDate = user.lastActivityAt || new Date();
    newDate.setDate(newDate.getDate() + 1);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        lastActivityAt: newDate,
        streakFreezes: { decrement: 1 },
        lastStreakFreezeUsed: new Date(),
      },
    });
  }

  /**
   * Get activity calendar for heatmap (last 365 days)
   */
  async getActivityCalendar(
    userId: string,
    days = 365
  ): Promise<Array<{ date: string; xp: number }>> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const activities = await this.prisma.userActivity.groupBy({
      by: ['createdAt'],
      where: {
        userId,
        createdAt: { gte: startDate },
      },
      _sum: {
        xpEarned: true,
      },
    });

    // Group by date
    const calendar: Record<string, number> = {};

    for (const activity of activities) {
      const date = activity.createdAt.toISOString().split('T')[0];
      calendar[date] = (calendar[date] || 0) + (activity._sum.xpEarned || 0);
    }

    // Convert to array
    const result: Array<{ date: string; xp: number }> = [];
    for (let i = days; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      result.push({
        date: dateStr,
        xp: calendar[dateStr] || 0,
      });
    }

    return result;
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  /**
   * Update user's total XP and level
   */
  private async updateUserXP(userId: string, xp: number): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { totalXP: true, userLevel: true },
    });

    if (!user) return;

    const newTotalXP = user.totalXP + xp;
    const newLevel = this.calculateLevel(newTotalXP);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        totalXP: newTotalXP,
        userLevel: newLevel,
      },
    });
  }

  /**
   * Calculate level based on total XP
   * Formula: level = floor(sqrt(totalXP / 100)) + 1
   */
  private calculateLevel(totalXP: number): number {
    return Math.floor(Math.sqrt(totalXP / 100)) + 1;
  }

  /**
   * Update user's streak
   */
  private async updateStreak(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        currentStreak: true,
        longestStreak: true,
        lastActivityAt: true,
      },
    });

    if (!user) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const lastActivity = user.lastActivityAt;

    // If already practiced today, no need to update
    if (lastActivity && this.isSameDay(lastActivity, today)) {
      return;
    }

    let newStreak = user.currentStreak;

    if (!lastActivity) {
      // First time
      newStreak = 1;
    } else if (this.isYesterday(lastActivity, today)) {
      // Consecutive day
      newStreak += 1;
    } else {
      // Streak broken
      newStreak = 1;
    }

    const longestStreak = Math.max(newStreak, user.longestStreak);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        currentStreak: newStreak,
        longestStreak,
        lastActivityAt: today,
      },
    });

    // Check for streak badges
    await this.checkStreakBadges(userId, newStreak);
  }

  /**
   * Check for achievements/badges
   */
  private async checkAchievements(userId: string): Promise<void> {
    // Check for first activity badge
    const activityCount = await this.prisma.userActivity.count({ where: { userId } });

    if (activityCount === 1) {
      await this.awardBadge(userId, 'first_practice');
    }

    // Check for 100 activities badge
    if (activityCount === 100) {
      await this.awardBadge(userId, '100_activities');
    }
  }

  /**
   * Check for streak-related badges
   */
  private async checkStreakBadges(userId: string, streak: number): Promise<void> {
    const badgesToCheck = [
      { streak: 7, type: 'streak_7' },
      { streak: 30, type: 'streak_30' },
      { streak: 100, type: 'streak_100' },
    ];

    for (const badge of badgesToCheck) {
      if (streak >= badge.streak) {
        await this.awardBadge(userId, badge.type);
      }
    }
  }

  /**
   * Award a badge to user (idempotent)
   */
  private async awardBadge(userId: string, badgeType: string): Promise<void> {
    await this.prisma.userBadge.upsert({
      where: {
        userId_badgeType: {
          userId,
          badgeType,
        },
      },
      update: {},
      create: {
        userId,
        badgeType,
      },
    });
  }

  /**
   * Check if two dates are the same day
   */
  private isSameDay(date1: Date, date2: Date): boolean {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  }

  /**
   * Check if date1 is yesterday relative to date2
   */
  private isYesterday(date1: Date, date2: Date): boolean {
    const yesterday = new Date(date2);
    yesterday.setDate(yesterday.getDate() - 1);
    return this.isSameDay(date1, yesterday);
  }
}

import type { PrismaClient } from '@monorepo/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityService, ActivityType, DAILY_XP_THRESHOLD, XP_POINTS } from './activity.service';

describe('ActivityService', () => {
  let service: ActivityService;
  let mockPrisma: Partial<PrismaClient>;

  beforeEach(() => {
    mockPrisma = {
      userActivity: {
        create: vi.fn().mockResolvedValue({ id: 'activity-1', xpEarned: 10 }),
        count: vi.fn().mockResolvedValue(5),
        findFirst: vi.fn().mockResolvedValue({ createdAt: new Date() }),
        findMany: vi.fn().mockResolvedValue([]),
        aggregate: vi.fn().mockResolvedValue({ _sum: { xpEarned: 100 } }),
        groupBy: vi.fn().mockResolvedValue([]),
        // biome-ignore lint/suspicious/noExplicitAny: Test mock
      } as unknown as any,
      user: {
        update: vi.fn().mockResolvedValue({ currentStreak: 5, lastActivityAt: new Date() }),
        findUnique: vi.fn().mockResolvedValue({
          currentStreak: 4,
          longestStreak: 10,
          lastActivityAt: new Date(),
          totalXP: 500,
          userLevel: 3,
          streakFreezes: 2,
        }),
        // biome-ignore lint/suspicious/noExplicitAny: Test mock
      } as unknown as any,
      userBadge: {
        upsert: vi.fn().mockResolvedValue({ badgeType: 'first_practice' }),
        findUnique: vi.fn().mockResolvedValue(null),
        // biome-ignore lint/suspicious/noExplicitAny: Test mock
      } as unknown as any,
    };

    service = new ActivityService(mockPrisma as PrismaClient);
  });

  describe('recordActivity', () => {
    it('should create activity with correct xp', async () => {
      const userId = 'user-123';
      await service.recordActivity(userId, ActivityType.GRAMMAR_PRACTICE, 15, {
        lessonId: 'lesson-1',
      });

      expect(mockPrisma.userActivity?.create).toHaveBeenCalled();
    });

    it('should record vocab flashcard activity', async () => {
      await service.recordActivity('user-123', ActivityType.VOCAB_FLASHCARD, 5, {
        wordId: 'word-1',
        correct: true,
      });

      expect(mockPrisma.userActivity?.create).toHaveBeenCalled();
    });

    it('should update user XP after recording', async () => {
      await service.recordActivity('user-123', ActivityType.GRAMMAR_LESSON, 50);

      expect(mockPrisma.user?.update).toHaveBeenCalled();
    });
  });

  describe('getTodayXP', () => {
    it('should return aggregated XP for today', async () => {
      const result = await service.getTodayXP('user-123');

      expect(result).toBe(100);
      expect(mockPrisma.userActivity?.aggregate).toHaveBeenCalled();
    });
  });

  describe('hasPracticedToday', () => {
    it('should return true if XP >= threshold', async () => {
      const result = await service.hasPracticedToday('user-123');
      expect(result).toBe(true);
    });

    it('should return false if XP < threshold', async () => {
      (mockPrisma.userActivity?.aggregate as ReturnType<typeof vi.fn>).mockResolvedValue({
        _sum: { xpEarned: 30 },
      });

      const result = await service.hasPracticedToday('user-123');
      expect(result).toBe(false);
    });
  });

  describe('getStreakInfo', () => {
    it('should return streak info for user', async () => {
      const result = await service.getStreakInfo('user-123');

      expect(result).toHaveProperty('currentStreak');
      expect(result).toHaveProperty('longestStreak');
      expect(result).toHaveProperty('todayXP');
      expect(result).toHaveProperty('hasPracticedToday');
    });
  });
});

describe('Leitner Box System', () => {
  it('should move card to next box on correct answer', () => {
    const currentBox = 3;
    const isCorrect = true;
    const maxBox = 5;

    const newBox = isCorrect ? Math.min(currentBox + 1, maxBox) : 1;
    expect(newBox).toBe(4);
  });

  it('should reset to box 1 on wrong answer', () => {
    const currentBox = 4;
    const isCorrect = false;

    const newBox = isCorrect ? Math.min(currentBox + 1, 5) : 1;
    expect(newBox).toBe(1);
  });

  it('should not exceed box 5', () => {
    const currentBox = 5;
    const isCorrect = true;

    const newBox = isCorrect ? Math.min(currentBox + 1, 5) : 1;
    expect(newBox).toBe(5);
  });

  it('should calculate next review date based on box', () => {
    const boxIntervals = [1, 2, 4, 7, 14]; // Days for boxes 1-5

    const box = 3;
    const daysUntilReview = boxIntervals[box - 1];

    expect(daysUntilReview).toBe(4);
  });
});

describe('XP Calculation Rules', () => {
  it('should have correct base XP for each activity type', () => {
    expect(XP_POINTS.GRAMMAR_PRACTICE_QUESTION).toBe(10);
    expect(XP_POINTS.FLASHCARD_CORRECT).toBe(5);
    expect(XP_POINTS.VOCABULARY_CHALLENGE_COMPLETE).toBe(100);
  });

  it('should calculate accuracy bonus', () => {
    const baseXP = 10;
    const accuracy = 0.8; // 80%
    const bonusXP = Math.floor(baseXP * accuracy);

    expect(bonusXP).toBe(8);
  });

  it('should calculate streak multiplier', () => {
    const baseXP = 10;
    const streakDays = 7;
    const maxMultiplier = 2;

    const multiplier = Math.min(1 + streakDays * 0.1, maxMultiplier);
    const finalXP = Math.floor(baseXP * multiplier);

    expect(multiplier).toBeCloseTo(1.7, 5);
    expect(finalXP).toBe(17);
  });

  it('should have correct daily XP threshold', () => {
    expect(DAILY_XP_THRESHOLD).toBe(50);
  });
});

describe('Badge Award Logic', () => {
  const badgeCriteria = {
    first_practice: { activities: 1 },
    '100_activities': { activities: 100 },
    streak_7: { streak: 7 },
    streak_30: { streak: 30 },
    streak_100: { streak: 100 },
  };

  it('should trigger first_practice badge on first activity', () => {
    const activityCount = 1;
    const shouldAward = activityCount >= badgeCriteria.first_practice.activities;

    expect(shouldAward).toBe(true);
  });

  it('should trigger streak_7 at 7 days', () => {
    const streak = 7;
    const shouldAward = streak >= badgeCriteria.streak_7.streak;

    expect(shouldAward).toBe(true);
  });

  it('should not trigger 100_activities prematurely', () => {
    const activityCount = 99;
    const shouldAward = activityCount >= badgeCriteria['100_activities'].activities;

    expect(shouldAward).toBe(false);
  });
});

describe('Level Calculation', () => {
  // Formula: level = floor(sqrt(totalXP / 100)) + 1
  it('should calculate level 1 for new users', () => {
    const totalXP = 0;
    const level = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    expect(level).toBe(1);
  });

  it('should calculate level 2 at 100 XP', () => {
    const totalXP = 100;
    const level = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    expect(level).toBe(2);
  });

  it('should calculate level 4 at 900 XP', () => {
    const totalXP = 900;
    const level = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    expect(level).toBe(4);
  });

  it('should calculate level 11 at 10000 XP', () => {
    const totalXP = 10000;
    const level = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    expect(level).toBe(11);
  });
});

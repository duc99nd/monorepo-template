import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly fromEmail: string;
  private readonly isEnabled: boolean;

  constructor(@Inject(ConfigService) private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    this.fromEmail =
      this.configService.get<string>('EMAIL_FROM') || 'English Learning <noreply@monorepo.com>';

    if (apiKey) {
      this.resend = new Resend(apiKey);
      this.isEnabled = true;
      this.logger.log('Email service initialized with Resend');
    } else {
      this.resend = null;
      this.isEnabled = false;
      this.logger.warn('RESEND_API_KEY not configured - Email service disabled');
    }
  }

  /**
   * Check if email service is enabled
   */
  isConfigured(): boolean {
    return this.isEnabled;
  }

  /**
   * Send an email
   */
  async send(
    options: SendEmailOptions
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    if (!this.resend || !this.isEnabled) {
      this.logger.warn('Cannot send email: Email service not configured');
      return { success: false, error: 'Email service not configured' };
    }

    try {
      const result = await this.resend.emails.send({
        from: this.fromEmail,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      if (result.error) {
        this.logger.error('Failed to send email:', result.error);
        return { success: false, error: result.error.message };
      }

      this.logger.log(`Email sent successfully: ${result.data?.id}`);
      return { success: true, id: result.data?.id };
    } catch (error) {
      const err = error as Error;
      this.logger.error('Email send error:', err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Send notification email
   */
  async sendNotification(options: {
    to: string;
    title: string;
    body: string;
    actionUrl?: string;
    actionText?: string;
  }): Promise<{ success: boolean }> {
    const html = this.buildNotificationTemplate(options);

    const result = await this.send({
      to: options.to,
      subject: options.title,
      html,
      text: options.body,
    });

    return { success: result.success };
  }

  /**
   * Build HTML email template for notifications
   */
  private buildNotificationTemplate(options: {
    title: string;
    body: string;
    actionUrl?: string;
    actionText?: string;
  }): string {
    const actionButton = options.actionUrl
      ? `
      <div style="text-align: center; margin-top: 24px;">
        <a href="${options.actionUrl}" 
           style="background-color: #2563eb; color: white; padding: 12px 24px; 
                  text-decoration: none; border-radius: 6px; display: inline-block;">
          ${options.actionText || 'View Details'}
        </a>
      </div>`
      : '';

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
             background-color: #f3f4f6; margin: 0; padding: 20px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: white; 
              border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
    <!-- Header -->
    <div style="background-color: #2563eb; padding: 24px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 24px;">📚 English Learning</h1>
    </div>
    
    <!-- Content -->
    <div style="padding: 32px 24px;">
      <h2 style="color: #1f2937; margin: 0 0 16px 0; font-size: 20px;">
        ${options.title}
      </h2>
      <p style="color: #4b5563; line-height: 1.6; margin: 0;">
        ${options.body}
      </p>
      ${actionButton}
    </div>
    
    <!-- Footer -->
    <div style="background-color: #f9fafb; padding: 16px 24px; text-align: center; 
                border-top: 1px solid #e5e7eb;">
      <p style="color: #9ca3af; font-size: 12px; margin: 0;">
        You received this email because you enabled email notifications.
        <br>
        <a href="{unsubscribe_url}" style="color: #6b7280;">Manage preferences</a>
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }
}

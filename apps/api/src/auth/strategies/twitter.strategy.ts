import { AuthService } from '@/auth/auth.service';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { type Profile, Strategy } from 'passport-twitter';

@Injectable()
export class TwitterStrategy extends PassportStrategy(Strategy, 'twitter') {
  constructor(
    @Inject(ConfigService) private configService: ConfigService,
    @Inject(AuthService) private authService: AuthService
  ) {
    super({
      consumerKey: configService.get<string>('TWITTER_CONSUMER_KEY') || '',
      consumerSecret: configService.get<string>('TWITTER_CONSUMER_SECRET') || '',
      callbackURL:
        configService.get<string>('TWITTER_CALLBACK_URL') ||
        'http://localhost:4000/api/auth/twitter/callback',
      includeEmail: true,
    });
  }

  async validate(
    _token: string,
    _tokenSecret: string,
    profile: Profile,
    done: (error: Error | null, user?: unknown) => void
  ): Promise<void> {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error('No email found in Twitter profile. Please ensure email access is enabled.'));
      return;
    }

    const user = await this.authService.validateSocialUser({
      email,
      name: profile.displayName || profile.username,
      picture: profile.photos?.[0]?.value?.replace('_normal', ''),
      provider: 'twitter',
      providerId: profile.id,
    });

    done(null, user);
  }
}

import { AuthService } from '@/auth/auth.service';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { type Profile, Strategy } from 'passport-facebook';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(
    @Inject(ConfigService) private configService: ConfigService,
    @Inject(AuthService) private authService: AuthService
  ) {
    super({
      clientID: configService.get<string>('FACEBOOK_APP_ID') || '',
      clientSecret: configService.get<string>('FACEBOOK_APP_SECRET') || '',
      callbackURL:
        configService.get<string>('FACEBOOK_CALLBACK_URL') ||
        'http://localhost:4000/api/auth/facebook/callback',
      scope: ['email'],
      profileFields: ['id', 'emails', 'name', 'displayName', 'photos'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: (error: Error | null, user?: unknown) => void
  ): Promise<void> {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error('No email found in Facebook profile'));
      return;
    }

    const user = await this.authService.validateSocialUser({
      email,
      name: profile.displayName || `${profile.name?.givenName} ${profile.name?.familyName}`,
      picture: profile.photos?.[0]?.value,
      provider: 'facebook',
      providerId: profile.id,
    });

    done(null, user);
  }
}

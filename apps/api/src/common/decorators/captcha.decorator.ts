import { SetMetadata } from '@nestjs/common';

export const CAPTCHA_REQUIRED_KEY = 'captcha_required';

export const CaptchaRequired = () => SetMetadata(CAPTCHA_REQUIRED_KEY, true);

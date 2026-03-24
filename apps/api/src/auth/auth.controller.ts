import { CaptchaRequired } from '@/common/decorators/captcha.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { RateLimit } from '@/common/decorators/rate-limit.decorator';
import { CsrfGuard } from '@/common/guards/csrf.guard';
import { RateLimitGuard } from '@/common/guards/rate-limit.guard';
import { CaptchaService } from '@/common/services/captcha.service';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { AuthService } from './auth.service';
import type { LoginDto } from './dto/login.dto';
import type { RefreshTokenDto } from './dto/refresh-token.dto';
import type { RegisterDto } from './dto/register.dto';
import { FacebookAuthGuard } from './guards/facebook-auth.guard';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TwitterAuthGuard } from './guards/twitter-auth.guard';
import { RefreshTokenService } from './refresh-token.service';

interface RequestWithUser {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@ApiTags('auth')
@Controller('auth')
@UseGuards(CsrfGuard)
export class AuthController {
  constructor(
    @Inject(AuthService) private authService: AuthService,
    @Inject(CaptchaService) private captchaService: CaptchaService,
    @Inject(JwtService) private jwtService: JwtService,
    @Inject(ConfigService) private configService: ConfigService,
    @Inject(RefreshTokenService) private refreshTokenService: RefreshTokenService
  ) {}

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 50, window: 60000 }) // 5 attempts per minute
  @CaptchaRequired()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Return JWT tokens and user info.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 429, description: 'Too many requests.' })
  async login(@Body() loginDto: LoginDto, @Req() req: ExpressRequest) {
    await this.verifyCaptcha(loginDto.captchaToken, req);

    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip;
    return this.authService.login(loginDto, userAgent, ipAddress);
  }

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, window: 60000 })
  @CaptchaRequired()
  @HttpCode(HttpStatus.OK)
  @Post('admin/login')
  @ApiOperation({ summary: 'Admin Login' })
  @ApiResponse({ status: 200, description: 'Return JWT tokens and admin info.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @ApiResponse({ status: 429, description: 'Too many requests.' })
  async adminLogin(@Body() loginDto: LoginDto, @Req() req: ExpressRequest) {
    await this.verifyCaptcha(loginDto.captchaToken, req);

    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip;
    return this.authService.adminLogin(loginDto, userAgent, ipAddress);
  }

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, window: 3600000 }) // 5 attempts per hour
  @CaptchaRequired()
  @Post('register')
  @ApiOperation({ summary: 'Register new user' })
  @ApiResponse({ status: 201, description: 'User successfully created.' })
  @ApiResponse({ status: 409, description: 'Email already exists.' })
  @ApiResponse({ status: 429, description: 'Too many requests.' })
  async register(@Body() registerDto: RegisterDto, @Req() req: ExpressRequest) {
    await this.verifyCaptcha(registerDto.captchaToken, req);

    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip;
    return this.authService.register(registerDto, userAgent, ipAddress);
  }

  @Public()
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 20, window: 60000 })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Return new access token.' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token.' })
  @ApiResponse({ status: 429, description: 'Too many requests.' })
  async refreshToken(@Body() refreshTokenDto: RefreshTokenDto, @Req() req: ExpressRequest) {
    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip;
    return this.authService.refreshToken(refreshTokenDto.refresh_token, userAgent, ipAddress);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({ status: 200, description: 'Logout successful.' })
  async logout(@Request() _req: RequestWithUser, @Body() body: { refresh_token: string }) {
    return this.authService.logout(body.refresh_token);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout-all')
  @ApiOperation({ summary: 'Logout from all devices' })
  @ApiResponse({ status: 200, description: 'Logout from all devices successful.' })
  async logoutAll(@Request() req: RequestWithUser) {
    return this.authService.logoutAll(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  @ApiOperation({ summary: 'Get current user profile' })
  getProfile(@Request() req: RequestWithUser) {
    return req.user;
  }

  // ============================================
  // OAuth Social Login Routes
  // ============================================

  @Public()
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  googleAuth() {
    // Guard will redirect to Google
  }

  @Public()
  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleAuthCallback(
    @Request() req: RequestWithUser,
    @Res() res: ExpressResponse,
    @Req() httpReq: ExpressRequest
  ) {
    return this.handleOAuthCallback(req, res, httpReq);
  }

  @Public()
  @Get('facebook')
  @UseGuards(FacebookAuthGuard)
  @ApiOperation({ summary: 'Initiate Facebook OAuth login' })
  facebookAuth() {
    // Guard will redirect to Facebook
  }

  @Public()
  @Get('facebook/callback')
  @UseGuards(FacebookAuthGuard)
  @ApiOperation({ summary: 'Facebook OAuth callback' })
  async facebookAuthCallback(
    @Request() req: RequestWithUser,
    @Res() res: ExpressResponse,
    @Req() httpReq: ExpressRequest
  ) {
    return this.handleOAuthCallback(req, res, httpReq);
  }

  @Public()
  @Get('twitter')
  @UseGuards(TwitterAuthGuard)
  @ApiOperation({ summary: 'Initiate Twitter OAuth login' })
  twitterAuth() {
    // Guard will redirect to Twitter
  }

  @Public()
  @Get('twitter/callback')
  @UseGuards(TwitterAuthGuard)
  @ApiOperation({ summary: 'Twitter OAuth callback' })
  async twitterAuthCallback(
    @Request() req: RequestWithUser,
    @Res() res: ExpressResponse,
    @Req() httpReq: ExpressRequest
  ) {
    return this.handleOAuthCallback(req, res, httpReq);
  }

  private async handleOAuthCallback(
    req: RequestWithUser,
    res: ExpressResponse,
    httpReq: ExpressRequest
  ) {
    const user = req.user;
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';

    const payload = {
      sub: user.id,
      email: user.email,
      role: 'USER',
      type: 'USER',
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = await this.refreshTokenService.generateRefreshToken({
      userId: user.id,
      userAgent: httpReq.headers['user-agent'],
      ipAddress: httpReq.ip,
    });

    // Redirect to frontend with tokens as query params
    // The frontend will store these and redirect to dashboard
    const redirectUrl = new URL('/auth/callback', frontendUrl);
    redirectUrl.searchParams.set('access_token', accessToken);
    redirectUrl.searchParams.set('refresh_token', refreshToken);

    return res.redirect(redirectUrl.toString());
  }

  private async verifyCaptcha(captchaToken: string | undefined, req: ExpressRequest) {
    if (!this.captchaService.isEnabled()) {
      return;
    }

    if (!captchaToken) {
      throw new HttpException('Captcha token missing', HttpStatus.UNAUTHORIZED);
    }

    const isValid = await this.captchaService.verify(captchaToken, req.ip);
    if (!isValid) {
      throw new HttpException('Invalid captcha', HttpStatus.UNAUTHORIZED);
    }
  }
}

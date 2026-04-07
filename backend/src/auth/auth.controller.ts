import { Body, Controller, Get, Post, Req, Res, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { AuthDto } from './dto/auth.dto';
import { RegisterDto } from './dto/register.dto';
import { InitiatePasswordChangeDto, VerifyAndChangePasswordDto, VerifyCodeDto, ChangePasswordAfterVerificationDto } from './dto/password-change.dto';
import { SendRegistrationOtpDto, VerifyRegistrationOtpDto } from './dto/register-otp.dto';
import { ConfirmTwoFactorDisableDto, ConfirmTwoFactorEnableDto, InitiateTwoFactorEnableDto, VerifyTwoFactorLoginDto } from './dto/two-factor.dto';
import { Public } from './public.decorator';

@Controller('auth')
export class AuthController {
  private logger = new Logger('AuthController');

  constructor(private readonly authService: AuthService) { }

  @Public()
  @Post('login')
  async login(@Body() authDto: AuthDto, @Res() res: Response) {
    return this.authService.login(authDto, res);
  }

  @Public()
  @Post('dev-login')
  async devLogin(@Res() res: Response) {
    return this.authService.devLogin(res);
  }

  @Public()
  @Post('2fa/login/verify')
  async verifyTwoFactorLogin(@Body() dto: VerifyTwoFactorLoginDto, @Res() res: Response) {
    return this.authService.verifyTwoFactorLogin(dto, res);
  }

  @Public()
  @Post('register')
  async register(@Body() registerDto: RegisterDto, @Res() res: Response) {
    return this.authService.register(registerDto, res);
  }

  @Public()
  @Post('register/send-otp')
  async sendRegistrationOtp(@Body() dto: SendRegistrationOtpDto, @Res() res: Response) {
    return this.authService.sendRegistrationOtp(dto, res);
  }

  @Public()
  @Post('register/verify-otp')
  async verifyRegistrationOtp(@Body() dto: VerifyRegistrationOtpDto, @Res() res: Response) {
    return this.authService.verifyRegistrationOtp(dto, res);
  }

  @Get('me')
  async me(@Req() req: Request & { user?: { sub?: string } }, @Res() res: Response) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    const profile = await this.authService.getProfile(sub);
    if (!profile) return res.status(404).send({ message: 'User not found' });
    return res.json(profile);
  }

  @Public()
  @Post('logout')
  async logout(@Res() res: Response) {
    return this.authService.logout(res);
  }

  @Post('2fa/enable/initiate')
  async initiateTwoFactorEnable(
    @Req() req: Request & { user?: { sub?: string } },
    @Body() dto: InitiateTwoFactorEnableDto,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    return this.authService.initiateTwoFactorEnable(sub, dto, res);
  }

  @Post('2fa/enable/confirm')
  async confirmTwoFactorEnable(
    @Req() req: Request & { user?: { sub?: string } },
    @Body() dto: ConfirmTwoFactorEnableDto,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    return this.authService.confirmTwoFactorEnable(sub, dto, res);
  }

  @Post('2fa/disable/initiate')
  async initiateTwoFactorDisable(
    @Req() req: Request & { user?: { sub?: string } },
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    return this.authService.initiateTwoFactorDisable(sub, res);
  }

  @Post('2fa/disable/confirm')
  async confirmTwoFactorDisable(
    @Req() req: Request & { user?: { sub?: string } },
    @Body() dto: ConfirmTwoFactorDisableDto,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    return this.authService.confirmTwoFactorDisable(sub, dto, res);
  }

  @Post('2fa/backup-codes/download')
  async downloadTwoFactorBackupCodes(
    @Req() req: Request & { user?: { sub?: string } },
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    return this.authService.downloadTwoFactorBackupCodes(sub, res);
  }

  @Public()
  @Post('password-change/initiate')
  async initiatePasswordChange(
    @Req() req: Request & { user?: { sub?: string; email?: string } },
    @Body() initiateDto: InitiatePasswordChangeDto,
    @Res() res: Response,
  ) {
    this.logger.log(`Controller received body: ${JSON.stringify(initiateDto)}`);
    this.logger.log(`Email field: ${initiateDto?.email}`);

    const authenticatedEmail = req.user?.email as string | undefined;
    // If request is authenticated, ensure the email matches the authenticated user's email
    if (authenticatedEmail && authenticatedEmail !== initiateDto.email) {
      this.logger.warn(
        `[INITIATE] Authenticated email ${authenticatedEmail} does not match requested email ${initiateDto.email}`,
      );
      return res.status(403).send({ message: 'Authenticated user email does not match the requested email.' });
    }

    return this.authService.initiatePasswordChange(initiateDto, res);
  }

  @Public()
  @Post('password-change/verify')
  async verifyPasswordChange(@Body() verifyDto: VerifyAndChangePasswordDto, @Res() res: Response) {
    this.logger.log(`Controller received body: ${JSON.stringify(verifyDto)}`);
    return this.authService.verifyAndChangePassword(verifyDto, res);
  }

  @Public()
  @Post('password-change/verify-code')
  async verifyCodeOnly(@Body() verifyDto: VerifyCodeDto, @Res() res: Response) {
    this.logger.log(`[VERIFY CODE] Received: ${JSON.stringify(verifyDto)}`);
    return this.authService.verifyCodeOnly(verifyDto, res);
  }

  @Public()
  @Post('password-change/change-password')
  async changePasswordAfterVerification(@Body() changeDto: ChangePasswordAfterVerificationDto, @Res() res: Response) {
    this.logger.log(`[CHANGE PASSWORD] Received: ${JSON.stringify(changeDto)}`);
    return this.authService.changePasswordAfterVerification(changeDto, res);
  }

  @Public()
  @Get('test-email')
  async testEmail(@Res() res: Response) {
    return this.authService.testEmailService(res);
  }
}

import {
  Controller,
  Post,
  Body,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Public } from './public.decorator';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';

// Strict limits apply only when THROTTLE_STRICT=true (production, attack tests).
// Otherwise limits are relaxed so tests can register many accounts.
const strictMode = process.env.THROTTLE_STRICT === 'true';
const lim = (strictLimit: number) => (strictMode ? strictLimit : 1000);

// No class-level @Public(): logout needs a signed-in user.
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @Throttle({ strict: { limit: lim(10), ttl: 60000 } }) // strict: 10 per minute
  @ApiOperation({ summary: 'Register a new user' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: lim(10), ttl: 60000 } }) // strict: 10 per minute
  @ApiOperation({ summary: 'Login and get tokens' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Public because the access token may already have expired.
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: lim(20), ttl: 60000 } }) // strict: 20 per minute
  @ApiOperation({ summary: 'Exchange a refresh token for a new pair' })
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @SkipThrottle({ strict: true })
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Invalidate the refresh token' })
  async logout(@Req() req: any): Promise<void> {
    await this.authService.logout(req.user.id);
  }
}

import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';

import { AuthService } from './auth.service';
import type { LoginDto } from './dto/login.dto';
import type { SignupDto } from './dto/signup.dto';

/**
 * AuthController — REST endpoints for non-browser clients.
 *
 * Browser clients (Next.js web app) authenticate directly via the
 * Better Auth client SDK at /api/auth/* — they do NOT use these endpoints.
 *
 * These endpoints are for:
 *   • Mobile apps
 *   • CLI tools
 *   • Any API-first client that can't use the browser OAuth flow
 *
 * The returned `token` can be used as:
 *   Authorization: Bearer <token>
 * on all subsequent API calls to guarded routes.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /auth/signup
   * Body: { email, password, name? }
   * Returns: { token, user }
   */
  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto.email, dto.password, dto.name);
  }

  /**
   * POST /auth/login
   * Body: { email, password }
   * Returns: { token, user }
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }
}

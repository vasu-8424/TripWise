import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';

/**
 * AuthService — thin proxy to Neon Auth (Better Auth) REST API.
 *
 * The frontend (Next.js) handles auth directly via the Better Auth client.
 * These endpoints exist for API-first clients (mobile apps, CLI tools, etc.)
 * that need to authenticate without a browser session.
 *
 * Neon Auth Better Auth endpoints:
 *   POST <NEON_AUTH_BASE_URL>/api/auth/sign-up/email
 *   POST <NEON_AUTH_BASE_URL>/api/auth/sign-in/email
 */
@Injectable()
export class AuthService {
  private readonly baseUrl: string;

  constructor() {
    const url = process.env['NEON_AUTH_BASE_URL'];
    if (!url) throw new Error('NEON_AUTH_BASE_URL is not set');
    this.baseUrl = url;
  }

  /**
   * Create a new account via Neon Auth.
   * Returns the session token and user object on success.
   */
  async signup(email: string, password: string, name?: string) {
    const res = await fetch(`${this.baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
    });

    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new BadRequestException(
        (body as { message?: string }).message ?? 'Signup failed',
      );
    }

    return body;
  }

  /**
   * Sign in with email and password via Neon Auth.
   * Returns the session token the client should use as Bearer token.
   */
  async login(email: string, password: string) {
    const res = await fetch(`${this.baseUrl}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new UnauthorizedException(
        (body as { message?: string }).message ?? 'Invalid credentials',
      );
    }

    return body;
  }
}

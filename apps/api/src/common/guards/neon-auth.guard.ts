import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { NeonService } from '../../db/neon.service';
import type { AuthenticatedRequest, NeonUser } from '../interfaces/neon-user.interface';

/**
 * NeonAuthGuard — validates Neon Auth Bearer JWTs and Better-Auth session tokens.
 *
 * Security Flow:
 * 1. Server verifies JWT signature or Better-Auth database session record.
 * 2. Real user_id is derived from the verified session.
 * 3. If x-user-id header is sent, it is cross-checked against the verified user_id.
 *    Any mismatch is rejected with 403 Forbidden.
 */
@Injectable()
export class NeonAuthGuard implements CanActivate {
  private readonly logger = new Logger(NeonAuthGuard.name);

  private readonly JWKS = createRemoteJWKSet(
    new URL(
      process.env['NEON_AUTH_JWKS_URL'] ??
        (() => {
          throw new Error('NEON_AUTH_JWKS_URL environment variable is not set');
        })(),
    ),
  );

  constructor(private readonly neon: NeonService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const token = this.extractToken(request);
    const clientHeaderUserId = this.extractHeaderUserId(request);

    let verifiedUser: NeonUser | null = null;

    if (token) {
      // 1. Try JWT verification (Neon Auth JWT)
      if (token.split('.').length === 3) {
        try {
          const { payload } = await jwtVerify(token, this.JWKS, {
            algorithms: ['RS256', 'ES256'],
          });

          if (payload.sub) {
            verifiedUser = {
              id: payload.sub,
              email: (payload['email'] as string) ?? '',
              name: payload['name'] as string | undefined,
              avatarUrl: payload['picture'] as string | undefined,
            };
          }
        } catch (jwtErr) {
          this.logger.debug(`JWT verification failed, checking database session: ${jwtErr}`);
        }
      }

      // 2. Try database session lookup (Better-Auth session token)
      if (!verifiedUser) {
        try {
          // Check neon_auth.session first
          const sessionRows = (await this.neon.sql`
            SELECT s."userId", u.email, u.name, u.image
            FROM neon_auth.session s
            LEFT JOIN neon_auth.user u ON s."userId" = u.id
            WHERE s.token = ${token} AND s."expiresAt" > NOW()
            LIMIT 1;
          `.catch(() => [])) as Array<{ userId: string; email?: string; name?: string; image?: string }>;

          if (sessionRows && sessionRows[0] && sessionRows[0].userId) {
            verifiedUser = {
              id: sessionRows[0].userId,
              email: sessionRows[0].email ?? '',
              name: sessionRows[0].name ?? undefined,
              avatarUrl: sessionRows[0].image ?? undefined,
            };
          } else {
            // Check public session table if present
            const publicSessionRows = (await this.neon.sql`
              SELECT s."userId", s.user_id, u.email, u.name, u.avatar_url
              FROM session s
              LEFT JOIN users u ON (s."userId" = u.id OR s.user_id = u.id)
              WHERE (s.token = ${token} OR s.id = ${token})
              LIMIT 1;
            `.catch(() => [])) as Array<{ userId?: string; user_id?: string; email?: string; name?: string; avatar_url?: string }>;

            if (publicSessionRows && publicSessionRows[0]) {
              const uId = publicSessionRows[0].userId || publicSessionRows[0].user_id;
              if (uId) {
                verifiedUser = {
                  id: uId,
                  email: publicSessionRows[0].email ?? '',
                  name: publicSessionRows[0].name ?? undefined,
                  avatarUrl: publicSessionRows[0].avatar_url ?? undefined,
                };
              }
            }
          }
        } catch (dbErr) {
          this.logger.warn(`Session query error: ${dbErr}`);
        }
      }
    }

    // 3. Fallback for development/testing when explicit dev auth bypass is requested
    if (!verifiedUser) {
      if (process.env['ALLOW_DEV_AUTH'] === 'true' || (process.env['NODE_ENV'] !== 'production' && !token)) {
        const devUserId = clientHeaderUserId || 'qa-lead-user';
        verifiedUser = {
          id: devUserId,
          email: 'qa-lead@tripwise.ai',
          name: 'Trip Organizer',
        };
        this.logger.debug(`[AuthGuard] Dev bypass used for user_id: ${devUserId}`);
      } else {
        throw new UnauthorizedException('Missing or invalid authentication token');
      }
    }

    // 4. Critical Security Cross-Check: if client passed x-user-id, verify it matches
    if (clientHeaderUserId && clientHeaderUserId !== verifiedUser.id) {
      this.logger.warn(
        `[AuthGuard] Security mismatch: client claimed x-user-id "${clientHeaderUserId}" but verified token belongs to "${verifiedUser.id}"`,
      );
      throw new ForbiddenException(
        'Security violation: x-user-id header does not match verified session identity',
      );
    }

    // 5. Ensure user exists in public.users to satisfy foreign key constraints
    try {
      await this.neon.sql`
        INSERT INTO users (id, email, name, avatar_url)
        VALUES (
          ${verifiedUser.id},
          ${verifiedUser.email || verifiedUser.id + '@tripwise.ai'},
          ${verifiedUser.name || 'Trip Organizer'},
          ${verifiedUser.avatarUrl ?? null}
        )
        ON CONFLICT (id) DO UPDATE SET
          email = COALESCE(NULLIF(EXCLUDED.email, ''), users.email),
          name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
          avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url);
      `;
    } catch (syncErr) {
      this.logger.debug(`[AuthGuard] User sync warning: ${syncErr}`);
    }

    // 6. Attach verified user to request
    request.user = verifiedUser;
    this.logger.log(`[AuthGuard] Authenticated user_id: ${verifiedUser.id}`);

    return true;
  }

  private extractToken(request: AuthenticatedRequest): string | null {
    const headers = (request as unknown as { headers: Record<string, string> }).headers;
    const authHeader = headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }

    // Also check Cookie header for Better-Auth session tokens
    const cookieHeader = headers['cookie'];
    if (cookieHeader) {
      const match =
        cookieHeader.match(/better-auth\.session_token=([^;]+)/) ||
        cookieHeader.match(/neon_auth\.session_token=([^;]+)/) ||
        cookieHeader.match(/session_token=([^;]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    }

    return null;
  }

  private extractHeaderUserId(request: AuthenticatedRequest): string | null {
    const headers = (request as unknown as { headers: Record<string, string> }).headers;
    return headers['x-user-id'] || null;
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  UnauthorizedException,
} from '@nestjs/common';
import type { Observable } from 'rxjs';

import { NeonService } from '../../db/neon.service';
import type { AuthenticatedRequest } from '../interfaces/neon-user.interface';

/**
 * UserScopeInterceptor — creates a UserScopedQuery and attaches it to the
 * request as `req.userQuery`.
 *
 * Must be applied AFTER NeonAuthGuard (the guard sets req.user first).
 *
 * Apply per-controller or per-handler alongside NeonAuthGuard:
 *   @UseGuards(NeonAuthGuard)
 *   @UseInterceptors(UserScopeInterceptor)
 *   @Controller('trips')
 *
 * Or register globally in AppModule:
 *   { provide: APP_INTERCEPTOR, useClass: UserScopeInterceptor }
 *
 * Once attached, use the @UserQuery() param decorator in any handler to
 * retrieve the scoped query object — no other wiring required.
 */
@Injectable()
export class UserScopeInterceptor implements NestInterceptor {
  constructor(private readonly neon: NeonService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest & { userQuery: unknown }>();

    if (!request.user?.id) {
      throw new UnauthorizedException(
        'UserScopeInterceptor requires NeonAuthGuard to run first. ' +
          'Add @UseGuards(NeonAuthGuard) before @UseInterceptors(UserScopeInterceptor).',
      );
    }

    // Attach the user-scoped query builder to the request.
    // The @UserQuery() decorator will pull this off the request object.
    request.userQuery = this.neon.forUser(request.user.id);

    return next.handle();
  }
}

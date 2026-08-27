import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import type { UserScopedQuery } from '../helpers/user-scoped-query';

/**
 * @UserQuery() — param decorator that returns the UserScopedQuery attached to
 * the request by UserScopeInterceptor.
 *
 * Throws UnauthorizedException if either:
 *  • NeonAuthGuard hasn't run (req.user is missing), or
 *  • UserScopeInterceptor hasn't run (req.userQuery is missing).
 *
 * This makes it impossible to accidentally return un-scoped data — if you
 * forget the guard/interceptor, the request will 401 before any DB query runs.
 *
 * @example
 *   @Get()
 *   @UseGuards(NeonAuthGuard)
 *   @UseInterceptors(UserScopeInterceptor)
 *   getTrips(@UserQuery() q: UserScopedQuery) {
 *     return q.getTrips();
 *   }
 *
 *   @Get(':id')
 *   @UseGuards(NeonAuthGuard)
 *   @UseInterceptors(UserScopeInterceptor)
 *   getTripById(
 *     @UserQuery() q: UserScopedQuery,
 *     @Param('id') id: string,
 *   ) {
 *     return q.getTripById(id);
 *   }
 */
export const UserQuery = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserScopedQuery => {
    const request = ctx.switchToHttp().getRequest<{ user?: unknown; userQuery?: UserScopedQuery }>();

    if (!request.user) {
      throw new UnauthorizedException(
        'Authentication required. Apply @UseGuards(NeonAuthGuard) to this route.',
      );
    }

    if (!request.userQuery) {
      throw new UnauthorizedException(
        'UserScopedQuery not found on request. ' +
          'Apply @UseInterceptors(UserScopeInterceptor) alongside @UseGuards(NeonAuthGuard).',
      );
    }

    return request.userQuery;
  },
);

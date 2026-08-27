import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { NeonUser, AuthenticatedRequest } from '../interfaces/neon-user.interface';

/**
 * @CurrentUser() — param decorator that extracts the authenticated user from
 * the request, populated by NeonAuthGuard.
 *
 * @example
 *   @Get('profile')
 *   @UseGuards(NeonAuthGuard)
 *   getProfile(@CurrentUser() user: NeonUser) {
 *     return user;
 *   }
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): NeonUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user;
  },
);

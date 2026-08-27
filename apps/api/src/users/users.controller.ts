import { Controller, Get, Patch, Body, UseGuards, UseInterceptors } from '@nestjs/common';

import { NeonAuthGuard, CurrentUser, UserScopeInterceptor } from '../common';
import type { NeonUser } from '../common';
import { UsersService } from './users.service';

/**
 * UsersController
 *
 * GET  /users/me         Returns the current user's profile.
 *                        Creates the row in our `users` table on first call
 *                        (first-login sync from Neon Auth JWT claims).
 *
 * PATCH /users/me/preferences  Merge-updates travel_preferences JSONB.
 */
@Controller('users')
@UseGuards(NeonAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * GET /users/me
   * Returns the user profile including travel_preferences.
   * Upserts the row on first call — safe to call on every login.
   */
  @Get('me')
  getMe(@CurrentUser() user: NeonUser) {
    // findOrCreate: inserts on first login, returns existing row otherwise
    return this.usersService.findOrCreate(user);
  }

  /**
   * PATCH /users/me/preferences
   * Body: { [key: string]: unknown }
   * Merges preferences with existing JSONB — keys are additive.
   */
  @Patch('me/preferences')
  updatePreferences(
    @CurrentUser() user: NeonUser,
    @Body() preferences: Record<string, unknown>,
  ) {
    return this.usersService.updatePreferences(user.id, preferences);
  }
}

import { Injectable } from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import type { NeonUser } from '../common/interfaces/neon-user.interface';

export interface UserProfileRow {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  travel_preferences: Record<string, unknown>;
  created_at: string;
}

/**
 * UsersService — manages application-layer user profiles.
 *
 * Neon Auth (Better Auth) manages the identity/credentials.
 * This service manages the `users` table which holds app-specific
 * profile data (travel_preferences, avatar_url, etc.) keyed by the
 * Neon Auth user ID (JWT `sub` claim).
 *
 * `findOrCreate` is called on every authenticated request to `/users/me`
 * to ensure the user row exists — this handles the first-login case
 * without requiring a separate onboarding endpoint.
 */
@Injectable()
export class UsersService {
  constructor(private readonly neon: NeonService) {}

  /**
   * Upsert the user profile row from Neon Auth JWT claims.
   * Safe to call on every request — only inserts on first call.
   */
  async findOrCreate(neonUser: NeonUser): Promise<UserProfileRow> {
    const rows = (await this.neon.sql`
      INSERT INTO users (id, email, name, avatar_url)
      VALUES (
        ${neonUser.id},
        ${neonUser.email},
        ${neonUser.name ?? null},
        ${neonUser.avatarUrl ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        email      = EXCLUDED.email,
        name       = COALESCE(EXCLUDED.name,       users.name),
        avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url)
      RETURNING *
    `) as unknown as UserProfileRow[];
    return rows[0]!;
  }

  async findById(id: string): Promise<UserProfileRow | null> {
    const rows = (await this.neon.sql`
      SELECT * FROM users WHERE id = ${id}
    `) as unknown as UserProfileRow[];
    return rows[0] ?? null;
  }

  async updatePreferences(
    id: string,
    preferences: Record<string, unknown>,
  ): Promise<UserProfileRow | null> {
    const rows = (await this.neon.sql`
      UPDATE users
      SET travel_preferences = travel_preferences || ${JSON.stringify(preferences)}::jsonb
      WHERE id = ${id}
      RETURNING *
    `) as unknown as UserProfileRow[];
    return rows[0] ?? null;
  }
}

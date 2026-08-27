import { Injectable } from '@nestjs/common';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

import { UserScopedQuery } from '../common/helpers/user-scoped-query';

/**
 * NeonService — singleton that wraps the @neondatabase/serverless HTTP driver.
 *
 * Usage:
 *   // Raw SQL (for public / non-user-scoped data like `places`)
 *   const rows = await this.neon.sql`SELECT * FROM places WHERE destination_name = ${dest}`;
 *
 *   // User-scoped queries (trips, hotels, budget_allocations, etc.)
 *   const q = this.neon.forUser(user.id);
 *   const trips = await q.getTrips();
 */
@Injectable()
export class NeonService {
  readonly sql: NeonQueryFunction<false, false>;

  constructor() {
    const url = process.env['DATABASE_URL'];
    if (!url) {
      throw new Error(
        'DATABASE_URL environment variable is not set. ' +
          'Copy .env.example to .env and fill in your Neon connection string.',
      );
    }
    this.sql = neon(url);
  }

  /**
   * Create a UserScopedQuery bound to the given userId.
   * Every query method on the returned object automatically enforces
   * the user boundary in SQL — it cannot be bypassed.
   */
  forUser(userId: string): UserScopedQuery {
    return new UserScopedQuery(this.sql, userId);
  }
}

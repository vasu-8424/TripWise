import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { TripMembersResponse, TripMember } from '@tripwise/types';

import { NeonService } from '../db/neon.service';

interface TripMemberRow {
  id: string;
  trip_id: string;
  user_id: string;
  user_email: string;
  user_name: string | null;
  role: 'owner' | 'member';
  individual_budget_contribution: number | string;
  invite_status: 'pending' | 'accepted' | 'declined';
  created_at: string | Date;
}

@Injectable()
export class MembersService {
  private readonly logger = new Logger(MembersService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Retrieves all members for a trip and calculates the combined group budget.
   */
  async getTripMembers(userId: string, tripId: string, userEmail?: string): Promise<TripMembersResponse> {
    const trip = await this.verifyTripAccess(userId, tripId, userEmail);

    let rows = (await this.neon.sql`
      SELECT id, trip_id, user_id, user_email, user_name, role,
             individual_budget_contribution, invite_status, created_at
      FROM trip_members
      WHERE trip_id = ${tripId}
      ORDER BY role DESC, created_at ASC;
    `) as unknown as TripMemberRow[];

    // If no members record exists yet, initialize owner record
    if (rows.length === 0) {
      const ownerEmail = userEmail || `${userId}@tripwise.ai`;
      const initialContribution = Number(trip.total_budget);

      const inserted = (await this.neon.sql`
        INSERT INTO trip_members (
          trip_id, user_id, user_email, user_name, role, individual_budget_contribution, invite_status, created_at
        )
        VALUES (
          ${tripId}, ${userId}, ${ownerEmail}, 'Trip Organizer', 'owner', ${initialContribution}, 'accepted', NOW()
        )
        RETURNING id, trip_id, user_id, user_email, user_name, role,
                  individual_budget_contribution, invite_status, created_at;
      `) as unknown as TripMemberRow[];

      rows = inserted;
    }

    const members: TripMember[] = rows.map((r) => ({
      id: r.id,
      tripId: r.trip_id,
      userId: r.user_id,
      userEmail: r.user_email,
      userName: r.user_name || r.user_email.split('@')[0],
      role: r.role,
      individualBudgetContribution: Number(r.individual_budget_contribution) || 0,
      inviteStatus: r.invite_status,
      createdAt: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
    }));

    const combinedBudget = members.reduce((sum, m) => sum + m.individualBudgetContribution, 0);

    return {
      tripId,
      members,
      combinedBudget: combinedBudget || Number(trip.total_budget),
      currency: trip.currency,
    };
  }

  /**
   * Invites a new group member by email with individual budget contribution.
   */
  async inviteMember(
    userId: string,
    tripId: string,
    email: string,
    name?: string,
    contribution = 0,
  ): Promise<TripMembersResponse> {
    const trip = await this.verifyTripAccess(userId, tripId);
    const cleanEmail = email.toLowerCase().trim();

    // Insert or update member record
    await this.neon.sql`
      INSERT INTO trip_members (
        trip_id, user_id, user_email, user_name, role, individual_budget_contribution, invite_status, created_at
      )
      VALUES (
        ${tripId}, ${`user-${Date.now()}`}, ${cleanEmail}, ${name || cleanEmail.split('@')[0]}, 'member', ${contribution}, 'accepted', NOW()
      )
      ON CONFLICT (trip_id, user_email)
      DO UPDATE SET
        individual_budget_contribution = EXCLUDED.individual_budget_contribution,
        user_name = COALESCE(EXCLUDED.user_name, trip_members.user_name),
        invite_status = 'accepted',
        updated_at = NOW();
    `;

    // Recalculate combined budget
    const memberData = await this.getTripMembers(userId, tripId);

    // Update total_budget on trip if combined is larger
    if (memberData.combinedBudget > Number(trip.total_budget)) {
      await this.neon.sql`
        UPDATE trips
        SET total_budget = ${memberData.combinedBudget}
        WHERE id = ${tripId};
      `;

      // Proportionally adjust budget allocations
      const allocations = (await this.neon.sql`
        SELECT category, percentage FROM budget_allocations WHERE trip_id = ${tripId};
      `) as unknown as Array<{ category: string; percentage: number | string }>;

      for (const a of allocations) {
        const newAmt = Math.round((Number(a.percentage) / 100) * memberData.combinedBudget);
        await this.neon.sql`
          UPDATE budget_allocations
          SET amount = ${newAmt}
          WHERE trip_id = ${tripId} AND category = ${a.category};
        `;
      }
    }

    return memberData;
  }

  /**
   * Updates an individual member's budget contribution.
   */
  async updateMemberContribution(
    userId: string,
    tripId: string,
    memberId: string,
    contribution: number,
  ): Promise<TripMembersResponse> {
    await this.verifyTripAccess(userId, tripId);

    await this.neon.sql`
      UPDATE trip_members
      SET individual_budget_contribution = ${contribution}, updated_at = NOW()
      WHERE id = ${memberId} AND trip_id = ${tripId};
    `;

    const memberData = await this.getTripMembers(userId, tripId);

    // Update trip total_budget
    await this.neon.sql`
      UPDATE trips
      SET total_budget = ${memberData.combinedBudget}
      WHERE id = ${tripId};
    `;

    return memberData;
  }

  /**
   * Accepts a pending invite for the current user.
   */
  async acceptInvite(userId: string, tripId: string, userEmail: string): Promise<TripMembersResponse> {
    await this.neon.sql`
      UPDATE trip_members
      SET user_id = ${userId}, invite_status = 'accepted', updated_at = NOW()
      WHERE trip_id = ${tripId} AND LOWER(user_email) = ${userEmail.toLowerCase().trim()};
    `;

    return this.getTripMembers(userId, tripId, userEmail);
  }

  private async verifyTripAccess(userId: string, tripId: string, userEmail?: string) {
    const tripRows = (await this.neon.sql`
      SELECT id, user_id, destination_location, total_budget, currency
      FROM trips
      WHERE id = ${tripId}
      LIMIT 1;
    `) as unknown as Array<{
      id: string;
      user_id: string;
      destination_location: string;
      total_budget: number | string;
      currency: string;
    }>;

    const trip = tripRows[0];
    if (!trip) throw new NotFoundException(`Trip ${tripId} not found`);

    if (trip.user_id === userId) return trip;

    // Check if user is in trip_members
    const memberRows = (await this.neon.sql`
      SELECT id FROM trip_members
      WHERE trip_id = ${tripId} AND (user_id = ${userId} OR (user_email = ${userEmail || ''}));
    `) as unknown as Array<{ id: string }>;

    if (memberRows.length > 0) return trip;

    throw new ForbiddenException('Access denied to trip');
  }
}

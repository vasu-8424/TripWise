import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { MembersService } from './members.service';

@Controller('trips/:id/members')
@UseGuards(NeonAuthGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  /**
   * GET /trips/:id/members
   * Returns list of trip members and combined group budget.
   */
  @Get()
  async getMembers(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.membersService.getTripMembers(user.id, tripId, user.email);
  }

  /**
   * POST /trips/:id/members/invite
   * Invites a new group member by email.
   */
  @Post('invite')
  async inviteMember(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body() body: { email: string; name?: string; contribution?: number },
  ) {
    return this.membersService.inviteMember(
      user.id,
      tripId,
      body.email,
      body.name,
      body.contribution ? Number(body.contribution) : 0,
    );
  }

  /**
   * POST /trips/:id/members/accept
   * Accepts a pending invitation.
   */
  @Post('accept')
  async acceptInvite(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.membersService.acceptInvite(user.id, tripId, user.email);
  }

  /**
   * PATCH /trips/:id/members/:memberId/contribution
   * Updates an individual member's budget contribution.
   */
  @Patch(':memberId/contribution')
  async updateContribution(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Param('memberId') memberId: string,
    @Body('contribution') contribution: number,
  ) {
    return this.membersService.updateMemberContribution(
      user.id,
      tripId,
      memberId,
      Number(contribution),
    );
  }
}

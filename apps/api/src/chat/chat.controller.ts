import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { ChatService } from './chat.service';

@Controller('trips/:id/chat')
@UseGuards(NeonAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * GET /trips/:id/chat
   * Returns conversation history for the trip.
   */
  @Get()
  async getChatHistory(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.chatService.getChatHistory(user.id, tripId);
  }

  /**
   * POST /trips/:id/chat
   * Sends user message, generates Gemini response with live trip state,
   * applies database patches (if any), and returns assistant reply.
   */
  @Post()
  async sendMessage(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body('message') message: string,
  ) {
    return this.chatService.processChatMessage(user.id, tripId, message);
  }
}

import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import { AiService } from './ai.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

@Controller('ai')
@UseGuards(SupabaseAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('test')
  async testGemini() {
    return this.aiService.testConnection();
  }
}
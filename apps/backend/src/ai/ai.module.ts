import { Module } from '@nestjs/common';

import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { GithubModule } from '../github/github.module';
import { SupabaseModule } from '../supabase/supabase.module';

@Module({
  imports: [
    GithubModule,
    SupabaseModule,
  ],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
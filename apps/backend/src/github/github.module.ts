
import { Module } from '@nestjs/common';

import { SupabaseModule } from '../supabase/supabase.module';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

import {
  GithubAuthController,
  GithubController,
} from './github.controller';

import { GithubService } from './github.service';

@Module({
  imports: [SupabaseModule],
  controllers: [
    GithubAuthController,
    GithubController,
  ],
  providers: [
    GithubService,
    SupabaseAuthGuard,
  ],
  exports: [GithubService],
})
export class GithubModule {}

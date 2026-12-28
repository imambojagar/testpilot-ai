import { Module } from '@nestjs/common';

import { ConfigModule } from './config/config.module';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';

import { AppController } from './app.controller';
import { RepositoriesController } from './repositories/repositories.controller';
import { AnalysesController } from './analyses/analyses.controller';

import { GithubModule } from './github/github.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    ConfigModule,
    SupabaseModule,
    AuthModule,
    GithubModule,
    AiModule,
  ],
  controllers: [
    AppController,
    RepositoriesController,
    AnalysesController,
  ],
})
export class AppModule {}
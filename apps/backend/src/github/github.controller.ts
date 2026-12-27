
import {
  Controller,
  Get,
  Query,
  Req,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import {
  GithubService,
  GitHubRepository,
} from './github.service';

@Controller('auth/github')
export class GithubAuthController {
  constructor(private readonly githubService: GithubService) {}

  // Angular calls this endpoint with its Supabase Bearer token.
  @Get('connect')
  @UseGuards(SupabaseAuthGuard)
  async connect(@Req() req: Request & { user: any }) {
    return this.githubService.createInstallUrl(req.user.id);
  }

  // GitHub redirects here after installation and user authorization.
  // This endpoint must remain public because GitHub calls it directly.
  

@Get('callback')
async callback(
  @Query('code') code: string,
  @Query('state') state: string,
  @Query('error') githubError: string,
  @Query('installation_id') installationId: string,
  @Query('setup_action') setupAction: string,
  @Res() res: Response,
) {
  const frontend =
    process.env.FRONTEND_URL || 'http://localhost:4200';

  console.log('GitHub callback received:', {
    hasCode: !!code,
    hasState: !!state,
    installationId,
    setupAction,
    githubError,
  });

  try {
    if (githubError) {
      return res.redirect(`${frontend}/dashboard?github=error`);
    }

    // Organization administrator approval may still be pending.
    if (setupAction === 'request' && !code) {
      return res.redirect(`${frontend}/dashboard?github=pending`);
    }

    if (!code || !state) {
      throw new BadRequestException(
        'Missing GitHub authorization parameters.',
      );
    }

    console.log('Calling completeInstallation service');

    // Your current service method accepts exactly 2 arguments.
    if (setupAction !== 'install') {
  throw new BadRequestException(
    `Unexpected GitHub setup action: ${setupAction}`,
  );
}

if (!installationId) {
  throw new BadRequestException(
    'Missing GitHub installation ID.',
  );
}

await this.githubService.completeInstallation(
  code,
  state,
  Number(installationId),
);

    console.log('GitHub installation saved successfully');

    return res.redirect(
      `${frontend}/dashboard?github=connected`,
    );
  } catch (error) {
    console.error(
      'GitHub callback failed:',
      error instanceof Error ? error.message : error,
    );

    return res.redirect(
      `${frontend}/dashboard?github=error`,
    );
  }
}


}

@Controller('github')
@UseGuards(SupabaseAuthGuard)
export class GithubController {
  constructor(private readonly githubService: GithubService) {}

  @Get('installations')
  async installations(@Req() req: Request & { user: any }) {
    return this.githubService.getInstallations(req.user.id);
  }

  @Get('repositories')
  async repositories(
    @Req() req: Request & { user: any },
    ): Promise<GitHubRepository[]> {
    return this.githubService.getRepositories(req.user.id);
    }
}


import {
  Controller,
  Get,
  Query,
  Req,
  Res,
  UseGuards,
  Post,
  Body,
  BadRequestException,
  Param,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import {
  GithubService,
  GitHubRepository,
} from './github.service';
import { CurrentUser } from '../auth/current-user.decorator';

type PullRequestState = 'open' | 'closed' | 'all';

function validateFullName(fullName: string): string {
  const value = fullName?.trim();

  if (!value || !/^[^/\s]+\/[^/\s]+$/.test(value)) {
    throw new BadRequestException(
      'Invalid repository name. Expected owner/repository.',
    );
  }

  return value;
}

function validatePullRequestState(
  state?: string,
): PullRequestState {
  const value = state || 'open';

  if (!['open', 'closed', 'all'].includes(value)) {
    throw new BadRequestException(
      'Invalid pull request state. Use open, closed or all.',
    );
  }

  return value as PullRequestState;
}


function validatePullRequestNumber(value: string): number {
  const pullNumber = Number(value);

  if (
    !Number.isSafeInteger(pullNumber) ||
    pullNumber <= 0
  ) {
    throw new BadRequestException(
      'Invalid pull request number. Expected a positive integer.',
    );
  }

  return pullNumber;
}


// ======================================================
// GITHUB AUTH CONTROLLER
// ======================================================

@Controller('auth/github')
export class GithubAuthController {
  constructor(
    private readonly githubService: GithubService,
  ) {}

  // Start GitHub App installation.
  @Get('connect')
  @UseGuards(SupabaseAuthGuard)
  async connect(
    @Req() req: Request & { user: any },
  ) {
    return this.githubService.createInstallUrl(
      req.user.id,
    );
  }

  // Public callback: GitHub redirects here.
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
      process.env.FRONTEND_URL ||
      'http://localhost:4200';

    console.log('GitHub callback received:', {
      hasCode: !!code,
      hasState: !!state,
      installationId,
      setupAction,
      githubError,
    });

    try {
      if (githubError) {
        return res.redirect(
          `${frontend}/dashboard?github=error`,
        );
      }

      if (setupAction === 'request' && !code) {
        return res.redirect(
          `${frontend}/dashboard?github=pending`,
        );
      }

      if (!code || !state) {
        throw new BadRequestException(
          'Missing GitHub authorization parameters.',
        );
      }

      if (
        setupAction &&
        !['install', 'update', 'request'].includes(setupAction)
      ) {
        throw new BadRequestException(
          `Unsupported GitHub setup action: ${setupAction}`,
        );
      }

      if (
        !installationId ||
        !Number.isSafeInteger(Number(installationId)) ||
        Number(installationId) <= 0
      ) {
        throw new BadRequestException(
          'Invalid GitHub installation ID.',
        );
      }

      await this.githubService.completeInstallation(
        code,
        state,
        Number(installationId),
      );

      console.log(
        'GitHub installation saved successfully',
      );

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

  // Fetch repository branches.
  @Get('branches')
  @UseGuards(SupabaseAuthGuard)
  async getBranches(
    @CurrentUser() user: { id: string },
    @Query('fullName') fullName: string,
  ) {
    const repositoryName = validateFullName(fullName);

    return this.githubService.getBranches(
      user.id,
      repositoryName,
    );
  }

  // Fetch repository pull requests.
  @Get('pull-requests')
  @UseGuards(SupabaseAuthGuard)
  async getPullRequests(
    @CurrentUser() user: { id: string },
    @Query('fullName') fullName: string,
    @Query('state') state?: string,
  ) {
    const repositoryName = validateFullName(fullName);
    const pullRequestState =
      validatePullRequestState(state);

    return this.githubService.getPullRequests(
      user.id,
      repositoryName,
      pullRequestState,
    );
  }


  // Fetch pull request details, changed files and code patches.
  @Get('pull-request-details')
  @UseGuards(SupabaseAuthGuard)
  async getPullRequestDetails(
    @CurrentUser() user: { id: string },
    @Query('fullName') fullName: string,
    @Query('pullNumber') pullNumber: string,
  ) {
    const repositoryName = validateFullName(fullName);
    const validPullNumber = validatePullRequestNumber(pullNumber);
    return this.githubService.getPullRequestDetails(
      user.id,
      repositoryName,
      validPullNumber,
    );
  }
}

// ======================================================
// GITHUB CONTROLLER
// ======================================================

@Controller('github')
@UseGuards(SupabaseAuthGuard)
export class GithubController {
  constructor(
    private readonly githubService: GithubService,
  ) {}

  // Get connected GitHub installations.
  @Get('installations')
  async installations(
    @Req() req: Request & { user: any },
  ) {
    return this.githubService.getInstallations(
      req.user.id,
    );
  }

  // Get repositories accessible through GitHub App.
  @Get('repositories')
  async repositories(
    @Req() req: Request & { user: any },
  ): Promise<GitHubRepository[]> {
    return this.githubService.getRepositories(
      req.user.id,
    );
  }

  // Import selected repositories into TestPilot AI.
  @Post('repositories/import')
  async importRepositories(
    @CurrentUser() user: { id: string },
    @Body() body: { repositoryIds: number[] },
  ) {
    return this.githubService.importRepositories(
      user.id,
      body.repositoryIds,
    );
  }

  // Approve a generated test.
@Post('generated-tests/:testId/approve')
async approveGeneratedTest(
  @CurrentUser() user: { id: string },
  @Param('testId') testId: string,
) {
  return this.githubService.approveGeneratedTest(
    user.id,
    testId,
  );
}

// Commit an approved generated test to GitHub.
@Post('generated-tests/:testId/commit')
async commitGeneratedTest(
  @CurrentUser() user: { id: string },
  @Param('testId') testId: string,
  @Body() body: { branch: string },
) {
  if (!body?.branch?.trim()) {
    throw new BadRequestException(
      'Target GitHub branch is required.',
    );
  }

  return this.githubService.commitGeneratedTest(
    user.id,
    testId,
    body.branch,
  );
}
}

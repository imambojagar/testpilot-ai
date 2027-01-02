import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Query,
  UseGuards,
  BadRequestException,
  UnauthorizedException,
  Param,
} from '@nestjs/common';
import type { Request } from 'express';
import { AiService } from './ai.service';
import { GithubService } from '../github/github.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { GenerateTestsDto } from './dto/generate-tests.dto';

interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    sub?: string;
  };
}

interface AnalyzePullRequestDto {
  fullName: string;
  pullNumber: number;
}

@Controller('ai')
@UseGuards(SupabaseAuthGuard)
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly githubService: GithubService,
  ) { }

  /**
   * Test Gemini API connection.
   * GET /api/ai/test
   */
  @Get('test')
  async testGemini() {
    return this.aiService.testConnection();
  }

  /**
   * Analyze a GitHub Pull Request using Gemini AI.
   * POST /api/ai/analyze-pr
   */
  @Post('analyze-pr')
  async analyzePullRequest(
    @Req() req: AuthenticatedRequest,
    @Body() body: AnalyzePullRequestDto,
  ) {
    // Validate request body.
    if (
      !body ||
      typeof body.fullName !== 'string' ||
      !body.fullName.trim()
    ) {
      throw new BadRequestException(
        'Repository fullName is required. Example: owner/repository',
      );
    }

    const fullName = body.fullName.trim();

    if (!/^[^/\s]+\/[^/\s]+$/.test(fullName)) {
      throw new BadRequestException(
        'Invalid repository name. Expected owner/repository.',
      );
    }

    const pullNumber = Number(body.pullNumber);

    if (
      !Number.isSafeInteger(pullNumber) ||
      pullNumber <= 0
    ) {
      throw new BadRequestException(
        'A valid pull request number is required.',
      );
    }

    // Get authenticated Supabase user.
    const userId = req.user?.id ?? req.user?.sub;

    if (!userId) {
      throw new UnauthorizedException(
        'Unable to identify authenticated user.',
      );
    }

    // STEP 1: Retrieve GitHub PR details and changed files.
    const pullRequestDetails =
      await this.githubService.getPullRequestDetails(
        userId,
        body.fullName,
        body.pullNumber,
      );

    // STEP 2: Send PR details to Gemini AI.
    const result =
      await this.aiService.analyzePullRequest(
        pullRequestDetails,
      );

    // STEP 3: Save analysis in Supabase.
    const savedAnalysis =
      await this.aiService.saveAnalysis(
        userId,
        pullRequestDetails,
        result,
      );

    // STEP 4: Return analysis.
    return {
      ...result,
      savedAnalysis: {
        id: savedAnalysis.id,
        status: savedAnalysis.status,
        createdAt: savedAnalysis.created_at,
      },
      message: 'Pull request analyzed and saved successfully.',
    };
  }


/**
 * Generate AI-powered test files for a saved PR analysis.
 *
 * POST /api/ai/generate-tests
 */
@Post('generate-tests')
async generateTests(
  @Body() dto: GenerateTestsDto,
  @Req() req: AuthenticatedRequest,
) {
  // 1. Get authenticated Supabase user ID.
  const userId = req.user?.id ?? req.user?.sub;

  if (!userId) {
    throw new UnauthorizedException(
      'Authenticated user ID not found.',
    );
  }

  // 2. Convert DTO lowercase test types
  // to the uppercase values expected by AiService.
  const testTypes = dto.testTypes?.map((type) => {
    const typeMap = {
      unit: 'Unit',
      integration: 'Integration',
      api: 'API',
      regression: 'Regression',
    } as const;

    return typeMap[type];
  });

  // 3. Generate and save test files.
  return this.aiService.generateTests(
    userId,
    dto.fullName,
    dto.pullNumber,
    dto.analysisId,
    testTypes,
  );
}

/**
 * Retrieve generated test files for the authenticated user.
 *
 * GET /api/ai/generated-tests
 * Optional query parameters:
 * - analysisId
 * - repositoryId
 */
@Get('generated-tests')
async getGeneratedTests(
  @Req() req: AuthenticatedRequest,
  @Query('analysisId') analysisId?: string,
  @Query('repositoryId') repositoryId?: string,
) {
  const userId = req.user?.id ?? req.user?.sub;

  if (!userId) {
    throw new UnauthorizedException(
      'Authenticated user ID not found.',
    );
  }

  return this.aiService.getGeneratedTests(
    userId,
    {
      analysisId,
      repositoryId,
    },
  );
}

}

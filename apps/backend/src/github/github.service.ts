
import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { Octokit } from 'octokit';
import { App } from '@octokit/app';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { SupabaseService } from '../supabase/supabase.service';

export interface GitHubRepository {
  id: number|bigint;
  name: string;
  fullName: string;
  private: boolean;
  description: string | null;
  defaultBranch: string;
  htmlUrl: string;
  owner: string;
  installationId: number;
  account: string;
}

export interface PullRequestSourceFile {
  filename: string;
  status: string;
  sha: string;
  sourceCode: string;
  size: number;
}


@Injectable()
export class GithubService {
  private githubApp?: App;

  constructor(private readonly supabase: SupabaseService) {}

  private getConfig(name: string): string {
    const value = process.env[name];

    if (!value) {
      throw new InternalServerErrorException(
        `Missing environment variable: ${name}`,
      );
    }

    return value;
  }

  private getGithubApp(): App {
    if (this.githubApp) {
      return this.githubApp;
    }

    const appId = this.getConfig('GITHUB_APP_ID');
    const keyPath = this.getConfig('GITHUB_PRIVATE_KEY_PATH');

    const candidates = [
      resolve(process.cwd(), keyPath),
      resolve(process.cwd(), 'apps/backend', basename(keyPath)),
    ];

    const privateKeyPath = candidates.find((path) => existsSync(path));

    if (!privateKeyPath) {
      throw new InternalServerErrorException(
        'GitHub private key file not found.',
      );
    }

    const privateKey = readFileSync(privateKeyPath, 'utf8');

    this.githubApp = new App({
      appId,
      privateKey,
    });

    return this.githubApp;
  }

  // STEP 1: Start GitHub installation and authorization
  

async createInstallUrl(userId: string) {
  const state = randomBytes(32).toString('hex');

  const expiresAt = new Date(
    Date.now() + 10 * 60 * 1000,
  ).toISOString();

  const { error } = await this.supabase.admin
    .from('github_oauth_states')
    .insert({
      state,
      owner_id: userId,
      expires_at: expiresAt,
    });

  if (error) {
    console.error('GitHub state creation failed:', error);
    throw new InternalServerErrorException(
      'Unable to create GitHub authorization state.',
    );
  }

  // GitHub App installation URL
  const appSlug = this.getConfig('GITHUB_APP_SLUG');

  const url = new URL(
    `https://github.com/apps/${appSlug}/installations/new`,
  );

  url.searchParams.set('state', state);

  return { url: url.toString() };
}

  // STEP 2: Consume and validate the one-time state
  private async consumeState(state: string): Promise<string> {
    if (!state || state.length > 256) {
      throw new UnauthorizedException('Invalid GitHub state.');
    }

    const { data, error } = await this.supabase.admin
      .from('github_oauth_states')
      .delete()
      .eq('state', state)
      .gt('expires_at', new Date().toISOString())
      .select('owner_id')
      .maybeSingle();

    if (error || !data) {
      throw new UnauthorizedException(
        'GitHub authorization state is invalid or expired.',
      );
    }

    return data.owner_id;
  }

  // STEP 3: Exchange GitHub authorization code
  private async exchangeCode(code: string): Promise<string> {
    const clientId = this.getConfig('GITHUB_CLIENT_ID');
    const clientSecret = this.getConfig('GITHUB_CLIENT_SECRET');

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    });

    const response = await fetch(
      'https://github.com/login/oauth/access_token',
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      },
    );

    if (!response.ok) {
      throw new UnauthorizedException(
        'GitHub authorization exchange failed.',
      );
    }

    const result = await response.json();

    if (result.error || !result.access_token) {
      throw new UnauthorizedException(
        result.error_description || 'Unable to obtain GitHub access token.',
      );
    }

    return result.access_token;
  }

  // STEP 4: Verify installation belongs to authorized GitHub user
    

async completeInstallation(code: string,
  state: string,
  installationId: number,) {
  console.log('[GitHub] Step 1: Callback started');

  const userId = await this.consumeState(state);

  console.log('[GitHub] Step 2: State validated', {
    hasUserId: !!userId,
  });

  if (!code || code.length > 2048) {
    throw new BadRequestException(
      'Invalid GitHub authorization code.',
    );
  }

  // Exchange OAuth code for GitHub user access token.
  const userAccessToken = await this.exchangeCode(code);

  console.log('[GitHub] Step 3: Access token received');

  const userOctokit = new Octokit({
    auth: userAccessToken,
  });

  type GitHubInstallationResponse = {
    id: number;
    account: {
      login: string;
      type?: string;
      name?: string;
      slug?: string;
    } | null;
  };

  // Retrieve all installations.
  const installations: GitHubInstallationResponse[] = [];

  let page = 1;

  console.log('[GitHub] Step 4: Fetching installations');

  while (true) {
    const response = await userOctokit.request(
      'GET /user/installations',
      {
        per_page: 100,
        page,
      },
    );

    const currentInstallations =
      response.data.installations as unknown as
        GitHubInstallationResponse[];

       

    installations.push(...currentInstallations);

    console.log('[GitHub] Installations page received:', {
      page,
      count: currentInstallations.length,
      total: response.data.total_count,
    });

    if (
      currentInstallations.length < 100 ||
      installations.length >= response.data.total_count
    ) {
      break;
    }

    page++;
  }

  console.log('[GitHub] Step 5: Installations retrieved', {
    count: installations.length,
  });

  if (!installations.length) {
    throw new NotFoundException(
      'No GitHub App installations found for this account.',
    );
  }

   const selectedInstallation = installations.find(
  installation =>
    installation.id === installationId,
);

if (!selectedInstallation) {
  throw new NotFoundException(
    'The selected GitHub installation was not found for this user.',
  );
}
  // Prepare Supabase records.
  const records = [selectedInstallation]
    .filter(
      (installation): installation is
        GitHubInstallationResponse & {
          account: NonNullable<
            GitHubInstallationResponse['account']
          >;
        } => installation.account !== null,
    )
    .map(installation => ({
      owner_id: userId,
      installation_id: installation.id,
      github_account_login:
        installation.account.login ||
        installation.account.slug ||
        installation.account.name ||
        'unknown',
      github_account_type:
        installation.account.type ||
        (installation.account.slug ? 'Organization' : 'User'),
      updated_at: new Date().toISOString(),
    }));

  if (!records.length) {
    throw new NotFoundException(
      'Unable to identify GitHub installation accounts.',
    );
  }

  console.log('[GitHub] Step 6: Saving to Supabase', {
    recordsCount: records.length,
    records,
  });

  // Save installations.
  const { data, error } = await this.supabase.admin
    .from('github_installations')
    .upsert(records, {
      onConflict: 'owner_id,installation_id',
    })
    .select();

  if (error) {
    console.error('[GitHub] Supabase insert failed:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    throw new InternalServerErrorException(
      'Unable to save GitHub installations.',
    );
  }

  console.log('[GitHub] Step 7: Supabase save successful', {
    savedCount: data?.length,
  });

  return {
    success: true,
    installations: data?.length ?? 0,
  };
}

  // STEP 5: Get installations belonging to a Supabase user
  async getInstallations(userId: string) {
    const { data, error } = await this.supabase.admin
      .from('github_installations')
      .select(
        'id, installation_id, github_account_login, github_account_type, created_at',
      )
      .eq('owner_id', userId);

    if (error) {
      throw new InternalServerErrorException(
        'Unable to fetch GitHub installations.',
      );
    }

    return data || [];
  }
  
// STEP 6: Fetch repositories using installation access tokens

async getRepositories(userId: string): Promise<GitHubRepository[]> {
  const installations = await this.getInstallations(userId);

  if (!installations.length) {
    return [];
  }

  const app = this.getGithubApp();
  const results: GitHubRepository[] = [];

  const perPage = 100;

  for (const installation of installations) {
    const octokit = await app.getInstallationOctokit(
      Number(installation.installation_id),
    );

    let page = 1;
    let fetchedCount = 0;
    let totalCount = 0;

    while (true) {
      const response = await octokit.request(
        'GET /installation/repositories',
        {
          per_page: perPage,
          page,
        },
      );

      const data = response.data;
      totalCount = data.total_count;

      for (const repo of data.repositories) {
        results.push({
          id: repo.id,
          name: repo.name,
          fullName: repo.full_name,
          private: repo.private,
          description: repo.description,
          defaultBranch: repo.default_branch,
          htmlUrl: repo.html_url,
          owner: repo.owner.login,
          installationId: Number(installation.installation_id),
          account: installation.github_account_login,
        });
      }

      fetchedCount += data.repositories.length;

      if (
        data.repositories.length < perPage ||
        fetchedCount >= totalCount
      ) {
        break;
      }

      page++;
    }
  }

  return results;
}

async importRepositories(userId: string, repositoryIds: number[]) {
  if (!Array.isArray(repositoryIds) || repositoryIds.length === 0) {
    throw new BadRequestException('Select at least one repository');
  }

  const uniqueIds = [...new Set(repositoryIds.map(Number))];

  if (uniqueIds.some(id => !Number.isSafeInteger(id) || id <= 0)) {
    throw new BadRequestException('Invalid repository selection');
  }

  // Only import repositories accessible through this user's GitHub App installation.
  const availableRepositories = await this.getRepositories(userId);

  const selectedRepositories = availableRepositories.filter(repo =>
    uniqueIds.includes(Number(repo.id))
  );

  if (selectedRepositories.length !== uniqueIds.length) {
    throw new BadRequestException(
      'One or more selected repositories are not accessible to this account'
    );
  }

  // Check which repositories are already in this user's workspace.
  const { data: existingRepositories, error: existingError } =
    await this.supabase.admin
      .from('repositories')
      .select('full_name')
      .eq('owner_id', userId);

  if (existingError) {
    throw new InternalServerErrorException(existingError.message);
  }

  const existingNames = new Set(
    (existingRepositories ?? []).map(repo => repo.full_name)
  );

  const newRepositories = selectedRepositories
    .filter(repo => !existingNames.has(repo.fullName))
    .map(repo => ({
      owner_id: userId,
      name: repo.name,
      full_name: repo.fullName,
      provider: 'github',
      default_branch: repo.defaultBranch || 'main'
    }));

  const skipped = selectedRepositories.length - newRepositories.length;

  if (newRepositories.length === 0) {
    return {
      imported: 0,
      skipped,
      message: 'All selected repositories are already in your workspace'
    };
  }

  const { data, error } = await this.supabase.admin
    .from('repositories')
    .insert(newRepositories)
    .select('id,name,full_name,provider,default_branch,created_at');

  if (error) {
    throw new InternalServerErrorException(error.message);
  }

  return {
    imported: data?.length ?? 0,
    skipped,
    repositories: data ?? [],
    message: 'Selected GitHub repositories imported successfully'
  };
}


  async getInstallationForUser(
    userId: string,
    installationId: number,
  ) {
    const { data, error } = await this.supabase.admin
      .from('github_installations')
      .select('installation_id')
      .eq('owner_id', userId)
      .eq('installation_id', installationId)
      .maybeSingle();

    if (error || !data) {
      throw new NotFoundException(
        'GitHub installation not found for this user.',
      );
    }

    return data;
  }

 async getBranches(userId: string, fullName: string) {
  const repository = (await this.getRepositories(userId))
    .find(
      repo =>
        repo.fullName.toLowerCase() === fullName.toLowerCase(),
    );

  if (!repository) {
    throw new NotFoundException(
      'Repository not found or not accessible to this user.',
    );
  }

  const app = this.getGithubApp();

  const octokit = await app.getInstallationOctokit(
    Number(repository.installationId),
  );

  const branches: any[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const response = await octokit.request(
      'GET /repos/{owner}/{repo}/branches',
      {
        owner: repository.owner,
        repo: repository.name,
        per_page: perPage,
        page,
      },
    );

    branches.push(...response.data);

    if (response.data.length < perPage) {
      break;
    }

    page++;
  }

  return branches.map(branch => ({
    name: branch.name,
    commitSha: branch.commit.sha,
    protected: branch.protected,
  }));
}

async getPullRequests(
  userId: string,
  fullName: string,
  state: 'open' | 'closed' | 'all' = 'open',
) {
  const repository = (await this.getRepositories(userId))
    .find(
      repo =>
        repo.fullName.toLowerCase() === fullName.toLowerCase(),
    );

  if (!repository) {
    throw new NotFoundException(
      'Repository not found or not accessible to this user.',
    );
  }

  const app = this.getGithubApp();

  const octokit = await app.getInstallationOctokit(
    Number(repository.installationId),
  );

  const pullRequests: any[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const response = await octokit.request(
      'GET /repos/{owner}/{repo}/pulls',
      {
        owner: repository.owner,
        repo: repository.name,
        state,
        sort: 'updated',
        direction: 'desc',
        per_page: perPage,
        page,
      },
    );

    pullRequests.push(...response.data);

    if (response.data.length < perPage) {
      break;
    }

    page++;
  }

  return pullRequests.map(pr => ({
    id: pr.id,
    number: pr.number,
    title: pr.title,
    state: pr.state,
    author: pr.user?.login ?? 'Unknown',
    sourceBranch: pr.head.ref,
    targetBranch: pr.base.ref,
    htmlUrl: pr.html_url,
    draft: pr.draft,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
  }));
}


  // STEP 7: Fetch complete pull request details and changed files

  async getPullRequestDetails(
    userId: string,
    fullName: string,
    pullNumber: number,
  ) {
    if (!Number.isSafeInteger(pullNumber) || pullNumber <= 0) {
      throw new BadRequestException('Invalid pull request number.');
    }

    // Verify that this repository belongs to the user's accessible installations.
    const repository = (await this.getRepositories(userId)).find(
      (repo) =>
        repo.fullName.toLowerCase() === fullName.toLowerCase(),
    );

    if (!repository) {
      throw new NotFoundException(
        'Repository not found or not accessible to this user.',
      );
    }

    const [owner, repoName] = repository.fullName.split('/');

    const app = this.getGithubApp();

    const octokit = await app.getInstallationOctokit(
      Number(repository.installationId),
    );

    try {
      // Fetch pull request metadata.
      const prResponse = await octokit.request(
        'GET /repos/{owner}/{repo}/pulls/{pull_number}',
        {
          owner,
          repo: repoName,
          pull_number: pullNumber,
        },
      );

      const pr = prResponse.data;

      // Fetch changed files (GitHub API supports up to 300 files per PR).
      const changedFiles: any[] = [];
      const perPage = 100;
      let page = 1;

      while (changedFiles.length < 300) {
        const response = await octokit.request(
          'GET /repos/{owner}/{repo}/pulls/{pull_number}/files',
          {
            owner,
            repo: repoName,
            pull_number: pullNumber,
            per_page: perPage,
            page,
          },
        );

        changedFiles.push(...response.data);

        if (response.data.length < perPage) {
          break;
        }

        page++;
      }

      return {
        repository: {
          name: repository.name,
          fullName: repository.fullName,
          owner: repository.owner,
          defaultBranch: repository.defaultBranch,
        },

        pullRequest: {
          id: pr.id,
          number: pr.number,
          title: pr.title,
          description: pr.body,
          state: pr.state,
          author: pr.user?.login ?? 'Unknown',
          htmlUrl: pr.html_url,
          sourceBranch: pr.head.ref,
          targetBranch: pr.base.ref,
          baseCommitSha: pr.base.sha,
          headCommitSha: pr.head.sha,
          additions: pr.additions,
          deletions: pr.deletions,
          changedFiles: pr.changed_files,
          createdAt: pr.created_at,
          updatedAt: pr.updated_at,
        },

        files: changedFiles.map((file) => ({
          filename: file.filename,
          previousFilename: file.previous_filename ?? null,
          status: file.status,
          additions: file.additions,
          deletions: file.deletions,
          changes: file.changes,
          patch: file.patch ?? null,
          patchAvailable: Boolean(file.patch),
          blobUrl: file.blob_url,
          rawUrl: file.raw_url,
        })),

        statistics: {
          totalFiles: changedFiles.length,
          additions: changedFiles.reduce(
            (total, file) => total + file.additions,
            0,
          ),
          deletions: changedFiles.reduce(
            (total, file) => total + file.deletions,
            0,
          ),
          filesWithoutPatch: changedFiles.filter(
            (file) => !file.patch,
          ).length,
        },
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      if ((error as { status?: number })?.status === 404) {
        throw new NotFoundException(
          'Pull request not found or inaccessible.',
        );
      }

      console.error('GitHub PR details retrieval failed:', error);

      throw new InternalServerErrorException(
        'Unable to retrieve pull request details from GitHub.',
      );
    }
  }


/**
 * Retrieve actual source files from the exact PR head commit.
 * Used by TestPilot AI Stage 4 for test generation.
 */
async getPullRequestSourceFiles(
  userId: string,
  fullName: string,
  pullNumber: number,
) {
  const details = await this.getPullRequestDetails(
    userId,
    fullName,
    pullNumber,
  );

  const repository = (await this.getRepositories(userId)).find(
    repo =>
      repo.fullName.toLowerCase() === fullName.toLowerCase(),
  );

  if (!repository) {
    throw new NotFoundException(
      'Repository not found or not accessible.',
    );
  }

  const app = this.getGithubApp();

  const octokit = await app.getInstallationOctokit(
    Number(repository.installationId),
  );

  const headSha = details.pullRequest.headCommitSha;

  if (!headSha) {
    throw new BadRequestException(
      'Pull request head commit SHA is missing.',
    );
  }

  // Angular source and related configuration files.
  const supportedFiles = details.files.filter(file => {
    const filename = file.filename.toLowerCase();

    if (file.status === 'removed') {
      return false;
    }

    // Exclude existing tests and declaration files.
    if (
      filename.endsWith('.spec.ts') ||
      filename.endsWith('.test.ts') ||
      filename.endsWith('.d.ts')
    ) {
      return false;
    }

    return (
      filename.endsWith('.ts') ||
      filename.endsWith('.html') ||
      filename.endsWith('.scss') ||
      filename.endsWith('.css') ||
      filename.endsWith('package.json') ||
      filename.endsWith('angular.json') ||
      /tsconfig.*\.json$/.test(filename)
    );
  });

  // Control GitHub API requests and Gemini token usage.
  const MAX_FILES = 12;
  const MAX_FILE_CHARS = 20000;
  const MAX_TOTAL_CHARS = 80000;

  const selectedFiles = supportedFiles.slice(0, MAX_FILES);

  const sourceFiles: PullRequestSourceFile[] = [];
  const limitations: string[] = [];

  let remainingCharacters = MAX_TOTAL_CHARS;

  for (const file of selectedFiles) {
    if (remainingCharacters <= 0) {
      limitations.push(
        'Source retrieval stopped after reaching the total character limit.',
      );
      break;
    }

    try {
      const response = await octokit.request(
        'GET /repos/{owner}/{repo}/contents/{path}',
        {
          owner: repository.owner,
          repo: repository.name,
          path: file.filename,
          ref: headSha,
        },
      );

      const contentData = response.data as any;

      if (
        Array.isArray(contentData) ||
        contentData.type !== 'file' ||
        !contentData.content ||
        contentData.encoding !== 'base64'
      ) {
        limitations.push(
          `Unable to read source file: ${file.filename}`,
        );
        continue;
      }

      const decodedContent = Buffer.from(
        contentData.content,
        'base64',
      ).toString('utf8');

      const allowedCharacters = Math.min(
        decodedContent.length,
        MAX_FILE_CHARS,
        remainingCharacters,
      );

      const sourceCode = decodedContent.slice(
        0,
        allowedCharacters,
      );

      if (decodedContent.length > sourceCode.length) {
        limitations.push(
          `Source truncated due to size limits: ${file.filename}`,
        );
      }

      if (sourceCode.trim()) {
        sourceFiles.push({
          filename: file.filename,
          status: file.status,
          sha: contentData.sha,
          sourceCode,
          size: decodedContent.length,
        });

        remainingCharacters -= sourceCode.length;
      }
    } catch (error: any) {
      this.loggerForSourceError(
        file.filename,
        error,
      );

      limitations.push(
        `Unable to retrieve ${file.filename} from the PR head commit.`,
      );
    }
  }

  if (supportedFiles.length > MAX_FILES) {
    limitations.push(
      `Only ${MAX_FILES} of ${supportedFiles.length} eligible changed files were selected.`,
    );
  }

  return {
    repository: details.repository,
    pullRequest: details.pullRequest,
    headSha,
    totalEligibleFiles: supportedFiles.length,
    retrievedFiles: sourceFiles.length,
    files: sourceFiles,
    limitations,
  };
}

/**
 * Log source retrieval failures without exposing credentials.
 */
private loggerForSourceError(
  filename: string,
  error: any,
) {
  console.error(
    `[Test Generation] Failed to retrieve ${filename}:`,
    {
      status: error?.status,
      message: error?.message,
    },
  );
}

/**
 * Approve a generated test owned by the authenticated user.
 */
async approveGeneratedTest(
  userId: string,
  testId: string,
) {
  if (!testId?.trim()) {
    throw new BadRequestException('Generated test ID is required.');
  }

  const { data: test, error: fetchError } =
    await this.supabase.admin
      .from('generated_tests')
      .select('id, status')
      .eq('id', testId)
      .eq('owner_id', userId)
      .maybeSingle();

  if (fetchError) {
    throw new InternalServerErrorException(
      'Unable to retrieve generated test.',
    );
  }

  if (!test) {
    throw new NotFoundException(
      'Generated test not found.',
    );
  }

  if (test.status === 'committed') {
    throw new BadRequestException(
      'This generated test has already been committed.',
    );
  }

  const { data, error } = await this.supabase.admin
    .from('generated_tests')
    .update({ status: 'approved' })
    .eq('id', testId)
    .eq('owner_id', userId)
    .select('id, status')
    .single();

  if (error || !data) {
    throw new InternalServerErrorException(
      'Unable to approve generated test.',
    );
  }

  return {
    success: true,
    message: 'Generated test approved successfully.',
    test: data,
  };
}

/**
 * Commit an approved generated test to a connected GitHub repository.
 */
async commitGeneratedTest(
  userId: string,
  testId: string,
  branch: string,
) {
  if (!testId?.trim()) {
    throw new BadRequestException('Generated test ID is required.');
  }

  const targetBranch = branch?.trim();

  if (
    !targetBranch ||
    targetBranch.length > 255 ||
    targetBranch.startsWith('-') ||
    /[\x00-\x20~^:?*\\[\]]/.test(targetBranch) ||
    targetBranch.includes('..') ||
    targetBranch.endsWith('/') ||
    targetBranch.endsWith('.')
  ) {
    throw new BadRequestException('Invalid GitHub branch name.');
  }

  // Retrieve only a test owned by the authenticated user.
  const { data: test, error: testError } =
    await this.supabase.admin
      .from('generated_tests')
      .select(
        'id, owner_id, repository_id, test_filename, test_code, status',
      )
      .eq('id', testId)
      .eq('owner_id', userId)
      .maybeSingle();

  if (testError) {
    throw new InternalServerErrorException(
      'Unable to retrieve generated test.',
    );
  }

  if (!test) {
    throw new NotFoundException('Generated test not found.');
  }

  if (test.status !== 'approved') {
    throw new BadRequestException(
      'Approve the generated test before committing it.',
    );
  }

  if (!test.test_code?.trim()) {
    throw new BadRequestException(
      'Generated test code is empty.',
    );
  }

  const filePath = test.test_filename?.trim();

  // Prevent absolute paths and directory traversal.
  if (
    !filePath ||
    filePath.startsWith('/') ||
    filePath.startsWith('\\') ||
    filePath.includes('\\') ||
    filePath.split('/').some(
      segment => !segment || segment === '.' || segment === '..',
    )
  ) {
    throw new BadRequestException(
      'Generated test filename is invalid.',
    );
  }

  // Confirm repository belongs to the same Supabase user.
  const { data: savedRepository, error: repositoryError } =
    await this.supabase.admin
      .from('repositories')
      .select('id, full_name')
      .eq('id', test.repository_id)
      .eq('owner_id', userId)
      .maybeSingle();

  if (repositoryError) {
    throw new InternalServerErrorException(
      'Unable to retrieve repository.',
    );
  }

  if (!savedRepository) {
    throw new NotFoundException(
      'Repository not found in your TestPilot workspace.',
    );
  }

  // Confirm repository is still accessible through this user's GitHub App.
  const repository = (await this.getRepositories(userId)).find(
    repo =>
      repo.fullName.toLowerCase() ===
      savedRepository.full_name.toLowerCase(),
  );

  if (!repository) {
    throw new NotFoundException(
      'GitHub repository is not accessible through your installation.',
    );
  }

  // Confirm selected branch exists.
  const branches = await this.getBranches(
    userId,
    repository.fullName,
  );

  if (!branches.some(item => item.name === targetBranch)) {
    throw new NotFoundException(
      'Selected branch was not found in the GitHub repository.',
    );
  }

  const app = this.getGithubApp();

  const octokit = await app.getInstallationOctokit(
    Number(repository.installationId),
  );

  const [owner, repoName] = repository.fullName.split('/');

  // Check whether the file already exists on the selected branch.
  let existingSha: string | undefined;

  try {
    const existingFile = await octokit.request(
      'GET /repos/{owner}/{repo}/contents/{path}',
      {
        owner,
        repo: repoName,
        path: filePath,
        ref: targetBranch,
      },
    );

    const content = existingFile.data as any;

    if (Array.isArray(content) || content.type !== 'file') {
      throw new BadRequestException(
        'The target path is not an existing file.',
      );
    }

    existingSha = content.sha;
  } catch (error: any) {
    if (error instanceof BadRequestException) {
      throw error;
    }

    if (error?.status !== 404) {
      console.error('GitHub existing-file check failed:', {
        status: error?.status,
        message: error?.message,
      });

      throw new InternalServerErrorException(
        'Unable to check the target file on GitHub.',
      );
    }
  }

  // Create a new file or update the existing file.
  const response = await octokit.request(
    'PUT /repos/{owner}/{repo}/contents/{path}',
    {
      owner,
      repo: repoName,
      path: filePath,
      message: `testpilot: add generated test ${filePath}`,
      content: Buffer.from(test.test_code, 'utf8').toString('base64'),
      branch: targetBranch,
      ...(existingSha ? { sha: existingSha } : {}),
    },
  );

  const commitSha = response.data.commit.sha;
  const fileUrl = response.data.content?.html_url;

  // Update status after GitHub confirms the commit.
  const { error: statusError } = await this.supabase.admin
    .from('generated_tests')
    .update({ status: 'committed' })
    .eq('id', testId)
    .eq('owner_id', userId);

  if (statusError) {
    console.error(
      'GitHub commit succeeded, but Supabase status update failed:',
      statusError,
    );
  }

  return {
    success: true,
    statusUpdated: !statusError,
    message: existingSha
      ? 'Generated test updated successfully on GitHub.'
      : 'Generated test committed successfully to GitHub.',
    repository: repository.fullName,
    branch: targetBranch,
    filename: filePath,
    commitSha,
    fileUrl,
  };
}

}

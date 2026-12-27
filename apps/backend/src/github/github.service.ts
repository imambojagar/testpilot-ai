
import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';

import { App } from '@octokit/app';
import { Octokit } from 'octokit';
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
}

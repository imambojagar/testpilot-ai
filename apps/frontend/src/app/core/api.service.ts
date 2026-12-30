import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams} from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';


export interface RepositoryItem {
  id: string;
  name: string;
  full_name: string;
  provider: string;
  default_branch: string;
  created_at: string;
}

export interface AnalysisItem {
  id: string;
  status: string;
  risk_score: number | null;
  created_at: string;
  repository_name?: string;
  pr_number?: number;
}

export interface TestScenario {
  title: string;
  description: string;
  testType: string;
  priority: string;
  expectedResult: string;
}

export interface RegressionRisk {
  title: string;
  description: string;
  severity: string;
  affectedArea: string;
  recommendation: string;
}

export interface ImpactedModule {
  name: string;
  reason: string;
  risk: string;
}

export interface ChangedFileAnalysis {
  filename: string;
  purpose: string;
  impact: string;
}

export interface PullRequestAnalysisResult {
  success: boolean;
  provider: string;
  model: string;
  repository: {
    name: string;
    fullName: string;
    owner: string;
    defaultBranch: string;
  };
  pullRequest: {
    number: number;
    title: string;
    htmlUrl: string;
    state: string;
    headCommitSha: string;
    changedFiles: number;
    additions: number;
    deletions: number;
  };
  analysis: {
    summary: string;
    overallRisk: string;
    riskScore: number;
    riskExplanation: string;
    changedFiles: ChangedFileAnalysis[];
    impactedModules: ImpactedModule[];
    regressionRisks: RegressionRisk[];
    testScenarios: TestScenario[];
    recommendations: string[];
    limitations: string[];
  };
  analyzedAt: string;
  savedAnalysis: {
    id: string;
    status: string;
    created_at?: string;
  };
  message: string;
}

export interface GeneratedTestItem {
  id: string;
  owner_id: string;
  analysis_id: string;
  repository_id: string;
  pr_number: number;
  head_sha: string | null;
  source_filename: string;
  test_filename: string;
  test_type: string;
  framework: string;
  test_code: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface GeneratedTestsResponse {
  success: boolean;
  total: number;
  tests: GeneratedTestItem[];
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  repositories(): Observable<RepositoryItem[]> {
    return this.http.get<RepositoryItem[]>(`${environment.apiBaseUrl}/repositories`);
  }
  analyses(): Observable<AnalysisItem[]> {
    return this.http.get<AnalysisItem[]>(`${environment.apiBaseUrl}/analyses`);
  }
  addRepository(fullName: string): Observable<RepositoryItem> {
    return this.http.post<RepositoryItem>(`${environment.apiBaseUrl}/repositories`, {
      full_name: fullName,
      provider: 'github',
      default_branch: 'main'
    });
  }

  importGithubRepositories(repositoryIds: number[]): Observable<GitHubImportResponse> {
  return this.http.post<GitHubImportResponse>(
    `${environment.apiBaseUrl}/github/repositories/import`,
    { repositoryIds }
  );
}

analyzePullRequest(
  fullName: string,
  pullNumber: number
): Observable<PullRequestAnalysisResult> {
  return this.http.post<PullRequestAnalysisResult>(
    `${environment.apiBaseUrl}/ai/analyze-pr`,
    {
      fullName,
      pullNumber
    }
  );
}

getGeneratedTests(
  analysisId?: string,
  repositoryId?: string
): Observable<GeneratedTestsResponse> {

  let params = new HttpParams();

  if (analysisId) {
    params = params.set('analysisId', analysisId);
  }

  if (repositoryId) {
    params = params.set('repositoryId', repositoryId);
  }

  return this.http.get<GeneratedTestsResponse>(
    `${environment.apiBaseUrl}/ai/generated-tests`,
    { params }
  );
}
}

export interface GitHubImportResponse {
  imported: number;
  skipped: number;
  message: string;
  repositories?: RepositoryItem[];
}

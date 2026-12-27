import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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
}

export interface GitHubImportResponse {
  imported: number;
  skipped: number;
  message: string;
  repositories?: RepositoryItem[];
}

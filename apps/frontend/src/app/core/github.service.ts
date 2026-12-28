
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface GitHubConnectResponse {
  url: string;
}

export interface GitHubInstallation {
  id: number;
  installation_id: number;
  github_account_login: string;
  github_account_type: string;
  created_at: string;
}

export interface GitHubRepository {
  id: number;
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

@Injectable({
  providedIn: 'root'
})
export class GithubService {
  private http = inject(HttpClient);

  connect(): Observable<GitHubConnectResponse> {
    return this.http.get<GitHubConnectResponse>(
      `${environment.apiBaseUrl}/auth/github/connect`
    );
  }

  installations(): Observable<GitHubInstallation[]> {
    return this.http.get<GitHubInstallation[]>(
      `${environment.apiBaseUrl}/github/installations`
    );
  }

  repositories(): Observable<GitHubRepository[]> {
    return this.http.get<GitHubRepository[]>(
      `${environment.apiBaseUrl}/github/repositories`
    );
  }
}

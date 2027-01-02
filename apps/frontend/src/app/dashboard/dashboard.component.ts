import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { SupabaseService } from '../core/supabase.service';
import { ApiService, RepositoryItem, AnalysisItem, PullRequestAnalysisResult,  GeneratedTestItem,
  GeneratedTestsResponse } from '../core/api.service';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import {
  GithubService,
  GitHubRepository,
  GitHubInstallation,
  GitHubPullRequest
} from '../core/github.service';
import { MatSelectModule } from '@angular/material/select';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  imports: [CommonModule, DatePipe, FormsModule, MatToolbarModule, MatSidenavModule, MatIconModule, MatButtonModule, MatCardModule, MatTableModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
  <div class="app-frame">
    <aside class="sidebar">
      <div class="logo"><span class="logo-icon"><mat-icon>bug_report</mat-icon></span><span>testpilot<span class="ai">.ai</span></span></div>
      <div class="workspace-label">WORKSPACE</div>
      <nav>
        <a class="nav-item active"><mat-icon>grid_view</mat-icon> Overview</a>
        <a class="nav-item disabled"><mat-icon>source</mat-icon> Repositories <span class="soon">SOON</span></a>
        <a class="nav-item disabled"><mat-icon>fact_check</mat-icon> Test runs <span class="soon">SOON</span></a>
        <a class="nav-item disabled"><mat-icon>insights</mat-icon> Insights <span class="soon">SOON</span></a>
      </nav>
      <div class="sidebar-bottom"><div class="plan"><div class="plan-title">Your workspace</div><div class="plan-sub">Free · Stage 1 foundation</div><div class="plan-bar"><span></span></div></div><button mat-button (click)="signOut()"><mat-icon>logout</mat-icon> Sign out</button></div>
    </aside>
    <main class="main">
      <mat-toolbar class="topbar">
        <button mat-icon-button class="mobile-menu"><mat-icon>menu</mat-icon></button>
        <span class="crumb">Workspace <mat-icon>chevron_right</mat-icon> <b>Overview</b></span>
        <span class="spacer"></span><span class="avatar">{{ initials }}</span>
      </mat-toolbar>
      <section class="content">
        <div class="welcome-row"><div><div class="overline">YOUR QUALITY COMMAND CENTER</div><h1>Good to see you<span class="period">.</span></h1><p>Here's the current state of your testing workspace.</p></div>
          <button mat-flat-button color="primary" class="add-btn"
        (click)="connectGithub()"
        [disabled]="githubConnecting">
  <mat-icon>code</mat-icon>
  {{ githubConnecting ? 'Connecting...' : 'Connect GitHub' }}
</button>
        </div>
        <div class="notice" *ngIf="noticeVisible"><mat-icon>auto_awesome</mat-icon><div><b>Your AI regression workspace starts here.</b><span>Connect a repository to prepare for pull-request impact analysis. GitHub automation is coming in Stage 2.</span></div><button mat-icon-button (click)="noticeVisible=false"><mat-icon>close</mat-icon></button></div>
        <div class="add-panel" *ngIf="showAdd">
          <div><b>Add repository metadata</b><p>Enter the GitHub owner/repository name, for example: angular/angular.</p></div>
          <div class="add-controls"><mat-form-field appearance="outline"><mat-label>owner/repository</mat-label><input matInput [(ngModel)]="repoName" placeholder="acme/frontend"></mat-form-field><button mat-flat-button color="primary" [disabled]="saving || !repoName.trim()" (click)="addRepository()">{{ saving ? 'Saving…' : 'Save repository' }}</button></div>
          <p class="inline-error" *ngIf="error">{{ error }}</p>
        </div>
        
        <div class="stats-grid">
          <mat-card class="stat-card"><div class="stat-head">CONNECTED REPOSITORIES <mat-icon>source</mat-icon></div><div class="stat-value">{{ repositories.length }}</div><div class="stat-foot">Repository records in this workspace</div></mat-card>
          <mat-card class="stat-card"><div class="stat-head">PULL REQUEST ANALYSES <mat-icon>analytics</mat-icon></div><div class="stat-value">{{ analyses.length }}</div><div class="stat-foot">Analyses recorded so far</div></mat-card>
          <mat-card class="stat-card">
  <div class="stat-head">
    TESTS GENERATED <mat-icon>code</mat-icon>
  </div>

  <div class="stat-value">
    {{ generatedTestsTotal }}
  </div>

  <div class="stat-foot">
    AI-generated test cases
  </div>
</mat-card>
        </div>
        <!-- GitHub Repository Selection -->
<mat-card class="panel github-panel">

  <div class="panel-heading">
    <div>
      <h2>GitHub Repositories</h2>
      <p>Repositories accessible through your GitHub App</p>
    </div>

    <span class="connected">
      {{ githubRepositories.length }} Available
    </span>
  </div>

  <div class="empty" *ngIf="githubLoading">
    <mat-icon>sync</mat-icon>
    <span>Loading GitHub repositories...</span>
  </div>

  <div class="empty" *ngIf="!githubLoading && githubError">
    <mat-icon>error_outline</mat-icon>
    <b>Unable to load repositories</b>
    <span>{{ githubError }}</span>
  </div>

  <div
    class="empty"
    *ngIf="!githubLoading && !githubError && !githubRepositories.length"
  >
    <mat-icon>account_tree</mat-icon>
    <b>No GitHub repositories found</b>
    <span>
      Check whether your GitHub App has access to any repositories.
    </span>
  </div>

  <div
    class="repo-row"
    *ngFor="let repo of githubRepositories"
  >
    <input
      type="checkbox"
      [checked]="isGithubRepoSelected(repo.id)"
      (change)="toggleGithubRepository(
        repo.id,
        $any($event.target).checked
      )"
    />
    

    <div class="repo-symbol">
      <mat-icon>code</mat-icon>
    </div>

    <div class="repo-info">
      <b>{{ repo.fullName }}</b>

      <span>
        {{ repo.private ? 'Private' : 'Public' }}
        · {{ repo.defaultBranch }} branch
      </span>

      <span *ngIf="repo.description">
        {{ repo.description }}
      </span>
    </div>

    <a
      [href]="repo.htmlUrl"
      target="_blank"
      rel="noopener noreferrer"
    >
      View
    </a>

    <button
      mat-raised-button
      color="primary"
      (click)="importSelectedGithubRepositories()"
      [disabled]="githubImporting || selectedGithubRepoIds.size === 0"
    >
      {{ githubImporting ? 'Importing...' : 'Import Selected Repositories' }}
    </button>

  </div>

  <div class="panel-heading">
    <b>Selected: {{ selectedGithubRepoIds.size }}</b>
  </div>

</mat-card>
<!-- AI Pull Request Analysis -->
<mat-card class="panel ai-analysis-panel">

  <div class="panel-heading">
    <div>
      <h2>AI Pull Request Analysis</h2>
      <p>Analyze GitHub pull requests with Gemini AI</p>
    </div>
    <mat-icon>auto_awesome</mat-icon>
  </div>

  <div class="analysis-controls">

    <mat-form-field appearance="outline">
      <mat-label>Select repository</mat-label>

      <mat-select
        [(ngModel)]="selectedAnalysisRepository"
        (ngModelChange)="onAnalysisRepositoryChange($event)"
      >
        <mat-option
          *ngFor="let repo of repositories"
          [value]="repo.full_name"
        >
          {{ repo.full_name }}
        </mat-option>
      </mat-select>
    </mat-form-field>

    <mat-form-field appearance="outline">
      <mat-label>Select pull request</mat-label>

      <mat-select [(ngModel)]="selectedPullNumber">

        <mat-option
          *ngFor="let pr of pullRequests"
          [value]="pr.number"
        >
          #{{ pr.number }} — {{ pr.title }}
        </mat-option>

      </mat-select>
    </mat-form-field>

    <button
      mat-flat-button
      color="primary"
      [disabled]="
        aiAnalyzing ||
        !selectedAnalysisRepository ||
        !selectedPullNumber
      "
      (click)="analyzeSelectedPullRequest()"
    >
      <mat-icon>auto_awesome</mat-icon>
      {{ aiAnalyzing ? 'Analyzing...' : 'Analyze with AI' }}
    </button>

  </div>

  <div class="empty" *ngIf="pullRequestsLoading">
    Loading pull requests...
  </div>

  <div class="empty" *ngIf="
    selectedAnalysisRepository &&
    !pullRequestsLoading &&
    !pullRequests.length
  ">
    No open pull requests found for this repository.
  </div>

  <p class="inline-error" *ngIf="analysisError">
    {{ analysisError }}
  </p>

  <!-- AI Analysis Results -->
  <div *ngIf="latestAnalysis as result" class="analysis-results">

    <div class="result-summary">
      <h3>{{ result.pullRequest.title }}</h3>

      <p>{{ result.analysis.summary }}</p>

      <div class="risk-summary">
        <span>Overall risk</span>
        <strong>{{ result.analysis.overallRisk }}</strong>

        <span>Risk score</span>
        <strong>{{ result.analysis.riskScore }}/100</strong>
      </div>

      <a
        [href]="result.pullRequest.htmlUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        View pull request on GitHub
      </a>
    </div>

    <h3>Impacted modules</h3>

    <div
      class="analysis-item"
      *ngFor="let module of result.analysis.impactedModules"
    >
      <b>{{ module.name }}</b>
      <p>{{ module.reason }}</p>
      <span>Risk: {{ module.risk }}</span>
    </div>

    <h3>Regression risks</h3>

    <div
      class="analysis-item"
      *ngFor="let risk of result.analysis.regressionRisks"
    >
      <b>{{ risk.title }} — {{ risk.severity }}</b>
      <p>{{ risk.description }}</p>
      <p><b>Recommendation:</b> {{ risk.recommendation }}</p>
    </div>

    <h3>Suggested test scenarios</h3>

    <div
      class="analysis-item"
      *ngFor="let test of result.analysis.testScenarios"
    >
      <b>{{ test.title }}</b>
      <p>{{ test.description }}</p>
      <span>{{ test.testType }} · {{ test.priority }}</span>
      <p><b>Expected result:</b> {{ test.expectedResult }}</p>
    </div>

    <h3>Recommendations</h3>

    <ul>
      <li *ngFor="let recommendation of result.analysis.recommendations">
        {{ recommendation }}
      </li>
    </ul>

  </div>

</mat-card>


<!-- Generated Tests Dashboard -->
<mat-card class="panel generated-tests-panel">

  <div class="panel-heading">
    <div>
      <h2>
        <mat-icon class="section-icon">terminal</mat-icon>
        Generated Tests
      </h2>

      <p>AI-generated regression and unit tests</p>
    </div>

    <div class="generated-header-actions">

      <span class="generated-count">
        {{ generatedTestsTotal }} Tests
      </span>

      <button
        mat-icon-button
        color="primary"
        matTooltip="Refresh generated tests"
        [disabled]="generatedTestsLoading"
        (click)="loadGeneratedTests()">

        <mat-icon>refresh</mat-icon>

      </button>

    </div>
  </div>

  <!-- Loading -->
  <div class="empty" *ngIf="generatedTestsLoading">

    <mat-icon class="loading-icon">sync</mat-icon>

    <b>Loading generated tests...</b>

    <span>Fetching your AI-generated test records.</span>

  </div>

  <!-- Error -->
  <div
    class="empty"
    *ngIf="!generatedTestsLoading && generatedTestsError">

    <mat-icon class="error-icon">error_outline</mat-icon>

    <b>Unable to load generated tests</b>

    <span>{{ generatedTestsError }}</span>

    <button
      mat-stroked-button
      color="primary"
      (click)="loadGeneratedTests()">

      Try again

    </button>

  </div>

  <!-- Empty -->
  <div
    class="empty"
    *ngIf="
      !generatedTestsLoading &&
      !generatedTestsError &&
      generatedTests.length === 0">

    <div class="empty-icon">

      <mat-icon>code_off</mat-icon>

    </div>

    <b>No generated tests yet</b>

    <span>
      Generate tests from an analyzed pull request.
      Your test records will appear here.
    </span>

  </div>

  <!-- Generated Tests List -->
  <div
    class="generated-tests-list"
    *ngIf="
      !generatedTestsLoading &&
      !generatedTestsError &&
      generatedTests.length > 0">

    <div
      class="generated-test-card"
      *ngFor="let test of generatedTests">

      <div class="test-card-header">

        <div class="test-file-icon">
          <mat-icon>description</mat-icon>
        </div>

        <div class="test-file-info">

          <b>{{ test.test_filename }}</b>

          <span>
            Source: {{ test.source_filename || 'Not specified' }}
          </span>

        </div>

        <span
          class="test-status"
          [ngClass]="test.status">

          <mat-icon>check_circle</mat-icon>

          {{ test.status }}

        </span>

      </div>

      <div class="test-metadata">

        <span class="metadata-chip">
          <mat-icon>category</mat-icon>
          {{ test.test_type }}
        </span>

        <span class="metadata-chip">
          <mat-icon>code</mat-icon>
          {{ test.framework }}
        </span>

        <span class="metadata-chip">
          <mat-icon>merge</mat-icon>
          PR #{{ test.pr_number }}
        </span>

      </div>

      <details class="test-code-details">

        <summary>
          <mat-icon>terminal</mat-icon>
          View generated test code
          <mat-icon class="expand-icon">
            expand_more
          </mat-icon>
        </summary>

        <pre><code>{{ test.test_code }}</code></pre>

      </details>

      
<div class="test-card-footer">

  <span>
    <mat-icon>schedule</mat-icon>
    {{ test.created_at | date:'medium' }}
  </span>

  <div class="test-actions">

    <span>
      ID: {{ test.id | slice:0:8 }}
    </span>

    <button
      mat-stroked-button
      color="primary"
      class="download-test-btn"
      [disabled]="!test.test_code.trim()"
      (click)="downloadGeneratedTest(test)">

      <mat-icon>download</mat-icon>

      Download Test

    </button>

  </div>

</div>


    </div>

  </div>

</mat-card>

        <div class="section-grid">
          <mat-card class="panel repo-panel">
            <div class="panel-heading"><div><h2>Repositories</h2><p>Projects in your workspace</p></div><button mat-button color="primary" (click)="showAdd=true">Add repository</button></div>
            <div *ngIf="repositories.length; else emptyRepos" class="repo-list">
              <div class="repo-row" *ngFor="let repo of repositories"><div class="repo-symbol"><mat-icon>code</mat-icon></div><div class="repo-info"><b>{{ repo.full_name }}</b><span>{{ repo.provider }} · {{ repo.default_branch }} branch</span></div><span class="connected">Added</span></div>
            </div>
            <ng-template #emptyRepos><div class="empty"><div class="empty-icon"><mat-icon>account_tree</mat-icon></div><b>No repositories yet</b><span>Add a repository record to get your workspace ready.</span><button mat-stroked-button color="primary" (click)="showAdd=true">Add first repository</button></div></ng-template>
          </mat-card>
          <mat-card class="panel activity-panel">
            <div class="panel-heading"><div><h2>Recent activity</h2><p>Your latest analysis jobs</p></div></div>
            <div *ngIf="analyses.length; else emptyActivity" class="activity-list">
              <div class="activity-row" *ngFor="let item of analyses"><span class="activity-dot"></span><div><b>Pull request analysis</b><span>{{ item.status }} · {{ item.created_at | date:'medium' }}</span></div><strong>{{ item.risk_score ?? '—' }}</strong></div>
            </div>
            <ng-template #emptyActivity><div class="empty compact"><div class="empty-icon"><mat-icon>history</mat-icon></div><b>Nothing to report yet</b><span>Analysis activity will appear here when Stage 2 is connected.</span></div></ng-template>
          </mat-card>
        </div>
        <footer>TESTPILOT AI <span>·</span> Built for teams that ship with confidence</footer>
      </section>
    </main>
  </div>`,
  styles: [`
    :host{display:block;min-height:100vh;background:#f6f8fc;color:#19233b}.app-frame{min-height:100vh;display:grid;grid-template-columns:248px 1fr}
    .sidebar{background:#111b32;color:#c2cbe0;padding:25px 17px;display:flex;flex-direction:column;min-height:100vh}.logo{display:flex;align-items:center;gap:11px;color:#fff;font:800 19px Manrope;padding:0 10px 48px}.logo-icon{width:34px;height:34px;border-radius:10px;background:#7588ff;display:grid;place-items:center}.logo-icon mat-icon{color:white}.ai{color:#8fa0ff}
    .workspace-label{font-size:10px;letter-spacing:1.7px;color:#71809f;font-weight:800;padding:0 12px 12px}.nav-item{height:44px;display:flex;align-items:center;gap:12px;padding:0 12px;border-radius:9px;color:#9eabc4;font-size:13px;margin:3px 0}.nav-item mat-icon{font-size:18px;width:18px;height:18px}.nav-item.active{background:#26365c;color:#fff}.nav-item.disabled{opacity:.56}.soon{font-size:8px;letter-spacing:.8px;margin-left:auto;color:#94a4c4}
    .sidebar-bottom{margin-top:auto}.plan{background:#1b2947;border:1px solid #2b3b60;border-radius:12px;padding:15px;margin:0 3px 12px}.plan-title{font-size:12px;color:white;font-weight:700}.plan-sub{font-size:10px;color:#8d9bb7;margin:5px 0 13px}.plan-bar{height:4px;background:#344365;border-radius:5px}.plan-bar span{display:block;width:8%;height:100%;background:#8d9bff;border-radius:5px}.sidebar-bottom button{color:#9eabc4;font-size:12px}
    .main{min-width:0}.topbar{height:68px;background:#fff;border-bottom:1px solid #e9edf4;color:#8791a5;padding:0 34px}.crumb{display:flex;align-items:center;gap:8px;font-size:12px}.crumb mat-icon{font-size:17px;width:17px;height:17px}.crumb b{color:#27334d}.spacer{flex:1}.avatar{width:34px;height:34px;border-radius:50%;background:#e9edff;color:#4d5fc4;display:grid;place-items:center;font-size:12px;font-weight:800}.mobile-menu{display:none}
    .content{max-width:1440px;margin:auto;padding:42px 42px 24px}.welcome-row{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:27px}.overline{font-size:10px;letter-spacing:1.7px;color:#7181d7;font-weight:800}.welcome-row h1{font:800 clamp(27px,3vw,35px) Manrope;margin:10px 0 6px}.period{color:#788aff}.welcome-row p{margin:0;color:#8490a5;font-size:13px}.add-btn{height:43px;border-radius:9px;padding:0 17px}
    .notice{background:#edf0ff;border:1px solid #dfe4ff;border-radius:12px;padding:15px 17px;display:flex;align-items:center;gap:13px;margin-bottom:22px;color:#5869c8}.notice>mat-icon{font-size:21px}.notice div{display:flex;flex-direction:column;gap:4px;flex:1}.notice b{font-size:12px;color:#394b9f}.notice span{font-size:11px;color:#6876b6}.notice button{color:#7d89c3}
    .add-panel{background:#fff;border:1px solid #e7ebf2;border-radius:12px;padding:18px 20px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}.add-panel b{font-size:13px}.add-panel p{font-size:11px;color:#8490a5;margin:5px 0 0}.add-controls{display:flex;align-items:center;gap:12px;min-width:min(100%,400px)}.add-controls mat-form-field{flex:1}.add-controls button{height:46px}.inline-error{color:#c62828;width:100%}
    .stats-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:17px;margin-bottom:20px}.stat-card{padding:20px;border-radius:13px!important;border:1px solid #e9edf4;box-shadow:0 3px 12px #26365b05!important}.stat-head{display:flex;justify-content:space-between;align-items:center;font-size:9px;letter-spacing:1px;font-weight:800;color:#8994a8}.stat-head mat-icon{font-size:18px;color:#8794d9}.stat-value{font:800 32px Manrope;color:#1b2944;margin:13px 0 4px}.stat-foot{font-size:10px;color:#9aa3b3}
    .section-grid{display:grid;grid-template-columns:1.25fr .85fr;gap:18px}.panel{border-radius:13px!important;border:1px solid #e9edf4;box-shadow:0 3px 12px #26365b05!important;min-height:300px}.panel-heading{display:flex;align-items:center;justify-content:space-between;padding:20px 21px 15px;border-bottom:1px solid #f0f2f6}.panel-heading h2{font:700 15px Manrope;margin:0 0 5px}.panel-heading p{font-size:10px;color:#98a1b1;margin:0}.panel-heading button{font-size:11px}.repo-row,.activity-row{display:flex;align-items:center;gap:12px;padding:15px 20px;border-bottom:1px solid #f1f3f7}.repo-symbol{width:34px;height:34px;border-radius:9px;background:#f0f2ff;color:#6879d5;display:grid;place-items:center}.repo-info,.activity-row div{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}.repo-info b,.activity-row b{font-size:11px;color:#33405b}.repo-info span,.activity-row span{font-size:10px;color:#9aa3b3}.connected{font-size:9px;color:#29966f;background:#e8f7f1;padding:5px 8px;border-radius:15px}.activity-dot{width:8px;height:8px;border-radius:50%;background:#8b9aff}.activity-row strong{font-size:11px;color:#5364be}
    .empty{display:flex;align-items:center;justify-content:center;flex-direction:column;padding:38px 22px;text-align:center;gap:9px}.empty.compact{padding-top:30px}.empty-icon{width:43px;height:43px;border-radius:13px;background:#f1f3ff;color:#8492df;display:grid;place-items:center;margin-bottom:3px}.empty b{font-size:12px}.empty span{font-size:10px;color:#98a1b1;max-width:250px;line-height:1.5}.empty button{margin-top:7px;font-size:11px}footer{text-align:center;padding:34px 0 8px;color:#a3acba;font-size:9px;letter-spacing:1.3px}footer span{padding:0 6px;color:#8795db}
    @media(max-width:1050px){.app-frame{grid-template-columns:205px 1fr}.content{padding:32px 24px}.section-grid{grid-template-columns:1fr}.sidebar{padding-inline:12px}}
    @media(max-width:700px){.app-frame{display:block}.sidebar{display:none}.topbar{padding:0 15px}.mobile-menu{display:inline-flex}.content{padding:26px 15px}.welcome-row{align-items:flex-start;flex-direction:column}.add-btn{width:100%}.stats-grid{grid-template-columns:1fr;gap:10px}.stat-card{padding:16px}.stat-value{margin:7px 0 2px}.notice{align-items:flex-start}.notice span{line-height:1.5}.add-controls{width:100%;min-width:0}.add-controls button{white-space:nowrap}.panel{min-height:250px}}
  `]
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(SupabaseService);
  private router = inject(Router);
  private github = inject(GithubService);
  private route = inject(ActivatedRoute);
  repositories: RepositoryItem[] = [];
  analyses: AnalysisItem[] = [];
  githubRepositories: GitHubRepository[] = [];
  selectedGithubRepoIds = new Set<number>();
  // AI PR Analysis
selectedAnalysisRepository = '';
pullRequests: GitHubPullRequest[] = [];
selectedPullNumber: number | null = null;

pullRequestsLoading = false;
aiAnalyzing = false;
analysisError = '';

latestAnalysis: PullRequestAnalysisResult | null = null;

// Generated Tests
generatedTests: GeneratedTestItem[] = [];

generatedTestsTotal = 0;

generatedTestsLoading = false;

generatedTestsError = '';

isGithubRepoSelected(id: number): boolean {
  return this.selectedGithubRepoIds.has(id);
}

toggleGithubRepository(id: number, checked: boolean): void {
  const selected = new Set(this.selectedGithubRepoIds);

  if (checked) {
    selected.add(id);
  } else {
    selected.delete(id);
  }

  this.selectedGithubRepoIds = selected;
}

  githubInstallations: GitHubInstallation[] = [];

  githubLoading = false;
  githubConnecting = false;
  githubError = '';
  githubMessage = '';
  userEmail = '';
  repoName = '';
  showAdd = false;
  saving = false;
  error = '';
  noticeVisible = true;
  get initials(): string { return (this.userEmail.split('@')[0] || 'TP').slice(0, 2).toUpperCase(); }

  ngOnInit(): void {
  void this.load();
  this.loadGeneratedTests();

  void this.auth.user().then(user => {
    this.userEmail = user?.email ?? '';
  });

  const githubStatus =
    this.route.snapshot.queryParamMap.get('github');

  if (githubStatus === 'connected') {
    this.githubMessage = 'GitHub connected successfully!';
  } else if (githubStatus === 'error') {
    this.githubError = 'GitHub connection failed. Please try again.';
  } else if (githubStatus === 'pending') {
    this.githubMessage = 'GitHub authorization is pending.';
  }

  if (githubStatus) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { github: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  this.loadGithubData();
}

connectGithub(): void {
  this.githubConnecting = true;
  this.githubError = '';

  this.github.connect().subscribe({
    next: response => {
      window.location.assign(response.url);
    },
    error: err => {
      this.githubConnecting = false;
      this.githubError =
        err?.error?.message ??
        'Unable to connect to GitHub.';
    }
  });
}

loadGithubData(): void {
  this.githubLoading = true;
  this.githubError = '';

  this.github.installations().subscribe({
    next: installations => {
      this.githubInstallations = installations;

      this.github.repositories().subscribe({
        next: repositories => {
          this.githubRepositories = repositories;
          this.githubLoading = false;
        },
        error: err => {
          this.githubError =
            err?.error?.message ??
            'Unable to load GitHub repositories.';
          this.githubLoading = false;
        }
      });
    },
    error: err => {
      this.githubError =
        err?.error?.message ??
        'Unable to load GitHub installations.';
      this.githubLoading = false;
    }
  });
}

  async load(): Promise<void> {
    this.api.repositories().subscribe({ next: data => this.repositories = data, error: err => console.error(err) });
    this.api.analyses().subscribe({ next: data => this.analyses = data, error: err => console.error(err) });
  }
  addRepository(): void {
    const value = this.repoName.trim();
    if (!value) return;
    this.saving = true; this.error = '';
    this.api.addRepository(value).subscribe({
      next: item => { this.repositories = [item, ...this.repositories]; this.repoName = ''; this.showAdd = false; this.saving = false; },
      error: err => { this.error = err?.error?.message ?? 'Could not save repository. Check your API and database setup.'; this.saving = false; }
    });
  }githubImporting = false;

importSelectedGithubRepositories(): void {
  const repositoryIds = Array.from(this.selectedGithubRepoIds);

  if (repositoryIds.length === 0) {
    this.githubMessage = 'Please select at least one repository.';
    return;
  }

  this.githubImporting = true;
  this.githubError = '';
  this.githubMessage = '';

  this.api.importGithubRepositories(repositoryIds).subscribe({
    next: response => {
      this.githubImporting = false;
      this.githubMessage = response.message;
      this.selectedGithubRepoIds.clear();

      // Refresh the existing workspace repository list.
      this.load();
    },
    error: error => {
      this.githubImporting = false;
      this.githubError =
        error.error?.message || 'Unable to import selected repositories.';
    }
  });
}


  async signOut(): Promise<void> { await this.auth.signOut(); await this.router.navigateByUrl('/login'); }

onAnalysisRepositoryChange(fullName: string): void {
  this.selectedAnalysisRepository = fullName;
  this.pullRequests = [];
  this.selectedPullNumber = null;
  this.latestAnalysis = null;
  this.analysisError = '';

  if (!fullName) {
    return;
  }

  this.pullRequestsLoading = true;

  this.github.pullRequests(fullName, 'open').subscribe({
    next: data => {
      this.pullRequests = data;
      this.pullRequestsLoading = false;
    },
    error: err => {
      this.analysisError =
        err?.error?.message ?? 'Unable to load pull requests.';

      this.pullRequestsLoading = false;
    }
  });
}

analyzeSelectedPullRequest(): void {
  if (
    !this.selectedAnalysisRepository ||
    !this.selectedPullNumber
  ) {
    this.analysisError = 'Please select a repository and pull request.';
    return;
  }

  this.aiAnalyzing = true;
  this.analysisError = '';
  this.latestAnalysis = null;

  this.api.analyzePullRequest(
    this.selectedAnalysisRepository,
    this.selectedPullNumber
  ).subscribe({
    next: result => {
      this.latestAnalysis = result;
      this.aiAnalyzing = false;

      // Refresh saved analysis history and dashboard statistics.
      void this.load();
    },
    error: err => {
      this.analysisError =
        err?.error?.message ?? 'AI analysis failed. Please try again.';

      this.aiAnalyzing = false;
    }
  });
}

loadGeneratedTests(): void {

  this.generatedTestsLoading = true;
  this.generatedTestsError = '';

  this.api.getGeneratedTests().subscribe({

    next: (response: GeneratedTestsResponse) => {

      this.generatedTests = response.tests ?? [];

      this.generatedTestsTotal = response.total ?? 0;

      this.generatedTestsLoading = false;

      console.log('Generated tests:', this.generatedTests);

    },

    error: err => {

      console.error('Generated tests API error:', err);

      this.generatedTestsError =
        err?.error?.message ??
        'Unable to load generated tests.';

      this.generatedTestsLoading = false;

    }

  });

}


downloadGeneratedTest(test: GeneratedTestItem): void {

  if (!test.test_code?.trim()) {
    console.error('Generated test code is empty.');
    return;
  }

  // Use the actual filename returned by the API.
  const filename =
    (test.test_filename || 'generated-test.spec.ts')
      .split(/[\\/]/)
      .pop()
      ?.replace(/[<>:"|?*\x00-\x1F]/g, '_')
    || 'generated-test.spec.ts';

  // Create a downloadable TypeScript file.
  const blob = new Blob(
    [test.test_code],
    { type: 'text/typescript;charset=utf-8' }
  );

  const downloadUrl = window.URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = downloadUrl;
  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  window.URL.revokeObjectURL(downloadUrl);

}

}

<<<<<<< HEAD
# TestPilot AI — Stage 1

Angular + NestJS + Supabase starter for the TestPilot AI SaaS.

## Included
- Angular standalone frontend with responsive dashboard
- Supabase Auth sign-in/sign-up
- Angular HTTP interceptor for bearer tokens
- NestJS API with health endpoint and protected repository/analysis endpoints
- Supabase SQL migration with tenant-scoped RLS policies
- Local environment examples

## Not included yet
GitHub App installation/webhooks, repository cloning, code parsing, AI analysis, Playwright test generation, Stripe billing, and production deployment. Those belong to later stages.

## Requirements
- Node.js 22 LTS (or a currently supported Node LTS)
- npm
- Git
- VS Code
- Supabase account
- GitHub account

## 1. Create the Supabase project
1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings → API**.
3. Copy the Project URL and anon/publishable key.
4. Keep the service-role key private; it is only used by the backend.
5. Open **SQL Editor**, paste `supabase/migrations/0001_initial_schema.sql`, and run it.

## 2. Configure environment files
Copy:
- `apps/frontend/.env.example` to `apps/frontend/.env.local` (Angular CLI does not automatically load this file; copy values into `src/environments/environment.ts` for local development).
- `apps/backend/.env.example` to `apps/backend/.env`.

Fill the Supabase URL, anon key and service-role key. Never put the service-role key in Angular.

## 3. Install dependencies
From the repository root:

```powershell
npm install
```

## 4. Start the backend
```powershell
npm run start:backend
```
API: http://localhost:3000/api  
Health: http://localhost:3000/api/health

## 5. Start the frontend
Open a second VS Code terminal:
```powershell
npm run start:frontend
```
Frontend: http://localhost:4200

Create a user through the sign-up screen. Supabase may require email confirmation depending on your Auth settings. For local testing, use a valid email and complete the confirmation link if enabled.

## 6. Create the GitHub repository
1. Create an empty repository named `testpilot-ai` on GitHub.
2. Do not initialize it with a README if you plan to push this folder as-is.
3. In this folder:
```powershell
git init
git add .
git commit -m "chore: initialize TestPilot AI Stage 1"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/testpilot-ai.git
git push -u origin main
```

## Windows notes
- Open this folder in VS Code.
- Recommended extensions: Angular Language Service, ESLint, Prettier, GitLens.
- If PowerShell blocks npm scripts, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` in PowerShell opened as your user, then reopen the terminal.
- Do not commit `.env` files. `.gitignore` excludes them.

## API
- `GET /api/health` — public health check
- `GET /api/me` — current authenticated user
- `GET /api/repositories` — list the current user's repositories
- `POST /api/repositories` — add a repository record
- `GET /api/analyses` — list recent analyses

The repository endpoint currently stores a repository record; it does not yet connect to GitHub or inspect source code.

## Stage 1 acceptance checklist
- [ ] Supabase project and migration created
- [ ] Sign-up/sign-in works
- [ ] Dashboard loads after authentication
- [ ] API health check returns `{ "status": "ok" }`
- [ ] Authenticated API requests work
- [ ] New repository metadata can be saved
- [ ] New GitHub repository created and code pushed
=======
# testpilot-ai
TestPilot AI – AI-powered Angular regression impact analysis and Playwright test generation for GitHub pull requests. Identify affected components, recommend relevant tests, and accelerate software quality assurance.

TestPilot AI aims to help development teams understand the impact of code changes in Angular applications, identify potentially affected components and services, and generate relevant Playwright regression tests
>>>>>>> origin/main

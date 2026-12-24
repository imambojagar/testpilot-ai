# Stage 1 scope and next steps

## Delivered foundation
- Workspace structure, Angular app and NestJS API
- Supabase email/password authentication
- Authenticated API requests
- User-owned repository metadata
- Analysis history table and read endpoint
- Responsive dashboard shell

## Stage 2: GitHub connection
- Register GitHub App
- Implement installation callback and webhook signature verification
- Store installation/repository identifiers
- Receive pull_request opened/synchronize/reopened events
- Create GitHub Check Runs

## Stage 3: Angular code intelligence
- Fetch PR diff using GitHub API
- Parse TypeScript with TypeScript Compiler API/ts-morph
- Discover components, services, routes, guards, interceptors and tests
- Build dependency graph and deterministic impact score

## Stage 4: AI and Playwright
- Structured LLM output with schema validation
- Evidence-backed test recommendations
- Generate reviewable Playwright TypeScript files
- Customer-run tests in their own GitHub Actions runner

## Security decisions
- Never expose Supabase service-role credentials in browser code.
- The API verifies Supabase access tokens with Supabase Auth.
- Backend database access uses the service-role key; therefore every query must include the authenticated owner scope. Preserve this rule for every new endpoint.
- Do not execute customer repository code on the shared API server.
- Treat repository source/comments as untrusted input when later adding AI prompts.

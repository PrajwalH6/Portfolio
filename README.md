# Personal Portfolio

A public developer portfolio and a private editor with email and password sign-in. The application stores content as JSON and uploaded media as Git files in its own private repository. Vercel serves prerendered pages, static assets, and a Node.js API.

```mermaid
flowchart LR
    Visitor --> CDN[Vercel static portfolio]
    Admin --> Editor[React admin dashboard]
    Editor --> API[Vercel Node.js API]
    API --> Credentials[Server-side administrator credentials]
    API --> Repo[Private GitHub repository]
    Repo --> CI[GitHub Actions validation]
    CI --> CDN
```

## Run locally

Use Node.js 22 LTS with npm. From this directory:

```sh
npm ci
npm run dev
```

Open the public and admin URLs printed by the dev server. For local admin sign-in, copy server/admin-credentials.example.json to server/admin-credentials.local.json if the local file does not exist, then set your email and password there. Development uses the Git-ignored .portfolio-local directory for content snapshots and media. It seeds from checked-in content on first use. Use the dashboard to save drafts and publish. The local public portfolio updates automatically. The hosted dashboard uses GitHub for content storage.

## Application

- Public profile, biography, skills, projects and detail pages, experience, education, certifications, achievements, coding profiles, résumé, and contact.
- Admin content forms, visibility and ordering, media management, saved-draft preview, selective publication, workflow status, and publication restoration.
- Server-validated email and password, signed sessions, origin and CSRF verification, and a separate GitHub repository credential.

```text
api/                  Vercel function entry point
server/               Sessions, request handling, GitHub service, mutations
src/                  React public site and lazy-loaded admin
shared/               Content schema, catalog, and media validation
content/              Private published content, drafts, and media
scripts/              Local server, public generation, and prerendering
tests/                Vitest and Playwright suites
.github/workflows/    CI and production deployment
docs/                 Setup, architecture, security, and verification
```

## Checks

```sh
npm run lint
npm run format:check
npm run validate
npm test
npm audit --audit-level=high
npm run build
npx playwright install chromium
npm run e2e
```

## Setup and operation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Admin guide](docs/ADMIN_GUIDE.md)
- [Security](docs/SECURITY.md)
- [GitHub and Vercel deployment](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
- [Local verification report](docs/TEST_REPORT.md)
- [Implementation checklist](docs/IMPLEMENTATION.md)

GitHub Actions owns production deployments. A draft-only commit stays private and skips deployment. Publishing creates a repository commit and queues CI. If validation or deployment fails, Vercel continues serving the previous deployment. Native Git deployment should remain disabled.

If sign-in fails, check the local credential file or hosted admin secrets and the exact `APP_URL`. If saves fail, verify the configured repository, branch, private-repository access, token permissions, and branch rules. A stale edit requires reloading repository state. If deployment fails, inspect the **Production** workflow and review the deployment guide.

## Stack

React, Vite, Tailwind CSS, React Router, Lucide, Zod, Vercel Functions, GitHub REST API, Vitest, React Testing Library, Playwright, ESLint, Prettier, and GitHub Actions.

# GitHub and Vercel setup

1. Create a **new private GitHub repository** for the contents of `personal-portfolio`. Use `main` as its default branch. Keep this project separate from the existing ERP repository.
2. Create an OAuth app under GitHub **Settings → Developer settings → OAuth Apps**. Use the portfolio origin as its homepage and `https://YOUR-HOST/api/auth/callback` as the callback. Use a separate OAuth app for local testing with `http://localhost:5173/api/auth/callback`.
3. Identify the administrator's numeric GitHub ID from their authenticated GitHub profile API response (`gh api user --jq .id`). Set that ID as the only authorized identity.
4. Create a fine-grained GitHub token limited to the portfolio repository. Grant **Contents: Read and write** and **Actions: Read**. Allow that identity to update the configured content branch without a pull request, while maintaining review rules appropriate to your repository. Keep Actions allowed on pushes by this credential. GitHub's automatic workflow token cannot be substituted for application-driven pushes.
5. Create a Vercel project with this folder as repository root, Vite framework, Node.js 22, npm, and `dist` output. Set production environment variables before the first deployment. If using Git import, prevent native production deployments and verify `git.deploymentEnabled: false`. A CLI-linked project is also supported.
6. Configure a GitHub environment called **production** and the three Vercel secrets below. Set the stable production origin as `APP_URL` and match the registered OAuth callback. Run **Production** manually from `main` for the initial deployment. Future eligible pushes run automatically.
7. Open `/admin/login`, sign in, save a test draft, confirm no production workflow ran for it, and publish only reviewed content. Verify the production workflow completes and the original URL reflects the publication.

| Variable                | Set in                    | Purpose                                          |
| ----------------------- | ------------------------- | ------------------------------------------------ |
| GITHUB_CLIENT_ID        | Vercel and local          | OAuth app client ID                              |
| GITHUB_CLIENT_SECRET    | Vercel and local          | OAuth app client secret                          |
| GITHUB_ADMIN_USER_ID    | Vercel and local          | Immutable numeric ID                             |
| GITHUB_REPOSITORY_OWNER | Vercel and local          | Private portfolio repository owner               |
| GITHUB_REPOSITORY_NAME  | Vercel and local          | Private portfolio repository name                |
| GITHUB_CONTENT_BRANCH   | Vercel and local          | Content branch, use main in production           |
| GITHUB_CONTENT_TOKEN    | Vercel and local          | Repository-scoped token for content and status   |
| SESSION_SECRET          | Vercel and local          | Random signing secret of at least 32 bytes       |
| APP_URL                 | Vercel and local          | Exact portfolio origin, localhost in development |
| VERCEL_TOKEN            | GitHub environment secret | Deploys to the Vercel account or team            |
| VERCEL_ORG_ID           | GitHub environment secret | Vercel account or team ID                        |
| VERCEL_PROJECT_ID       | GitHub environment secret | Vercel project ID                                |

Generate a session secret locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Keep it in the secret store. Never share it in chat or commit it. Vercel IDs are in project settings or the generated local Vercel link metadata.

To roll back immediately, use Vercel's production deployment rollback. To make a content rollback durable, restore a prior published version from the dashboard and let the workflow deploy it. Workflow concurrency serializes deployments and checks for newer deployable changes before a job deploys.

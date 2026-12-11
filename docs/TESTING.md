# Testing guide

Run the checks in the README on Node.js 22. Vitest validates schemas, safe URLs, file markers, session expiration, origin and CSRF checks, repository conflict responses, and draft and publish behavior with an isolated repository adapter. React Testing Library tests navigation and project rendering. Playwright uses temporary browser route fixtures for authenticated dashboard scenarios and makes a real unauthenticated request to the local Node handler. No fixture authentication is enabled in the deployed API.

Responsive viewports are 360×800, 390×844, 768×1024, 1024×768, 1440×900, and 1920×1080. The suite checks public and admin horizontal overflow and captures the 390 and 1440 layouts under `test-results/`.

Hosted verification requires the private repository, hosted administrator credentials, and Vercel project. Verify sign-in and sign-out, API rewrites, provider permissions, GitHub Actions execution, Vercel status and rollback, and live production content after setup. Run Lighthouse against the populated production URL. Review any browser-PDF preview differences against the final hosting configuration.

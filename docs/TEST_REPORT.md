# Local verification report

| Check                            | Result                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| Vitest and React Testing Library | 20 passed, 0 failed                                                                    |
| Playwright in Chrome             | 8 passed, 0 failed                                                                     |
| Dependency audit                 | 0 advisories reported after upgrading Vitest to 4.1.12                                 |
| ESLint and Prettier              | Passed                                                                                 |
| Content and media validation     | Passed with empty checked-in content and separate fixture-based isolation coverage     |
| Production build                 | Passed. Prerendered homepage, custom 404, admin shell, and referenced assets verified. |

Node.js 22.23.5 was used for application checks. Browser cases covered 360×800, 390×844, 768×1024, 1024×768, 1440×900, and 1920×1080. Both interfaces passed horizontal overflow checks at each size. The suite saved public and admin screenshots at 390 and 1440 pixels wide.

Auth coverage included OAuth state and PKCE against a mock identity provider, a signed-session flow, expired and changed cookies, unauthorized identity and CSRF checks, and an unauthenticated HTTP request against the local API. Integration tests covered draft creation, editing, selective publication, published removal, deployment status formatting, GitHub conflict handling, and a private-to-published media change set. The public generation test used independent fixture files to verify draft isolation and omission of hidden assets.

Live GitHub and Vercel operations require a new private repository, the OAuth app, credentials, and the Vercel project. Hosted OAuth, media storage, workflow execution, live promotion, provider rollback, and Lighthouse scores remain unverified. Browser authentication for the dashboard tests used intercepted responses. The tested initial content was empty by design.

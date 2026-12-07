# API

All responses from the API are private and non-cacheable. JSON mutation requests use `Content-Type: application/json`, the session's `X-CSRF-Token`, and the origin configured by `APP_URL`. Obtain the current `head` SHA before each write. Administrative reads and writes require a valid session.

| Method | Route                           | Input or result                                           |
| ------ | ------------------------------- | --------------------------------------------------------- |
| GET    | /api/auth/login                 | Redirect to GitHub                                        |
| GET    | /api/auth/callback              | Verify state, exchange code, start session                |
| GET    | /api/auth/session               | Current login and CSRF token, or null                     |
| POST   | /api/auth/logout                | Empty JSON object                                         |
| GET    | /api/admin/overview             | Draft and published documents, head, recent draft commits |
| GET    | /api/admin/content/:section     | Draft and published records, head                         |
| POST   | /api/admin/content/:section     | head and item                                             |
| PUT    | /api/admin/content/:section/:id | head and item                                             |
| DELETE | /api/admin/content/:section/:id | head, discards draft                                      |
| GET    | /api/admin/media                | Media inventory, usage, head                              |
| GET    | /api/admin/media/file?path=…    | Validated repository media                                |
| POST   | /api/admin/media/upload         | head, mime, base64, optional draft file to replace        |
| DELETE | /api/admin/media/file           | head and path                                             |
| POST   | /api/admin/publish              | head and items with section, id, and optional remove      |
| GET    | /api/admin/history              | Published version history                                 |
| POST   | /api/admin/restore              | head and version SHA                                      |
| GET    | /api/admin/deployments          | Recent GitHub Actions production runs                     |

Errors use `{ "error": "message" }`. Typical statuses are 400 for validation, 401 for a missing or expired session, 403 for failed origin or CSRF validation, 404 for a missing resource, 409 for head conflicts or in-use files, and 502/503 for upstream errors. Repository identity and branch come from server configuration.

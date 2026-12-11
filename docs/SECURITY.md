# Security

The login endpoint verifies the email and password against server-side credentials. Local credentials live in the Git-ignored server/admin-credentials.local.json file. Hosted credentials live in server-only environment variables. The one-hour signed session uses an HttpOnly, SameSite=Lax cookie and a Secure host-only cookie over production HTTPS. Logout clears the cookie. Changing the email, password, or signing secret invalidates existing sessions.

State changes require a session, exact origin match, and a per-session CSRF token. GitHub writes use a fixed repository, a fixed branch, strict path allowlists, and non-forced branch updates. Uploaded bytes are validated for supported MIME types, format markers, and a 3 MB limit. Uploaded files are not malware-scanned. Use trusted images and PDFs only.

Vercel is configured with CSP, frame protection, referrer and permissions policies, and MIME sniffing protection. Private routes and responses opt out of indexing. The browser can load public HTML and editor code, while administrative data and mutations require authorization. Public builds include only visible published records and referenced assets. Public media downloaded by others may persist outside the site.

The repository must remain private. Use a fine-grained token for this repository alone. Keep administrator and repository credentials in server-side secrets. Never upload sensitive documents. Configure platform rate limits for the login and admin API endpoints if your Vercel plan supports them. No in-memory limiter is treated as a distributed control.

Rotate secrets by creating replacement credentials, updating the corresponding GitHub or Vercel secrets, running a deployment, verifying login and draft actions, then revoking the old credentials.

# Security

GitHub OAuth uses a signed state cookie, a short-lived state, and S256 PKCE. The callback checks the authenticated account's numeric ID. The session is signed, HttpOnly, SameSite=Lax, expires after one hour, and uses a Secure host-only cookie on Vercel. Logout clears the browser cookie. Rotating the signing secret invalidates all current sessions. OAuth access tokens are used server-side for identity lookup and are neither stored nor returned.

State changes require a session, exact origin match, and a per-session CSRF token. GitHub writes use a fixed repository, a fixed branch, strict path allowlists, and non-forced branch updates. Uploaded bytes are validated for supported MIME types, format markers, and a 3 MB limit. Uploaded files are not malware-scanned. Use trusted images and PDFs only.

Vercel is configured with CSP, frame protection, referrer and permissions policies, and MIME sniffing protection. Private routes and responses opt out of indexing. The browser can load public HTML and editor code, while administrative data and mutations require authorization. Public builds include only visible published records and referenced assets. Public media downloaded by others may persist outside the site.

The repository must remain private. Use a fine-grained token for this repository alone. Keep OAuth and write credentials in separate secret variables. Never upload sensitive documents. Configure platform rate limits for OAuth and admin API endpoints if your Vercel plan supports them. No in-memory limiter is treated as a distributed control.

Rotate secrets by creating replacement credentials, updating the corresponding GitHub or Vercel secrets, running a deployment, verifying login and draft actions, then revoking the old credentials. Avoid rotating the app URL and OAuth callback independently.

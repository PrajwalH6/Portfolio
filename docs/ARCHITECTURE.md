# Architecture

Two JSON documents, one draft and one published, each group records by section. Media lives under separate draft and published directories and uses server-generated names. GitHub provides persistence and history. The write credential has access to one private repository and never enters the public bundle.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Serverless API
    participant G as GitHub OAuth
    B->>A: Start login
    A-->>B: Signed state cookie and S256 challenge redirect
    B->>G: Authorize identity
    G-->>B: Authorization code and state
    B->>A: Callback
    A->>G: Exchange code with verifier, then fetch user
    A-->>B: Signed session for configured numeric user ID
```

```mermaid
flowchart TD
    Edit[Edit content] --> Validate[Validate schema and file references]
    Validate --> Draft[Commit draft at expected branch SHA]
    Draft --> Preview[Preview through authenticated admin]
    Preview --> Selection[Select records to publish]
    Selection --> Plan[Validate published document and promote media]
    Plan --> Commit[Publish JSON, promoted media, and draft cleanup in one commit]
```

```mermaid
flowchart LR
    Commit[Deployable main commit] --> Checks[CI validates content, build, tests and audit]
    Checks --> Freshness[Check for newer deployable changes]
    Freshness --> Deploy[Build and deploy prebuilt output to Vercel]
    Deploy --> Live[Production URL]
```

Build generation validates both JSON documents, copies only assets referenced by visible public records, and writes the public projection. This projection drops administrative metadata and opt-in contact details. The home and project routes are rendered as HTML with matching client hydration. The editor loads in a separate lazy chunk and obtains its content from session-protected API endpoints.

Media creation and JSON publication use Git Data blobs, trees, commits, and a non-forced branch update. Concurrent writes are handled against an expected head and GitHub rejects divergent updates. Immutable media paths keep historical published references recoverable. A history restore is a new commit.

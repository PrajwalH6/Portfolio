# Architecture

Two JSON documents, one draft and one published, each group records by section. Media lives under separate draft and published directories and uses server-generated names. The storage interface uses GitHub for hosted persistence and history. With npm run dev, the storage interface uses local JSON snapshots and media files under the private .portfolio-local directory. Each local publication becomes visible after a single atomic revision update. The write credential has access to one private repository and never enters the public bundle.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Serverless API
    participant C as Server-side credentials
    B->>A: Submit email and password
    A->>C: Verify credentials
    A-->>B: Set signed HttpOnly session cookie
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

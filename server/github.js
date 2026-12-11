import { config, HttpError } from "./http.js";
import { mediaPath } from "../shared/catalog.js";
import { allowedPath } from "./storage.js";
export { allowedPath, draft, published } from "./storage.js";
export class Repository {
  constructor(request = fetch) {
    this.request = request;
    const missing =
      "Configure the GitHub repository and content token to load, save, or publish portfolio content.";
    this.branch = config("GITHUB_CONTENT_BRANCH", missing);
    this.token = config("GITHUB_CONTENT_TOKEN", missing);
    this.repo =
      "/repos/" +
      encodeURIComponent(config("GITHUB_REPOSITORY_OWNER", missing)) +
      "/" +
      encodeURIComponent(config("GITHUB_REPOSITORY_NAME", missing));
  }
  async api(path, method = "GET", data) {
    let response;
    try {
      response = await this.request(
        "https://api.github.com" + this.repo + path,
        {
          method,
          headers: {
            Authorization: "Bearer " + this.token,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
          },
          body: data === undefined ? undefined : JSON.stringify(data),
          signal: AbortSignal.timeout(10000),
        },
      );
    } catch {
      throw new HttpError(503, "GitHub could not be reached. Retry shortly.");
    }
    if (response.status === 409 || response.status === 422)
      throw new HttpError(
        409,
        "The repository changed. Reload before retrying.",
      );
    if (
      response.status === 429 ||
      (response.status === 403 &&
        response.headers.get("x-ratelimit-remaining") === "0")
    )
      throw new HttpError(
        503,
        "GitHub is rate limiting requests. Retry shortly.",
      );
    if (!response.ok)
      throw new HttpError(
        response.status === 404 ? 404 : 502,
        response.status === 404
          ? "Repository content was not found"
          : "GitHub rejected the repository request",
      );
    return response.json();
  }
  async head() {
    return (await this.api("/git/ref/heads/" + encodeURIComponent(this.branch)))
      .object.sha;
  }
  async file(path, ref) {
    if (!allowedPath(path)) throw new HttpError(400, "Invalid content path");
    const file = await this.api(
      "/contents/" + path + "?ref=" + encodeURIComponent(ref),
    );
    if (file.type !== "file")
      throw new HttpError(409, "Expected a repository file");
    if (file.encoding === "base64") return Buffer.from(file.content, "base64");
    const blob = await this.api("/git/blobs/" + file.sha);
    return Buffer.from(blob.content, "base64");
  }
  async document(path, ref) {
    try {
      return JSON.parse(await this.file(path, ref));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(502, "Stored JSON could not be read");
    }
  }
  async commit(expected, changes, message) {
    if ((await this.head()) !== expected)
      throw new HttpError(
        409,
        "The repository changed. Reload before retrying.",
      );
    const parent = await this.api("/git/commits/" + expected);
    const tree = await this.api("/git/trees", "POST", {
      base_tree: parent.tree.sha,
      tree: Object.entries(changes).map(([path, sha]) => {
        if (!allowedPath(path))
          throw new HttpError(400, "Invalid content path");
        return { path, mode: "100644", type: "blob", sha };
      }),
    });
    const commit = await this.api("/git/commits", "POST", {
      message,
      tree: tree.sha,
      parents: [expected],
    });
    await this.api(
      "/git/refs/heads/" + encodeURIComponent(this.branch),
      "PATCH",
      { sha: commit.sha, force: false },
    );
    return commit.sha;
  }
  async blob(bytes) {
    return (
      await this.api("/git/blobs", "POST", {
        content: bytes.toString("base64"),
        encoding: "base64",
      })
    ).sha;
  }
  async jsonBlob(document) {
    return this.blob(Buffer.from(JSON.stringify(document, null, 2) + "\n"));
  }
  async history(path) {
    return (
      await this.api(
        "/commits?sha=" +
          encodeURIComponent(this.branch) +
          "&path=" +
          encodeURIComponent(path) +
          "&per_page=25",
      )
    ).map((entry) => ({
      sha: entry.sha,
      message: entry.commit.message,
      date: entry.commit.committer?.date,
    }));
  }
  async deployments() {
    const result = await this.api(
      "/actions/workflows/deploy.yml/runs?per_page=15",
    );
    return result.workflow_runs.map((run) => ({
      id: run.id,
      status: run.status,
      conclusion: run.conclusion,
      url: run.html_url,
      sha: run.head_sha,
      date: run.created_at,
    }));
  }
  async media(ref) {
    const commit = await this.api("/git/commits/" + ref);
    const tree = await this.api(
      "/git/trees/" + commit.tree.sha + "?recursive=1",
    );
    if (tree.truncated)
      throw new HttpError(502, "Repository file list exceeded GitHub limits");
    return tree.tree
      .filter((entry) => entry.type === "blob" && mediaPath.test(entry.path))
      .map(({ path, size }) => ({ path, size }));
  }
}

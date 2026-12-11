import { mediaPath } from "../shared/catalog.js";

export const draft = "content/drafts/portfolio.json";
export const published = "content/published/portfolio.json";
export const allowedPath = (path) =>
  [draft, published].includes(path) || mediaPath.test(path);

/**
 * Content storage contract
 *
 * head() returns a revision ID. document(path, revision), file(path, revision),
 * and media(revision) read an immutable snapshot. blob(bytes) and
 * jsonBlob(document) prepare values for commit(expected, changes, message),
 * which atomically applies all path changes or rejects a stale revision.
 * A null change deletes a path. history(path) lists changes to that path,
 * and deployments() reports production deployment status for this storage.
 */

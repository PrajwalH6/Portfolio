import { createHash } from "node:crypto";
import { mediaPath, mediaTypes } from "../shared/catalog.js";
import { validateBytes } from "../shared/media.js";
import { publicPortfolio } from "../shared/schema.js";
import { HttpError } from "./http.js";
import { published } from "./storage.js";

export async function localPublic(req, res, pathname, storage) {
  if (!["GET", "HEAD"].includes(req.method))
    throw new HttpError(405, "Unsupported method");

  const head = await storage.head();
  const media = new Map();
  const content = publicPortfolio(
    await storage.document(published, head),
    (path) => {
      const url = "/" + path.slice("content/".length);
      media.set(url, path);
      return url;
    },
  );

  res.setHeader("Cache-Control", "no-cache");
  if (pathname === "/api/local-portfolio") {
    const body = JSON.stringify(content);
    const tag = '"' + createHash("sha256").update(body).digest("hex") + '"';
    res.setHeader("ETag", tag);
    if (req.headers["if-none-match"] === tag) {
      res.statusCode = 304;
      return res.end();
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(req.method === "HEAD" ? undefined : body);
  }

  const path = media.get(pathname);
  if (!path || !mediaPath.test(path))
    throw new HttpError(404, "Public media not found");
  const bytes = await storage.file(path, head);
  const mime = mediaTypes[path.split(".").pop()];
  validateBytes(bytes, mime);
  res.setHeader("Content-Type", mime);
  res.setHeader("Content-Length", bytes.length);
  return res.end(req.method === "HEAD" ? undefined : bytes);
}

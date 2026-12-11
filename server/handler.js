import { ZodError } from "zod";
import { auth, authorize } from "./auth.js";
import { content } from "./content.js";
import { Repository } from "./github.js";
import { HttpError, json } from "./http.js";
export function createHandler(
  repository = () => new Repository(),
  servePublic,
) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("X-Frame-Options", "DENY");
    try {
      const url = new URL(req.url, "http://localhost");
      if (
        servePublic &&
        (url.pathname === "/api/local-portfolio" ||
          url.pathname.startsWith("/media/"))
      )
        return await servePublic(req, res, url.pathname, repository());
      const parts = (
        url.pathname === "/api/portfolio"
          ? url.searchParams.get("__route") || ""
          : url.pathname.replace(/^\/api\//, "")
      )
        .split("/")
        .filter(Boolean);
      if (parts[0] === "auth" && parts.length === 2)
        return await auth(req, res, parts[1]);
      if (parts[0] === "admin") {
        authorize(req);
        return await content(req, res, url, parts.slice(1), repository());
      }
      throw new HttpError(404, "API endpoint not found");
    } catch (error) {
      if (error instanceof ZodError)
        return json(
          res,
          {
            error: error.issues
              .map((issue) => issue.path.join(".") + ": " + issue.message)
              .join("; "),
          },
          400,
        );
      if (error instanceof HttpError)
        return json(res, { error: error.message }, error.status);
      if (
        error.message?.startsWith("File does") ||
        error.message?.startsWith("Files must")
      )
        return json(res, { error: error.message }, 400);
      console.error("Portfolio request failed", { type: error.name });
      return json(res, { error: "Unexpected server error" }, 500);
    }
  };
}
export default createHandler();

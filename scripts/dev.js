import { execFileSync } from "node:child_process";
import { createServer } from "vite";
import { existsSync } from "node:fs";
import { createServer as http } from "node:http";
const isolated = process.argv.includes("--isolated");
if (!isolated && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!isolated && existsSync(".env")) process.loadEnvFile(".env");
process.env.APP_URL ??= "http://localhost:5173";
execFileSync(process.execPath, ["scripts/generate.js"], { stdio: "inherit" });
const { default: handler } = await import("../server/handler.js");
const vite = await createServer({
  server: { middlewareMode: true, ws: isolated ? false : undefined },
  appType: "spa",
});
const local = new URL(process.env.APP_URL);
const port = Number(process.env.PORT || local.port || 5173);
http((req, res) =>
  req.url.startsWith("/api/") ? handler(req, res) : vite.middlewares(req, res),
).listen(port, isolated ? local.hostname : "localhost", () =>
  console.log("Portfolio listening on port " + port),
);

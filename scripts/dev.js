import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as http } from "node:http";
import { performance } from "node:perf_hooks";

const start = performance.now();
const isolated = process.argv.includes("--isolated");
let vite;
let server;
let temporaryStorage;

async function listen(port, host) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
}

try {
  if (!isolated) {
    for (const file of [".env.local", ".env"])
      if (existsSync(file)) process.loadEnvFile(file);
  }
  const configured = new URL(process.env.APP_URL || "http://localhost:5173");
  const host = isolated ? configured.hostname : "localhost";
  if (!["localhost", "127.0.0.1"].includes(host))
    throw new Error("The development server requires a loopback hostname.");
  const requestedPort = Number(process.env.PORT || configured.port || 5173);
  if (
    !Number.isInteger(requestedPort) ||
    requestedPort < 1 ||
    requestedPort > 65535
  )
    throw new Error("PORT must be a number between 1 and 65535.");
  process.env.SESSION_SECRET ||= randomBytes(32).toString("base64url");

  if (isolated && !process.env.PORTFOLIO_LOCAL_DIR)
    temporaryStorage = await mkdtemp(join(tmpdir(), "portfolio-local-test-"));

  let handler;
  server = http(async (req, res) => {
    if (!req.url.startsWith("/api/") && !req.url.startsWith("/media/"))
      return vite.middlewares(req, res);
    try {
      handler ||= Promise.all([
        import("../server/handler.js"),
        import("../server/local-storage.js"),
        import("../server/local-public.js"),
      ]).then(([{ createHandler }, { LocalStorage }, { localPublic }]) => {
        const storage = new LocalStorage(
          isolated
            ? process.env.PORTFOLIO_LOCAL_DIR || temporaryStorage
            : ".portfolio-local",
        );
        return createHandler(() => storage, localPublic);
      });
      await (
        await handler
      )(req, res);
    } catch {
      handler = undefined;
      res.writeHead(500, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ error: "The local API could not start." }));
    }
  });

  const [{ createServer }, { default: options }] = await Promise.all([
    import("vite"),
    import("../vite.config.js"),
  ]);
  vite = await createServer({
    ...options,
    configFile: false,
    publicDir: "public",
    resolve: { alias: { "#portfolio-content": "/src/local-content.js" } },
    server: {
      ...options.server,
      middlewareMode: true,
      ws: !isolated,
      hmr: { server },
      watch: {
        ignored: [
          "**/playwright-report/**",
          "**/test-results/**",
          "**/docs/**",
          "**/.portfolio-local/**",
        ],
      },
    },
    appType: "spa",
  });

  if (temporaryStorage) {
    const cleanUp = async () => {
      server.close();
      await vite.close();
      await rm(temporaryStorage, { recursive: true, force: true });
      process.exit(0);
    };
    process.once("SIGINT", cleanUp);
    process.once("SIGTERM", cleanUp);
  }

  let port = requestedPort;
  for (;;) {
    try {
      await listen(port, host);
      break;
    } catch (error) {
      if (
        error.code !== "EADDRINUSE" ||
        isolated ||
        port === 65535 ||
        port >= requestedPort + 9
      )
        throw error;
      port++;
    }
  }
  const origin = "http://" + host + ":" + server.address().port;
  process.env.APP_URL = origin;
  if (port !== requestedPort)
    console.log("Port " + requestedPort + " is in use. Using " + port + ".");
  const border = "=".repeat(52);
  console.log(
    [
      border,
      "       PERSONAL PORTFOLIO - DEVELOPMENT SERVER",
      border,
      "",
      "  Status:       Running",
      "  Environment:  Development",
      "",
      "  Public Portfolio",
      "  " + origin + "/",
      "",
      "  Admin Portal",
      "  " + origin + "/admin/login",
      "",
      "  Startup Time: " +
        ((performance.now() - start) / 1000).toFixed(2) +
        " s",
      "",
      "  Press Ctrl+C to stop the server.",
      border,
    ].join("\n"),
  );
} catch (error) {
  console.error(
    "Portfolio development server could not start: " + error.message,
  );
  if (server?.listening) server.close();
  await vite?.close();
  if (temporaryStorage)
    await rm(temporaryStorage, { recursive: true, force: true });
  process.exitCode = 1;
}

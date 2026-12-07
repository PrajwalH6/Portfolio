import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Writable } from "node:stream";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { randomUUID } from "node:crypto";
import { publicPortfolio, portfolioSchema, safeUrl } from "../shared/schema.js";
import { validateBytes } from "../shared/media.js";
import { authorize, seal, unseal } from "../server/auth.js";
import { allowedPath, published, Repository } from "../server/github.js";
import { planPublication } from "../server/content.js";
import { createHandler } from "../server/handler.js";
const head = "a".repeat(40);
const admin = {
  kind: "session",
  id: "123",
  login: "qa-user",
  csrf: "test-csrf",
};
const row = (details) => ({
  id: randomUUID(),
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-01-01T00:00:00.000Z",
  order: 0,
  status: "draft",
  visible: true,
  ...details,
});
const path = "content/media/drafts/" + randomUUID() + ".pdf";
const pdf = Buffer.from("%PDF-1.4\n%%EOF\n");
beforeEach(() => {
  for (const [name, value] of Object.entries({
    SESSION_SECRET: "test-only-non-production-secret-111110000",
    GITHUB_ADMIN_USER_ID: "123",
    APP_URL: "http://localhost:5173",
    GITHUB_REPOSITORY_OWNER: "test",
    GITHUB_REPOSITORY_NAME: "portfolio",
    GITHUB_CONTENT_BRANCH: "main",
    GITHUB_CONTENT_TOKEN: "test-only",
  }))
    vi.stubEnv(name, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("content boundaries", () => {
  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "https://user:password@example.org",
    "//example.org",
    "https://example.org/ x",
  ])("rejects unsafe URL %s", (value) =>
    expect(safeUrl.safeParse(value).success).toBe(false),
  );
  it("accepts a conventional HTTPS URL", () =>
    expect(safeUrl.safeParse("https://example.org/project").success).toBe(
      true,
    ));
  it("rejects duplicate slugs and traversal", () => {
    const project = row({ title: "Example", slug: "example" });
    expect(
      portfolioSchema.safeParse({
        projects: [project, { ...project, id: randomUUID() }],
      }).success,
    ).toBe(false);
    expect(allowedPath("content/media/drafts/../../package.json")).toBe(false);
    expect(allowedPath(".github/workflows/deploy.yml")).toBe(false);
    expect(allowedPath(path)).toBe(true);
  });
  it("omits invisible content and private profile fields", () => {
    const output = publicPortfolio({
      profile: [
        row({ name: "Test", location: "Private", status: "published" }),
      ],
      settings: [row({ phone: "Private", status: "published" })],
      achievements: [
        row({ title: "Hidden", visible: false, status: "published" }),
      ],
    });
    expect(output.profile[0]).not.toHaveProperty("location");
    expect(output.settings[0]).not.toHaveProperty("phone");
    expect(output.achievements).toEqual([]);
    expect(() =>
      publicPortfolio({ resume: [row({ file: path, status: "published" })] }),
    ).toThrow();
  });
  it("rejects mismatched and oversized files", () => {
    expect(validateBytes(pdf, "application/pdf")).toBe("pdf");
    expect(() => validateBytes(pdf, "image/png")).toThrow();
    expect(() =>
      validateBytes(Buffer.alloc(3_000_001), "application/pdf"),
    ).toThrow();
  });
});
describe("admin security", () => {
  it("verifies OAuth state and PKCE before authorizing the numeric account", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "test-client");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "test-secret");
    const send = async (url, cookie) => {
      const headers = new Map();
      const response = {
        setHeader: (key, value) => headers.set(key, value),
        getHeader: (key) => headers.get(key),
        end() {},
      };
      await createHandler()(
        { url, method: "GET", headers: { cookie } },
        response,
      );
      return headers;
    };
    const login = await send("/api/auth/login");
    const flow = login.get("Set-Cookie")[0].split(";")[0];
    const query = new URL(login.get("Location")).searchParams;
    expect(query.get("code_challenge_method")).toBe("S256");
    const oauth = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "fixture" })),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 123, login: "qa-user" })),
      );
    vi.stubGlobal("fetch", oauth);
    const invalid = await send(
      "/api/auth/callback?code=fixture&state=invalid",
      flow,
    );
    expect(invalid.get("Location")).toBe("/admin/login?error=oauth");
    expect(oauth).not.toHaveBeenCalled();
    const valid = await send(
      "/api/auth/callback?code=fixture&state=" + query.get("state"),
      flow,
    );
    expect(valid.get("Location")).toBe("/admin/dashboard");
    expect(valid.get("Set-Cookie")[1]).toContain("HttpOnly");
    expect(JSON.parse(oauth.mock.calls[0][1].body).code_verifier).toBeTruthy();
  });
  it("rejects expired and modified signatures", () => {
    expect(unseal(seal(admin, -1))).toBeNull();
    const value = seal(admin, 60);
    expect(
      unseal(value.slice(0, -1) + (value.endsWith("a") ? "b" : "a")),
    ).toBeNull();
    expect(unseal(value).id).toBe("123");
  });
  it("requires immutable identity, matching origin and CSRF for writes", () => {
    const headers = {
      cookie: "portfolio_session=" + seal(admin, 60),
      origin: "https://other.example",
      "x-csrf-token": admin.csrf,
    };
    expect(() => authorize({ method: "POST", headers })).toThrow(
      "verification failed",
    );
    expect(() =>
      authorize({
        method: "POST",
        headers: { ...headers, origin: "http://localhost:5173" },
      }),
    ).not.toThrow();
    expect(() =>
      authorize({
        method: "GET",
        headers: {
          cookie: "portfolio_session=" + seal({ ...admin, id: "999" }, 60),
        },
      }),
    ).toThrow("authorized GitHub account");
  });
});
it("generates an isolated public bundle without draft or hidden media", () => {
  const directory = mkdtempSync(join(tmpdir(), "portfolio-build-"));
  const publishedFile = path.replace("/drafts/", "/published/");
  const hiddenFile = publishedFile.replace(
    /[^/]+\.pdf$/,
    randomUUID() + ".pdf",
  );
  const relative = (file) => join(directory, file);
  try {
    for (const dir of [
      "content/published",
      "content/drafts",
      "content/media/published",
      "content/media/drafts",
      "public",
    ])
      mkdirSync(relative(dir), { recursive: true });
    writeFileSync(relative("public/favicon.svg"), "<svg/>");
    writeFileSync(relative(path), pdf);
    writeFileSync(relative(publishedFile), pdf);
    writeFileSync(relative(hiddenFile), pdf);
    writeFileSync(
      relative("content/drafts/portfolio.json"),
      JSON.stringify({
        projects: [row({ title: "Draft-only title", slug: "draft-only" })],
        resume: [row({ file: path })],
      }),
    );
    writeFileSync(
      relative("content/published/portfolio.json"),
      JSON.stringify({
        resume: [row({ file: publishedFile, status: "published" })],
        certifications: [
          row({
            title: "Hidden certificate",
            file: hiddenFile,
            status: "published",
            visible: false,
          }),
        ],
      }),
    );
    execFileSync(process.execPath, [resolve("scripts/generate.js")], {
      cwd: directory,
    });
    const bundle = readFileSync(relative(".generated/portfolio.json"), "utf8");
    expect(bundle).not.toContain("Draft-only title");
    expect(bundle).not.toContain("Hidden certificate");
    expect(
      existsSync(
        relative(".generated/public/" + publishedFile.replace("content/", "")),
      ),
    ).toBe(true);
    expect(
      existsSync(
        relative(".generated/public/" + hiddenFile.replace("content/", "")),
      ),
    ).toBe(false);
    expect(existsSync(relative(".generated/public/media/drafts"))).toBe(false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
describe("repository integration", () => {
  it("does not write against a stale repository head", async () => {
    const transport = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ object: { sha: "b".repeat(40) } })),
      );
    const repo = new Repository(transport);
    await expect(
      repo.commit(head, { [published]: "blob" }, "content: publish"),
    ).rejects.toMatchObject({ status: 409 });
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("maps GitHub rate limit and ref conflict responses", async () => {
    const transport = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 403,
          headers: { "x-ratelimit-remaining": "0" },
        }),
      )
      .mockResolvedValueOnce(new Response("{}", { status: 422 }));
    const repo = new Repository(transport);
    await expect(repo.head()).rejects.toMatchObject({ status: 503 });
    await expect(repo.head()).rejects.toMatchObject({ status: 409 });
  });
  it("promotes a reference and JSON in one publication change set", async () => {
    const resume = row({ file: path });
    const repo = {
      file: vi.fn().mockResolvedValue(pdf),
      blob: vi.fn().mockResolvedValue("media-blob"),
      jsonBlob: vi.fn().mockResolvedValue("json-blob"),
    };
    const changes = await planPublication(
      repo,
      head,
      { resume: [resume] },
      {},
      [{ section: "resume", id: resume.id }],
    );
    expect(changes[published]).toBe("json-blob");
    expect(changes[path.replace("/drafts/", "/published/")]).toBe("media-blob");
    expect(repo.jsonBlob.mock.calls[0][0].resume[0].status).toBe("published");
  });
  it("serves the real HTTP handler with isolated GitHub state", async () => {
    let docs = {};
    const created = [];
    const repo = {
      head: async () => head,
      document: async (path) => structuredClone(docs[path] || {}),
      jsonBlob: async (data) => structuredClone(data),
      commit: async (_head, changes) => {
        docs = { ...docs, ...changes };
        created.push(changes);
        return head;
      },
      api: async () => ({
        workflow_runs: [
          {
            id: 1,
            status: "completed",
            conclusion: "success",
            html_url: "https://github.com/example",
            head_sha: head,
            created_at: "2025-01-01",
          },
        ],
      }),
    };
    const handle = createHandler(() => repo);
    const headers = {
      "content-type": "application/json",
      cookie: "portfolio_session=" + seal(admin, 60),
      origin: "http://localhost:5173",
      "x-csrf-token": admin.csrf,
    };
    const route = "/api/admin/content/projects";
    async function send(url, method, data, authorized = true) {
      const responseHeaders = new Map();
      let output = "";
      const response = new Writable({
        write(chunk, _encoding, done) {
          output += chunk;
          done();
        },
      });
      response.setHeader = (name, value) => responseHeaders.set(name, value);
      response.getHeader = (name) => responseHeaders.get(name);
      await handle(
        { url, method, headers: authorized ? headers : {}, body: data },
        response,
      );
      return {
        status: response.statusCode,
        json: async () => JSON.parse(output),
      };
    }
    expect((await send(route, "GET", undefined, false)).status).toBe(401);
    expect(
      (
        await send(route, "POST", {
          head,
          item: { title: "Example", slug: "example", visible: true, order: 0 },
        })
      ).status,
    ).toBe(201);
    let loaded = await (await send(route, "GET")).json();
    expect(loaded.published).toEqual([]);
    const id = loaded.drafts[0].id;
    expect(
      (
        await send(route + "/" + id, "PUT", {
          head,
          item: { title: "Updated", slug: "example", visible: true, order: 0 },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await send("/api/admin/publish", "POST", {
          head,
          items: [{ section: "projects", id }],
        })
      ).status,
    ).toBe(200);
    loaded = await (await send(route, "GET")).json();
    expect(loaded.published[0].title).toBe("Updated");
    expect(loaded.drafts).toEqual([]);
    expect(
      (
        await send("/api/admin/publish", "POST", {
          head,
          items: [{ section: "projects", id, remove: true }],
        })
      ).status,
    ).toBe(200);
    expect((await (await send(route, "GET")).json()).published).toEqual([]);
    expect(
      (await (await send("/api/admin/deployments", "GET")).json()).runs[0]
        .conclusion,
    ).toBe("success");
    expect(created).toHaveLength(4);
  });
});

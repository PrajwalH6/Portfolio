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
import { LocalStorage } from "../server/local-storage.js";
import { localPublic } from "../server/local-public.js";
import { draft } from "../server/storage.js";
import { createHandler } from "../server/handler.js";
const head = "a".repeat(40);
const admin = {
  kind: "session",
  login: "admin@example.test",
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
    ADMIN_EMAIL: admin.login,
    ADMIN_PASSWORD: "fixture-password",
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
  it("signs in and out without GitHub or a repository connection", async () => {
    vi.stubEnv("GITHUB_CONTENT_TOKEN", undefined);
    vi.stubEnv("NODE_ENV", "production");
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    const handle = createHandler();
    const send = async (url, method, input, headers) => {
      const responseHeaders = new Map();
      let body;
      const response = {
        setHeader: (key, value) => responseHeaders.set(key, value),
        end(value) {
          body = JSON.parse(value);
        },
      };
      await handle(
        {
          url,
          method,
          body: input,
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:5173",
            ...headers,
          },
        },
        response,
      );
      return { status: response.statusCode, headers: responseHeaders, body };
    };
    const route = "/api/auth/login";
    const login = { email: admin.login, password: "fixture-password" };
    const invalid = await send(route, "POST", { ...login, password: "wrong" });
    expect(invalid.status).toBe(401);
    expect(invalid.headers.has("Set-Cookie")).toBe(false);
    expect(
      (await send(route, "POST", login, { origin: "https://example.org" }))
        .status,
    ).toBe(403);
    const valid = await send(route, "POST", login);
    expect(valid.status).toBe(200);
    const [setCookie] = valid.headers.get("Set-Cookie");
    expect(setCookie).toMatch(
      /^__Host-portfolio_session=.+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=3600; Secure$/,
    );
    const cookie = setCookie.split(";")[0];
    const authHeaders = { cookie, "x-csrf-token": valid.body.user.csrf };
    const session = await send(
      "/api/auth/session",
      "GET",
      undefined,
      authHeaders,
    );
    expect(session.body.user.login).toBe(admin.login);
    expect(
      (await send("/api/admin/overview", "GET", undefined, authHeaders)).body
        .error,
    ).toMatch(/Configure the GitHub repository/);
    expect((await send("/api/admin/overview", "GET")).status).toBe(401);
    const logout = await send("/api/auth/logout", "POST", {}, authHeaders);
    expect(logout.headers.get("Set-Cookie")[0]).toContain("Max-Age=0");
    expect(logout.status).toBe(200);
    vi.stubEnv("ADMIN_PASSWORD", "changed-credential");
    expect(
      (await send("/api/auth/session", "GET", undefined, authHeaders)).body
        .user,
    ).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });
  it("rejects expired and modified signatures", () => {
    expect(unseal(seal(admin, -1))).toBeNull();
    const value = seal(admin, 60);
    expect(
      unseal(value.slice(0, -1) + (value.endsWith("a") ? "b" : "a")),
    ).toBeNull();
    expect(unseal(value).login).toBe(admin.login);
  });
  it("requires a signed session, matching origin and CSRF for writes", () => {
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
          cookie:
            "portfolio_session=" + seal({ ...admin, kind: "invalid" }, 60),
        },
      }),
    ).toThrow("Sign in to manage this portfolio");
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
      existsSync(relative(".generated/public/skill-logos/react.svg")),
    ).toBe(true);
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
      deployments: Repository.prototype.deployments,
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

describe("local portfolio storage", () => {
  let folder, seed, store;
  function handler() {
    const handle = createHandler(() => store, localPublic);
    return async (url, method = "GET", input, authorized = true) => {
      const headers = new Map();
      let data;
      const response = {
        statusCode: 200,
        setHeader: (key, value) => headers.set(key, value),
        end: (value) => {
          data = value;
        },
      };
      await handle(
        {
          url,
          method,
          body: input,
          headers: authorized
            ? {
                cookie: "portfolio_session=" + seal(admin, 60),
                origin: "http://localhost:5173",
                "x-csrf-token": admin.csrf,
                "content-type": "application/json",
              }
            : {},
        },
        response,
      );
      return {
        status: response.statusCode,
        headers,
        data,
        json: () => JSON.parse(data),
      };
    };
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "portfolio-storage-"));
    seed = join(folder, "seed");
    for (const kind of ["drafts", "published"]) {
      const path = join(seed, "content", kind);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, "portfolio.json"), "{}");
    }
    store = new LocalStorage(join(folder, "state"), seed);
    vi.stubEnv("GITHUB_CONTENT_TOKEN", undefined);
    vi.stubEnv("GITHUB_REPOSITORY_OWNER", undefined);
  });

  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it("saves, edits, discards, publishes and removes records across every module", async () => {
    const send = handler();
    const publicView = "/api/local-portfolio";
    const api = "/api/admin/";
    let current = (await send(api + "overview")).json().head;
    const request = async (route, method, input, expected = 200) => {
      const result = await send(api + route, method, {
        head: current,
        ...input,
      });
      expect(result.status, result.data).toBe(expected);
      const data = result.json();
      current = data.head;
      return data;
    };
    const upload = (bytes, mime) =>
      request(
        "media/upload",
        "POST",
        { base64: bytes.toString("base64"), mime },
        201,
      );
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/X2sAAAAASUVORK5CYII=",
      "base64",
    );
    const { path: image } = await upload(png, "image/png");
    const { path: certificate } = await upload(pdf, "application/pdf");
    const { path: resume } = await upload(
      Buffer.from("%PDF-1.4\nResume\n%%EOF\n"),
      "application/pdf",
    );
    const fixtures = {
      profile: { name: "Local admin", photo: image, location: "Private" },
      about: { biography: "Local biography" },
      projects: { title: "Local project", slug: "local-project", cover: image },
      skills: { name: "Local skill" },
      experience: { company: "Local employer", logo: image },
      education: { institution: "Local university" },
      "coding-profiles": {
        platform: "Local coding profile",
        url: "https://example.com/coding",
      },
      "social-links": {
        platform: "Local social profile",
        url: "https://example.com/social",
      },
      certifications: { title: "Local certificate", file: certificate },
      achievements: {
        title: "Local achievement",
        image,
        document: certificate,
      },
      resume: { file: resume },
      settings: { siteTitle: "Local portfolio" },
    };
    const selected = [];
    for (const [section, fields] of Object.entries(fixtures)) {
      const route = "content/" + section;
      const item = { ...fields, order: 0, visible: true };
      await request(route, "POST", { item }, 201);
      const [{ id }] = (await send(api + route)).json().drafts;
      await request(route + "/" + id, "PUT", { item: { ...item, order: 2 } });
      expect((await send(api + route)).json().drafts[0].order).toBe(
        section === "skills" ? 0 : 2,
      );
      await request(route + "/" + id, "DELETE", {});
      expect((await send(api + route)).json().drafts).toEqual([]);
      await request(route, "POST", { item }, 201);
      selected.push({
        section,
        id: (await send(api + route)).json().drafts[0].id,
      });
    }
    expect(
      (await send(publicView, "GET", undefined, false)).json().projects,
    ).toEqual([]);
    expect(
      (
        await send(
          "/" + image.slice("content/".length),
          "GET",
          undefined,
          false,
        )
      ).status,
    ).toBe(404);
    expect((await send(api + "overview", "GET", undefined, false)).status).toBe(
      401,
    );
    expect((await send(api + "media/file?path=../../.env")).status).toBe(400);
    expect(
      (await send(api + "media/file?path=" + image, "GET", undefined, false))
        .status,
    ).toBe(401);
    expect(
      (
        await send(api + "media/upload", "POST", {
          head: current,
          mime: "image/png",
          base64: pdf.toString("base64"),
        })
      ).status,
    ).toBe(400);

    await request("publish", "POST", { items: selected });
    const version = current;
    const publicData = (await send(publicView, "GET", undefined, false)).json();
    for (const section of Object.keys(fixtures))
      expect(publicData[section]).toHaveLength(1);
    expect(publicData.profile[0]).not.toHaveProperty("location");
    expect(
      (await send(publicData.profile[0].photo, "GET", undefined, false)).data,
    ).toEqual(png);
    expect(
      (await send(publicData.certifications[0].file, "GET", undefined, false))
        .data,
    ).toEqual(pdf);
    expect(
      (
        await send(publicData.resume[0].file, "GET", undefined, false)
      ).headers.get("Content-Type"),
    ).toBe("application/pdf");

    store = new LocalStorage(join(folder, "state"), seed);
    expect((await send(publicView, "GET", undefined, false)).json()).toEqual(
      publicData,
    );
    await request("publish", "POST", {
      items: selected.map((entry) => ({ ...entry, remove: true })),
    });
    expect(
      (await send(publicView, "GET", undefined, false)).json().profile,
    ).toEqual([]);
    expect(
      (await send(publicData.profile[0].photo, "GET", undefined, false)).status,
    ).toBe(404);
    await request("restore", "POST", { version });
    expect((await send(publicView, "GET", undefined, false)).json()).toEqual(
      publicData,
    );
    expect((await send(api + "deployments")).json().runs).toEqual([]);
  });

  it("validates bulk skills atomically and publishes reordered skill drafts", async () => {
    const send = handler();
    const api = "/api/admin/";
    const load = async () => (await send(api + "content/skills")).json();
    const initial = await load();
    const add = await send(api + "skills/bulk", "POST", {
      head: initial.head,
      names: ["React", "Node.js", "Custom system design"],
      category: "Engineering",
      proficiency: "Advanced",
    });
    expect(add.status).toBe(201);
    const saved = await load();
    expect(saved.drafts.map(({ order }) => order)).toEqual([0, 1, 2]);
    expect(
      saved.drafts.every(
        ({ category, proficiency }) =>
          category === "Engineering" && proficiency === "Advanced",
      ),
    ).toBe(true);
    const duplicate = await send(api + "skills/bulk", "POST", {
      head: saved.head,
      names: ["Another custom skill", " reactJS "],
    });
    expect(duplicate.status).toBe(409);
    expect(await load()).toEqual(saved);
    const invalid = await send(api + "skills/bulk", "POST", {
      head: saved.head,
      names: ["Another custom skill"],
      proficiency: "Expert",
    });
    expect(invalid.status).toBe(400);
    const items = saved.drafts.map(({ id }) => ({ id, section: "skills" }));
    expect(
      (await send(api + "publish", "POST", { head: saved.head, items })).status,
    ).toBe(200);
    const live = await load();
    expect(
      (
        await send(api + "content/skills", "POST", {
          head: live.head,
          item: { name: "nOdE JS", order: 100, visible: true },
        })
      ).status,
    ).toBe(409);
    const ids = items.map(({ id }) => id).reverse();
    expect(
      (await send(api + "skills/reorder", "POST", { head: saved.head, ids }))
        .status,
    ).toBe(409);
    expect(
      (
        await send(api + "skills/reorder", "POST", {
          head: live.head,
          ids: [ids[0], ids[0], ids[2]],
        })
      ).status,
    ).toBe(400);
    const reordered = await send(api + "skills/reorder", "POST", {
      head: live.head,
      ids,
    });
    expect(reordered.status).toBe(200);
    const publicSkills = async () =>
      (await send("/api/local-portfolio"))
        .json()
        .skills.map(({ name }) => name);
    expect(await publicSkills()).toEqual([
      "React",
      "Node.js",
      "Custom system design",
    ]);
    expect(
      (
        await send(api + "publish", "POST", {
          head: reordered.json().head,
          items: reordered
            .json()
            .changed.map((id) => ({ id, section: "skills" })),
        })
      ).status,
    ).toBe(200);
    expect(await publicSkills()).toEqual([
      "Custom system design",
      "Node.js",
      "React",
    ]);
  });

  it("commits exactly one concurrent update across two storage instances", async () => {
    const other = new LocalStorage(join(folder, "state"), seed);
    const [head, otherHead] = await Promise.all([store.head(), other.head()]);
    expect(otherHead).toBe(head);
    const document = await store.jsonBlob({
      skills: [row({ name: "Atomic skill" })],
    });
    const results = await Promise.allSettled([
      store.commit(head, { [draft]: document }, "First write"),
      other.commit(head, { [draft]: document }, "Competing write"),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.find((result) => result.status === "rejected").reason.status,
    ).toBe(409);
    expect(await store.document(draft, await store.head())).toMatchObject({
      skills: [{ name: "Atomic skill" }],
    });
  });
});

it("preserves structured project design cards, icons and lifecycle without relaxing validation", () => {
  const project = row({
    title: "Rental",
    slug: "rental",
    status: "published",
    featureCards: [
      {
        title: "Availability",
        description: "Check overlaps",
        icon: "calendar-days",
      },
    ],
    metrics: [{ label: "Entities", value: "4", icon: "database" }],
    designPatterns: [{ title: "Observer", description: "Booking events" }],
    designPrinciples: [
      { title: "Controller", description: "Delegate requests" },
    ],
    workflow: ["Choose a vehicle", "Confirm booking"],
    lifecycle: ["INITIATED", "CONFIRMED", "ACTIVE", "COMPLETED"],
    lifecycleCancellation: "CANCELLED",
  });
  const publicProject = publicPortfolio({ projects: [project] }).projects[0];
  expect(publicProject).toMatchObject({
    featureCards: project.featureCards,
    metrics: project.metrics,
    designPatterns: project.designPatterns,
    designPrinciples: project.designPrinciples,
    workflow: project.workflow,
    lifecycle: project.lifecycle,
    lifecycleCancellation: project.lifecycleCancellation,
  });
  expect(
    portfolioSchema.safeParse({
      projects: [{ ...project, arbitraryField: true }],
    }).success,
  ).toBe(false);
  expect(
    portfolioSchema.safeParse({
      projects: [
        {
          ...project,
          featureCards: [
            { ...project.featureCards[0], icon: "arbitrary-icon" },
          ],
        },
      ],
    }).success,
  ).toBe(false);
});

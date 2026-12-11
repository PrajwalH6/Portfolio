import { createHash, randomBytes } from "node:crypto";
import {
  link,
  lstat,
  mkdir,
  open,
  readFile,
  readdir,
  unlink,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  mediaPath,
  mediaTypes,
  references,
  sections,
} from "../shared/catalog.js";
import { validateBytes } from "../shared/media.js";
import { portfolioSchema, validatePublished } from "../shared/schema.js";
import { HttpError } from "./http.js";
import { allowedPath, draft, published } from "./storage.js";

const revisionId = () => randomBytes(20).toString("hex");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const mime = (path) => mediaTypes[path.split(".").pop()];

async function regularFile(path) {
  const stat = await lstat(path);
  if (!stat.isFile() || stat.isSymbolicLink())
    throw new HttpError(400, "Invalid storage file");
  return readFile(path);
}

async function directory(path, create = false) {
  if (create) await mkdir(path, { recursive: true });
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink())
    throw new HttpError(400, "Invalid storage directory");
}

// Link a flushed temporary file into place without replacing an existing name.
async function createFile(path, bytes) {
  const temporary = join(dirname(path), revisionId() + ".tmp");
  const file = await open(temporary, "wx", 0o600);
  try {
    try {
      await file.writeFile(bytes);
      await file.sync();
    } finally {
      await file.close();
    }
    try {
      await link(temporary, path);
      return true;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      return false;
    }
  } finally {
    await unlink(temporary);
  }
}

export class LocalStorage {
  constructor(root, seed = process.cwd()) {
    this.root = resolve(root);
    this.seed = resolve(seed);
  }

  async initialize() {
    await directory(this.root, true);
    for (const folder of ["objects", "revisions", "next"])
      await directory(join(this.root, folder), true);
    const base = join(this.root, "base.json");
    try {
      return JSON.parse(await regularFile(base)).sha;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    const changes = {};
    await directory(join(this.seed, "content"));
    for (const path of [draft, published]) {
      await directory(dirname(join(this.seed, path)));
      const json = JSON.parse(await regularFile(join(this.seed, path)));
      changes[path] = await this.jsonBlob(
        path === published
          ? validatePublished(json)
          : portfolioSchema.parse(json),
      );
    }
    const mediaRoot = join(this.seed, "content", "media");
    for (const folder of ["drafts", "published"]) {
      const media = join(mediaRoot, folder);
      try {
        await directory(mediaRoot);
        await directory(media);
      } catch (error) {
        if (error.code === "ENOENT") continue;
        throw error;
      }
      for (const name of await readdir(media)) {
        const path = "content/media/" + folder + "/" + name;
        if (mediaPath.test(path))
          changes[path] = await regularFile(join(media, name));
      }
    }
    const initial = await this.snapshot(
      null,
      {},
      changes,
      "Initial local content",
    );
    await createFile(base, Buffer.from(JSON.stringify({ sha: initial.sha })));
    return JSON.parse(await regularFile(base)).sha;
  }

  async revision(sha) {
    if (!/^[a-f0-9]{40}$/.test(sha))
      throw new HttpError(400, "Invalid content revision");
    return JSON.parse(
      await regularFile(join(this.root, "revisions", sha + ".json")),
    );
  }

  async head() {
    this.ready ||= this.initialize();
    let sha = this.current || (await this.ready);
    for (;;) {
      try {
        sha = JSON.parse(
          await regularFile(join(this.root, "next", sha + ".json")),
        ).sha;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        this.current = sha;
        return sha;
      }
    }
  }

  async file(path, ref) {
    if (!allowedPath(path)) throw new HttpError(400, "Invalid content path");
    const file = (await this.revision(ref)).files[path];
    if (!file) throw new HttpError(404, "Local content file was not found");
    if (!/^[a-f0-9]{64}$/.test(file.hash))
      throw new HttpError(400, "Invalid stored content reference");
    return regularFile(
      join(
        this.root,
        "objects",
        file.hash + (mediaPath.test(path) ? "" : ".json"),
      ),
    );
  }

  async document(path, ref) {
    return JSON.parse(await this.file(path, ref));
  }

  async blob(bytes) {
    return bytes;
  }

  async jsonBlob(document) {
    return Buffer.from(JSON.stringify(document, null, 2) + "\n");
  }

  async snapshot(parent, previous, changes, message) {
    const files = { ...previous };
    for (const [path, bytes] of Object.entries(changes)) {
      if (!allowedPath(path)) throw new HttpError(400, "Invalid content path");
      if (bytes === null) {
        delete files[path];
        continue;
      }
      const media = mediaPath.test(path);
      if (media) validateBytes(bytes, mime(path));
      const key = hash(bytes);
      await createFile(
        join(this.root, "objects", key + (media ? "" : ".json")),
        bytes,
      );
      files[path] = { hash: key, size: bytes.length };
    }
    for (const path of [draft, published]) {
      const file = files[path];
      if (!file) throw new HttpError(400, "A content document is missing");
      const json = JSON.parse(
        await regularFile(join(this.root, "objects", file.hash + ".json")),
      );
      const rows =
        path === published
          ? validatePublished(json)
          : portfolioSchema.parse(json);
      for (const section of sections)
        for (const row of rows[section] || [])
          for (const media of references(section, row))
            if (!files[media])
              throw new HttpError(400, "A referenced media file is missing");
    }
    const revision = {
      sha: revisionId(),
      parent,
      files,
      message,
      date: new Date().toISOString(),
    };
    await createFile(
      join(this.root, "revisions", revision.sha + ".json"),
      Buffer.from(JSON.stringify(revision)),
    );
    return revision;
  }

  async commit(expected, changes, message) {
    const conflict = () =>
      new HttpError(409, "The repository changed. Reload before retrying.");
    if ((await this.head()) !== expected) throw conflict();
    const previous = await this.revision(expected);
    const next = await this.snapshot(
      expected,
      previous.files,
      changes,
      message,
    );
    if (
      !(await createFile(
        join(this.root, "next", expected + ".json"),
        Buffer.from(JSON.stringify({ sha: next.sha })),
      ))
    )
      throw conflict();
    return next.sha;
  }

  async media(ref) {
    const { files } = await this.revision(ref);
    return Object.entries(files)
      .filter(([path]) => mediaPath.test(path))
      .map(([path, { size }]) => ({ path, size }));
  }

  async history(path) {
    const entries = [];
    let current = await this.revision(await this.head());
    while (entries.length < 25) {
      const parent = current.parent
        ? await this.revision(current.parent)
        : null;
      if (current.files[path]?.hash !== parent?.files[path]?.hash) {
        const { sha, message, date } = current;
        entries.push({ sha, message, date });
      }
      if (!parent) break;
      current = parent;
    }
    return entries;
  }

  async deployments() {
    return [];
  }
}

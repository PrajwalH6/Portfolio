import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  sections,
  references,
  mediaPath,
  mediaTypes,
} from "../shared/catalog.js";
import {
  portfolioSchema,
  recordSchemas,
  validatePublished,
} from "../shared/schema.js";
import { validateBytes } from "../shared/media.js";
import { draft, published } from "./storage.js";
import { body, HttpError, json } from "./http.js";
import {
  assignSkillOrder,
  checkSkillName,
  checkSkillProficiency,
  orderedSkills,
  skillMutation,
} from "./skills.js";
const sha = z.string().regex(/^[a-f0-9]{40}$/);
const location = z.string().regex(mediaPath);
const selection = z.strictObject({
  section: z.enum(sections),
  id: z.uuid(),
  remove: z.boolean().optional(),
});
const read = async (repo, path, ref) =>
  portfolioSchema.parse(await repo.document(path, ref));
const mime = (path) => mediaTypes[path.split(".").pop()];
const used = (document, path) =>
  sections.flatMap((section) =>
    (document[section] || [])
      .filter((row) => references(section, row).includes(path))
      .map((row) => ({ section, id: row.id })),
  );
export async function planPublication(repo, head, drafts, live, selected) {
  const originalSkills = live.skills || [];
  const changes = {};
  for (const { section, id, remove } of selected) {
    const row = drafts[section]?.find((item) => item.id === id);
    const rows = live[section] || [];
    if (remove && row)
      throw new HttpError(
        409,
        "Discard the active draft before removing the published record",
      );
    if (remove ? !rows.some((item) => item.id === id) : !row)
      throw new HttpError(404, "Selected record no longer exists");
    live[section] = rows.filter((item) => item.id !== id);
    if (remove) continue;
    const next = { ...row, status: "published" };
    const refs = [...new Set(references(section, next))];
    const promotion = new Map();
    for (const path of refs) {
      const bytes = await repo.file(path, head);
      validateBytes(bytes, mime(path));
      if (path.includes("/drafts/")) {
        const target = path.replace("/drafts/", "/published/");
        if (!(target in changes)) changes[target] = await repo.blob(bytes);
        promotion.set(path, target);
      }
    }
    for (const [key, value] of Object.entries(next)) {
      if (promotion.has(value)) next[key] = promotion.get(value);
      if (Array.isArray(value))
        next[key] = value.map((entry) => promotion.get(entry) || entry);
    }
    live[section].push(next);
  }
  for (const { section, id, remove } of selected) {
    if (section !== "skills" || remove) continue;
    const row = live.skills.find((item) => item.id === id);
    checkSkillName(
      row,
      originalSkills.find((item) => item.id === id),
      live.skills,
    );
  }
  changes[published] = await repo.jsonBlob(validatePublished(live));
  return changes;
}
export async function content(req, res, url, parts, repo) {
  const [route, section, id] = parts;
  const method = req.method;
  if (route === "skills" && ["bulk", "reorder"].includes(section) && !id)
    return skillMutation(req, res, section, repo);
  if (route === "content" && sections.includes(section)) {
    const head = await repo.head();
    const [drafts, live] = await Promise.all([
      read(repo, draft, head),
      read(repo, published, head),
    ]);
    if (method === "GET" && !id)
      return json(res, {
        head,
        drafts: drafts[section] || [],
        published: live[section] || [],
      });
    if (!["POST", "PUT", "DELETE"].includes(method))
      throw new HttpError(405, "Unsupported method");
    const input = z
      .strictObject({
        head: sha,
        item: z.record(z.string(), z.unknown()).optional(),
      })
      .parse(await body(req));
    if (input.head !== head)
      throw new HttpError(
        409,
        "The repository changed. Reload before retrying.",
      );
    const rows = drafts[section] || [];
    if ((method === "POST" && id) || (method !== "POST" && !id))
      throw new HttpError(400, "Invalid record route");
    const existing =
      rows.find((row) => row.id === id) ||
      live[section]?.find((row) => row.id === id);
    if (method !== "POST" && !existing)
      throw new HttpError(404, "Record was not found");
    if (method === "DELETE") {
      drafts[section] = rows.filter((row) => row.id !== id);
    } else {
      const now = new Date().toISOString();
      const skill = section === "skills";
      if (skill && !existing && orderedSkills(drafts, live).length >= 150)
        throw new HttpError(400, "The portfolio supports up to 150 skills.");
      const row = recordSchemas[section].parse({
        ...input.item,
        ...(skill && {
          order: existing?.order ?? assignSkillOrder(drafts, live, 1, now),
        }),
        id: existing?.id || randomUUID(),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        status: "draft",
      });
      if (skill) {
        checkSkillName(row, existing, [...rows, ...(live.skills || [])]);
        checkSkillProficiency(row, existing);
      }
      for (const path of new Set(references(section, row)))
        await repo.file(path, head);
      drafts[section] = [
        ...(drafts[section] || []).filter((item) => item.id !== row.id),
        row,
      ];
    }
    const next = await repo.commit(
      head,
      { [draft]: await repo.jsonBlob(portfolioSchema.parse(drafts)) },
      "content: " +
        (method === "DELETE" ? "remove draft " : "save draft ") +
        section,
    );
    return json(res, { head: next }, method === "POST" ? 201 : 200);
  }
  if (route === "overview" && method === "GET") {
    const head = await repo.head();
    const [drafts, live, history] = await Promise.all([
      read(repo, draft, head),
      read(repo, published, head),
      repo.history(draft),
    ]);
    return json(res, { head, drafts, published: live, history });
  }
  if (route === "publish" && method === "POST") {
    const input = z
      .strictObject({
        head: sha,
        items: z
          .array(selection)
          .min(1)
          .max(150)
          .refine(
            (items) =>
              items.length <= 75 ||
              items.every(({ section }) => section === "skills"),
            "Select at most 75 records when publishing multiple sections",
          ),
      })
      .parse(await body(req));
    if ((await repo.head()) !== input.head)
      throw new HttpError(
        409,
        "The repository changed. Reload before retrying.",
      );
    const [drafts, live] = await Promise.all([
      read(repo, draft, input.head),
      read(repo, published, input.head),
    ]);
    const changes = await planPublication(
      repo,
      input.head,
      drafts,
      live,
      input.items,
    );
    for (const { section, id } of input.items)
      drafts[section] = (drafts[section] || []).filter((row) => row.id !== id);
    changes[draft] = await repo.jsonBlob(drafts);
    const head = await repo.commit(
      input.head,
      changes,
      "content: publish portfolio changes",
    );
    return json(res, { head, state: "publication committed" });
  }
  if (route === "history" && method === "GET")
    return json(res, { versions: await repo.history(published) });
  if (route === "restore" && method === "POST") {
    const input = z
      .strictObject({ head: sha, version: sha })
      .parse(await body(req));
    if (
      !(await repo.history(published)).some(
        (entry) => entry.sha === input.version,
      )
    )
      throw new HttpError(404, "Published version was not found");
    const previous = validatePublished(
      await read(repo, published, input.version),
    );
    const current = validatePublished(await read(repo, published, input.head));
    const changes = { [published]: await repo.jsonBlob(previous) };
    const existing = new Set(
      sections.flatMap((key) =>
        (current[key] || []).flatMap((row) => references(key, row)),
      ),
    );
    for (const path of new Set(
      sections.flatMap((key) =>
        (previous[key] || []).flatMap((row) => references(key, row)),
      ),
    )) {
      if (existing.has(path)) continue;
      const bytes = await repo.file(path, input.version);
      validateBytes(bytes, mime(path));
      changes[path] = await repo.blob(bytes);
    }
    return json(res, {
      head: await repo.commit(
        input.head,
        changes,
        "content: restore published portfolio",
      ),
    });
  }
  if (route === "deployments" && method === "GET") {
    return json(res, { runs: await repo.deployments() });
  }
  if (route === "media") {
    if (method === "GET" && section === "file") {
      const path = location.parse(url.searchParams.get("path"));
      const bytes = await repo.file(path, await repo.head());
      validateBytes(bytes, mime(path));
      res.setHeader("Content-Type", mime(path));
      if (path.endsWith(".pdf"))
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="portfolio-document.pdf"',
        );
      return res.end(bytes);
    }
    const head = await repo.head();
    if (method === "GET" && !section) {
      const [files, drafts, live] = await Promise.all([
        repo.media(head),
        read(repo, draft, head),
        read(repo, published, head),
      ]);
      return json(res, {
        head,
        files: files.map((file) => ({
          ...file,
          usage: [...used(drafts, file.path), ...used(live, file.path)],
        })),
      });
    }
    if (method === "POST" && section === "upload") {
      const input = z
        .strictObject({
          head: sha,
          mime: z.string(),
          base64: z.string().min(4).max(4_000_000),
          replace: location.optional(),
        })
        .parse(await body(req));
      if (input.head !== head)
        throw new HttpError(
          409,
          "The repository changed. Reload before retrying.",
        );
      const bytes = Buffer.from(input.base64, "base64");
      if (bytes.toString("base64") !== input.base64)
        throw new HttpError(400, "Invalid file encoding");
      const ext = validateBytes(bytes, input.mime);
      const path = "content/media/drafts/" + randomUUID() + "." + ext;
      const changes = { [path]: await repo.blob(bytes) };
      if (input.replace) {
        if (!input.replace.includes("/drafts/"))
          throw new HttpError(
            400,
            "Replace published media by assigning a new draft upload",
          );
        if (!input.replace.endsWith("." + ext))
          throw new HttpError(
            400,
            "Choose the same file format for direct replacement",
          );
        await repo.file(input.replace, head);
        const drafts = await read(repo, draft, head);
        for (const key of sections)
          for (const row of drafts[key] || []) {
            if (!references(key, row).includes(input.replace)) continue;
            row.updatedAt = new Date().toISOString();
            for (const [field, value] of Object.entries(row)) {
              if (value === input.replace) row[field] = path;
              if (Array.isArray(value))
                row[field] = value.map((entry) =>
                  entry === input.replace ? path : entry,
                );
            }
          }
        changes[input.replace] = null;
        changes[draft] = await repo.jsonBlob(portfolioSchema.parse(drafts));
      }
      return json(
        res,
        {
          path,
          head: await repo.commit(head, changes, "content: upload draft media"),
        },
        201,
      );
    }
    if (method === "DELETE" && section === "file") {
      const input = z
        .strictObject({ head: sha, path: location })
        .parse(await body(req));
      if (input.head !== head)
        throw new HttpError(
          409,
          "The repository changed. Reload before retrying.",
        );
      const [drafts, live] = await Promise.all([
        read(repo, draft, head),
        read(repo, published, head),
      ]);
      if (used(drafts, input.path).length || used(live, input.path).length)
        throw new HttpError(
          409,
          "Remove existing content references before deleting this file",
        );
      await repo.file(input.path, head);
      return json(res, {
        head: await repo.commit(
          head,
          { [input.path]: null },
          "content: remove " +
            (input.path.includes("/published/") ? "published" : "draft") +
            " media",
        ),
      });
    }
  }
  throw new HttpError(404, "Admin endpoint not found");
}

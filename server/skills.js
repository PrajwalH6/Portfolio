import { randomUUID } from "node:crypto";
import { z } from "zod";
import { portfolioSchema, recordSchemas } from "../shared/schema.js";
import { skillKey, skillProficiencies } from "../shared/skills.js";
import { body, HttpError, json } from "./http.js";
import { draft, published } from "./storage.js";

const stale = () =>
  new HttpError(409, "The repository changed. Reload before retrying.");

export function checkSkillName(row, existing, records) {
  const key = skillKey(row.name);
  if (existing && skillKey(existing.name) === key) return;
  if (
    records.some((other) => other.id !== row.id && skillKey(other.name) === key)
  )
    throw new HttpError(409, "A skill named " + row.name + " already exists.");
}

export function checkSkillProficiency(row, existing) {
  if (
    row.proficiency &&
    row.proficiency !== existing?.proficiency &&
    !skillProficiencies.includes(row.proficiency)
  )
    throw new HttpError(400, "Select a supported proficiency.");
}

export function orderedSkills(drafts, live) {
  return [
    ...new Map(
      [...(live.skills || []), ...(drafts.skills || [])].map((row) => [
        row.id,
        row,
      ]),
    ).values(),
  ].sort((a, b) => a.order - b.order);
}

export function assignSkillOrder(drafts, live, count, now) {
  const records = orderedSkills(drafts, live);
  const next = records.length ? records.at(-1).order + 1 : 0;
  if (next + count <= 10_000) return next;
  saveSkillOrder(drafts, records, now);
  return records.length;
}

function saveSkillOrder(drafts, records, now) {
  const changed = records.flatMap((row, order) =>
    order === row.order
      ? []
      : [{ ...row, order, status: "draft", updatedAt: now }],
  );
  const rows = new Map((drafts.skills || []).map((row) => [row.id, row]));
  for (const row of changed) rows.set(row.id, row);
  drafts.skills = [...rows.values()];
  return changed.map(({ id }) => id);
}

const revision = z.string().regex(/^[a-f0-9]{40}$/);
const bulk = z.strictObject({
  head: revision,
  names: z.array(z.string().trim().min(1).max(180)).min(1).max(150),
  category: z.string().trim().max(180).optional(),
  proficiency: z.enum(skillProficiencies).optional(),
});
const reorder = z.strictObject({
  head: revision,
  ids: z.array(z.uuid()).max(150),
});

export async function skillMutation(req, res, route, repo) {
  if (req.method !== "POST") throw new HttpError(405, "Unsupported method");
  const input = (route === "bulk" ? bulk : reorder).parse(await body(req));
  if ((await repo.head()) !== input.head) throw stale();
  const [drafts, live] = await Promise.all(
    [draft, published].map(async (path) =>
      portfolioSchema.parse(await repo.document(path, input.head)),
    ),
  );
  const now = new Date().toISOString();
  const records = orderedSkills(drafts, live);
  let changed;
  if (route === "bulk") {
    if (records.length + input.names.length > 150)
      throw new HttpError(400, "The portfolio supports up to 150 skills.");
    const taken = [...(drafts.skills || []), ...(live.skills || [])];
    const first = assignSkillOrder(drafts, live, input.names.length, now);
    const additions = input.names.map((name, index) => {
      const row = recordSchemas.skills.parse({
        id: randomUUID(),
        name,
        category: input.category,
        proficiency: input.proficiency,
        order: first + index,
        visible: true,
        status: "draft",
        createdAt: now,
        updatedAt: now,
      });
      checkSkillName(row, null, taken);
      taken.push(row);
      return row;
    });
    drafts.skills = [...(drafts.skills || []), ...additions];
    changed = additions.map(({ id }) => id);
  } else {
    const byId = new Map(records.map((row) => [row.id, row]));
    if (
      input.ids.length !== records.length ||
      new Set(input.ids).size !== records.length ||
      input.ids.some((id) => !byId.has(id))
    )
      throw new HttpError(400, "Supply each current skill exactly once.");
    changed = saveSkillOrder(
      drafts,
      input.ids.map((id) => byId.get(id)),
      now,
    );
    if (!changed.length) return json(res, { head: input.head, changed });
  }
  const head = await repo.commit(
    input.head,
    { [draft]: await repo.jsonBlob(portfolioSchema.parse(drafts)) },
    route === "bulk"
      ? "content: add skill drafts"
      : "content: reorder skill drafts",
  );
  return json(res, { head, changed }, route === "bulk" ? 201 : 200);
}

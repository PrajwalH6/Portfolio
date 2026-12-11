import { z } from "zod";
import {
  sections,
  specs,
  singleton,
  mediaPath,
  references,
  projectIcons,
} from "./catalog.js";
export const safeUrl = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        ["https:", "http:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        /^https?:\/\//i.test(value) &&
        !/\s|\\/.test(value)
      );
    } catch {
      return false;
    }
  }, "Enter an HTTP or HTTPS URL");
const short = z.string().trim().max(180);
const text = z.string().trim().max(6000);
const media = z.string().regex(mediaPath);
const dataTypes = {
  string: short,
  text,
  url: safeUrl,
  email: z.email().max(254),
  date: z.iso.date(),
  bool: z.boolean(),
  list: z.array(short.min(1)).max(40),
  media,
  mediaList: z.array(media).max(20),
  details: z
    .array(
      z.strictObject({
        title: short.min(1),
        description: text.min(1),
        icon: z.enum(projectIcons).optional(),
      }),
    )
    .max(40),
  metrics: z
    .array(
      z.strictObject({
        label: short.min(1),
        value: short.min(1),
        unit: short.optional(),
        description: text.optional(),
        icon: z.enum(projectIcons).optional(),
        order: z.number().int().min(0).max(9999).optional(),
      }),
    )
    .max(20),
  results: z
    .array(
      z.strictObject({
        label: short.min(1),
        model: short.optional(),
        value: z.number(),
        highlight: z.boolean().optional(),
      }),
    )
    .max(40),
  chart: z.enum(["bar", "line", "table"]),
};
const required = {
  profile: "name",
  skills: "name",
  projects: "title",
  experience: "company",
  education: "institution",
  certifications: "title",
  achievements: "title",
  "coding-profiles": "platform",
  "social-links": "platform",
  resume: "file",
};
export const recordSchemas = Object.fromEntries(
  sections.map((section) => [
    section,
    z
      .strictObject({
        id: z.uuid(),
        createdAt: z.iso.datetime(),
        updatedAt: z.iso.datetime(),
        order: z.number().int().min(0).max(9999),
        visible: z.boolean(),
        status: z.enum(["draft", "published"]),
        ...Object.fromEntries(
          specs[section].map(({ name, type }) => [
            name,
            dataTypes[type].optional(),
          ]),
        ),
      })
      .superRefine((row, ctx) => {
        if (required[section] && !row[required[section]])
          ctx.addIssue({
            code: "custom",
            path: [required[section]],
            message: "This field is required",
          });
        if (
          section === "projects" &&
          !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug || "")
        )
          ctx.addIssue({
            code: "custom",
            path: ["slug"],
            message: "Use lowercase letters, numbers and single hyphens",
          });
        if (section === "settings")
          for (const field of ["sectionOrder", "hiddenSections"])
            if (row[field]?.some((key) => !sections.includes(key)))
              ctx.addIssue({
                code: "custom",
                path: [field],
                message: "Use valid section names",
              });
        if (section === "resume" && row.file && !row.file.endsWith(".pdf"))
          ctx.addIssue({
            code: "custom",
            path: ["file"],
            message: "Resume must be a PDF",
          });
        for (const { name, type } of specs[section])
          if (type === "media" || type === "mediaList") {
            const assets =
              type === "mediaList"
                ? row[name] || []
                : row[name]
                  ? [row[name]]
                  : [];
            if (
              !["file", "document"].includes(name) &&
              assets.some((path) => path.endsWith(".pdf"))
            )
              ctx.addIssue({
                code: "custom",
                path: [name],
                message: "Choose an image",
              });
          }
      }),
  ]),
);
export const portfolioSchema = z
  .strictObject(
    Object.fromEntries(
      sections.map((section) => [
        section,
        z
          .array(recordSchemas[section])
          .max(singleton.has(section) ? 1 : 150)
          .optional(),
      ]),
    ),
  )
  .superRefine((document, ctx) => {
    for (const section of sections) {
      const rows = document[section] || [];
      for (const property of section === "projects" ? ["id", "slug"] : ["id"]) {
        const values = rows.map((row) => row[property]);
        if (new Set(values).size !== values.length)
          ctx.addIssue({
            code: "custom",
            path: [section],
            message: "Duplicate " + property,
          });
      }
    }
  });
export function validatePublished(document) {
  const result = portfolioSchema.parse(document);
  for (const section of sections)
    for (const row of result[section] || []) {
      if (
        row.status !== "published" ||
        references(section, row).some(
          (path) => !path.startsWith("content/media/published/"),
        )
      )
        throw new Error("Published records must reference published media");
    }
  return result;
}
export function publicPortfolio(
  document,
  resolve = (path) => "/" + path.replace("content/", ""),
) {
  const published = validatePublished(document);
  const settings = published.settings?.find((row) => row.visible);
  return Object.fromEntries(
    sections.map((section) => [
      section,
      settings?.hiddenSections?.includes(section)
        ? []
        : (published[section] || [])
            .filter((row) => row.visible)
            .sort((a, b) => a.order - b.order)
            .map((row) => {
              const out = {};
              for (const { name, type } of specs[section]) {
                if (
                  (name === "phone" && !settings?.showPhone) ||
                  (section === "profile" &&
                    name === "location" &&
                    !settings?.showLocation)
                )
                  continue;
                if (row[name] !== undefined)
                  out[name] =
                    type === "media"
                      ? resolve(row[name])
                      : type === "mediaList"
                        ? row[name].map(resolve)
                        : row[name];
              }
              return { ...out, id: row.id };
            }),
    ]),
  );
}

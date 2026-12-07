import { readFile, mkdir, writeFile, rm, copyFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  publicPortfolio,
  validatePublished,
  portfolioSchema,
} from "../shared/schema.js";
import { references, sections, mediaTypes } from "../shared/catalog.js";
import { validateBytes } from "../shared/media.js";
const published = validatePublished(
  JSON.parse(await readFile("content/published/portfolio.json", "utf8")),
);
const drafts = portfolioSchema.parse(
  JSON.parse(await readFile("content/drafts/portfolio.json", "utf8")),
);
for (const document of [published, drafts])
  for (const section of sections)
    for (const row of document[section] || [])
      for (const path of references(section, row)) {
        validateBytes(await readFile(path), mediaTypes[path.split(".").pop()]);
      }
await rm(".generated/public", { recursive: true, force: true });
await mkdir(".generated/public", { recursive: true });
const files = new Set();
const content = publicPortfolio(published, (path) => {
  files.add(path);
  return "/" + path.replace("content/", "");
});
for (const path of files) {
  const target = ".generated/public/" + path.replace("content/", "");
  await mkdir(dirname(target), { recursive: true });
  await copyFile(path, target);
}
await writeFile(".generated/portfolio.json", JSON.stringify(content));
await copyFile("public/favicon.svg", ".generated/public/favicon.svg");
const site = process.env.APP_URL || content.settings[0]?.canonical;
const base = site ? new URL(site).origin : null;
const paths = [
  "/",
  ...content.projects.map((project) => "/projects/" + project.slug),
];
const sitemap = base ? "Sitemap: " + base + "/sitemap.xml\n" : "";
await writeFile(
  ".generated/public/robots.txt",
  "User-agent: *\nDisallow: /admin\nDisallow: /api\n" + sitemap,
);
if (base)
  await writeFile(
    ".generated/public/sitemap.xml",
    '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths
        .map((path) => "<url><loc>" + base + path + "</loc></url>")
        .join("") +
      "</urlset>",
  );
console.log(
  "Validated content and generated " + files.size + " public media assets",
);

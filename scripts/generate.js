import { pathToFileURL } from "node:url";
import { readFile, mkdir, writeFile, rm, copyFile, cp } from "node:fs/promises";
import { dirname } from "node:path";
import {
  publicPortfolio,
  validatePublished,
  portfolioSchema,
} from "../shared/schema.js";
import { references, sections, mediaTypes } from "../shared/catalog.js";
import { validateBytes } from "../shared/media.js";
export async function generate({ development = false } = {}) {
  const published = validatePublished(
    JSON.parse(await readFile("content/published/portfolio.json", "utf8")),
  );
  const documents = [published];
  if (!development) {
    documents.push(
      portfolioSchema.parse(
        JSON.parse(await readFile("content/drafts/portfolio.json", "utf8")),
      ),
    );
  }
  for (const document of documents)
    for (const section of sections)
      for (const row of document[section] || [])
        for (const path of references(section, row)) {
          validateBytes(
            await readFile(path),
            mediaTypes[path.split(".").pop()],
          );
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
  await copyFile(
    new URL("../public/portfolio-theme.js", import.meta.url),
    ".generated/public/portfolio-theme.js",
  );
  await cp(
    new URL("../public/skill-logos/", import.meta.url),
    ".generated/public/skill-logos",
    { recursive: true },
  );
  if (development) return;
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
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await generate();

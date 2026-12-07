import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
await build({
  build: {
    ssr: "scripts/render.jsx",
    outDir: ".generated/ssr",
    emptyOutDir: true,
  },
});
const { render, content } = await import("../.generated/ssr/render.js");
const template = await readFile("dist/index.html", "utf8");
const profile = content.profile[0] || {},
  settings = content.settings[0] || {};
const base = process.env.APP_URL || settings.canonical;
const name = profile.name || settings.siteTitle || "Developer portfolio";
const desc =
  settings.description ||
  profile.introduction ||
  "Professional developer portfolio.";
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
function html(path, title, description, image, admin = false) {
  const canonical = base && !admin ? new URL(path, base).href : null;
  const tags = [
    '<meta name="description" content="' + escape(description) + '">',
    '<meta property="og:title" content="' + escape(title) + '">',
    '<meta property="og:description" content="' + escape(description) + '">',
    '<meta property="og:type" content="website">',
    canonical &&
      '<link rel="canonical" href="' +
        escape(canonical) +
        '"><meta property="og:url" content="' +
        escape(canonical) +
        '">',
    base &&
      image &&
      '<meta property="og:image" content="' +
        escape(new URL(image, base).href) +
        '">',
    admin && '<meta name="robots" content="noindex, nofollow">',
  ]
    .filter(Boolean)
    .join("");
  return template
    .replace(
      /<title>.*?<\/title>/,
      () => "<title>" + escape(title) + "</title>" + tags,
    )
    .replace(
      '<div id="root"></div>',
      () => '<div id="root">' + (admin ? "" : render(path)) + "</div>",
    );
}
await mkdir("dist/projects", { recursive: true });
await writeFile(
  "dist/admin.html",
  html(
    "/admin",
    "Portfolio admin",
    "Private portfolio administration.",
    null,
    true,
  ),
);
await writeFile(
  "dist/index.html",
  html("/", name, desc, settings.sharingImage || profile.photo),
);
await writeFile(
  "dist/404.html",
  html(
    "/404",
    "Page not found | " + name,
    "This portfolio page could not be found.",
  ),
);
for (const project of content.projects)
  await writeFile(
    "dist/projects/" + project.slug + ".html",
    html(
      "/projects/" + project.slug,
      project.title + " | " + name,
      project.summary || desc,
      project.cover || settings.sharingImage,
    ),
  );
console.log("Prerendered " + (content.projects.length + 2) + " public pages");

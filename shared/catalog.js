export const fields = {
  profile:
    "name designation introduction:text photo:media location availability github:url linkedin:url email:email leetcode:url",
  about:
    "biography:text objectives:text interests:list introduction:text status highlights:list",
  skills: "name icon category proficiency",
  projects:
    "title slug summary:text description:text cover:media screenshots:mediaList category stack:list problem:text solution:text features:list contribution:text architecture:text learnings:text github:url live:url video:url startDate:date endDate:date status featured:bool",
  experience:
    "company role logo:media type startDate:date endDate:date current:bool responsibilities:list technologies:list accomplishments:list link:url",
  education:
    "institution degree specialization startYear endYear grade coursework:list accomplishments:list logo:media",
  certifications:
    "title organization issueDate:date expiryDate:date credentialId verification:url file:media description:text",
  achievements:
    "title organization date:date description:text image:media document:media verification:url",
  "coding-profiles": "platform url:url statistics:list",
  resume: "file:media lastUpdated:date version",
  "social-links": "platform url:url",
  settings:
    "siteTitle description:text canonical:url sharingImage:media phone showPhone:bool showLocation:bool sectionOrder:list hiddenSections:list",
};
export const sections = Object.keys(fields);
export const singleton = new Set(["profile", "about", "resume", "settings"]);
export const title = (name) =>
  name
    .replaceAll("-", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
export const specs = Object.fromEntries(
  Object.entries(fields).map(([key, value]) => [
    key,
    value.split(" ").map((token) => {
      const [name, type = "string"] = token.split(":");
      return { name, type };
    }),
  ]),
);
export const mediaPath =
  /^content\/media\/(?:drafts|published)\/[a-f0-9-]{36}\.(?:jpg|png|webp|pdf)$/;
export const mediaTypes = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};
export function references(section, item) {
  return specs[section].flatMap(({ name, type }) =>
    type === "media" && item[name]
      ? [item[name]]
      : type === "mediaList"
        ? item[name] || []
        : [],
  );
}

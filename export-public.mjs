import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { LocalStorage } from "./server/local-storage.js";
import { published } from "./server/storage.js";
import { sections, references } from "./shared/catalog.js";
import { validatePublished } from "./shared/schema.js";

const store = new LocalStorage(".portfolio-local");
const head = await store.head();
const data = validatePublished(
  await store.document(published, head)
);

const count = Object.fromEntries(
  sections.map((section) => [
    section,
    (data[section] || []).length
  ])
);

console.log("Published content counts:", count);

const media = new Set();

for (const section of sections) {
  for (const row of data[section] || []) {
    for (const path of references(section, row)) {
      media.add(path);
    }
  }
}

for (const path of media) {
  if (!path.startsWith("content/media/published/")) {
    throw new Error("Unexpected non-public media: " + path);
  }
}

for (const path of media) {
  const bytes = await store.file(path, head);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

await mkdir("content/published", { recursive: true });
await writeFile(
  published,
  JSON.stringify(data, null, 2) + "\n"
);

console.log("Exported published media:", media.size);
console.log("Published content export completed.");

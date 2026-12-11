import React, { useId, useRef, useState } from "react";
import { projectIcons, specs, title } from "../shared/catalog.js";
import { ProjectPage } from "./project-showcase.jsx";
import {
  TechnologyIcon,
  technologyKey,
  technologyRegistry,
} from "./project-technology.jsx";

export const projectSlug = (value) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function TechnologyPicker({ value, update }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const search = query.trim().toLowerCase();
  const taken = new Set(value.map(technologyKey));
  const matches = technologyRegistry
    .filter(
      ({ name, aliases }) =>
        !taken.has(technologyKey(name)) &&
        [name, ...aliases].some((item) => item.toLowerCase().includes(search)),
    )
    .slice(0, 8)
    .map(({ name }) => ({ name, custom: false }));
  if (
    search &&
    !taken.has(technologyKey(query)) &&
    !technologyRegistry.some(
      ({ name }) => technologyKey(name) === technologyKey(query),
    )
  )
    matches.push({ name: query.trim(), custom: true });
  function select(name) {
    if (!taken.has(technologyKey(name))) update([...value, name]);
    setQuery("");
    setActive(0);
    setOpen(false);
  }
  function move(index, direction) {
    const next = [...value];
    [next[index], next[index + direction]] = [
      next[index + direction],
      next[index],
    ];
    update(next);
  }
  return (
    <div className="field project-picker">
      <label htmlFor={id}>Search technologies</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[active] ? id + "-" + active : undefined
        }
        value={query}
        maxLength={180}
        placeholder="Search a name or add your own"
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (open && matches.length)
              setActive(
                (active +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  matches.length) %
                  matches.length,
              );
          }
          if (event.key === "Enter" && open) {
            event.preventDefault();
            if (matches[active]) select(matches[active].name);
          }
        }}
      />
      {open && (
        <ul
          id={id + "-list"}
          role="listbox"
          aria-label="Technology suggestions"
          className="project-picker-options"
        >
          {matches.map(({ name, custom }, i) => (
            <li
              id={id + "-" + i}
              key={name}
              role="option"
              aria-selected={active === i}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => select(name)}
            >
              <TechnologyIcon name={name} />
              {custom ? "Add custom technology: " + name : name}
            </li>
          ))}
        </ul>
      )}
      <ul className="project-tech-chips">
        {value.map((name, i) => (
          <li key={name + i}>
            <TechnologyIcon name={name} />
            <span>{name}</span>
            <button
              type="button"
              aria-label={"Move " + name + " earlier"}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label={"Move " + name + " later"}
              disabled={i === value.length - 1}
              onClick={() => move(i, 1)}
            >
              →
            </button>
            <button
              type="button"
              aria-label={"Remove " + name}
              onClick={() => update(value.filter((_, index) => index !== i))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const groups = [
  [
    "Basic Information",
    [
      "title",
      "displayTitle",
      "subtitle",
      "slug",
      "category",
      "projectStatus",
      "startDate",
      "endDate",
      "summary",
      "cover",
    ],
  ],
  ["Technology Stack", ["stack"]],
  [
    "Project Overview",
    [
      "overview",
      "description",
      "cardHighlights",
      "technicalConcepts",
      "outcomes",
    ],
  ],
  ["Problem and Solution", ["problem", "solution"]],
  [
    "Architecture",
    ["architectureImage", "architecture", "architectureComponents"],
  ],
  ["Features", ["featureCards", "features"]],
  [
    "Design and Workflow",
    [
      "designPatterns",
      "designPrinciples",
      "workflowTitle",
      "workflow",
      "lifecycleTitle",
      "lifecycle",
      "lifecycleCancellation",
      "lifecycleNote",
    ],
  ],
  [
    "Metrics and Results",
    ["metrics", "results", "resultsUnit", "resultChart", "resultsNote"],
  ],
  [
    "Technical Case Study",
    ["models", "databaseDesign", "historicalVerification", "tradeoffs"],
  ],
  ["Screenshots", ["screenshots", "screenshotCaptions", "video"]],
  ["Contributions", ["contribution"]],
  ["Challenges and Learnings", ["challenges", "lessons", "learnings"]],
  ["External Links", ["github", "live"]],
  ["Publication Settings", ["featured"]],
];
const repeat = {
  details: {
    fields: [
      ["title", "text"],
      ["description", "textarea"],
      ["icon", projectIcons],
    ],
  },
  metrics: {
    fields: [
      ["label", "text"],
      ["value", "text"],
      ["unit", "text"],
      ["description", "textarea"],
      ["icon", projectIcons],
      ["order", "number"],
    ],
  },
  results: {
    fields: [
      ["label", "text"],
      ["model", "text"],
      ["value", "number"],
      ["highlight", "checkbox"],
    ],
  },
};
function Repeatable({ spec, value = [], update }) {
  const { fields } = repeat[spec.type];
  const heading = title(spec.name);
  const set = (index, key, next) =>
    update(
      value.map((item, i) => (i === index ? { ...item, [key]: next } : item)),
    );
  return (
    <fieldset className="project-repeatable">
      <legend>{heading}</legend>
      {value.map((row, i) => (
        <fieldset className="card padded" key={i}>
          <legend>
            {heading} {i + 1}
          </legend>
          <div className="form-grid">
            {fields.map(([key, type]) => {
              const input = (event) =>
                set(
                  i,
                  key,
                  type === "number"
                    ? event.target.value === ""
                      ? undefined
                      : Number(event.target.value)
                    : type === "checkbox"
                      ? event.target.checked
                      : event.target.value,
                );
              return (
                <label className="field" key={key}>
                  {title(key)}
                  {type === "textarea" ? (
                    <textarea value={row[key] ?? ""} onChange={input} />
                  ) : Array.isArray(type) ? (
                    <select value={row[key] || ""} onChange={input}>
                      <option value="">Default</option>
                      {type.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={type}
                      checked={
                        type === "checkbox" ? row[key] || false : undefined
                      }
                      value={type === "checkbox" ? undefined : (row[key] ?? "")}
                      onChange={input}
                      step={type === "number" ? "any" : undefined}
                    />
                  )}
                </label>
              );
            })}
          </div>
          <button
            className="button ghost"
            type="button"
            onClick={() => update(value.filter((_, index) => index !== i))}
          >
            Remove entry
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="button ghost"
        onClick={() => update([...value, {}])}
      >
        Add {heading.toLowerCase()} entry
      </button>
    </fieldset>
  );
}
export function projectValues(form) {
  const values = { ...form };
  for (const { name, type } of specs.projects) {
    if (type === "list" && typeof values[name] === "string")
      values[name] = values[name]
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean);
    if (repeat[type] && Array.isArray(values[name]))
      values[name] = values[name].map((item) =>
        Object.fromEntries(
          Object.entries(item).filter(([, v]) => v !== "" && v !== undefined),
        ),
      );
  }
  return values;
}
export function ProjectFields({
  form,
  update,
  field,
  upload,
  asset,
  busy,
  publication,
}) {
  const [preview, setPreview] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const manualSlug = useRef(Boolean(form.slug));
  function change(name, value) {
    if (name === "slug") manualSlug.current = true;
    update({
      [name]: value,
      ...(name === "title" && !manualSlug.current
        ? { slug: projectSlug(value) }
        : {}),
    });
  }
  const snapshot = projectValues(form);
  for (const { name, type } of specs.projects) {
    if (type === "media" && snapshot[name])
      snapshot[name] = asset(snapshot[name]);
    if (type === "mediaList" && snapshot[name])
      snapshot[name] = snapshot[name].map(asset);
  }
  return (
    <div className="project-admin-fields">
      <p>
        Use Markdown for headings, lists, links and tables in project text. The
        complete title is used for SEO.
      </p>
      {groups.map(([heading, fields], group) => (
        <details key={heading} open={group === 0 ? true : undefined}>
          <summary>{heading}</summary>
          <div className="form-grid">
            {fields.map((name) => {
              const spec = specs.projects.find((item) => item.name === name);
              if (name === "stack")
                return (
                  <TechnologyPicker
                    key={name}
                    value={snapshot.stack || []}
                    update={(value) => change(name, value)}
                  />
                );
              if (repeat[spec.type])
                return (
                  <Repeatable
                    key={name}
                    spec={spec}
                    value={form[name]}
                    update={(value) => change(name, value)}
                  />
                );
              if (spec.type === "chart")
                return (
                  <label key={name} className="field">
                    Chart type
                    <select
                      value={form[name] || "bar"}
                      onChange={(event) => change(name, event.target.value)}
                    >
                      <option value="bar">Bar chart</option>
                      <option value="line">Line chart</option>
                      <option value="table">Table only</option>
                    </select>
                  </label>
                );
              const media = spec.type === "media" || spec.type === "mediaList";
              const control = field(spec, (name, value) => change(name, value));
              if (!media)
                return <React.Fragment key={name}>{control}</React.Fragment>;
              return (
                <div key={name} className="field">
                  {control}
                  <label className="field">
                    Upload {title(name).toLowerCase()}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy}
                      onChange={async (event) => {
                        const input = event.currentTarget;
                        const file = input.files[0];
                        input.value = "";
                        if (!file) return;
                        if (file.size > 3_000_000) {
                          setUploadError("Choose an image under 3 MB.");
                          return;
                        }
                        setUploadError("");
                        try {
                          const bytes = new Uint8Array(
                            await file.arrayBuffer(),
                          );
                          let binary = "";
                          for (let i = 0; i < bytes.length; i += 8192)
                            binary += String.fromCharCode(
                              ...bytes.subarray(i, i + 8192),
                            );
                          upload(
                            name,
                            file.type,
                            btoa(binary),
                            spec.type === "mediaList",
                          );
                        } catch {
                          setUploadError("Could not read the image.");
                        }
                      }}
                    />
                  </label>
                </div>
              );
            })}
            {heading === "Publication Settings" && publication}
          </div>
        </details>
      ))}
      {uploadError && <p role="alert">{uploadError}</p>}
      <button
        type="button"
        className="button ghost"
        onClick={() => setPreview(!preview)}
      >
        {preview ? "Close project preview" : "Preview project"}
      </button>
      {preview && (
        <ProjectPage
          project={{ ...snapshot, title: snapshot.title || "Untitled project" }}
          preview
        />
      )}
    </div>
  );
}

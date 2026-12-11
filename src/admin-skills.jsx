import React, { useId, useState } from "react";
import {
  skillCategories,
  skillProficiencies,
  skillTextKey,
  technologies,
  technologyFor,
} from "../shared/skills.js";
import { SkillIcon } from "./skills.jsx";

const custom = "__custom_category__";

function Category({ value, records, update }) {
  const id = useId();
  const choices = [
    ...new Map(
      [
        ...skillCategories,
        ...records.map((row) => row.category).filter(Boolean),
        value,
      ]
        .filter(Boolean)
        .map((category) => [skillTextKey(category), category]),
    ).values(),
  ];
  const [isCustom, setCustom] = useState(false);
  return (
    <>
      <div className="field">
        <label htmlFor={id}>Category</label>
        <select
          id={id}
          value={isCustom ? custom : value || ""}
          onChange={(event) => {
            const selection = event.target.value;
            setCustom(selection === custom);
            update(selection === custom ? "" : selection);
          }}
        >
          <option value="">Technical skills</option>
          {choices.map((category) => (
            <option key={category}>{category}</option>
          ))}
          <option value={custom}>Add custom category…</option>
        </select>
      </div>
      {isCustom && (
        <label className="field">
          Custom category
          <input
            value={value || ""}
            onChange={(event) => update(event.target.value)}
            maxLength={180}
            required
          />
        </label>
      )}
    </>
  );
}

function Proficiency({ value, update }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>Proficiency</label>
      <select
        id={id}
        value={value || ""}
        onChange={(event) => update(event.target.value)}
      >
        <option value="">None</option>
        {skillProficiencies.map((level) => (
          <option key={level}>{level}</option>
        ))}
        {value && !skillProficiencies.includes(value) && (
          <option>{value}</option>
        )}
      </select>
    </div>
  );
}

export function SkillFields({ form, records, update }) {
  const list = useId();
  const technology = technologyFor(form.name);
  return (
    <>
      <label className="field">
        Technology
        <input
          list={list}
          value={form.name || ""}
          required
          maxLength={180}
          autoComplete="off"
          placeholder="Search technologies or enter a custom skill"
          onChange={(event) => {
            const name = event.target.value;
            const match = technologyFor(name);
            update({
              name,
              ...(!form.category && match ? { category: match.category } : {}),
            });
          }}
        />
        <datalist id={list}>
          {technologies.map(({ name, aliases }) => (
            <option
              key={name}
              value={name}
              label={aliases.join(", ") || undefined}
            />
          ))}
        </datalist>
      </label>
      <div className="field">
        <span>Icon preview</span>
        <div className="skill-preview">
          <SkillIcon name={form.name} preview />
          <span>
            {technology
              ? technology.name
              : form.name?.trim()
                ? "Custom skill"
                : "Choose a technology"}
          </span>
        </div>
      </div>
      <Category
        value={form.category}
        records={records}
        update={(category) => update({ category })}
      />
      <Proficiency
        value={form.proficiency}
        update={(proficiency) => update({ proficiency })}
      />
    </>
  );
}

export function BulkSkillForm({ records, busy, save, close, onChange }) {
  const [names, setNames] = useState("");
  const [category, setCategory] = useState("");
  const [proficiency, setProficiency] = useState("");
  return (
    <form
      className="card padded"
      onChange={onChange}
      onSubmit={(event) => {
        event.preventDefault();
        const items = names
          .split(/\r?\n/)
          .map((name) => name.trim())
          .filter(Boolean);
        if (!items.length) return;
        save({
          names: items,
          category: category.trim() || undefined,
          proficiency: proficiency || undefined,
        });
      }}
    >
      <h2>Add skills in bulk</h2>
      <div className="form-grid">
        <label className="field">
          Skill names
          <textarea
            rows={5}
            value={names}
            onChange={(event) => setNames(event.target.value)}
            required
          />
          <small>One skill per line.</small>
        </label>
        <Category value={category} records={records} update={setCategory} />
        <Proficiency value={proficiency} update={setProficiency} />
      </div>
      <div className="actions">
        <button className="button" disabled={busy || !names.trim()}>
          Save skill drafts
        </button>
        <button className="button ghost" type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

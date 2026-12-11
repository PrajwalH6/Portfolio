import React from "react";
import { skillTextKey, technologyFor } from "../shared/skills.js";

export function SkillIcon({ name = "", preview = false }) {
  const technology = technologyFor(name);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();
  return (
    <span className="skill-icon" aria-hidden="true">
      {technology ? (
        <img
          src={"/skill-logos/" + technology.icon + ".svg"}
          alt=""
          width="24"
          height="24"
          loading={preview ? "eager" : "lazy"}
        />
      ) : (
        initials || "–"
      )}
    </span>
  );
}

export function SkillCards({ rows }) {
  const groups = new Map();
  for (const row of rows) {
    const category = row.category?.trim() || "Technical skills";
    const key = skillTextKey(category);
    if (!groups.has(key)) groups.set(key, { category, items: [] });
    groups.get(key).items.push(row);
  }
  return (
    <div className="skill-cards">
      {[...groups].map(([key, { category, items }]) => (
        <article className="card skill-card" key={key}>
          <h3>{category}</h3>
          <ul>
            {items.map(({ id, name, proficiency }) => (
              <li className="skill-entry" key={id}>
                <SkillIcon name={name} />
                <div>
                  <strong>{name}</strong>
                  {proficiency && skillTextKey(proficiency) !== "none" && (
                    <span className="skill-level">{proficiency}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

import React, { useId, useState } from "react";

function Connector() {
  return (
    <svg viewBox="0 0 36 16" width="36" height="16" aria-hidden="true">
      <path d="M1 8h31m-6-5 6 5-6 5" fill="none" stroke="currentColor" />
      <circle
        className="architecture-packet"
        cx="2"
        cy="8"
        r="2"
        fill="currentColor"
      />
    </svg>
  );
}

export function ArchitectureExplorer({ project }) {
  const rows = project.architectureComponents;
  const [selected, setSelected] = useState(0);
  const id = useId();
  const index = Math.min(selected, rows.length - 1);
  const steps = rows[index].description?.split("→").map((step) => step.trim());
  const kafkaPipeline =
    project.slug === "dynamic-content-stream-with-kafka" &&
    /^Node 1.*Producer/i.test(rows[0]?.title) &&
    /^Node 2.*Broker/i.test(rows[1]?.title) &&
    /^Node 3.*Consumers/i.test(rows[2]?.title);
  return (
    <div
      className="architecture-explorer"
      role="region"
      aria-label="Explore the architecture"
    >
      <div
        className="architecture-controls"
        role="group"
        aria-label="Architecture components"
      >
        {rows.map(({ title }, i) => (
          <React.Fragment key={title + i}>
            {kafkaPipeline && (i === 1 || i === 2) && <Connector key={index} />}
            <button
              type="button"
              className="button ghost"
              aria-controls={id}
              aria-pressed={index === i}
              onClick={() => setSelected(i)}
            >
              {title}
            </button>
          </React.Fragment>
        ))}
      </div>
      <div id={id} className="architecture-selection" aria-live="polite">
        <h3>{rows[index].title}</h3>
        {steps?.length > 1 ? (
          <ol key={index} className="architecture-flow">
            {steps.map((step, i) => (
              <li key={step + i}>
                {i > 0 && <Connector />}
                <span>{step}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p>{rows[index].description}</p>
        )}
      </div>
    </div>
  );
}

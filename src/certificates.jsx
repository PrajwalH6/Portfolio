import React, { useRef, useState } from "react";
import X from "lucide-react/dist/esm/icons/x.js";
import Arrow from "lucide-react/dist/esm/icons/arrow-up-right.js";
import { TechnologyIcon } from "./project-technology.jsx";

const groups = [
  ["Academic Achievements", "Merit Scholarships"],
  ["Technical Certifications", "Technical Certifications"],
  ["Industry Programs", "Industry Program"],
  ["Internships & Training", "Internship Certificate"],
];

function dates(row) {
  const date = (value) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(value + "T00:00:00Z"));
  const range = [row.startDate, row.endDate]
    .filter(Boolean)
    .map(date)
    .join(" – ");
  return [
    row.issueLabel || (row.issueDate ? date(row.issueDate) : range),
    row.duration,
  ]
    .filter(Boolean)
    .join(" · ");
}

function safeDownloadName(name) {
  return /^[a-z0-9][a-z0-9-]*\.pdf$/i.test(name || "")
    ? name
    : "certificate.pdf";
}

export function CertificateCard({ row, compact = false }) {
  const dialog = useRef(null),
    opener = useRef(null);
  const [zoom, setZoom] = useState(100);
  const [wide, setWide] = useState(false);
  const date = dates(row);
  const hasMedia = Boolean(row.file || row.thumbnail);
  const open = () => {
    setZoom(100);
    setWide(false);
    dialog.current.showModal();
  };
  const details = (
    <div className="certificate-body">
      <div className="certificate-issuer">
        {row.issuerLogo && (
          <img
            src={row.issuerLogo}
            alt=""
            loading="lazy"
            width="48"
            height="32"
          />
        )}
        {row.organization && <span>{row.organization}</span>}
        {row.technology && <TechnologyIcon name={row.technology} />}
      </div>
      {row.category && <p className="certificate-category">{row.category}</p>}
      {!compact && <h3>{row.title}</h3>}
      {row.subtitle && <p className="certificate-subtitle">{row.subtitle}</p>}
      {(row.certificateType || date) && (
        <p className="small">
          {[row.certificateType, date].filter(Boolean).join(" · ")}
        </p>
      )}
      {row.sgpa && (
        <p className="certificate-sgpa">
          <strong>{row.sgpa} SGPA</strong>
          {row.recognition && <span>{row.recognition}</span>}
        </p>
      )}
      {!row.sgpa && row.recognition && <p>{row.recognition}</p>}
      {row.department && <p className="small">{row.department}</p>}
      {!compact && row.description && <p>{row.description}</p>}
      {row.skills?.length > 0 && (
        <ul className="tags">
          {row.skills.map((skill, i) => (
            <li key={skill + i}>{skill}</li>
          ))}
        </ul>
      )}
      {!compact && hasMedia && (
        <button
          ref={opener}
          className="button ghost"
          type="button"
          onClick={open}
        >
          View Certificate
        </button>
      )}
      {row.verification && <a href={row.verification}>Verify credential</a>}
    </div>
  );
  const reason = row.recognition
    ? [row.subtitle, row.recognition].filter(Boolean).join(" · ")
    : row.description || row.subtitle;
  return (
    <article
      className={compact ? "certificate-summary-row" : "card certificate-card"}
      data-issuer-accent={row.accent}
      data-featured={row.featured || undefined}
    >
      {compact ? (
        <button
          ref={opener}
          className="summary-link"
          type="button"
          aria-haspopup="dialog"
          onClick={open}
        >
          <span>
            <strong>{row.title}</strong>
            {reason && <span className="certificate-reason">{reason}</span>}
          </span>
          <Arrow size={21} aria-hidden="true" />
        </button>
      ) : (
        <>
          {row.thumbnail && (
            <img
              className="certificate-thumb"
              src={row.thumbnail}
              alt={row.title + " preview"}
              loading="lazy"
            />
          )}
          {details}
        </>
      )}
      {(compact || hasMedia) && (
        <dialog
          ref={dialog}
          className="certificate-viewer"
          data-wide={wide}
          aria-label={row.title}
          onClose={() => opener.current?.focus()}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const { left, right, top, bottom } =
              event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < left ||
              event.clientX > right ||
              event.clientY < top ||
              event.clientY > bottom
            )
              dialog.current.close();
          }}
        >
          <header className="certificate-viewer-header">
            <button
              type="button"
              className="certificate-close"
              aria-label="Close certificate"
              title="Close certificate"
              autoFocus
              onClick={() => dialog.current.close()}
            >
              <X size={22} aria-hidden="true" />
            </button>
            <h2>{row.title}</h2>
            <p>
              {[
                row.organization,
                date,
                row.credentialId && "Credential ID " + row.credentialId,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </header>
          <div className="actions certificate-viewer-actions">
            {row.thumbnail && (
              <>
                <button
                  className="button ghost"
                  type="button"
                  disabled={zoom <= 100}
                  onClick={() => setZoom(zoom - 50)}
                >
                  Zoom out
                </button>
                <button
                  className="button ghost"
                  type="button"
                  disabled={zoom >= 250}
                  onClick={() => setZoom(zoom + 50)}
                >
                  Zoom in
                </button>
                <span role="status">{zoom}%</span>
              </>
            )}
            {hasMedia && (
              <button
                className="button ghost"
                type="button"
                aria-pressed={wide}
                onClick={() => setWide(!wide)}
              >
                {wide ? "Exit fullscreen" : "Fullscreen preview"}
              </button>
            )}
            {row.file && (
              <a
                className="button ghost"
                href={row.file}
                download={safeDownloadName(row.documentName)}
              >
                Download certificate
              </a>
            )}
          </div>
          <div className="certificate-preview">
            {compact && row.description && (
              <p className="certificate-description">{row.description}</p>
            )}
            {row.thumbnail ? (
              <img
                src={row.thumbnail}
                alt={row.title + " certificate"}
                loading="lazy"
                style={{ width: zoom + "%" }}
              />
            ) : row.file?.endsWith(".pdf") ? (
              <a href={row.file} target="_blank" rel="noreferrer">
                Open PDF preview
              </a>
            ) : row.file ? (
              <img
                src={row.file}
                alt={row.title + " certificate"}
                loading="lazy"
              />
            ) : null}
            {compact && details}
          </div>
        </dialog>
      )}
    </article>
  );
}

export function Certificates({ rows, achievementCount = 0, compact = false }) {
  const [active, setActive] = useState("");
  if (compact) {
    return (
      <div className="summary-list">
        {rows.map((row) => (
          <CertificateCard row={row} key={row.id} compact />
        ))}
      </div>
    );
  }
  const categories = [
    ...new Set([
      ...groups.map(([category]) => category),
      ...rows.map((row) => row.category).filter(Boolean),
    ]),
  ];
  const visible = rows.filter((row) => !active || row.category === active);
  const counts = [
    [rows.length + achievementCount, "Certificates & Achievements"],
    ...groups.map(([category, label]) => [
      rows.filter((row) =>
        category === "Academic Achievements"
          ? /merit scholarship/i.test(row.title)
          : row.category === category,
      ).length,
      label,
    ]),
  ];
  return (
    <>
      <p className="certificate-intro">
        Recognitions, professional certifications and academic achievements that
        reflect my commitment to continuous learning, technical development and
        academic excellence.
      </p>
      <dl className="certificate-summary">
        {counts.map(([count, label]) => (
          <div key={label}>
            <dt>
              {count === 1
                ? label
                : label === "Industry Program" ||
                    label === "Internship Certificate"
                  ? label + "s"
                  : label}
            </dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      <div
        className="actions certificate-filters"
        aria-label="Filter certificates"
      >
        {["", ...categories].map((category) => (
          <button
            type="button"
            className="button ghost"
            aria-pressed={active === category}
            key={category}
            onClick={() => setActive(category)}
          >
            {category || "All"}
          </button>
        ))}
      </div>
      {visible.length ? (
        <div className="certificate-grid">
          {visible.map((row) => (
            <CertificateCard row={row} key={row.id} />
          ))}
        </div>
      ) : (
        <p role="status">No certificates in this category.</p>
      )}
    </>
  );
}

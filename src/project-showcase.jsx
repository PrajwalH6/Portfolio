import React, { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Arrow from "lucide-react/dist/esm/icons/arrow-up-right.js";
import ArrowRight from "lucide-react/dist/esm/icons/arrow-right.js";
import Lock from "lucide-react/dist/esm/icons/lock-keyhole.js";
import Brain from "lucide-react/dist/esm/icons/brain-circuit.js";
import RadioTower from "lucide-react/dist/esm/icons/radio-tower.js";
import FileText from "lucide-react/dist/esm/icons/file-text.js";
import Question from "lucide-react/dist/esm/icons/message-circle-question.js";
import Messages from "lucide-react/dist/esm/icons/messages-square.js";
import Target from "lucide-react/dist/esm/icons/target.js";
import Lightbulb from "lucide-react/dist/esm/icons/lightbulb.js";
import Activity from "lucide-react/dist/esm/icons/activity.js";
import Layers from "lucide-react/dist/esm/icons/layers.js";
import Timer from "lucide-react/dist/esm/icons/timer.js";
import Shield from "lucide-react/dist/esm/icons/shield.js";
import Code from "lucide-react/dist/esm/icons/code-xml.js";
import Network from "lucide-react/dist/esm/icons/network.js";
import Zoom from "lucide-react/dist/esm/icons/zoom-in.js";
import { projectTechnology, TechnologyChips } from "./project-technology.jsx";
import { ArchitectureExplorer } from "./architecture-explorer.jsx";

import Database from "lucide-react/dist/esm/icons/database.js";
import Boxes from "lucide-react/dist/esm/icons/boxes.js";
import Users from "lucide-react/dist/esm/icons/users.js";
import ShieldCheck from "lucide-react/dist/esm/icons/shield-check.js";
import Car from "lucide-react/dist/esm/icons/car.js";
import CalendarCheck from "lucide-react/dist/esm/icons/calendar-check.js";
import CalendarDays from "lucide-react/dist/esm/icons/calendar-days.js";
import PackagePlus from "lucide-react/dist/esm/icons/package-plus.js";
import Calculator from "lucide-react/dist/esm/icons/calculator.js";
import ClipboardList from "lucide-react/dist/esm/icons/clipboard-list.js";
import Bell from "lucide-react/dist/esm/icons/bell.js";
import Route from "lucide-react/dist/esm/icons/route.js";
import Receipt from "lucide-react/dist/esm/icons/receipt.js";
import LayoutDashboard from "lucide-react/dist/esm/icons/layout-dashboard.js";
const icons = {
  database: Database,
  boxes: Boxes,
  users: Users,
  "shield-check": ShieldCheck,
  car: Car,
  "calendar-check": CalendarCheck,
  "calendar-days": CalendarDays,
  "package-plus": PackagePlus,
  calculator: Calculator,
  "clipboard-list": ClipboardList,
  bell: Bell,
  route: Route,
  receipt: Receipt,
  "layout-dashboard": LayoutDashboard,
  network: Network,
  activity: Activity,
  target: Target,
  layers: Layers,
  timer: Timer,
};
export function ProjectText({ value }) {
  if (!value) return null;
  return (
    <div className="case-copy">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        urlTransform={(url) => {
          if (/^#[-\w]+$/.test(url)) return url;
          try {
            return /^https?:\/\//i.test(url) &&
              !/[\s\\]/.test(url) &&
              !new URL(url).username &&
              !new URL(url).password
              ? url
              : undefined;
          } catch {
            return undefined;
          }
        }}
      >
        {value}
      </Markdown>
    </div>
  );
}
const name = (project) => project.displayTitle || project.title;
function Links({ project, video = false }) {
  return (
    <div className="actions case-links">
      {project.github && (
        <a className="button ghost" href={project.github}>
          GitHub <Arrow size={15} />
        </a>
      )}
      {project.live && (
        <a className="button ghost" href={project.live}>
          Live demo <Arrow size={15} />
        </a>
      )}
      {video && project.video && (
        <a className="button ghost" href={project.video}>
          Watch demonstration <Arrow size={15} />
        </a>
      )}
    </div>
  );
}
function Metrics({ items, compact = false }) {
  return (
    <div className={"case-metrics" + (compact ? " compact" : "")}>
      {[...items]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .slice(0, compact ? 2 : items.length)
        .map((item, i) => {
          const Icon = icons[item.icon] || Activity;
          return (
            <div className="case-metric card" key={i}>
              <Icon size={18} aria-hidden="true" />
              <strong>
                {item.value}
                {item.unit === "%" ? "%" : item.unit ? " " + item.unit : ""}
              </strong>
              <span>{item.label}</span>
              {!compact && item.description && <p>{item.description}</p>}
            </div>
          );
        })}
    </div>
  );
}
const projectFlows = new Map([
  [
    "hpe-fastflow",
    {
      tone: "mint",
      steps: [
        [Lock, "Encrypted traffic"],
        [Brain, "Analyze packets"],
        [ShieldCheck, "Identify MCP traffic"],
      ],
    },
  ],
  [
    "vehicle-rental-system",
    {
      tone: "peach",
      steps: [
        [Car, "Find a vehicle"],
        [CalendarCheck, "Reserve dates"],
        [Receipt, "Get invoice"],
      ],
    },
  ],
  [
    "dynamic-content-stream-with-kafka",
    {
      tone: "lilac",
      steps: [
        [RadioTower, "Publish events"],
        [Network, "Kafka topics"],
        [Users, "Live subscribers"],
      ],
    },
  ],
  [
    "nexusbot",
    {
      tone: "sky",
      steps: [
        [FileText, "Upload PDF"],
        [Question, "Ask a question"],
        [Messages, "Get an answer"],
      ],
    },
  ],
]);

function ProjectFlow({ project, flow }) {
  const threshold = project.metrics?.find((item) => item.unit === "packets");
  const accuracy = project.metrics?.find(
    (item) => item.unit === "%" && /accuracy/i.test(item.label),
  );
  const framework = project.stack?.find((item) =>
    item.startsWith("Spring Boot"),
  );
  const stack = framework
    ? [project.stack[0], framework]
    : project.stack?.slice(0, 2);
  return (
    <>
      <div className="flow-heading">
        <h3>{name(project)}</h3>
        <Arrow size={21} aria-hidden="true" />
      </div>
      <ol className="flow-steps">
        {flow.steps.map(([Icon, label], index) => (
          <li key={label}>
            {index > 0 && (
              <ArrowRight className="flow-arrow" size={19} aria-hidden="true" />
            )}
            <span className="flow-symbol">
              <Icon size={27} aria-hidden="true" />
            </span>
            {threshold && Icon === Brain
              ? `Analyze ${threshold.value} ${threshold.unit}`
              : label}
          </li>
        ))}
      </ol>
      <div className="flow-footer">
        <span>{stack?.join(" · ")}</span>
        {accuracy ? (
          <strong>
            {accuracy.value}
            {accuracy.unit} test accuracy
          </strong>
        ) : (
          <strong>
            View project <Arrow size={15} aria-hidden="true" />
          </strong>
        )}
      </div>
    </>
  );
}

export function ProjectCard({ project, preview }) {
  if (!preview) {
    const flow = projectFlows.get(project.slug);
    return (
      <article className="project-card project-summary" data-tone={flow?.tone}>
        <Link
          className={flow ? "flow-link" : "summary-link"}
          aria-label={name(project)}
          to={"/projects/" + project.slug}
        >
          {flow ? (
            <ProjectFlow project={project} flow={flow} />
          ) : (
            <>
              <div>
                <h3>{name(project)}</h3>
                {project.summary && <p>{project.summary}</p>}
              </div>
              <Arrow size={21} aria-hidden="true" />
            </>
          )}
        </Link>
      </article>
    );
  }
  const cover = project.cover;
  const highlights = project.cardHighlights?.length
    ? project.cardHighlights
    : project.featureCards?.map(({ title }) => title);
  return (
    <article className="project-card card showcase-card">
      {cover && (
        <div className="project-cover">
          <img
            src={cover}
            alt={
              project.architectureImage === cover
                ? name(project) + " system architecture diagram"
                : cover === project.screenshots?.[0]
                  ? project.screenshotCaptions?.[0] ||
                    name(project) + " screenshot"
                  : name(project) + " cover"
            }
            loading="lazy"
          />
        </div>
      )}
      <div className="project-info">
        {(project.category || project.featured || project.projectStatus) && (
          <p className="case-eyebrow">
            {[
              project.category,
              project.featured && "Featured",
              project.projectStatus,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <h3>{name(project)}</h3>
        {project.subtitle && (
          <p className="case-subtitle">{project.subtitle}</p>
        )}
        {project.summary && <p>{project.summary}</p>}
        {highlights?.length > 0 && (
          <ul className="case-card-highlights">
            {highlights.slice(0, 3).map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
        )}
        {project.stack?.length > 0 && (
          <TechnologyChips names={project.stack.slice(0, 5)} />
        )}
        {project.metrics?.length > 0 && (
          <Metrics items={project.metrics} compact />
        )}
      </div>
    </article>
  );
}

function MediaGallery({
  images,
  captions = [],
  diagram = false,
  name: projectName,
}) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef(null),
    swipe = useRef(null),
    opener = useRef(null);
  const index = Math.min(active, images.length - 1);
  const caption =
    captions[index] ||
    (diagram
      ? projectName + " system architecture diagram"
      : projectName + " screenshot " + (index + 1));
  const move = (direction) => {
    setActive((i) => (i + direction + images.length) % images.length);
    setZoom(false);
  };
  function keys(event) {
    if (images.length < 2) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  }
  return (
    <div className="case-gallery" onKeyDown={keys}>
      <figure>
        <button
          type="button"
          className="case-media-open"
          ref={opener}
          aria-label={
            diagram
              ? "Open system architecture diagram"
              : "Open screenshot fullscreen"
          }
          onClick={() => {
            setZoom(false);
            dialog.current.showModal();
          }}
          onTouchStart={(event) => {
            swipe.current = event.touches[0].clientX;
          }}
          onTouchEnd={(event) => {
            const distance = event.changedTouches[0].clientX - swipe.current;
            if (images.length > 1 && Math.abs(distance) > 45)
              move(distance < 0 ? 1 : -1);
          }}
        >
          <img src={images[index]} alt={caption} loading="lazy" />
          <span>
            <Zoom size={17} /> View full size
          </span>
        </button>
        <figcaption>{caption}</figcaption>
      </figure>
      {images.length > 1 && (
        <div className="case-thumbnails" aria-label="Screenshot thumbnails">
          {images.map((src, i) => (
            <button
              type="button"
              aria-label={"Show screenshot " + (i + 1)}
              aria-pressed={i === index}
              onClick={() => setActive(i)}
              key={src + i}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        className="case-lightbox"
        aria-label={caption}
        onClose={() => opener.current?.focus()}
      >
        <div className="actions">
          <button
            type="button"
            className="button ghost"
            onClick={() => dialog.current.close()}
          >
            Close preview
          </button>
          <button
            type="button"
            className="button ghost"
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? "Zoom out" : "Zoom in"}
          </button>
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="button ghost"
                onClick={() => move(-1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="button ghost"
                onClick={() => move(1)}
              >
                Next
              </button>
            </>
          )}
        </div>
        <div className="case-lightbox-image">
          <img
            data-zoom={zoom}
            src={images[index]}
            alt={caption}
            loading="lazy"
          />
        </div>
      </dialog>
    </div>
  );
}
function Results({ values, unit = "", chart = "bar", note }) {
  const [active, setActive] = useState(null);
  const low = Math.min(0, ...values.map(({ value }) => value));
  const high = Math.max(
    unit === "%" ? 100 : 1,
    ...values.map(({ value }) => value),
  );
  const percent = (value) => ((value - low) / (high - low)) * 100;
  const format = (value) =>
    unit === "%"
      ? value.toFixed(2) + "%"
      : [value, unit].filter((item) => item !== "").join(" ");
  const points = values.map(({ value }, i) => [
    24 + (552 * i) / Math.max(1, values.length - 1),
    200 - (173 * percent(value)) / 100,
  ]);
  return (
    <>
      {note && <ProjectText value={note} />}
      {chart === "bar" && (
        <div
          className="case-result-bars"
          aria-label={"Bar chart" + (unit ? " (" + unit + ")" : "")}
        >
          {values.map((row, i) => (
            <button
              key={i}
              type="button"
              className="case-result-row"
              aria-pressed={active === i}
              data-highlight={row.highlight}
              aria-label={[row.label, row.model, format(row.value)]
                .filter(Boolean)
                .join(", ")}
              onFocus={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <span>{row.label}</span>
              <span className="case-bar">
                <span
                  style={{
                    left: Math.min(percent(0), percent(row.value)) + "%",
                    width: Math.abs(percent(row.value) - percent(0)) + "%",
                  }}
                />
              </span>
              <strong>{format(row.value)}</strong>
            </button>
          ))}
        </div>
      )}
      {chart === "line" && (
        <svg
          className="case-line"
          viewBox="0 0 600 225"
          role="group"
          aria-label={"Line chart" + (unit ? " (" + unit + ")" : "")}
        >
          <path
            d="M24 20V200H576"
            fill="none"
            stroke="currentColor"
            opacity=".35"
          />
          <polyline
            points={points.map((point) => point.join(",")).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
          {points.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={active === i ? 7 : 5}
              fill="currentColor"
              tabIndex="0"
              aria-label={values[i].label + ": " + format(values[i].value)}
              onFocus={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
            >
              <title>
                {values[i].label}: {format(values[i].value)}
              </title>
            </circle>
          ))}
        </svg>
      )}
      {chart !== "table" && active !== null && values[active] && (
        <p className="case-chart-readout" role="status">
          {[
            values[active].label,
            values[active].model,
            format(values[active].value),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <div
        className="case-table"
        tabIndex="0"
        role="region"
        aria-label="Experimental results data table"
      >
        <table>
          <caption>Experimental results data</caption>
          <thead>
            <tr>
              <th scope="col">Condition</th>
              {values.some(({ model }) => model) && <th scope="col">Model</th>}
              <th scope="col">Value{unit && " (" + unit + ")"}</th>
            </tr>
          </thead>
          <tbody>
            {values.map((row, i) => (
              <tr key={i} data-highlight={row.highlight}>
                <th scope="row">{row.label}</th>
                {values.some(({ model }) => model) && (
                  <td>{row.model || "—"}</td>
                )}
                <td>{format(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function featureIcon(value) {
  if (/tls|secur|encrypt|enforce/i.test(value)) return Shield;
  if (/packet|traffic|network/i.test(value)) return Network;
  if (/model|accuracy|evaluation|learning/i.test(value)) return Activity;
  return Code;
}
function DetailCards({ rows, numbered = false }) {
  return (
    <div className="case-detail-cards">
      {rows.map(({ title, description, icon }, i) => {
        const Icon = icons[icon] || featureIcon(title + " " + description);
        return (
          <article className="card" key={i}>
            <p className="case-card-marker">
              <Icon size={20} aria-hidden="true" />
              {numbered && String(i + 1).padStart(2, "0")}
            </p>
            <h3>{title}</h3>
            <ProjectText value={description} />
          </article>
        );
      })}
    </div>
  );
}
function Technologies({ names }) {
  const groups = new Map();
  for (const name of names) {
    const { category } = projectTechnology(name);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(name);
  }
  return (
    <div className="case-technology-groups">
      <div className="case-primary-tech">
        <h3>Primary technologies</h3>
        <TechnologyChips names={names.slice(0, 6)} />
      </div>
      {[...groups].map(([group, items]) => (
        <div key={group}>
          <h3>{group}</h3>
          <TechnologyChips names={items} />
        </div>
      ))}
    </div>
  );
}
function Toc({ sections }) {
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map(({ id }) => id).join(" ");
  useEffect(() => {
    const sync = () => {
      const targets = ids
        .split(" ")
        .map((id) => document.getElementById(id))
        .filter(Boolean);
      setActive(
        (
          targets.findLast(
            (target) => target.getBoundingClientRect().top <= 160,
          ) || targets[0]
        )?.id,
      );
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, [ids]);
  const list = (close = false) => (
    <ul>
      {sections.map(({ id, label }) => (
        <li key={id}>
          <a
            href={"#" + id}
            aria-current={active === id ? "location" : undefined}
            onClick={
              close
                ? (event) => {
                    event.currentTarget.closest("details").open = false;
                  }
                : undefined
            }
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <nav className="case-toc" aria-label="Project contents">
      <div>
        <p>On this page</p>
        {list()}
      </div>
      <details>
        <summary>On this page</summary>
        {list(true)}
      </details>
    </nav>
  );
}
export function ProjectPage({ project, projects = [], preview = false }) {
  const unique = useId();
  const make = (id, label, body) =>
    body ? { id: preview ? unique + id : id, label, body } : null;
  const architecture = project.architectureImage;
  const legacyFeatures = (project.features || []).map((description) => ({
    title: description
      .split(/\s+/)
      .slice(0, 6)
      .join(" ")
      .replace(/[.,:]$/, ""),
    description,
  }));
  const legacyLearning = project.learnings?.split(
    /\n\s*\n(?=Technical learnings:)/i,
  );
  const challengeText =
    legacyLearning?.length > 1
      ? legacyLearning[0].replace(/^Technical challenges:\s*/i, "")
      : null;
  const lessonText = legacyLearning
    ?.at(-1)
    ?.replace(/^Technical learnings:\s*/i, "");
  const challengeRows = project.challenges?.length
    ? project.challenges
    : challengeText
      ? [{ title: "Engineering challenges", description: challengeText }]
      : [];
  const lessonRows = project.lessons?.length
    ? project.lessons
    : lessonText
      ? [{ title: "Engineering learnings", description: lessonText }]
      : [];
  const index = projects.findIndex(({ id }) => id === project.id);
  const neighbors = index < 0 ? [] : [projects[index - 1], projects[index + 1]];
  const sections = [
    make(
      "metrics",
      project.models?.length ? "Technical highlights" : "Key metrics",
      project.metrics?.length > 0 && <Metrics items={project.metrics} />,
    ),
    make(
      "technology",
      "Technology stack",
      project.stack?.length > 0 && <Technologies names={project.stack} />,
    ),
    make(
      "overview",
      "Project overview",
      (project.overview || project.description) && (
        <ProjectText value={project.overview || project.description} />
      ),
    ),
    make(
      "problem-solution",
      "Problem & solution",
      (project.problem || project.solution) && (
        <div className="case-problem">
          {project.problem && (
            <article className="card">
              <Target size={24} aria-hidden="true" />
              <h3>Problem</h3>
              <ProjectText value={project.problem} />
            </article>
          )}
          {project.solution && (
            <article className="card">
              <Lightbulb size={24} aria-hidden="true" />
              <h3>Proposed solution</h3>
              <ProjectText value={project.solution} />
            </article>
          )}
        </div>
      ),
    ),
    make(
      "architecture",
      "System architecture",
      (architecture ||
        project.architecture ||
        project.architectureComponents?.length) && (
        <>
          {architecture && (
            <MediaGallery
              images={[architecture]}
              diagram
              name={name(project)}
            />
          )}
          <ProjectText value={project.architecture} />
          {!preview && project.architectureComponents?.length > 1 && (
            <ArchitectureExplorer key={project.id} project={project} />
          )}
          {project.architectureComponents?.length > 0 && (
            <DetailCards rows={project.architectureComponents} />
          )}
        </>
      ),
    ),
    make(
      "features",
      "Key features",
      (project.featureCards?.length || legacyFeatures.length) && (
        <DetailCards
          rows={
            project.featureCards?.length ? project.featureCards : legacyFeatures
          }
        />
      ),
    ),
    make(
      "design-patterns",
      "Object-Oriented Design Patterns",
      project.designPatterns?.length > 0 && (
        <DetailCards rows={project.designPatterns} />
      ),
    ),
    make(
      "design-principles",
      "GRASP Design Principles",
      project.designPrinciples?.length > 0 && (
        <DetailCards rows={project.designPrinciples} />
      ),
    ),
    make(
      "booking-workflow",
      project.workflowTitle || "Booking workflow",
      (project.workflow?.length || project.lifecycle?.length) && (
        <div className="case-workflow">
          {project.workflow?.length > 0 && (
            <ol className="case-workflow-steps">
              {project.workflow.map((step, i) => (
                <li className="card" key={i}>
                  <span aria-hidden="true">{i + 1}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
          )}
          {project.lifecycle?.length > 0 && (
            <div className="card padded">
              <h3>{project.lifecycleTitle || "Booking lifecycle"}</h3>
              <ol
                className="case-lifecycle"
                aria-label={
                  project.lifecycleTitle || "Typical booking lifecycle"
                }
              >
                {project.lifecycle.map((state, i) => (
                  <li key={i}>
                    {i > 0 && <span aria-hidden="true">→</span>}
                    <strong>{state}</strong>
                  </li>
                ))}
              </ol>
              {project.lifecycleCancellation && (
                <p className="case-cancellation">
                  Cancellation state{" "}
                  <strong>{project.lifecycleCancellation}</strong>
                </p>
              )}
              <ProjectText value={project.lifecycleNote} />
            </div>
          )}
        </div>
      ),
    ),
    make(
      "screenshots",
      "Screenshots & demonstrations",
      project.screenshots?.length > 0 && (
        <MediaGallery
          images={project.screenshots}
          captions={project.screenshotCaptions}
          name={name(project)}
        />
      ),
    ),
    make(
      "results",
      "Experimental results",
      project.results?.length > 0 && (
        <Results
          values={project.results}
          chart={project.resultChart}
          unit={project.resultsUnit}
          note={project.resultsNote}
        />
      ),
    ),
    make(
      "contribution",
      "My contribution",
      project.contribution && <ProjectText value={project.contribution} />,
    ),
    make(
      "challenges",
      project.models?.length
        ? "Engineering Challenges & Solutions"
        : "Technical challenges",
      challengeRows.length > 0 && <DetailCards rows={challengeRows} numbered />,
    ),
    make(
      "learnings",
      "Technical learnings",
      lessonRows.length > 0 && <DetailCards rows={lessonRows} numbered />,
    ),
    make(
      "technical-concepts",
      "Technical concepts demonstrated",
      project.technicalConcepts?.length > 0 && (
        <ul className="case-concept-list">
          {project.technicalConcepts.map((concept) => (
            <li key={concept}>{concept}</li>
          ))}
        </ul>
      ),
    ),
    make(
      "project-outcomes",
      "Project outcomes",
      project.outcomes?.length > 0 && (
        <ul className="case-card-highlights">
          {project.outcomes.map((outcome) => (
            <li key={outcome}>{outcome}</li>
          ))}
        </ul>
      ),
    ),
    make(
      "ai-models",
      "AI models",
      project.models?.length > 0 && <DetailCards rows={project.models} />,
    ),
    make(
      "database-design",
      "Database design",
      project.databaseDesign && <ProjectText value={project.databaseDesign} />,
    ),
    make(
      "historical-verification",
      "Testing and verification",
      project.historicalVerification && (
        <ProjectText value={project.historicalVerification} />
      ),
    ),
    make(
      "technical-tradeoffs",
      "Technical Trade-offs",
      project.tradeoffs && (
        <details className="card padded">
          <summary>Review limitations and trade-offs</summary>
          <ProjectText value={project.tradeoffs} />
        </details>
      ),
    ),
    make(
      "links",
      "Project links",
      (project.github || project.live || project.video) && (
        <Links project={project} video />
      ),
    ),
  ].filter(Boolean);
  if (project.models?.length) {
    const order = [
      "overview",
      "metrics",
      "technology",
      "problem-solution",
      "features",
      "architecture",
      "booking-workflow",
      "ai-models",
      "database-design",
      "challenges",
      "historical-verification",
      "technical-concepts",
      "project-outcomes",
      "technical-tradeoffs",
      "screenshots",
      "links",
    ];
    const positions = new Map(
      order.map((id, index) => [make(id, "", true).id, index]),
    );
    sections.sort(
      (a, b) =>
        (positions.get(a.id) ?? order.length) -
        (positions.get(b.id) ?? order.length),
    );
  }
  const Root = preview ? "div" : "main";
  const heroImage = preview
    ? project.cover !== architecture && project.cover
    : project.screenshots?.[0] || project.cover || architecture;
  return (
    <Root id={preview ? undefined : "main"} className="shell case-study">
      {!preview && (
        <nav className="case-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to="/#projects">All projects</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{name(project)}</span>
        </nav>
      )}
      <header className="case-hero">
        <div>
          {(project.category || project.featured) && (
            <p className="case-eyebrow">
              {[project.category, project.featured && "Featured"]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <h1>{name(project)}</h1>
          {project.subtitle && (
            <p className="case-subtitle">{project.subtitle}</p>
          )}
          {project.summary && <p className="case-lede">{project.summary}</p>}
          {(project.projectStatus || project.startDate || project.endDate) && (
            <p className="case-meta">
              {[
                project.projectStatus,
                [project.startDate, project.endDate]
                  .filter(Boolean)
                  .join(" – "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {(project.github || project.live) && <Links project={project} />}
        </div>
        {heroImage && (
          <img
            src={heroImage}
            alt={
              heroImage === architecture
                ? name(project) + " system architecture diagram"
                : heroImage === project.screenshots?.[0]
                  ? project.screenshotCaptions?.[0] ||
                    name(project) + " screenshot"
                  : name(project) + " cover"
            }
            fetchPriority="high"
          />
        )}
      </header>
      <div
        className={
          "case-layout" + (!preview && sections.length > 2 ? " with-toc" : "")
        }
      >
        {!preview && sections.length > 2 && <Toc sections={sections} />}
        <div className="case-sections">
          {sections.map(({ id, label, body }) => (
            <section
              id={id}
              className="case-section"
              key={id}
              aria-labelledby={id + "-heading"}
            >
              <h2 id={id + "-heading"}>{label}</h2>
              {body}
            </section>
          ))}
          {!preview && neighbors.some(Boolean) && (
            <nav className="case-neighbors" aria-label="Other projects">
              {neighbors.map(
                (other, i) =>
                  other && (
                    <Link
                      className="card"
                      key={other.id}
                      to={"/projects/" + other.slug}
                    >
                      <span>{i ? "Next project" : "Previous project"}</span>
                      <strong>{name(other)}</strong>
                    </Link>
                  ),
              )}
            </nav>
          )}
        </div>
      </div>
    </Root>
  );
}

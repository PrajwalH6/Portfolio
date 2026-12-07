import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Code2,
  Copy,
  MapPin,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import { MotionConfig, motion as Motion } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { title } from "../shared/catalog.js";
const display = [
  "about",
  "skills",
  "projects",
  "experience",
  "education",
  "certifications",
  "achievements",
  "coding-profiles",
  "resume",
  "contact",
];
const labels = { "coding-profiles": "Coding profiles" };
const label = (key) => labels[key] || title(key);
export const External = ({ to, children, ...props }) =>
  to ? (
    <a href={to} {...props}>
      {children}
    </a>
  ) : null;
function Tags({ values }) {
  return values?.length ? (
    <ul className="tags">
      {values.map((value, index) => (
        <li key={index}>{value}</li>
      ))}
    </ul>
  ) : null;
}
function Items({ heading, values }) {
  return values?.length ? (
    <div className="detail-block">
      <h3>{heading}</h3>
      <ul>
        {values.map((value, index) => (
          <li key={index}>{value}</li>
        ))}
      </ul>
    </div>
  ) : null;
}
function Block({ heading, value }) {
  return value ? (
    <div className="detail-block">
      <h3>{heading}</h3>
      <p>{value}</p>
    </div>
  ) : null;
}
function Image({ src, alt, ...props }) {
  return src ? <img src={src} alt={alt} loading="lazy" {...props} /> : null;
}
function Document({ src, label: description }) {
  return src ? (
    <div className="document">
      {src.split("?")[0].endsWith(".pdf") ||
      src.endsWith(".pdf") ||
      src.includes(".pdf") ? (
        <object data={src} type="application/pdf" aria-label={description}>
          <a href={src}>Open {description}</a>
        </object>
      ) : (
        <Image src={src} alt={description} />
      )}
      <a className="button ghost" href={src} download>
        <ArrowDownToLine size={16} /> Download {description}
      </a>
    </div>
  ) : null;
}
export function ProjectCard({ project, preview }) {
  return (
    <article className="project-card card">
      <div className="project-cover">
        {project.cover ? (
          <Image src={project.cover} alt={project.title + " cover"} />
        ) : (
          <Code2 aria-hidden="true" size={40} />
        )}
      </div>
      <div className="project-info">
        <div className="muted small">
          {[
            project.category,
            project.featured ? "Featured" : null,
            project.status,
          ]
            .filter(Boolean)
            .join(" / ")}
        </div>
        <h3>{project.title}</h3>
        <p>{project.summary}</p>
        <Tags values={project.stack} />
        {!preview && (
          <Link className="text-link" to={"/projects/" + project.slug}>
            View project <ArrowUpRight size={16} />
          </Link>
        )}
      </div>
    </article>
  );
}
function Projects({ rows, preview }) {
  const [filter, setFilter] = useState("");
  const options = [
    ...new Set(
      rows.flatMap((row) =>
        [row.category, ...(row.stack || [])].filter(Boolean),
      ),
    ),
  ].sort();
  const visible = rows.filter(
    (row) => !filter || row.category === filter || row.stack?.includes(filter),
  );
  return (
    <>
      {options.length > 0 && (
        <label className="filter">
          Filter projects
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="">All technologies and categories</option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
      )}
      <div className="cards">
        {visible.map((project) => (
          <ProjectCard key={project.id} project={project} preview={preview} />
        ))}
      </div>
      {!visible.length && <p>No projects match this filter.</p>}
    </>
  );
}
function ProjectPage({ project }) {
  return (
    <main id="main" className="shell section detail">
      <Link to="/#projects" className="text-link">
        <ArrowLeft size={18} /> All projects
      </Link>
      <header>
        <p className="eyebrow">{project.category || "Project"}</p>
        <h1>{project.title}</h1>
        <p className="lede">{project.summary}</p>
        <Tags values={project.stack} />
        <div className="actions">
          <External to={project.github} className="button ghost">
            GitHub <ArrowUpRight size={16} />
          </External>
          <External to={project.live} className="button">
            Live demo <ArrowUpRight size={16} />
          </External>
          <External to={project.video} className="button ghost">
            Watch demo
          </External>
        </div>
      </header>
      <Image
        src={project.cover}
        alt={project.title + " cover"}
        className="detail-cover"
      />
      <p className="muted">
        {[project.status, project.startDate, project.endDate]
          .filter(Boolean)
          .join(" / ")}
      </p>
      {[
        ["Overview", "description"],
        ["Problem", "problem"],
        ["Solution", "solution"],
        ["My contribution", "contribution"],
        ["Architecture", "architecture"],
        ["Challenges and learnings", "learnings"],
      ].map(([heading, key]) => (
        <Block key={key} heading={heading} value={project[key]} />
      ))}
      <Items heading="Key features" values={project.features} />
      {project.screenshots?.length > 0 && (
        <section>
          <h2>Gallery</h2>
          <div className="cards">
            {project.screenshots.map((src, index) => (
              <a key={index} href={src}>
                <Image
                  src={src}
                  alt={project.title + " screenshot " + (index + 1)}
                />
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
function SectionContent({ name, rows, preview }) {
  if (name === "projects") return <Projects rows={rows} preview={preview} />;
  if (name === "skills") {
    const groups = new Map();
    for (const row of rows) {
      const category = row.category || "Technical skills";
      groups.set(category, [...(groups.get(category) || []), row]);
    }
    return (
      <div className="cards">
        {Array.from(groups).map(([category, items]) => (
          <article className="card padded" key={category}>
            <h3>{category}</h3>
            <Tags
              values={items.map((row) =>
                [row.icon, row.name, row.proficiency].filter(Boolean).join(" "),
              )}
            />
          </article>
        ))}
      </div>
    );
  }
  if (name === "about") {
    const row = rows[0];
    return (
      <div className="card padded about-content">
        {row.status && <p className="eyebrow">{row.status}</p>}
        {row.introduction && <p className="lede">{row.introduction}</p>}
        {row.biography && <p>{row.biography}</p>}
        <Block heading="Career objectives" value={row.objectives} />
        <Items heading="Technical interests" values={row.interests} />
        <Items heading="Highlights" values={row.highlights} />
      </div>
    );
  }
  if (name === "resume") {
    const row = rows[0];
    return (
      <>
        <p className="muted">
          {[row.version, row.lastUpdated && "Updated " + row.lastUpdated]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <Document src={row.file} label="résumé" />
      </>
    );
  }
  return (
    <div className={name === "experience" ? "timeline" : "cards"}>
      {rows.map((row) => (
        <article key={row.id} className="card padded record">
          <Image
            src={row.logo || row.image}
            alt={
              (row.company || row.institution || row.title || "Item") + " image"
            }
          />
          <h3>
            {row.role || row.degree || row.title || row.platform || row.company}
          </h3>
          <p className="muted">
            {[
              row.company,
              row.institution,
              row.specialization,
              row.organization,
              row.type,
              row.grade,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="muted small">
            {[
              row.startDate || row.startYear || row.issueDate || row.date,
              row.current
                ? "Present"
                : row.endDate || row.endYear || row.expiryDate,
            ]
              .filter(Boolean)
              .join(" – ")}
          </p>
          {row.credentialId && <p>Credential ID {row.credentialId}</p>}
          {row.description && <p>{row.description}</p>}
          <Tags values={row.technologies} />
          {[
            "responsibilities",
            "accomplishments",
            "coursework",
            "statistics",
          ].map((key) => (
            <Items key={key} heading={title(key)} values={row[key]} />
          ))}
          <External
            to={row.verification || row.link || row.url}
            className="text-link"
          >
            {row.verification ? "Verify credential" : "Visit link"}{" "}
            <ArrowUpRight size={16} />
          </External>
          <Document
            src={row.file || row.document}
            label={name === "certifications" ? "certificate" : "document"}
          />
        </article>
      ))}
    </div>
  );
}
export function Portfolio({ content, preview = false }) {
  const location = useLocation();
  const profile = content.profile?.[0] || {};
  const settings = content.settings?.[0] || {};
  const resume = content.resume?.[0];
  const socials = [
    ...Object.entries({
      GitHub: profile.github,
      LinkedIn: profile.linkedin,
      LeetCode: profile.leetcode,
    })
      .filter(([, url]) => url)
      .map(([platform, url]) => ({ platform, url })),
    ...(content["social-links"] || []),
  ];
  const contact = !!(
    profile.email ||
    socials.length ||
    profile.location ||
    settings.phone
  );
  const order = [
    ...new Set([
      ...(settings.sectionOrder || []).filter((key) => display.includes(key)),
      ...display,
    ]),
  ].filter((key) => (key === "contact" ? contact : content[key]?.length));
  const [theme, setTheme] = useState("dark");
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState("home");
  const [copied, setCopied] = useState("");
  const detail = location.pathname.startsWith("/projects/") && !preview;
  const project = detail
    ? content.projects?.find(
        (item) =>
          "/projects/" + item.slug === location.pathname.replace(/\/$/, ""),
      )
    : null;
  useEffect(() => {
    if (!preview) {
      const saved = localStorage.getItem("portfolio-theme");
      if (saved === "light") setTheme(saved);
    }
  }, [preview]);
  useEffect(() => {
    if (preview) return;
    document.documentElement.dataset.theme = theme;
  }, [theme, preview]);
  useEffect(() => {
    if (preview) return;
    const heading =
      project?.title ||
      profile.name ||
      settings.siteTitle ||
      "Developer portfolio";
    document.title = project
      ? heading + " | " + (profile.name || "Portfolio")
      : heading;
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [
    location.pathname,
    location.hash,
    profile.name,
    project,
    settings.siteTitle,
    preview,
  ]);
  useEffect(() => {
    if (preview || detail || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    for (const item of document.querySelectorAll("main > [id]"))
      observer.observe(item);
    return () => observer.disconnect();
  }, [preview, detail]);
  const name = profile.name || settings.siteTitle || "Developer portfolio";
  const initials = profile.name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const unknown = !preview && !detail && location.pathname !== "/";
  return (
    <MotionConfig reducedMotion="user">
      <div className="portfolio">
        {!preview && (
          <>
            <a className="skip" href="#main">
              Skip to content
            </a>
            <header className="site-header">
              <div className="shell nav">
                <Link to="/#home" className="wordmark">
                  <span className="mark">
                    {initials || <Code2 size={18} />}
                  </span>
                  <span>{name}</span>
                </Link>
                <button
                  type="button"
                  className="icon-button menu-toggle"
                  aria-label="Toggle navigation"
                  aria-expanded={menu}
                  onClick={() => setMenu(!menu)}
                >
                  <Menu size={21} />
                </button>
                <nav
                  className={menu ? "nav-links open" : "nav-links"}
                  aria-label="Portfolio navigation"
                >
                  {["home", ...order].map((key) => (
                    <a
                      key={key}
                      aria-current={
                        !detail && active === key ? "location" : undefined
                      }
                      href={(detail || unknown ? "/" : "") + "#" + key}
                      onClick={() => setMenu(false)}
                    >
                      {label(key)}
                    </a>
                  ))}
                </nav>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={
                    theme === "dark"
                      ? "Switch to light theme"
                      : "Switch to dark theme"
                  }
                  onClick={() => {
                    const next = theme === "dark" ? "light" : "dark";
                    setTheme(next);
                    localStorage.setItem("portfolio-theme", next);
                  }}
                >
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                {resume?.file && (
                  <a
                    className="button ghost nav-resume"
                    href={resume.file}
                    download
                  >
                    Résumé <ArrowDownToLine size={16} />
                  </a>
                )}
              </div>
            </header>
          </>
        )}
        {project ? (
          <ProjectPage project={project} />
        ) : detail || unknown ? (
          <main id="main" className="shell section">
            <h1>Page not found</h1>
            <Link to="/">Return to the portfolio</Link>
          </main>
        ) : (
          <main id="main" className="shell">
            <section
              id="home"
              className={"hero " + (!profile.name ? "empty-hero" : "")}
            >
              <div className="hero-copy">
                {profile.availability && (
                  <p className="availability">
                    <span />
                    {profile.availability}
                  </p>
                )}
                {profile.designation && (
                  <p className="eyebrow">{profile.designation}</p>
                )}
                <h1>{name}</h1>
                {profile.introduction && (
                  <p className="lede">{profile.introduction}</p>
                )}
                {profile.location && (
                  <p className="location">
                    <MapPin size={16} /> {profile.location}
                  </p>
                )}
                <div className="actions">
                  {content.projects?.length > 0 && (
                    <a href="#projects" className="button">
                      View projects <ArrowDown size={16} />
                    </a>
                  )}
                  {resume?.file && (
                    <a className="button ghost" href={resume.file} download>
                      Download résumé <ArrowDownToLine size={16} />
                    </a>
                  )}
                </div>
                {socials.length > 0 && (
                  <div className="socials">
                    {socials.map(({ platform, url }, index) => (
                      <External to={url} key={index}>
                        {platform} <ArrowUpRight size={13} />
                      </External>
                    ))}
                  </div>
                )}
                {profile.email && (
                  <a className="text-link" href={"mailto:" + profile.email}>
                    {profile.email}
                  </a>
                )}
              </div>
              {profile.photo && (
                <div className="portrait">
                  <img
                    src={profile.photo}
                    alt={name}
                    width="400"
                    height="400"
                    fetchPriority="high"
                  />
                </div>
              )}
            </section>
            {order.map((key) => (
              <Motion.section
                layout={false}
                id={key}
                className="section"
                key={key}
              >
                <h2>{label(key)}</h2>
                {key === "contact" ? (
                  <div className="card padded">
                    <div className="actions">
                      {profile.email && (
                        <>
                          <a
                            className="button"
                            href={"mailto:" + profile.email}
                          >
                            Email me <ArrowUpRight size={16} />
                          </a>
                          <button
                            className="button ghost"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(
                                  profile.email,
                                );
                                setCopied("Email copied");
                              } catch {
                                setCopied("Copy unavailable");
                              }
                            }}
                          >
                            <Copy size={16} /> Copy email
                          </button>
                          <span role="status">{copied}</span>
                        </>
                      )}
                      {socials.map(({ platform, url }, index) => (
                        <External className="button ghost" to={url} key={index}>
                          {platform}
                        </External>
                      ))}
                    </div>
                    {profile.email && <p>{profile.email}</p>}
                    {settings.phone && <p>{settings.phone}</p>}
                    {profile.location && <p>{profile.location}</p>}
                  </div>
                ) : (
                  <SectionContent
                    name={key}
                    rows={content[key]}
                    preview={preview}
                  />
                )}
              </Motion.section>
            ))}
          </main>
        )}
        {!preview && (
          <footer className="site-footer">
            <div className="shell">
              <span>
                © {new Date().getFullYear()} {name}
              </span>
              <div className="socials">
                {socials.map(({ platform, url }, index) => (
                  <External to={url} key={index}>
                    {platform}
                  </External>
                ))}
              </div>
              <a href={detail || unknown ? "/#home" : "#home"}>Back to top ↑</a>
            </div>
          </footer>
        )}
      </div>
    </MotionConfig>
  );
}

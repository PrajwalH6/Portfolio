import React, { useEffect, useRef, useState } from "react";
import portraitSticker from "./portrait-sticker.webp";
import ArrowDown from "lucide-react/dist/esm/icons/arrow-down.js";
import ArrowDownToLine from "lucide-react/dist/esm/icons/arrow-down-to-line.js";
import ArrowUpRight from "lucide-react/dist/esm/icons/arrow-up-right.js";
import Code2 from "lucide-react/dist/esm/icons/code-xml.js";
import Copy from "lucide-react/dist/esm/icons/copy.js";
import Mail from "lucide-react/dist/esm/icons/mail.js";
import Github from "lucide-react/dist/esm/icons/github.js";
import Linkedin from "lucide-react/dist/esm/icons/linkedin.js";
import ChevronDown from "lucide-react/dist/esm/icons/chevron-down.js";
import MapPin from "lucide-react/dist/esm/icons/map-pin.js";
import Menu from "lucide-react/dist/esm/icons/menu.js";
import Moon from "lucide-react/dist/esm/icons/moon.js";
import Sun from "lucide-react/dist/esm/icons/sun.js";
import { Link, useLocation } from "react-router-dom";
import { title } from "../shared/catalog.js";
import { SkillCards } from "./skills.jsx";
import { ProjectCard, ProjectPage } from "./project-showcase.jsx";
export { ProjectCard } from "./project-showcase.jsx";
import { Certificates } from "./certificates.jsx";
import { usePortfolioMotion } from "./portfolio-motion.js";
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
      {preview && options.length > 0 && (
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
      <div className={preview ? "project-grid cards" : "project-flows"}>
        {visible.map((project) => (
          <ProjectCard key={project.id} project={project} preview={preview} />
        ))}
      </div>
      {!visible.length && <p>No projects match this filter.</p>}
    </>
  );
}
function SectionContent({ name, rows, preview }) {
  if (name === "projects") return <Projects rows={rows} preview={preview} />;
  if (name === "skills") return <SkillCards rows={rows} />;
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
    <div
      className={
        ["experience", "education"].includes(name)
          ? "timeline portfolio-timeline"
          : "cards"
      }
    >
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
  const showSticker =
    !preview &&
    profile.photo?.endsWith("/4a7e0344-d037-44be-a3c1-5532f649c40d.jpg");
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
  const linkedin =
    !preview &&
    socials.find(
      ({ url }) => url && /^https?:\/\/(?:[\w-]+\.)*linkedin\.com\//i.test(url),
    );
  const heroSocials = socials.filter(({ url }) => url !== linkedin?.url);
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
  const navigation = useRef(null);
  const surface = useRef(null);
  usePortfolioMotion(surface, preview);
  const toggle = useRef(null);
  const sectionKey = order.join("|");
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
    if (preview) return;
    const system = window.matchMedia?.("(prefers-color-scheme: light)");
    const sync = () => {
      let saved;
      try {
        saved = localStorage.getItem("portfolio-theme");
      } catch {
        // Use the system preference when storage is unavailable.
      }
      const next =
        saved === "dark" || saved === "light"
          ? saved
          : system?.matches
            ? "light"
            : "dark";
      document.documentElement.dataset.portfolioTheme = next;
      setTheme(next);
    };
    sync();
    system?.addEventListener("change", sync);
    return () => system?.removeEventListener("change", sync);
  }, [preview]);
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
  }, [preview, detail, sectionKey]);
  useEffect(() => {
    const header = navigation.current;
    if (preview || !header) return;
    let frame;
    const update = () => {
      frame = undefined;
      const max = document.documentElement.scrollHeight - innerHeight;
      header.dataset.scrolled = String(window.scrollY > 12);
      header.style.setProperty(
        "--page-progress",
        String(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0),
      );
    };
    const schedule = () => {
      if (frame === undefined) frame = requestAnimationFrame(update);
    };
    const resize =
      "ResizeObserver" in window ? new ResizeObserver(schedule) : null;
    resize?.observe(document.body);
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      resize?.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [preview, location.pathname]);
  useEffect(() => {
    if (
      preview ||
      !("IntersectionObserver" in window) ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    )
      return;
    const targets = [
      ...document.querySelectorAll(
        detail
          ? ".portfolio-bento .case-primary-tech"
          : ".portfolio-bento main > .section > h2, .portfolio-bento .project-card, .portfolio-bento .certificate-summary-row, .portfolio-bento .skill-card, .portfolio-bento .portfolio-timeline .record",
      ),
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("portfolio-revealed");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.12 },
    );
    for (const target of targets)
      if (detail || target.getBoundingClientRect().top >= window.innerHeight)
        observer.observe(target);
    return () => observer.disconnect();
  }, [preview, detail, sectionKey, location.pathname]);
  useEffect(() => {
    if (!menu) return;
    const dismiss = (event) => {
      if (event.key === "Escape") {
        setMenu(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [menu]);
  const headline =
    profile.designation ||
    profile.introduction?.match(/^I am an? (.{8,110}?) with /i)?.[1];
  const introduction =
    preview && !profile.designation && headline
      ? profile.introduction?.replace(
          /^I am an? .{8,110}? with a strong interest in /i,
          "I’m interested in ",
        )
      : profile.introduction;
  const name = profile.name || settings.siteTitle || "Developer portfolio";
  const shortBio =
    !preview && !profile.designation && headline?.includes(" at ")
      ? headline.replace(/ student at /i, " · ")
      : null;
  const initials = profile.name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const unknown = !preview && !detail && location.pathname !== "/";
  return (
    <>
      <div
        ref={surface}
        className={
          preview
            ? "portfolio"
            : "portfolio portfolio-bento portfolio-interactive"
        }
      >
        {!preview && (
          <>
            <a className="skip" href="#main">
              Skip to content
            </a>
            <header className="site-header" ref={navigation}>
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
                  ref={toggle}
                  aria-controls="portfolio-navigation"
                  aria-label="Toggle navigation"
                  aria-expanded={menu}
                  onClick={() => setMenu(!menu)}
                >
                  <Menu size={21} />
                </button>
                <nav
                  className={menu ? "nav-links open" : "nav-links"}
                  id="portfolio-navigation"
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
                    document.documentElement.dataset.portfolioTheme = next;
                    try {
                      localStorage.setItem("portfolio-theme", next);
                    } catch {
                      // The selected theme still applies to the current page.
                    }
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
          <ProjectPage
            key={project.id}
            project={project}
            projects={content.projects}
          />
        ) : detail || unknown ? (
          <main id="main" className="shell section">
            <h1>Page not found</h1>
            <Link to="/">Return to the portfolio</Link>
          </main>
        ) : (
          <main id="main" className={preview ? "shell" : "shell bento-home"}>
            <section
              id="home"
              className={[
                "hero",
                !profile.name && "empty-hero",
                profile.photo && "hero-with-photo",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="hero-copy">
                {profile.availability && (
                  <p className="availability">
                    <span />
                    {profile.availability}
                  </p>
                )}
                <h1>
                  {preview ? name : <span className="name-reveal">{name}</span>}
                </h1>
                {(preview ? headline : profile.designation) && (
                  <p className="hero-headline">
                    {preview ? headline : profile.designation}
                  </p>
                )}
                {shortBio && (
                  <details className="hero-bio">
                    <summary>
                      {shortBio} <ChevronDown size={16} aria-hidden="true" />
                    </summary>
                    <p className="lede profile-introduction">{introduction}</p>
                  </details>
                )}
                {!shortBio && introduction && (
                  <p className={preview ? "lede" : "lede profile-introduction"}>
                    {introduction}
                  </p>
                )}
                {profile.location && (
                  <p className="location">
                    <MapPin size={16} /> {profile.location}
                  </p>
                )}
                <div className="actions hero-actions">
                  {linkedin ? (
                    <External
                      to={linkedin.url}
                      className="button linkedin-action"
                      data-magnetic=""
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Linkedin size={19} aria-hidden="true" />
                      LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
                    </External>
                  ) : (
                    content.projects?.length > 0 && (
                      <a
                        href="#projects"
                        className="button"
                        data-magnetic={preview ? undefined : ""}
                      >
                        View projects <ArrowDown size={16} />
                      </a>
                    )
                  )}
                  {heroSocials.map(({ platform, url }, index) => (
                    <External
                      className="hero-social-action"
                      to={url}
                      key={index}
                    >
                      {platform === "GitHub" && (
                        <Github size={19} aria-hidden="true" />
                      )}
                      {platform} <ArrowUpRight size={14} aria-hidden="true" />
                    </External>
                  ))}
                  {resume?.file && (
                    <a className="button ghost" href={resume.file} download>
                      Download résumé <ArrowDownToLine size={16} />
                    </a>
                  )}
                  {contact && (
                    <a href="#contact" className="button ghost">
                      Contact me <Mail size={16} aria-hidden="true" />
                    </a>
                  )}
                </div>
                {preview && profile.email && (
                  <a className="text-link" href={"mailto:" + profile.email}>
                    {profile.email}
                  </a>
                )}
              </div>
              {profile.photo && (
                <div className={showSticker ? "portrait sticker" : "portrait"}>
                  <img
                    src={showSticker ? portraitSticker : profile.photo}
                    alt={name}
                    width={showSticker ? 720 : 400}
                    height={showSticker ? 710 : 400}
                    fetchPriority="high"
                  />
                </div>
              )}
            </section>
            {order.map((key) => (
              <section id={key} className="section" key={key}>
                <h2>
                  {key === "certifications"
                    ? "Certifications & Achievements"
                    : label(key)}
                </h2>
                {key === "certifications" ? (
                  <Certificates
                    rows={content.certifications}
                    achievementCount={content.achievements?.length}
                    compact={!preview}
                  />
                ) : key === "contact" ? (
                  <div className="card padded contact-panel">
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
              </section>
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
              {profile.email && (
                <a className="footer-email" href={"mailto:" + profile.email}>
                  {profile.email}
                </a>
              )}
              <a
                className="footer-top button ghost"
                href={detail || unknown ? "/#home" : "#home"}
              >
                Back to top ↑
              </a>
            </div>
          </footer>
        )}
      </div>
    </>
  );
}

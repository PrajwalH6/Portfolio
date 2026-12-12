import React from "react";
import { technologies } from "../shared/skills.js";
import Code from "lucide-react/dist/esm/icons/code-xml.js";
import Network from "lucide-react/dist/esm/icons/network.js";
import Activity from "lucide-react/dist/esm/icons/activity.js";
import Database from "lucide-react/dist/esm/icons/database.js";
import Box from "lucide-react/dist/esm/icons/box.js";

const groups = {
  "Programming languages": "Programming Languages",
  "Cloud & DevOps": "DevOps",
  "Data & AI": "Machine Learning",
  Tools: "Libraries and Tools",
};
const brandColors = {
  react: "#149eca",
  nodejs: "#417e38",
  python: "#3776ab",
  rust: "#a74424",
  javascript: "#a78a00",
  typescript: "#3178c6",
  html5: "#e34f26",
  css3: "#1572b6",
  mongodb: "#368452",
  postgresql: "#336791",
  docker: "#2496ed",
  git: "#de4c36",
  github: "#4d5767",
  fastapi: "#009688",
  numpy: "#4d77cf",
  pandas: "#5b5292",
};
const extra = [
  [
    "Next.js",
    "nextjs",
    "Frontend",
    "#49576a",
    "Next.js 15.5.9",
    "Next.js App Router",
    "NextJS",
    "Next JS",
  ],
  [
    "Node.js",
    "nodejs",
    "Backend",
    "#417e38",
    "Node.js runtime",
    "Node",
    "NodeJS",
    "Node JS",
  ],
  ["Google Gemini", "googlegemini", "Machine Learning", "#5565d9", "Gemini"],
  ["Neon", "neon", "Databases", "#198358"],
  ["Clerk", "clerk", "Authentication", "#6556d9"],
  ["pgvector", null, "Databases", "#336791"],
  ["GPT-OSS-120B", null, "Machine Learning", "#ea6147"],
  [
    "Retrieval-Augmented Generation",
    null,
    "Machine Learning",
    "#5565d9",
    "RAG",
  ],
  ["Vector Embeddings", null, "Machine Learning", "#5565d9"],
  ["Semantic Search", null, "Machine Learning", "#5565d9"],
  ["LLM Tool Calling", null, "Machine Learning", "#5565d9"],
  ["Apache Kafka", "apachekafka", "Backend", "#5147a8", "Kafka"],
  ["SQL", null, "Databases", "#356aa0", "Structured Query Language"],
  ["kafka-python", null, "Libraries and Tools", "#356aa0"],
  ["Kafka Admin API", null, "Networking", "#5147a8"],
  ["Kafka Consumer API", null, "Networking", "#5147a8"],
  ["Python Threading", null, "Libraries and Tools", "#356aa0"],
  ["Message Queues", null, "Networking", "#5147a8"],
  ["Web Dashboard", null, "Frontend", "#356aa0"],
  ["Java", "java", "Programming Languages", "#d44435", "Java 21"],
  ["Spring Boot", "spring", "Backend", "#679e32", "Spring Boot 3.2.3"],
  ["Spring MVC", "spring", "Backend", "#679e32"],
  ["Spring Security", "spring", "Backend", "#679e32"],
  ["Spring Data JPA", "spring", "Backend", "#679e32"],
  ["Spring Boot Actuator", "spring", "Libraries and Tools", "#679e32"],
  ["Spring Boot Test", "spring", "Libraries and Tools", "#679e32"],
  ["Thymeleaf", "thymeleaf", "Frontend", "#005f0f"],
  ["H2 Database", null, "Databases", "#4969af", "H2"],
  ["Maven", "maven", "Libraries and Tools", "#bd2048", "Apache Maven"],
  ["Lombok", null, "Libraries and Tools", "#bd2048", "Project Lombok"],
  ["GitHub Actions", "githubactions", "DevOps", "#2088ff", "Actions"],
  [
    "scikit-learn",
    "scikitlearn",
    "Machine Learning",
    "#f89939",
    "sklearn",
    "scikit learn",
  ],
  ["NGINX", "nginx", "Networking", "#009639", "Nginx Proxy"],
  ["Redux", "redux", "Frontend", "#764abc", "Redux Toolkit"],
  ["XGBoost", null, "Machine Learning", "#58a6ff", "XGB"],
  ["Joblib", null, "Machine Learning", "#58a6ff"],
  ["Vercel", "vercel", "Cloud and Deployment", "#454c56"],
  ["Docker Compose", "docker", "DevOps", "#2496ed", "Compose"],
  [
    "Model Context Protocol (MCP)",
    null,
    "Networking",
    "#22a699",
    "MCP",
    "Model Context Protocol",
  ],
  ["TLS/HTTPS", null, "Networking", "#22a699", "TLS", "HTTPS"],
  [
    "Server-Sent Events (SSE)",
    null,
    "Networking",
    "#22a699",
    "SSE",
    "Server Sent Events",
  ],
  ["JSON-RPC", null, "Networking", "#22a699", "JSON RPC"],
  ["libpcap", null, "Networking", "#22a699"],
  ["Etherparse", null, "Networking", "#22a699"],
  ["Tokio", null, "Libraries and Tools", "#58a6ff"],
  ["Ratatui", null, "Libraries and Tools", "#58a6ff"],
  ["Groq API", null, "Machine Learning", "#ea6147", "Groq"],
].map(([name, icon, category, color, ...aliases]) => ({
  name,
  icon,
  category,
  color,
  aliases,
}));

const fallbackFor = (category) =>
  ({
    Networking: Network,
    Databases: Database,
    "Machine Learning": Activity,
    DevOps: Box,
  })[category] || Code;
export const technologyRegistry = [
  ...technologies.filter(
    ({ name }) => !["Vercel", "Next.js", "Node.js"].includes(name),
  ),
  ...extra,
]
  .map((entry) => {
    const category = groups[entry.category] || entry.category;
    return {
      ...entry,
      category,
      color: entry.color || brandColors[entry.icon] || "#6899df",
      fallback: fallbackFor(category),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
const key = (name) => name.trim().toLowerCase().replace(/\s+/g, " ");
const byName = new Map(
  technologyRegistry.flatMap((entry) =>
    [entry.name, ...entry.aliases].map((name) => [key(name), entry]),
  ),
);
export function projectTechnology(name) {
  return (
    byName.get(key(name)) || {
      name,
      aliases: [],
      category: "Libraries and Tools",
      color: "#6899df",
      fallback: Code,
    }
  );
}
export const technologyKey = (name) => key(projectTechnology(name).name);
export function TechnologyIcon({ name }) {
  const { icon, fallback: Fallback, color } = projectTechnology(name);
  return (
    <span
      className="project-tech-icon"
      aria-hidden="true"
      style={{ "--technology-color": color }}
    >
      {icon ? (
        <img
          src={"/skill-logos/" + icon + ".svg"}
          width="20"
          height="20"
          alt=""
          loading="lazy"
        />
      ) : (
        <Fallback size={18} />
      )}
    </span>
  );
}
export function TechnologyChips({ names = [] }) {
  return (
    <ul className="project-tech-chips">
      {names.map((name, i) => (
        <li
          key={name + i}
          title={name}
          style={{ "--chip-delay": Math.min(i, 6) * 26 + "ms" }}
        >
          <TechnologyIcon name={name} />
          <span>{name}</span>
        </li>
      ))}
    </ul>
  );
}

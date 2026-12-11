// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Portfolio, ProjectCard } from "../src/portfolio.jsx";
afterEach(cleanup);
const example = {
  id: "fixture",
  slug: "accessible-app",
  title: "Accessible app",
  summary: "Local test fixture",
  stack: ["React"],
  category: "Web",
};
it("links to a project and omits unavailable actions", () => {
  render(
    <MemoryRouter>
      <ProjectCard project={example} />
    </MemoryRouter>,
  );
  expect(
    screen
      .getByRole("link", { name: "View Project Details" })
      .getAttribute("href"),
  ).toBe("/projects/accessible-app");
  expect(screen.queryByText("Live demo")).toBeNull();
});
it("displays a project detail page and its supplied links", () => {
  window.scrollTo = vi.fn();
  render(
    <MemoryRouter initialEntries={["/projects/accessible-app"]}>
      <Portfolio
        content={{
          projects: [
            {
              ...example,
              live: "https://example.org",
              problem: "Test problem",
            },
          ],
        }}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "Accessible app" })).toBeTruthy();
  expect(
    screen.getAllByRole("link", { name: "Live demo" })[0].getAttribute("href"),
  ).toBe("https://example.org");
});
it("opens mobile navigation and hides empty sections", () => {
  window.scrollTo = vi.fn();
  render(
    <MemoryRouter>
      <Portfolio content={{ projects: [example] }} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link", { name: "Experience" })).toBeNull();
  const menu = screen.getByRole("button", { name: "Toggle navigation" });
  fireEvent.click(menu);
  expect(menu.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("link", { name: "Projects" })).toBeTruthy();
});

it("renders safe project Markdown, structured results and logo aliases", () => {
  window.scrollTo = vi.fn();
  render(
    <MemoryRouter initialEntries={["/projects/accessible-app"]}>
      <Portfolio
        content={{
          projects: [
            {
              ...example,
              displayTitle: "Short case study",
              subtitle: "A subtitle",
              stack: ["ReactJS"],
              status: "published",
              description:
                "**Important**\n\n[Unsafe](javascript:alert%281%29) <script>bad</script>\n\n| Value | Unit |\n| --- | --- |\n| 3 | packets |",
              results: [{ label: "3 packets", value: 97.14, highlight: true }],
              resultsUnit: "%",
            },
          ],
        }}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: "Short case study" }),
  ).toBeTruthy();
  expect(screen.getByText("Important").tagName).toBe("STRONG");
  expect(screen.getByText("Unsafe").getAttribute("href")).toBeNull();
  expect(document.querySelector("script")).toBeNull();
  expect(
    document.querySelector('img[src="/skill-logos/react.svg"]'),
  ).toBeTruthy();
  expect(screen.getByText("Experimental results data")).toBeTruthy();
  expect(screen.queryByText("published")).toBeNull();
});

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
    screen.getByRole("link", { name: "View project" }).getAttribute("href"),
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
    screen.getByRole("link", { name: "Live demo" }).getAttribute("href"),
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

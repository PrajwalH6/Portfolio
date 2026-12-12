import React, { lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Portfolio } from "./portfolio.jsx";
import content from "#portfolio-content";
import { useLocalContent } from "./local-content.js";
import "./style.css";
import "./bento.css";
import "./interaction.css";
const Admin = lazy(() => import("./admin.jsx"));
function LocalPortfolio() {
  const { content, error } = useLocalContent();
  return content ? (
    <Portfolio content={content} />
  ) : (
    <main className="shell section" role="status">
      {error || "Loading portfolio…"}
    </main>
  );
}

const element = (
  <BrowserRouter>
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense
            fallback={
              <main className="shell section" role="status">
                Loading dashboard…
              </main>
            }
          >
            <Admin />
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          import.meta.env.DEV ? (
            <LocalPortfolio />
          ) : (
            <Portfolio content={content} />
          )
        }
      />
    </Routes>
  </BrowserRouter>
);
const root = document.getElementById("root");
if (root.hasChildNodes()) hydrateRoot(root, element);
else createRoot(root).render(element);

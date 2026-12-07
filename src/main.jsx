import React, { lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Portfolio } from "./portfolio.jsx";
import content from "../.generated/portfolio.json";
import "./style.css";
const Admin = lazy(() => import("./admin.jsx"));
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
      <Route path="*" element={<Portfolio content={content} />} />
    </Routes>
  </BrowserRouter>
);
const root = document.getElementById("root");
if (root.hasChildNodes()) hydrateRoot(root, element);
else createRoot(root).render(element);

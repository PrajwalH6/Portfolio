import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { Portfolio } from "../src/portfolio.jsx";
import content from "../.generated/portfolio.json";
export const render = (path) =>
  renderToString(
    <StaticRouter location={path}>
      <Portfolio content={content} />
    </StaticRouter>,
  );
export { content };

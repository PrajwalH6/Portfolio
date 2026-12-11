import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  publicDir: ".generated/public",
  resolve: {
    alias: {
      "#portfolio-content": fileURLToPath(
        new URL("./.generated/portfolio.json", import.meta.url),
      ),
    },
  },
  optimizeDeps: {
    entries: ["index.html"],
    exclude: ["lucide-react"],
    holdUntilCrawlEnd: false,
  },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/server/**",
        "**/api/**",
        "**/content/**",
        "**/utils/*.pdf",
        "**/.portfolio-local/**",
      ],
    },
  },
  ssr: {
    noExternal: ["lucide-react"],
  },
});

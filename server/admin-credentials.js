import { readFileSync } from "node:fs";
import { HttpError } from "./http.js";

export function adminCredentials() {
  if (
    process.env.ADMIN_EMAIL ||
    process.env.ADMIN_PASSWORD ||
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL === "1"
  ) {
    return checked(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  }
  try {
    const { email, password } = JSON.parse(
      readFileSync(
        new URL("./admin-credentials.local.json", import.meta.url),
        "utf8",
      ),
    );
    return checked(email, password);
  } catch {
    throw new HttpError(
      503,
      "Set your email and password in server/admin-credentials.local.json.",
    );
  }
}

function checked(email, password) {
  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    throw new HttpError(503, "Administrator credentials are incomplete.");
  }
  return { email: email.trim().toLowerCase(), password };
}

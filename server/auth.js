import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { adminCredentials } from "./admin-credentials.js";
import { appOrigin, body, config, HttpError, json } from "./http.js";

const secure = () =>
  process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const cookieName = () => (secure() ? "__Host-" : "") + "portfolio_session";
const sessionAge = 3600;

function equal(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const digest = (value) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function sign(payload) {
  const secret = config("SESSION_SECRET");
  if (Buffer.byteLength(secret) < 32)
    throw new HttpError(503, "Session configuration is incomplete");
  const { email, password } = adminCredentials();
  return createHmac("sha256", secret)
    .update(JSON.stringify([email, password, payload]))
    .digest("base64url");
}

export function seal(data, seconds) {
  const payload = Buffer.from(
    JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 }),
  ).toString("base64url");
  return payload + "." + sign(payload);
}

export function unseal(value) {
  if (!value || value.length > 4000) return null;
  const [payload, sig, extra] = value.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  try {
    if (!equal(sig, sign(payload))) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url"));
    return decoded.exp > Date.now() ? decoded : null;
  } catch {
    return null;
  }
}

function write(res, value, age) {
  res.setHeader("Set-Cookie", [
    cookieName() +
      "=" +
      value +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
      age +
      (secure() ? "; Secure" : ""),
  ]);
}

export function session(req) {
  const value = req.headers.cookie
    ?.split(/;\s*/)
    .find((part) => part.startsWith(cookieName() + "="))
    ?.split("=")[1];
  const user = unseal(value);
  return user?.kind === "session" &&
    typeof user.login === "string" &&
    typeof user.csrf === "string"
    ? user
    : null;
}

export function authorize(req) {
  const user = session(req);
  if (!user) throw new HttpError(401, "Sign in to manage this portfolio");
  if (
    !["GET", "HEAD"].includes(req.method) &&
    (!equal(req.headers.origin, appOrigin()) ||
      !equal(req.headers["x-csrf-token"], user.csrf))
  )
    throw new HttpError(403, "Request verification failed");
  return user;
}

export async function auth(req, res, route) {
  if (route === "session" && req.method === "GET") {
    const user = session(req);
    return json(res, {
      user: user ? { login: user.login, csrf: user.csrf } : null,
    });
  }
  if (route === "logout" && req.method === "POST") {
    authorize(req);
    write(res, "", 0);
    return json(res, { ok: true });
  }
  if (route === "login" && req.method === "POST") {
    if (!equal(req.headers.origin, appOrigin()))
      throw new HttpError(403, "Request verification failed");
    const input = await body(req, 8192);
    const { email, password } = adminCredentials();
    const validEmail = equal(
      typeof input?.email === "string"
        ? input.email.trim().toLowerCase()
        : null,
      email,
    );
    const validPassword = equal(input?.password, password);
    if (!validEmail || !validPassword)
      throw new HttpError(401, "Incorrect email or password");
    const user = { login: email, csrf: randomBytes(32).toString("base64url") };
    write(res, seal({ kind: "session", ...user }, sessionAge), sessionAge);
    return json(res, { user });
  }
  throw new HttpError(404, "Authentication endpoint not found");
}

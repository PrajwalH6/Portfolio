import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { appOrigin, config, HttpError, json } from "./http.js";
const random = () => randomBytes(32).toString("base64url");
const secure = () =>
  process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const cookieName = (name) => (secure() ? "__Host-" : "") + "portfolio_" + name;
export function equal(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function sign(payload) {
  const secret = config("SESSION_SECRET");
  if (Buffer.byteLength(secret) < 32)
    throw new HttpError(503, "Session configuration is incomplete");
  return createHmac("sha256", secret).update(payload).digest("base64url");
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
  if (extra !== undefined || !equal(sig, sign(payload))) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url"));
    return decoded.exp > Date.now() ? decoded : null;
  } catch {
    return null;
  }
}
function read(req, name) {
  return req.headers.cookie
    ?.split(/;\s*/)
    .find((part) => part.startsWith(cookieName(name) + "="))
    ?.split("=")[1];
}
function write(res, name, value, age) {
  const header =
    cookieName(name) +
    "=" +
    value +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    age +
    (secure() ? "; Secure" : "");
  const old = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", [...(old || []), header]);
}
function redirect(res, to) {
  res.statusCode = 303;
  res.setHeader("Location", to);
  res.end();
}
export function session(req) {
  const value = unseal(read(req, "session"));
  return value?.kind === "session" &&
    equal(value.id, config("GITHUB_ADMIN_USER_ID"))
    ? value
    : null;
}
export function authorize(req) {
  const user = session(req);
  if (!user)
    throw new HttpError(401, "Sign in with the authorized GitHub account");
  if (
    !["GET", "HEAD"].includes(req.method) &&
    (!equal(req.headers.origin, appOrigin()) ||
      !equal(req.headers["x-csrf-token"], user.csrf))
  )
    throw new HttpError(403, "Request verification failed");
  return user;
}
export async function auth(req, res, url, route) {
  const redirectUri = () => appOrigin() + "/api/auth/callback";
  if (route === "session" && req.method === "GET") {
    const user = session(req);
    return json(res, {
      user: user ? { login: user.login, csrf: user.csrf } : null,
    });
  }
  if (route === "logout" && req.method === "POST") {
    authorize(req);
    write(res, "session", "", 0);
    return json(res, { ok: true });
  }
  if (route === "login" && req.method === "GET") {
    const state = random(),
      verifier = random();
    write(res, "oauth", seal({ kind: "oauth", state, verifier }, 600), 600);
    const query = new URLSearchParams({
      client_id: config("GITHUB_CLIENT_ID"),
      redirect_uri: redirectUri(),
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    return redirect(res, "https://github.com/login/oauth/authorize?" + query);
  }
  if (route === "callback" && req.method === "GET") {
    const flow = unseal(read(req, "oauth"));
    write(res, "oauth", "", 0);
    const code = url.searchParams.get("code");
    if (
      flow?.kind !== "oauth" ||
      !equal(flow.state, url.searchParams.get("state")) ||
      !code ||
      code.length > 256
    )
      return redirect(res, "/admin/login?error=oauth");
    try {
      const response = await fetch(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            client_id: config("GITHUB_CLIENT_ID"),
            client_secret: config("GITHUB_CLIENT_SECRET"),
            code,
            redirect_uri: redirectUri(),
            code_verifier: flow.verifier,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      const token = response.ok && (await response.json()).access_token;
      if (!token) return redirect(res, "/admin/login?error=oauth");
      const identity = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(8000),
      });
      const user = identity.ok && (await identity.json());
      if (!user || !equal(String(user.id), config("GITHUB_ADMIN_USER_ID")))
        return redirect(res, "/admin/login?error=account");
      write(
        res,
        "session",
        seal(
          {
            kind: "session",
            id: String(user.id),
            login: user.login,
            csrf: random(),
          },
          3600,
        ),
        3600,
      );
      return redirect(res, "/admin/dashboard");
    } catch {
      return redirect(res, "/admin/login?error=oauth");
    }
  }
  throw new HttpError(404, "Authentication endpoint not found");
}

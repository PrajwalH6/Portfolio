export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function config(
  name,
  missingMessage = "Server configuration is incomplete",
) {
  const value = process.env[name];
  if (!value) throw new HttpError(503, missingMessage);
  return value;
}
export function appOrigin() {
  return new URL(config("APP_URL")).origin;
}
export function json(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}
export async function body(req, limit = 4_100_000) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new HttpError(415, "Use application/json");

  if (Number(req.headers["content-length"]) > limit)
    throw new HttpError(413, "Request is too large");
  if (req.body !== undefined) {
    const raw =
      typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > limit)
      throw new HttpError(413, "Request is too large");
    try {
      return JSON.parse(raw);
    } catch {
      throw new HttpError(400, "Invalid JSON");
    }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, "Request is too large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

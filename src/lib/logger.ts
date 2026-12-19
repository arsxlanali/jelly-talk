/**
 * Structured JSON-line logger. Vercel captures stdout, so no log shipper is needed yet.
 * Sensitive keys are redacted at any depth: transcripts and credentials never reach logs.
 */
type Level = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const SENSITIVE_KEYS = new Set([
  "transcript",
  "email",
  "token",
  "accesstoken",
  "authorization",
  "password",
  "apikey",
  "secret",
  "cookie",
]);

const REDACTED = "[redacted]";

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        SENSITIVE_KEYS.has(key.toLowerCase()) ? REDACTED : redact(inner),
      ]),
    );
  }
  return value;
}

export function formatLine(level: Level, event: string, fields: Fields = {}): string {
  return JSON.stringify({ time: new Date().toISOString(), level, event, ...(redact(fields) as Fields) });
}

function write(level: Level, event: string, fields?: Fields): void {
  const line = formatLine(level, event, fields);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (event: string, fields?: Fields) => {
    if (process.env.NODE_ENV !== "production") write("debug", event, fields);
  },
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};

// Serves dist/ the way serve_frontend in BE/app/main.py does, with the security headers read from that file.
// Anything it cannot read stops the server, and with it every test, so the two policies cannot drift apart.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 4390;
const dist = fileURLToPath(new URL("../dist", import.meta.url));
const python = readFileSync(new URL("../../BE/app/main.py", import.meta.url), "utf8").replaceAll("\r\n", "\n");

const constants = Object.fromEntries([...python.matchAll(/^([A-Z_]+) = "([^"]*)"$/gm)].map(([, name, value]) => [name, value]));

const fail = (what) => {
  throw new Error(`Cannot read ${what} from BE/app/main.py. Update e2e/server.mjs.`);
};
const constant = (name) => constants[name] ?? fail(name);
const evaluate = (expression) => {
  const [, isFormatted, literal] = /^(f?)"([^"]*)"$/.exec(expression) ?? [];
  if (literal === undefined) return constant(expression);
  return isFormatted ? literal.replace(/\{([^}]*)\}/g, (_, name) => constant(name)) : literal;
};
/** The lines between `opening` and `closing`, without comments and trailing commas. */
const block = (opening, closing) => {
  const [, body] = python.split(`\n${opening}\n`);
  if (body === undefined || !body.includes(`\n${closing}\n`)) fail(opening);
  return body.split(`\n${closing}\n`)[0].split("\n").map((line) => line.trim().replace(/,$/, "")).filter((line) => !line.startsWith("#"));
};

constants.CONTENT_SECURITY_POLICY = block('CONTENT_SECURITY_POLICY = "; ".join([', "])").map(evaluate).join("; ");
const securityHeaders = Object.fromEntries(block("SECURITY_HEADERS = {", "}").map((line) => {
  const [, name, value] = /^"([^"]+)": (.+)$/.exec(line) ?? fail(line);
  return [name, evaluate(value)];
}));

const index = readFileSync(join(dist, "index.html"), "utf8");
if (!index.includes('name="invera-assets"')) throw new Error("dist/index.html has no invera-assets marker: production would send another policy.");

const types = {
  ".css": "text/css", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
};

createServer((request, response) => {
  const send = (status, type, body) => response.writeHead(status, { ...securityHeaders, "Content-Type": type }).end(body);
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const file = normalize(join(dist, path));
  if (/^\/(api|media)(\/|$)/.test(path) || !file.startsWith(dist + sep)) return send(404, types[".json"], '{"detail":"Not found"}');
  if (existsSync(file) && statSync(file).isFile()) return send(200, types[extname(file)] ?? "application/octet-stream", readFileSync(file));
  if (extname(path)) return send(404, types[".json"], '{"detail":"Asset not found"}');
  return send(200, types[".html"], index);
}).listen(PORT, "127.0.0.1");

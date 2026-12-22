import { lookup } from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 512 * 1024;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export function isPublicIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) {
    const p = ip.split(".").map(Number);
    const [a,b] = p;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)));
  }
  if (family === 6) {
    const s = ip.toLowerCase();
    return !(s === "::" || s === "::1" || s.startsWith("fc") ||
      s.startsWith("fd") || /^fe[89ab]/.test(s) ||
      s.startsWith("::ffff:"));
  }
  return false;
}

export function validateTarget(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error("Invalid URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS URLs are allowed.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed.");
  if (!url.hostname || url.hostname === "localhost" || url.hostname.endsWith(".localhost") || url.hostname.endsWith(".local")) {
    throw new Error("Local and private hostnames are not allowed.");
  }
  if (net.isIP(url.hostname) && !isPublicIp(url.hostname)) throw new Error("Private or reserved IP addresses are not allowed.");
  return url;
}

async function assertPublicDns(hostname) {
  if (net.isIP(hostname)) return;
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some(record => !isPublicIp(record.address))) {
    throw new Error("The hostname resolves to a private or reserved address.");
  }
}

function decodeHtmlEntities(value) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

export function analyzeHtml(html, pageUrl) {
  const findings = [];
  const add = (code, severity, message, evidence, recommendation) =>
    findings.push({ id: code + ":" + new URL(pageUrl).pathname, code, severity, url: pageUrl, message, evidence, recommendation });
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]?.replace(/<[^>]*>/g, "").trim();
  const description = html.match(/<meta\b(?=[^>]*\bname\s*=\s*["']description["'])(?=[^>]*\bcontent\s*=\s*["']([^"']*)["'])[^>]*>/i);
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)];
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  if (!title) add("missing-title", "warning", "Page title is missing.", "No <title> element with text was found.", "Add a concise, unique title describing this page.");
  if (!description) add("missing-description", "info", "Meta description is missing.", 'No meta name="description" was found.', "Add a useful page-specific meta description.");
  if (h1s.length === 0) add("missing-h1", "warning", "No main H1 heading was found.", "The page contains zero H1 elements.", "Add one clear primary heading.");
  if (h1s.length > 1) add("multiple-h1", "info", "Multiple H1 headings were found.", `Found ${h1s.length} H1 elements.`, "Review the heading hierarchy and use one primary page heading where appropriate.");
  const missingAlt = images.filter(tag => !/\balt\s*=\s*["'][^"']*["']/i.test(tag));
  if (missingAlt.length) add("images-missing-alt", "warning", "Some images have no alt attribute.", `${missingAlt.length} of ${images.length} image elements lack alt.`, "Add meaningful alt text, or alt=\"\" for decorative images.");
  return findings;
}

async function requestPage(url, { timeoutMs, maxBytes, fetchImpl }) {
  await assertPublicDns(url.hostname);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { method: "GET", redirect: "manual", signal: controller.signal, headers: { "user-agent": "AIWebsiteEmployee/0.1 (+read-only-inspector)" } });
    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) return { response, body: "" };
      return { response, redirect: new URL(location, url).href, body: "" };
    }
    const reader = response.body?.getReader();
    if (!reader) return { response, body: "" };
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new Error("Response exceeded the configured byte limit."); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { response, body: new TextDecoder().decode(bytes) };
  } finally { clearTimeout(timer); }
}

function robotsDisallows(body, pathname) {
  let applies = false;
  const rules = [];
  for (const raw of body.split(/\\r?\\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line || !line.includes(":")) continue;
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key.trim().toLowerCase() === "user-agent") applies = value === "*" || value.toLowerCase() === "aiwebsiteemployee";
    if (key.trim().toLowerCase() === "disallow" && applies && value) rules.push(value);
  }
  return rules.some(rule => pathname.startsWith(rule));
}

export async function inspectSite(input, options = {}) {
  const limits = { maxPages: 10, timeoutMs: 10000, maxBytes: MAX_HTML_BYTES, delayMs: 350, ...options };
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const start = validateTarget(input);
  const origin = start.origin;
  const queue = [start.href];
  const visited = new Set();
  const pages = [];
  const findings = [];
  let robotsBody = "";
  try {
    const robotsUrl = new URL("/robots.txt", start);
    const robots = await requestPage(robotsUrl, limits);
    if (robots.response.status >= 200 && robots.response.status < 300) {
      robotsBody = robots.body;
      for (let i = queue.length - 1; i >= 0; i--) {
        if (robotsDisallows(robots.body, new URL(queue[i]).pathname)) queue.splice(i, 1);
      }
    } else if (robots.response.status !== 404) {
      findings.push({ id: "robots-unavailable", code: "robots-unavailable", severity: "warning", url: robotsUrl.href, message: "Could not confirm crawl permissions from robots.txt.", evidence: `HTTP ${robots.response.status}`, recommendation: "Review robots.txt and retry before crawling." });
      return { tool: "AI Website Employee", version: "0.1.0", target: origin, generatedAt: new Date().toISOString(), limits: { maxPages: limits.maxPages, timeoutMs: limits.timeoutMs, maxBytes: limits.maxBytes }, pages, findings, summary: { pagesInspected: 0, findings: findings.length, errors: 0, warnings: 1, info: 0 } };
    }
  } catch (error) {
    findings.push({ id: "robots-unavailable", code: "robots-unavailable", severity: "warning", url: new URL("/robots.txt", start).href, message: "Could not confirm crawl permissions from robots.txt.", evidence: error.message, recommendation: "Review robots.txt and retry before crawling." });
    return { tool: "AI Website Employee", version: "0.1.0", target: origin, generatedAt: new Date().toISOString(), limits: { maxPages: limits.maxPages, timeoutMs: limits.timeoutMs, maxBytes: limits.maxBytes }, pages, findings, summary: { pagesInspected: 0, findings: findings.length, errors: 0, warnings: 1, info: 0 } };
  }
  while (queue.length && pages.length < limits.maxPages) {
    const next = queue.shift();
    if (visited.has(next)) continue;
    visited.add(next);
    let current = validateTarget(next);
    if (current.origin !== origin) continue;
    let result;
    try {
      for (let redirects = 0; redirects <= 3; redirects++) {
        result = await requestPage(current, limits);
        if (!result.redirect) break;
        current = validateTarget(result.redirect);
        if (current.origin !== origin) throw new Error("Cross-origin redirect blocked.");
        if (redirects === 3) throw new Error("Redirect limit exceeded.");
      }
      const contentType = result.response.headers.get("content-type") ?? "";
      const page = { url: current.href, status: result.response.status, contentType };
      pages.push(page);
      if (!result.response.ok) {
        findings.push({ id: "http-status:" + current.pathname, code: "http-status", severity: "error", url: current.href, message: "Page returned a non-success HTTP status.", evidence: `HTTP ${result.response.status}`, recommendation: "Check the page route and server response." });
      } else if (contentType.includes("text/html")) {
        findings.push(...analyzeHtml(result.body, current.href));
        for (const match of result.body.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi)) {
          try {
            const link = new URL(decodeHtmlEntities(match[1]), current);
            if (link.origin === origin && ["http:", "https:"].includes(link.protocol) && !robotsDisallows(robotsBody, link.pathname) && !visited.has(link.href) && !queue.includes(link.href)) queue.push(link.href);
          } catch { /* malformed link: ignored */ }
        }
      }
    } catch (error) {
      findings.push({ id: "request-failed:" + current.pathname, code: "request-failed", severity: "error", url: current.href, message: "The page could not be inspected.", evidence: error.name === "AbortError" ? "Request timed out." : error.message, recommendation: "Verify the URL and server availability; retry with conservative limits." });
    }
    if (queue.length && pages.length < limits.maxPages) await new Promise(resolve => setTimeout(resolve, limits.delayMs));
  }
  return { tool: "AI Website Employee", version: "0.1.0", target: origin, generatedAt: new Date().toISOString(), limits: { maxPages: limits.maxPages, timeoutMs: limits.timeoutMs, maxBytes: limits.maxBytes }, pages, findings, summary: { pagesInspected: pages.length, findings: findings.length, errors: findings.filter(f => f.severity === "error").length, warnings: findings.filter(f => f.severity === "warning").length, info: findings.filter(f => f.severity === "info").length } };
}

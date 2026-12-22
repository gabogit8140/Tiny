import { createHash } from "node:crypto";
import { escapeHtml } from "./redirect-utils.mjs";

const SHARED_STYLES = `
  :root {
    color-scheme: light dark;
    --bg: #f6f7f9;
    --card: #ffffff;
    --text: #111827;
    --muted: #4b5563;
    --accent: #2563eb;
    --accent-hover: #1d4ed8;
    --border: #e5e7eb;
    --error: #dc2626;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0f172a;
      --card: #1e293b;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --accent-hover: #60a5fa;
      --border: #334155;
      --error: #f87171;
    }
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    min-height: 100dvh;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: var(--bg);
    color: var(--text);
    display: grid;
    place-items: center;
    padding: 1rem;
  }
  main {
    width: min(100%, 28rem);
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 1rem;
    padding: 1.75rem;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
    text-align: center;
  }
  h1 {
    font-size: 1.35rem;
    margin: 0 0 0.5rem;
    letter-spacing: -0.02em;
  }
  p {
    color: var(--muted);
    font-size: 0.95rem;
    line-height: 1.5;
    margin: 0 0 1.25rem;
  }
  a.btn, button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2.75rem;
    padding: 0 1.25rem;
    border-radius: 0.65rem;
    border: none;
    background: var(--accent);
    color: #fff;
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    touch-action: manipulation;
    transition: background-color 150ms ease;
  }
  a.btn:hover, button:hover { background: var(--accent-hover); }
  form {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  input {
    flex: 1 1 10rem;
    min-height: 2.75rem;
    padding: 0 0.85rem;
    border-radius: 0.65rem;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-size: 1rem;
  }
  input:focus-visible, a.btn:focus-visible, button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .status {
    margin-top: 0.85rem;
    font-size: 0.875rem;
    min-height: 1.25rem;
    color: var(--error);
  }
  .spinner {
    width: 1.75rem;
    height: 1.75rem;
    margin: 0 auto 1rem;
    border: 3px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
`;

function cspHash(scriptContent) {
  const digest = createHash("sha256").update(scriptContent, "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

function buildCsp(scriptContent, styleContent = SHARED_STYLES) {
  const scriptSrc = scriptContent ? `script-src ${cspHash(scriptContent)}` : "script-src 'none'";
  const styleSrc = `style-src ${cspHash(styleContent)}`;
  return `default-src 'none'; ${scriptSrc}; ${styleSrc}; connect-src 'self'; base-uri 'none'; form-action 'self';`;
}

function escapeAttrDouble(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderDocument({ title, csp, headExtra = "", inlineScript = "", scriptInHead = false, body }) {
  const scriptTag = inlineScript ? `<script>${inlineScript}</script>` : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="${escapeAttrDouble(csp)}">
  ${headExtra}<title>${escapeHtml(title)}</title>
  <style>${SHARED_STYLES}</style>
  ${scriptInHead ? scriptTag : ""}
</head>
<body>
  <main>
    ${body}
  </main>
  ${scriptInHead ? "" : scriptTag}
</body>
</html>
`;
}

/**
 * Generates a static instant-redirect HTML page for a validated slug and target URL.
 * Works both with JavaScript enabled and disabled.
 * @param {string} slug
 * @param {string} targetUrl
 * @returns {string}
 */
export function renderRedirectPage(slug, targetUrl) {
  const safeHref = escapeHtml(targetUrl);
  const safeJsUrl = JSON.stringify(targetUrl).replaceAll("<", "\\u003c");
  const inlineScript = `window.location.replace(${safeJsUrl});`;
  const csp = buildCsp(inlineScript);

  return renderDocument({
    title: `Redirecting (${slug})…`,
    csp,
    headExtra: `<meta http-equiv="refresh" content="0; url=${safeHref}">\n  <link rel="canonical" href="${safeHref}">\n  `,
    inlineScript,
    scriptInHead: true,
    body: `<div class="spinner" aria-hidden="true"></div>
    <h1>Redirecting…</h1>
    <p>Taking you to your destination.</p>
    <a class="btn" href="${safeHref}" rel="noopener noreferrer" referrerpolicy="no-referrer">Continue</a>`,
  });
}

/**
 * Generates the root portal page allowing direct navigation by short code
 * without exposing any link registry.
 * @returns {string}
 */
export function renderIndexPage() {
  const inlineScript = `
const form = document.getElementById("go-form");
const input = document.getElementById("code");
const status = document.getElementById("status");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  status.textContent = "";
  const slug = input.value.trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(slug)) {
    status.textContent = "Enter a valid short code.";
    return;
  }
  window.location.assign("./" + encodeURIComponent(slug) + "/");
});`.trim();
  const csp = buildCsp(inlineScript);

  return renderDocument({
    title: "Tiny URL",
    csp,
    inlineScript,
    body: `<h1>Tiny URL</h1>
    <p>Enter a short code to jump to its destination.</p>
    <form id="go-form" novalidate>
      <label for="code" hidden>Short code</label>
      <input id="code" name="code" type="text" placeholder="Short code" autocomplete="off" autocapitalize="off" spellcheck="false" required>
      <button type="submit">Go</button>
    </form>
    <div id="status" class="status" role="status" aria-live="polite"></div>`,
  });
}

/**
 * Generates a minimal 404.html page without exposing or querying any URL registry.
 * @returns {string}
 */
export function renderNotFoundPage() {
  const csp = buildCsp("");

  return renderDocument({
    title: "Link not found",
    csp,
    body: `<h1>Link not found</h1>
    <p>This short link does not exist.</p>
    <a class="btn" href="./">Go home</a>`,
  });
}

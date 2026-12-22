const SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const RESERVED_SLUGS = new Set(["index", "404", "urls", "assets", "scripts", "src", "tests"]);

/**
 * Validates a short URL slug to prevent path traversal and collisions.
 * @param {string} slug
 * @returns {string}
 */
export function validateSlug(slug) {
  if (typeof slug !== "string" || !SLUG_PATTERN.test(slug)) {
    throw new Error(
      `Invalid slug "${slug}". Use 1-64 characters: letters, numbers, "-" or "_" (must start with letter/number).`
    );
  }
  if (RESERVED_SLUGS.has(slug.toLowerCase())) {
    throw new Error(`Slug "${slug}" is reserved.`);
  }
  return slug;
}

/**
 * Validates a target redirect URL (http/https only) to prevent javascript:/data: XSS.
 * @param {string} rawUrl
 * @returns {string}
 */
export function validateTargetUrl(rawUrl) {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0) {
    throw new Error("Target URL must be a non-empty string.");
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid URL: "${rawUrl}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Disallowed URL protocol "${parsed.protocol}". Only http: and https: are allowed.`);
  }
  return parsed.toString();
}

/**
 * Validates a map of slug -> URL entries.
 * @param {unknown} data
 * @returns {Record<string, string>}
 */
export function validateUrlsMap(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("urls.json must be a JSON object mapping short slugs to URL strings.");
  }
  /** @type {Record<string, string>} */
  const validated = {};
  const seenLower = new Set();

  for (const [slug, url] of Object.entries(data)) {
    const cleanSlug = validateSlug(slug);
    const lower = cleanSlug.toLowerCase();
    if (seenLower.has(lower)) {
      throw new Error(`Duplicate case-insensitive slug detected: "${cleanSlug}".`);
    }
    seenLower.add(lower);
    validated[cleanSlug] = validateTargetUrl(url);
  }
  return validated;
}

/**
 * Escapes HTML special characters for safe interpolation.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

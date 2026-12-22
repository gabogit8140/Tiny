import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateUrlsMap } from "../src/redirect-utils.mjs";
import { renderIndexPage, renderNotFoundPage, renderRedirectPage } from "../src/templates.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_INPUT = path.join(ROOT_DIR, "urls.json");
const DEFAULT_OUTPUT = path.join(ROOT_DIR, "dist");

/**
 * Loads raw URL mapping JSON from explicit option, URLS_JSON env var, or local urls.json.
 * @param {{ inputPath?: string, urlsJson?: string }} options
 * @returns {Promise<string>}
 */
async function loadRawUrls(options) {
  if (typeof options.urlsJson === "string" && options.urlsJson.trim().length > 0) {
    return options.urlsJson;
  }
  if (!options.inputPath && process.env.URLS_JSON && process.env.URLS_JSON.trim().length > 0) {
    return process.env.URLS_JSON;
  }
  const inputPath = options.inputPath ?? DEFAULT_INPUT;
  return readFile(inputPath, "utf8");
}

/**
 * Builds the static GitHub Pages output directory without publishing urls.json.
 * @param {{ inputPath?: string, urlsJson?: string, outputDir?: string }} [options]
 * @returns {Promise<{ count: number, outputDir: string }>}
 */
export async function buildSite(options = {}) {
  const outputDir = options.outputDir ?? DEFAULT_OUTPUT;

  const raw = await loadRawUrls(options);
  const parsed = JSON.parse(raw);
  const urls = validateUrlsMap(parsed);

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await Promise.all([
    writeFile(path.join(outputDir, ".nojekyll"), "", "utf8"),
    writeFile(path.join(outputDir, "index.html"), renderIndexPage(), "utf8"),
    writeFile(path.join(outputDir, "404.html"), renderNotFoundPage(), "utf8"),
  ]);

  const entries = Object.entries(urls);
  await Promise.all(
    entries.map(async ([slug, targetUrl]) => {
      const slugDir = path.join(outputDir, slug);
      await mkdir(slugDir, { recursive: true });
      await writeFile(path.join(slugDir, "index.html"), renderRedirectPage(slug, targetUrl), "utf8");
    })
  );

  return { count: entries.length, outputDir };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const { count, outputDir } = await buildSite();
  console.log(`Built ${count} redirect(s) into ${outputDir}`);
}

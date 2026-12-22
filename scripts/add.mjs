import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateSlug, validateTargetUrl, validateUrlsMap } from "../src/redirect-utils.mjs";
import { buildSite } from "./build.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URLS_FILE = path.join(ROOT_DIR, "urls.json");

const [rawSlug, rawUrl] = process.argv.slice(2);
if (!rawSlug || !rawUrl) {
  console.error("Usage: npm run add -- <slug> <https://target-url>");
  process.exit(1);
}

const slug = validateSlug(rawSlug);
const targetUrl = validateTargetUrl(rawUrl);

const existing = JSON.parse(await readFile(URLS_FILE, "utf8"));
const map = validateUrlsMap(existing);
const action = Object.hasOwn(map, slug) ? "Updated" : "Added";
map[slug] = targetUrl;

await writeFile(URLS_FILE, `${JSON.stringify(map, null, 2)}\n`, "utf8");
const { count } = await buildSite();
console.log(`${action} "${slug}" -> ${targetUrl} (${count} total redirect(s) built).`);

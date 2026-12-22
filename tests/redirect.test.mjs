import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  escapeHtml,
  validateSlug,
  validateTargetUrl,
  validateUrlsMap,
} from "../src/redirect-utils.mjs";
import { buildSite } from "../scripts/build.mjs";

test("validateSlug accepts valid slugs and rejects unsafe or reserved ones", () => {
  assert.equal(validateSlug("1"), "1");
  assert.equal(validateSlug("my_Link-2"), "my_Link-2");

  assert.throws(() => validateSlug(""), /Invalid slug/);
  assert.throws(() => validateSlug("../secret"), /Invalid slug/);
  assert.throws(() => validateSlug("foo/bar"), /Invalid slug/);
  assert.throws(() => validateSlug("-leading"), /Invalid slug/);
  assert.throws(() => validateSlug("index"), /reserved/);
  assert.throws(() => validateSlug("404"), /reserved/);
});

test("validateTargetUrl allows only http and https", () => {
  assert.equal(validateTargetUrl("https://example.com/a?b=1&c=2"), "https://example.com/a?b=1&c=2");
  assert.equal(validateTargetUrl("http://example.com"), "http://example.com/");

  assert.throws(() => validateTargetUrl("javascript:alert(1)"), /Disallowed URL protocol/);
  assert.throws(() => validateTargetUrl("data:text/html,<script>"), /Disallowed URL protocol/);
  assert.throws(() => validateTargetUrl("not-a-url"), /Invalid URL/);
});

test("validateUrlsMap catches duplicate case-insensitive slugs", () => {
  assert.throws(
    () => validateUrlsMap({ go: "https://example.com", GO: "https://example.org" }),
    /Duplicate case-insensitive slug/
  );
});

test("escapeHtml neutralizes HTML metacharacters", () => {
  assert.equal(
    escapeHtml(`<a href="x&y">'z'</a>`),
    "&lt;a href=&quot;x&amp;y&quot;&gt;&#39;z&#39;&lt;/a&gt;"
  );
});

test("buildSite generates static redirects without publishing urls.json", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "tiny-url-test-"));
  try {
    const inputPath = path.join(tmpDir, "urls.json");
    const outputDir = path.join(tmpDir, "dist");
    const target = "https://example.com/exec?id=123&mode=test";

    await writeFile(inputPath, JSON.stringify({ demo: target }), "utf8");
    const result = await buildSite({ inputPath, outputDir });
    assert.equal(result.count, 1);

    // urls.json must never be published in dist/
    await assert.rejects(() => access(path.join(outputDir, "urls.json")));

    const redirectHtml = await readFile(path.join(outputDir, "demo", "index.html"), "utf8");
    assert.match(redirectHtml, /http-equiv="refresh"/);
    assert.match(redirectHtml, /http-equiv="Content-Security-Policy"/);
    assert.match(redirectHtml, /script-src 'sha256-/);
    assert.doesNotMatch(redirectHtml, /unsafe-inline/);
    assert.match(redirectHtml, /https:\/\/example\.com\/exec\?id=123&amp;mode=test/);

    const indexHtml = await readFile(path.join(outputDir, "index.html"), "utf8");
    assert.match(indexHtml, /id="go-form"/);
    assert.doesNotMatch(indexHtml, /urls\.json/);

    const notFoundHtml = await readFile(path.join(outputDir, "404.html"), "utf8");
    assert.doesNotMatch(notFoundHtml, /urls\.json/);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("buildSite supports inline urlsJson (GitHub Actions secret mode)", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "tiny-url-secret-test-"));
  try {
    const outputDir = path.join(tmpDir, "dist");
    const result = await buildSite({
      urlsJson: JSON.stringify({ secretLink: "https://example.org/private-path" }),
      outputDir,
    });
    assert.equal(result.count, 1);

    const redirectHtml = await readFile(path.join(outputDir, "secretLink", "index.html"), "utf8");
    assert.match(redirectHtml, /https:\/\/example\.org\/private-path/);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

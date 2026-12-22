# Tiny URL (GitHub Pages)

Zero-cost, zero-dependency static URL shortener powered by GitHub Pages.  
Your URL mapping is stored in a **GitHub Actions Secret (`URLS_JSON`)** — never committed to git and never published as a `urls.json` file.

## How it works

- `URLS_JSON` (GitHub Actions Secret) holds the JSON mapping of slugs to target URLs.
- During deployment, `scripts/build.mjs` reads `process.env.URLS_JSON` (or your local git-ignored `urls.json`), validates every entry, and generates:
  - `dist/<slug>/index.html` — instant HTTP 200 redirect with `<meta http-equiv="refresh">`, `window.location.replace(...)`, and hash-locked SHA-256 CSP.
  - `dist/index.html` — minimal short-code entry page (navigates directly to `./<slug>/`, no registry lookup).
  - `dist/404.html` — clean "Link not found" page (no registry lookup).
  - `dist/.nojekyll` — bypasses Jekyll processing on GitHub Pages.
- **`urls.json` is never committed to git and never copied into `dist/`.**

## Adding or updating future tiny URLs

1. Copy [urls.example.json](urls.example.json) to `urls.json` (git-ignored) if you don't already have it locally.
2. Add your link:
   ```powershell
   npm run add -- my-link "https://example.com/very/long/url"
   ```
3. Push the updated mapping to the GitHub Actions secret and trigger a deploy:
   ```powershell
   Get-Content -Raw urls.json | gh secret set URLS_JSON
   gh workflow run "Deploy Tiny URL to GitHub Pages"
   ```

*(You can also edit `URLS_JSON` directly on GitHub under **Settings → Secrets and variables → Actions → Repository secrets**, then click **Actions → Deploy Tiny URL to GitHub Pages → Run workflow**.)*

## Privacy & limitations

- Anyone browsing the GitHub repository **cannot** see your URLs or slug names.
- Anyone visiting `https://<user>.github.io/<repo>/urls.json` gets **404**.
- However, because this is a static redirector, **anyone who knows or opens a specific short link** (e.g., `/Home-Exchange`) will still see the final destination URL in their browser when redirected. For true end-to-end confidentiality, protect the target itself (e.g., Google Apps Script access controls) or use a server-side proxy.

## Commands

- `npm run build` — validate and build `dist/` from `URLS_JSON` env var or local `urls.json`
- `npm run add -- <slug> <url>` — add or update a link in local `urls.json` and rebuild
- `npm test` — run unit and build integration tests

# Cloudflare Pages deployment and SEO

## Official site and source of truth

The canonical public website is **https://gemini-veo-watermark-remover.pages.dev/**. The GitHub repository `adityaagrawal04/gemini-veo-watermark-remover` is the source repository, with `main` as the source branch. The legacy `gh-pages` branch/GitHub Pages site is not the canonical production website. Confirm the Pages project's active Git integration and build configuration in Cloudflare before assuming a GitHub commit is deployed.

## Cloudflare Pages build settings

For a Git-integrated Cloudflare Pages project using this source repository:

- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: repository root

`npm run build` generates a production-ready dist for the Cloudflare domain, including all 16 sitemap pages, `robots.txt`, static assets, and source modules. `npm run build:staging` produces an intentionally **noindex** staging build without the public sitemap. Do not deploy a staging build to the public site.

Run `npm test` and `npm run test:all` before publication. Check the exact Cloudflare Pages production deployment rather than treating GitHub CI as proof that Cloudflare has published it. Verify image/video/metadata workflows, deep video processing, legal notices, and mobile navigation.

## Canonical URLs and search indexing

All 16 public HTML pages must use their matching `https://gemini-veo-watermark-remover.pages.dev/` canonical, Open Graph, social-image, breadcrumb and structured-data URLs. The production `robots.txt` must advertise `https://gemini-veo-watermark-remover.pages.dev/sitemap.xml`. Check sitemap entries and the corresponding live pages after deployment.

Add/verify the **Cloudflare Pages URL-prefix property** in Google Search Console and submit its exact sitemap. Search Console ownership verification is domain-specific; the legacy GitHub Pages verification file does not by itself establish verification of the Cloudflare URL-prefix property. Consider Microsoft Bing Webmaster Tools as well.

If GitHub Pages remains accessible, set a permanent 301 redirect to the canonical Cloudflare Pages domain where practical, retaining the page path. If redirecting is not feasible, at minimum ensure the old pages declare canonicals to the new destination. Avoid publishing two indexable conflicting versions of the same material.

Search rankings and indexing are not guaranteed. Prefer original, accurate content, genuinely useful product guides, fast responsive pages and legitimate citations over keyword-stuffed text or fabricated metrics.

## Security and hosting

Do not publish private media, credentials or caches. See `SECURITY-DEPLOYMENT.md` for security controls. Cloudflare Pages supports response headers through a published `_headers` file, unlike GitHub Pages, but test headers carefully because scripts and browser-local media processing have CSP requirements.

## Git-connected Cloudflare public site (production)
Set the existing Pages project `gemini-veo-watermark-remover` (production branch `main`) to build with `node scripts/build-cloudflare-public.mjs` and publish the `dist-public` directory. Keep the root directory at the repository root. This keeps the public pages and Monetag zone 12591321 separate from the ad-free file-processing workspace at `clearlayer-studio.pages.dev`. Never point this project at the repo root or generic `dist` output.

The public landing/guide/legal templates and public-only ad/navigation modules live in `cloudflare-public/`. Shared CSS, fonts, image assets, favicon and verification files are copied from the repository root; CSS references are fingerprinted with their content. Edit public page layout or copy in the public templates and shared theme in the root CSS. Run `node scripts/build-cloudflare-public.mjs` and `npm test` before promotion. No external ad impressions are needed to test this build.

### V3 design and ad-free editor
The three Cloudflare public tool routes now use the approved V3 prototype composition, interactive synthetic-mark sample wipe, 3D tilt cards, and simulated video/metadata demonstrations. Sample visuals are illustrations, not performance or restoration proof. Public HTML, CSS and demo scripts live under `cloudflare-public/`; shared local fonts and optimized demo images are copied from `assets/`. Actual processing remains in `src/app.js`, `src/video.js`, `src/engine.js` and `src/metadata-app.js`.

Build the separate private workspace with `node scripts/build-cloudflare-editor.mjs`, output `dist-editor`. This output retains real processing and export code, noindex, and a redesigned working interface; no public ad scripts, ad frames, or Monetag verification tags are shipped there. Deploy that folder only to the `clearlayer-studio` Pages project. Never use the public build for the editor or the editor build for the public domain.

### Single public address for all editing
Visitors enter the tool through the public site's `/workspace?tool=image`,
`/workspace?tool=video` or `/workspace?tool=metadata`, without navigating to the
processing hostname. That ad-free first-party page embeds the private editor,
which accepts framing only by the exact public production origin. The private
build remains a separate deployment and must be uploaded first when updating
the embedding integration; the public Git-connected build follows.
Test the complete flow from the public landing page, including image, MP4, ZIP
and metadata downloads. Do not loosen the origin checks or add ad scripts to
the workspace shell. Preview deployment hostnames intentionally cannot frame
the production editor.

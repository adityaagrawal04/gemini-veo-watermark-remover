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

## Single Git-connected Cloudflare Pages project (production)
The existing Pages project `gemini-veo-watermark-remover` builds from the default
`main` branch with `node scripts/build-cloudflare-public.mjs` and publishes
`dist-public`. The public landing, guide and legal templates are in
`cloudflare-public/`. The build adds the tested media editor at `/editor/`.
Image, video and metadata editing and exports stay on the same public hostname.
No separate Pages project is required; do not deploy the root or generic `dist`.
Old `/workspace?tool=...` bookmarks route to the local editor on this hostname.

The public tool routes use the approved V3 interactive synthetic-mark
comparisons and simulated video/metadata demonstrations. Actual processing
remains in the first-party editor modules. Advertising is confined to an
opaque sandboxed frame on eligible public landing pages and guides. The
editor contains no ad code; all file bytes stay on the user's device. The
provider tag is the Monetag Multitag zone 328755 (standalone In-Page Push is not loaded). Popunder, push notification and other formats requiring permissions beyond the isolated frame may not work; there is no root service worker. Real ad fill is not
guaranteed; synthetic tests stub the provider and never generate paid impressions. The separate Monetag Direct Link 12600385 appears as a labeled sponsored offer on eligible pages and opens a new tab only when explicitly chosen. It requires no provider code in the editor, no service worker, and no media information.

Run `npm test` and `node scripts/build-cloudflare-public.mjs` before promotion.
Verify image, MP4, ZIP and metadata downloads from the canonical public landing
pages, plus response CSP, ad sandbox isolation and regional consent. Keep all
18 public sitemap pages, and exclude editor and ad slot routes from indexing. The public build combines guide/policy CSS in one content-fingerprinted bundle; editor code and the opaque ad-slot policy are unchanged. The sitemap lists article-specific WebP images and the date of the meaningful December 29 content and schema update. Update lastmod only on substantial future changes.

The public /video route opens its file picker directly from the user gesture.
The dedicated /workbench/video.html document lives on the same hostname and
contains the existing first-party video editor; the landing page does not
read or transfer any files. Its only frame ancestor is the same origin.
All /editor/* documents retain DENY and ad frames retain their opaque sandbox.
The workbench is noindex and is excluded from the sitemap.
Serve dist-public locally and run `python tests/direct-video-picker-check.py`
(with CHROMIUM pointing to a compatible Chromium executable). For production
verification set DIRECT_VIDEO_URL to the public /video route with ?ads=off.

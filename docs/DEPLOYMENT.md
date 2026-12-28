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

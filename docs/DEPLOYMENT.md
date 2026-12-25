# Static hosting and SEO checklist

## Build
- npm run build creates dist with noindex,nofollow and robots disallowing crawling, for staging.
- npm run build -- https://YOUR-VERIFIED-PUBLIC-URL/ generates production canonical tags, social-preview URLs, sitemap.xml and robots.txt.
- Output contains runtime HTML, CSS, JS, vendor, assets and license notices. Tests and repository documentation are excluded.

Deploy dist to a static host (GitHub Pages, Cloudflare Pages, Netlify or Vercel, subject to plan eligibility). Serve the source directory directly for local review. Don't publish a placeholder domain or index staging.

## Public launch checklist
1. Confirm HTTPS, both tools, working downloads and all navigation.
2. Verify titles, descriptions, canonical URL, WebApplication schema, sitemap and robots.txt.
3. Confirm CSP and static asset caching; do not add upload endpoints or tracking without reviewing privacy.
4. Submit the production sitemap in Search Console and Bing Webmaster Tools after ownership verification if desired. Avoid keyword stuffing and ranking guarantees.
5. Set GitHub About description, relevant topics and verified live URL only when the site exists. Private repositories cannot be publicly indexed.
6. Test desktop and mobile with real authorized media. Verify optional ads and applicable consent before monetization.

## Suggested repository topics
gemini-watermark-remover, veo-watermark-remover, google-flow, nano-banana, ai-watermark-remover, image-processing, video-processing, metadata-remover, exif-remover, webcodecs, canvas-api, client-side, privacy, alpha-unblending, javascript, static-site.

## GitHub Pages project

For the public project, build with npm run build -- https://adityaagrawal04.github.io/gemini-veo-watermark-remover/. Publish the contents of dist to the gh-pages branch root (including a .nojekyll file), then set Settings → Pages to deploy that branch. Do not publish private test media, .env, caches, or fixture outputs. Rebuild and update the publishing branch for future releases.

# Static deployment and SEO

## Source and publication

The production runtime is synchronized between main and gh-pages. Main additionally contains repository documentation, test/build tools and historical test fixtures. Do not publish private media, credentials or caches. GitHub Pages currently publishes gh-pages root with .nojekyll; use a non-forced update from an exact release commit.

- `npm test` runs the Node unit suite.
- `npm run test:all` runs the Node suite plus the current static build/link validation. Earlier browser scripts are retained as historical/manual checks; verify the exact production artifact in a supported browser and report the actual checks.
- `npm run build` writes a staging dist with noindex and blocked crawling.
- `npm run build -- https://adityaagrawal04.github.io/gemini-veo-watermark-remover/` copies the exact production HTML, assets, modules, licenses, favicon, sitemap and robots file. It validates the existing canonical domain instead of rewriting a partial page list. A new domain requires an intentional full migration of canonical/social/structured-data URLs, sitemap and verification.

Run release QA before pushing: image/video and deep modes, metadata and batch errors, file limits, consent isolation, navigation with ads disabled, output frame/audio integrity, 16 sitemap URLs and current legal notices. Verify the public HTTPS files after Pages propagation.

See SECURITY-DEPLOYMENT.md for header-capable hosting recommendations. GitHub Pages cannot set custom framing or policy headers, so the existing live meta CSP and restricted ad iframe are not represented as full HTTP header protection.

## Search discovery

Google indexing is not guaranteed by a sitemap. The verified project property should inspect the exact full sitemap and the primary tool pages. Use accurate titles, unique content, real testing evidence, internal links and appropriate licensing claims; do not create artificial impressions, fake mentions or misleading benchmarks.

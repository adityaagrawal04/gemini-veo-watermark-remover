# ClearLayer
A fresh browser-based visible overlay editing tool for authorized Gemini, Nano Banana, Flow and Veo media. Original compact, editor-first light UI, live split comparison, tuned preset geometry, experimental auto-scan, local full-resolution image exports, two-file mixed image/video ZIP, local MP4 processing and audio passthrough when supported. No server, account, analytics, CDN script or paid API. Optional publisher-owned sponsor dialog is disabled by default.

## Run
```sh
python -m http.server 8000
```
Open http://localhost:8000. Use a recent Chromium browser for video export. Specify explicit permissions according to your OS/browser if needed. Image processing works in other modern browsers supporting Canvas and createImageBitmap.

## Tests
```sh
node --test tests/engine.test.mjs
python tests/browser_check.py
python tests/video_check.py
python tests/v2_check.py
```
Browser test requires Python Playwright and Chromium. It checks the synthetic demo, split controls, exports, batch ZIP and mobile layout. Run the visual browser test with a local server at port 8000.

## Deployment
Static files work on GitHub Pages, Cloudflare Pages, Netlify or Vercel. No build needed. Choose the final public URL, then run `node scripts/seo.mjs https://your-domain.com/` to add canonical, Open Graph URL, and sitemap fields. Do not index staging environments. Enable HTTPS. The page has semantic headings, static explanatory content, metadata, JSON-LD WebApplication markup, a readable mobile layout and a privacy page. Search ranking is not guaranteed.

## How it works
For a known white translucent mask, the estimated source channel is `(observed - 255*alpha) / (1-alpha)`. Only affected pixels are adjusted. The original media resolution is kept. PNG encoding does not introduce additional compression loss; mask error, clipping, opaque overlays and source compression prevent any guarantee of exact restoration. Video is re-encoded. Audio is passed through where container/codec support permits; processing errors do not silently produce a muted output. The tool does not target hidden watermark or provenance metadata.

Review each file's preview and settings before export. The two-file queue accepts photos, videos or one of each; both are processed sequentially without re-encoding them unnecessarily in memory. Image output in mixed ZIP is PNG; video output is MP4. Unopened files use default presets. Auto-scan is experimental; never treat it as proof of an overlay. Balanced MP4 export is the default; High quality is selectable. Video export is capped at 3 minutes and 250 MB for browser memory safety.

## Licensing
Original ClearLayer code: MIT. Upstream sparkle mask assets and the basis for the geometry are credited to Ishara Madushanka (MIT); original full notice in assets/UPSTREAM-LICENSE.txt. The bundled, unmodified MediaBunny 1.52.3 uses MPL-2.0. See THIRD-PARTY-NOTICES.md. Use only media you have rights to edit. Follow required AI disclosure rules.

## Metadata remover
Open `metadata.html`. Process up to two JPEG, PNG, WebP, MP4 or MOV files. JPEG/PNG/WebP remove known EXIF/XMP/IPTC/text/comment fields with no pixel re-encoding; preserve orientation if necessary and retain color profiles. MP4/MOV remove recognized descriptive metadata atoms and creation/modification dates in-place, keeping media and offsets untouched. Unknown fields, technical metadata and provenance structures can remain. WebM is not yet supported for this separate metadata tool.

## Monetization
The optional sponsor integration uses `src/ads-config.js`. Set `enabled: true` and `directLink` to the approved HTTPS direct link from your own publisher dashboard. The optional ad dialog appears after a download (cooldown: 30 minutes per tab session). It links to a clearly labeled sponsor in a new tab only when the visitor chooses to open it. There is no automatic pop-under, hidden redirect, copied publisher ID, or third-party script; the free editor continues working when ads are disabled or blocked. Add any provider-required disclosure and consent before enabling public ads, and check its current terms. Never copy another publisher's links.

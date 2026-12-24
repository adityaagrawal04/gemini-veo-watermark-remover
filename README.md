# ClearLayer
A fresh browser-based visible overlay editing tool for authorized Gemini, Nano Banana, Flow and Veo media. Original dark/light-accent studio UI, live split comparison, tuned preset geometry, experimental auto-scan, local full-resolution image exports, batch PNG ZIP, local MP4 processing and audio passthrough when supported. No server, account, analytics, ads, CDN script or paid API.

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
```
Browser test requires Python Playwright and Chromium. It checks the synthetic demo, split controls, exports, batch ZIP and mobile layout. Run the visual browser test with a local server at port 8000.

## Deployment
Static files work on GitHub Pages, Cloudflare Pages, Netlify or Vercel. No build needed. Choose the final public URL, then run `node scripts/seo.mjs https://your-domain.com/` to add canonical, Open Graph URL, and sitemap fields. Do not index staging environments. Enable HTTPS. The page has semantic headings, static explanatory content, metadata, JSON-LD WebApplication markup, a readable mobile layout and a privacy page. Search ranking is not guaranteed.

## How it works
For a known white translucent mask, the estimated source channel is `(observed - 255*alpha) / (1-alpha)`. Only affected pixels are adjusted. The original media resolution is kept. PNG encoding does not introduce additional compression loss; mask error, clipping, opaque overlays and source compression prevent any guarantee of exact restoration. Video is re-encoded. Audio is passed through where container/codec support permits; processing errors do not silently produce a muted output. The tool does not target hidden watermark or provenance metadata.

Review each file's preview and settings before export. Batch images use each file's settings, or the default corner preset if unopened. Auto-scan is experimental; never treat it as proof of an overlay. Video export is capped at 3 minutes and 250 MB for browser memory safety.

## Licensing
Original ClearLayer code: MIT. Upstream sparkle mask assets and the basis for the geometry are credited to Ishara Madushanka (MIT); original full notice in assets/UPSTREAM-LICENSE.txt. The bundled, unmodified MediaBunny 1.52.3 uses MPL-2.0. See THIRD-PARTY-NOTICES.md. Use only media you have rights to edit. Follow required AI disclosure rules.

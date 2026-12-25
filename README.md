# ClearLayer — Free Gemini & Veo watermark remover

**A fast, browser-based editor for compatible visible AI overlays and a separate photo/video metadata remover.** Clean your own Google Gemini, Nano Banana, Flow and Veo media locally, compare the original and result, and export at the original resolution. No uploads, account, paid API or installed app required.

[![MIT license](https://img.shields.io/badge/Original%20code-MIT-2859b8)](LICENSE)
[![Version 2.2](https://img.shields.io/badge/version-2.2-2859b8)](CHANGELOG.md)
[![Local processing](https://img.shields.io/badge/processing-browser%20only-475569)](docs/ARCHITECTURE.md)
[![QA report](https://img.shields.io/badge/tests-local%20audit-15803d)](TEST-REPORT.md)

[Quick start](#quick-start) · [Features](#features) · [Compatibility](#compatibility) · [How it works](#how-it-works) · [Testing](#testing) · [Deployment](#deployment) · [License](#license--credits)

![Actual ClearLayer desktop image editor, split comparison and full-resolution export settings](docs/editor-preview.jpg)

> Actual browser capture. The sample uses a credited NASA photo with an artificial translucent test overlay applied locally; it is not a Gemini output. ClearLayer is independent and not affiliated with Google or NASA.

## Quick start

Download the repository ZIP using **Code → Download ZIP**, extract it, and open a terminal in the extracted directory. Or clone it:

```bash
git clone https://github.com/adityaagrawal04/clearlayer.git
cd clearlayer
python -m http.server 8000
```

On Windows, if Python is not recognized, use `py -m http.server 8000`. Open **http://localhost:8000** in your browser. MP4 export requires a compatible browser with WebCodecs and H.264 encoding.

Click **Try sample**, or open your own files. Choose **Metadata remover** in the navigation for the separate utility.

## Features

| Feature | ClearLayer |
| --- | --- |
| Image editing | PNG, JPEG and WebP input; original-resolution PNG, JPEG or WebP output |
| Video editing | MP4, WebM and MOV input when browser codecs permit; H.264 MP4 output |
| Batch workflow | Up to two mixed photo/video files; individual download or one ZIP |
| Visible overlay matching | Model presets, experimental position scan, strength, size and XY adjustment |
| Inspection | Before/after split, magnified mask detail, video-frame seek |
| Metadata remover | Separate JPEG, PNG, WebP, MP4 and MOV cleaner; no media re-encoding |
| Privacy | Browser-local processing with restrictive CSP; no analytics or upload endpoint |
| Performance | Cached masks, ROI-only redraws, lazy video engine, streaming ZIP checksums |
| Deployment | Static HTML/CSS/JS, host-independent build, canonical URLs and sitemap generator |
| Monetization | Optional frequency-limited sponsor offer; disabled by default |

### Metadata remover

![Actual separate metadata remover with two-file selection, results and downloads](docs/metadata-preview.jpg)

Remove recognized personal/descriptive fields without re-encoding photos or video. Required image orientation/color information and playback track structures are retained. Unknown or technical fields may remain. This is not forensic anonymization or invisible-provenance removal.

## Compatibility

| Input | Overlay editor | Metadata remover |
| --- | --- | --- |
| PNG | Yes | Yes |
| JPEG / JPG | Yes | Yes |
| WebP | Yes | Yes |
| MP4 | Compatible video/audio codecs | Recognized MP4 container fields |
| MOV | Compatible browser decoder | Recognized QuickTime container fields |
| WebM | Compatible browser decoder | Not supported |

- Maximum two files, 250 MB each; overlay preview up to 40 megapixels; video up to 180 seconds.
- Overlay video export requires one video track, at most one compatible audio track, supported even display dimensions and H.264 encoding at that resolution. Extra tracks/subtitles are not silently discarded.
- Unsupported codecs, corrupt headers or dimensions show an error. If MP4 cannot keep an audio track, export stops rather than silently muting it.
- Auto-scan gives an experimental match score, not certainty. A low-confidence scan sets removal strength to zero. Inspect manually before export.
- A different logo, clipping, compression, opacity or mask error can prevent accurate recovery. MP4 is re-encoded; no zero-loss restoration guarantee is made.

## How it works

For a compatible, translucent white overlay:

```text
observed = original × (1 − α) + 255 × α
original = (observed − 255 × α) / (1 − α)
```

The calibrated reference alpha mask adjusts only the selected pixel region. No generative inpainting, paid AI API or remote processing. Video is decoded and re-encoded locally through WebCodecs and MediaBunny. The metadata tool instead rewrites targeted container fields without media decoding.

See [architecture and privacy model](docs/ARCHITECTURE.md).

## Testing

The local audit covers inverse-blend math, malformed inputs, queue limits, low-confidence and positive mask detection, rotated portrait videos, delayed AAC timing, per-file settings, mixed ZIP export, EXIF orientation, local network requests, SEO routes and sitemap generation.

```bash
# Fast unit tests — Node.js 20+
npm test

# Full browser suite — test dependencies only
python -m pip install playwright pillow
python -m playwright install chromium
# Install FFmpeg/ffprobe 7+ separately, then:
npm run test:all
```

The runner starts its own HTTP server and shuts it down. Set CHROMIUM to a compatible installed Chromium executable if needed. See [verified test report](TEST-REPORT.md), [security policy](SECURITY.md) and [contributing guide](CONTRIBUTING.md).

The isolated 4K ROI-preview benchmark measured roughly 8.3× faster updates than full-canvas redraws. Not a guarantee of end-to-end encoding speed.

## Deployment

Build for the verified final HTTPS base URL:

```bash
npm run build -- https://your-real-domain.example/
```

Deploy the generated dist directory to a static host. A build with no URL is **noindex** staging. Production builds generate canonical tags, social-preview URLs, a sitemap covering all public pages and robots.txt. Follow the [deployment and SEO checklist](docs/DEPLOYMENT.md). A live site URL is not configured yet; private GitHub repositories are not publicly indexed.

## Sponsor configuration

The optional sponsor dialog is disabled. Set a verified HTTPS publisher-owned direct link in src/ads-config.js before enabling. Offers appear after export, are frequency-limited, and do not automatically navigate visitors away. Review advertising-provider rules and required consent before public deployment.

## Project structure

```text
index.html           Overlay editor
metadata.html        Metadata utility
privacy.html         Privacy and use
src/                 Independent processing and controller modules
assets/              Reference masks, credited sample photo and icons
vendor/              Pinned MediaBunny and license
scripts/             Static build, SEO generator and test runner
tests/               Unit and browser regression checks
docs/                Architecture, deployment and actual previews
```

## License & credits

Original application code: [MIT](LICENSE). The reverse-alpha-blending method and reference sparkle masks are based on [ishara-madu/gemini-watermark-remover](https://github.com/ishara-madu/gemini-watermark-remover), copyright Ishara Madushanka; the original MIT notice is preserved. [MediaBunny](https://github.com/Vanilagy/mediabunny) uses MPL-2.0. The sample photo is credited to NASA / Don Pettit. See [third-party notices](THIRD-PARTY-NOTICES.md).

Use only media you own or have permission to edit. Respect copyright, platform terms and AI disclosure requirements.

[Report a bug](https://github.com/adityaagrawal04/clearlayer/issues) · [Changelog](CHANGELOG.md) · [Contribute](CONTRIBUTING.md)

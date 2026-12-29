# Architecture and privacy

Gemini Veo Watermark Remover runs as static HTML, CSS and local JavaScript modules. The `main` branch contains the source; the official Cloudflare Pages production URL is https://gemini-veo-watermark-remover.pages.dev/. The legacy `gh-pages` branch is not the canonical deployment. There is no remote media processing endpoint.

- **Image and video editing:** Canvas, reference-mask inverse alpha estimates, crop controls, split preview and per-file settings. Inverse compositing is approximate; uncertain frames are not automatically trusted.
- **Video:** WebCodecs/MediaBunny for H.264 MP4, compatible encoded audio packet passthrough, device-aware limits, frame-by-frame matching, stable clip calibration and optional single-video deep overlap analysis. Completion encodes every presentable source frame; unsupported tracks fail explicitly.
- **Metadata:** targeted JPEG/PNG/WebP and compatible MP4/MOV container edits. The standalone tool shares device-aware format-specific budgets: up to 512 MiB per image, 1 GiB per MP4/MOV, and 2 GiB total on suitable desktops; smaller devices use lower limits. Exported editor MP4 cleanup uses the device-aware output cap (at most 1 GiB) and bounded header reads, record/atom/replacement limits, and original Blob slices. It does not re-encode the tracks. If cleanup fails, the completed original-metadata MP4 is retained for explicit recovery.
- **Batch:** normal two-file queue, one-at-a-time processing, per-file settings, individual/download or ZIP, completed result reuse. Deep repair permits one video only.
- **Ads:** first-party consent code with stored choice, GPC and explicit tab opt-out; existing regional rule applies. The provider tag is loaded exclusively inside an opaque sandbox iframe on eligible public landing and guide pages. The first-party /editor/ documents on the same hostname have no advertising scripts or frames. No selected file, filename or preview is sent to the provider. The public application can make ordinary site, consent-country and documented advertising network requests; see Privacy Policy and Disclaimer. Ad fill/compatibility must be confirmed with the provider.

## Deployment boundaries

Meta CSP limits parent resources; The legacy GitHub Pages host cannot set arbitrary HTTP response headers; Cloudflare Pages can configure supported response headers with a deployment `_headers` file. See SECURITY-DEPLOYMENT.md for the recommended route-specific HTTP CSP, framing and permissions configuration on a future host. Advertising is isolated by both an iframe sandbox and an HTTP CSP sandbox on the ad document. Public and editing documents disallow external provider scripts; editor documents disallow frames. Do not weaken the sandbox to make advertising load.

Resource caps are safety guardrails, not a promise every device can finish a maximum-size file. Video is re-encoded for visible edits; metadata cleanup targets recognized personal/descriptive fields only. Gemini Veo Watermark Remover does not target invisible provenance, and exact underlying pixel recovery cannot be guaranteed.

- **Homepage style generation:** `npm install` (dev-only Lightning CSS), then `npm run build:tool-css` after editing any of the five ordered stylesheet sources. Commit both sources and `tool-styles.css` together. Other routes retain their existing stylesheet stacks.

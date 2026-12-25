# Architecture and privacy

ClearLayer is buildless at runtime: semantic HTML, CSS and browser JavaScript modules. There is no remote media service, upload endpoint, analytics, server-side key or mandatory third-party script.

- src/crop.js: bounded edge-crop geometry; video output dimensions are even.
- src/video-match.js: independent per-frame corner matching, local contrast and contour confidence checks; adaptive opacity estimate and conservative edge correction on nearly uniform fields. Low-confidence frames are skipped.
- src/engine.js: preset geometry, reference masks, region-only inverse alpha math and experimental scan. The engine adjusts only selected RGB pixels.
- src/app.js: two-file queue, per-file output settings, asynchronous token checks, file resource cleanup, local image export and mixed batch.
- src/video.js: decode, Canvas patch and H.264 encode via MediaBunny and WebCodecs; pass through compatible encoded audio. Preserves relative timing of presentable audio and video; rejects extra unsupported streams. Rotated portrait display dimensions are supported.
- src/metadata.js: targeted JPEG, PNG and WebP metadata chunks; retain orientation and color fields. MP4/MOV descriptive containers are replaced with same-size free-space boxes and recognized creation/modification date fields cleared. Encoded media and offsets remain unchanged.
- src/zip.js: store-only ZIP with streaming CRC; avoids duplicating entire video blobs.
- src/sponsor.js: optional sponsor dialog. No external link until enabled by the owner.

## Trust boundary

Selected files enter via the File API, object URLs and Canvas. Page CSP limits resource loads to the local origin and local blob/data media; connect-src none blocks script-initiated network requests. MediaBunny is bundled and lazily loaded. No media is uploaded. Hosting providers may log ordinary static asset requests. Sponsor links, if enabled, only open another site after an explicit click.

## Limits

The alpha model is approximate, not guaranteed restoration. Correlation scan is not a probability. Browser color conversion and encoding can affect outputs. MP4 overlay export is re-encoded. Metadata cleaning is targeted, not forensic anonymization or an invisible-provenance remover. Technical and unknown fields can remain.

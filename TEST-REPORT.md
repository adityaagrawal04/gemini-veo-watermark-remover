# Current release 74 verification — 28 Dec 2026

- Production unit and release integrity tests: 37 passed in the combined gh-pages candidate.
- Source branch: 50/50 unit tests passed, including additional still-compatible earlier coverage; current static test validates 16 canonical URLs, exact production build and noindex staging.
- Metadata regression: a real synthetic 263,196,133-byte padded H.264/AAC MP4 cleaned with original size, byte-identical encoded 18 video and 71 audio packets, packet offsets, PTS/DTS, durations and sizes; full decoding passed. Standalone/image caps remain.
- Ads: local fake-object tests cover all nine eligible guides, sandbox/frame messages, consent, GPC, opt-out and parent script isolation. No provider requests or artificial impressions. This is not provider ad-fill certification.
- Headings: static integrity and simulated navigation checks. Browser smoke test should be repeated on the deployed artifact.
- Legacy unit and browser reports below are historic; do not treat them as current field performance or full browser-certification claims.

# ClearLayer 1.0 verification
- Unit tests: 4/4 (inverse blend round-trip, identity at zero gain, clamp high alpha, valid bounded geometry).
- Headless Chromium: sample image loads at 1200×800, split slider, strength/reset controls, mask zoom, PNG download, valid 2-image ZIP, clear/reset, 390 px mobile viewport without horizontal overflow. Synthetic overlay test: 2,423 changed pixels, zero outside expected region.
- MP4: synthetic 320×240 15fps fixture with silent AAC audio; output contains H.264, all 21 video frames and AAC audio, duration difference under 0.1 second. This does not certify all browser/codec/file combinations.
- Input files and downloadable output remained browser-local; media library is vendored and lazy-loaded, no runtime third-party script, ads, analytics or remote processing.
- Auto-scan is a heuristic; test with real owned media before claiming quality across model versions. Unblending cannot promise exact recovery of compressed/opaque overlays, and MP4 is re-encoded.
- Real-world user-provided Gemini/Veo files were not supplied, so validation used a directly synthesized alpha-overlay sample and a short video fixture.

## V2 validation
- Two-file cap: selected three mixed files, accepted exactly two; one image + one MP4 batch produced a valid ZIP containing PNG and H.264 MP4, AAC present. Mixed queue runs sequentially; output can also be downloaded individually. 
- Separate metadata utility: JPEG EXIF artist, PNG author text, WebP EXIF removed. Decoded pixels before/after identical for all three fixtures. MP4 fixture title/artist/comment and creation dates cleared; encoded video and audio stream SHA-256 checksums matched exactly, file size preserved (metadata payload replaced with free-space). This does not establish removal of every proprietary tag or guarantee compatibility with all containers. MOV support uses the same ISO/QuickTime box parser; WebM metadata cleaning remains out of scope.
- ROI benchmark (headless Chromium, 3840×2160, 135×135 mask, 30 repeated updates, warm-up completed): old whole-canvas redraw 211.2 ms vs ROI-only redraw 25.4 ms (~8.3× faster for the isolated preview operation). Not a guarantee of end-to-end video export speed.
- Video: H.264/AAC test still 21 frames, original resolution, duration within 0.1s; no real-time frame dropping. Balanced quality option defaults; High selectable.
- Sponsor configuration tested enabled in a temporary QA copy with a placeholder HTTPS destination: modal appears after file download and closes normally without visiting the sponsor; committed configuration remains disabled and blank. No advertising network linked.

## V2.1 editor-first redesign
- Removed decorative landing hero, synthetic landscape banner, oversized marketing headline, neon gradients and badge-heavy layout. Replaced with compact persistent tool navigation, white panels, accessible blue controls, direct preview drop zone, larger media view and separate metadata page.
- Browser QA rerun: image demo, split, mask detail, PNG download, two-file queue, mixed ZIP, H.264/AAC export and metadata byte/pixel preservation passed. Sample now uses a real NASA astronaut photograph with an explicitly artificial test overlay. Changed 2,376 pixels in the expected region only; zero changes outside it.
- Desktop 1440 px and mobile 390 px layouts visually reviewed; no horizontal page overflow. Existing ad integration remains disabled.

## V2.2 repository audit (2026-12-25)
**Verified local audit passed:** 9 unit tests and 5 regression scripts via scripts/test-all.py on Chromium, Node.js and FFmpeg/ffprobe. The suite covered HTML/link/ID validation, staging noindex and generated canonical/sitemap for an isolated test URL; live slide/zoom/queue/image downloads; MP4 H.264/AAC frame count and synchronization; mixed photo/video ZIP; JPEG/PNG/WebP pixel equality and MP4 packet hashes for the metadata tool; malformed-file recovery; low-confidence scan leaves pixels unchanged; synthetic positive mask detection; per-file format/quality retention and removal; display rotation 320×240→240×320 with all source frames; delayed audio start offset 0.228 s input and output; EXIF orientation retention with private artist tag removed; no external network request during media processing.

**Bugs addressed:** stale asynchronous file selection and scan results, temporary object URL and bitmap cleanup, disabled export while loading, per-file format and quality being reset on switching, unsupported extra-track/silent-export cases, odd dimensions and original-resolution codec checks, shared audio/video timeline, malformed JPEG/PNG validation, invalid alpha values, ZIP cancellation cleanup and XML escaping. The public build now excludes tests/docs and stages with noindex when no verified production URL is given.

**Dependency audit:** exact bundled MediaBunny 1.52.3 byte-for-byte matches the versioned npm package (SHA-256 558a756ce3b08175145be6ffe5aaf3ec98ea2ae7302df8f8d958dbdca7744fb6). npm audit of pinned package returned 0 known vulnerabilities on this check. This is not proof of absence of all vulnerabilities.

**Boundaries:** synthetic and known locally generated fixtures, not every real Gemini/Veo model variant. One desktop Chromium environment tested, plus simulated mobile viewport; other browsers, codecs, very large files, and unfamiliar containers require additional real-world validation. Website not publicly deployed; indexing cannot be verified until a public URL exists.
- Additional cancellation regression passed: no partial download, export controls restored; an MP4 with two audio tracks was rejected clearly without creating an incomplete/muted output. The complete runner now includes this sixth regression script.

## V2.3 real-video regression (2026-12-25)
- The full local suite passed: nine unit tests and seven browser/static regression scripts, including a generated moving-overlay fixture and a clean scene.
- A private, user-supplied 72.4-second vertical video with a moving visible sparkle was exported through the actual Chromium app. Output retained 1080 × 1920, 30 fps, 2,172 video frames and AAC audio, with video duration 72.400 s and audio duration 72.395 s. The private media and frame captures are not included in this repository.
- Visual comparison of 72 one-per-second corner samples: the previous fixed-position dark artifacts no longer appear at their original incorrect location; most moving marks are substantially reduced, including many against textured backgrounds. A few difficult, partly clipped or low-confidence marks remain, and faint contours may remain. This is not certified restoration or guaranteed removal in every frame.
- Auto mode now uses per-frame local matching, an opacity estimate, and a conservative flat-field residual-edge constraint. On uncertain frames it skips the correction rather than blindly applying a stale mask. Fixed presets remain available.

## V2.4 interface and export audit
- All 12 unit tests and eight regression scripts passed via the local test runner. The crop regression uses the actual video page, verifies pixel-exact retained PNG content, correct even video dimensions, all 21 frames and compatible AAC duration, per-file crop settings and combined metadata cleaning.
- Three separate tool pages and Privacy are included in production canonical/sitemap generation. The static site check validated links, one H1 per page, unique IDs, expected production sitemap entries and noindex on staging.
- Actual Chromium screenshots reviewed for image, video and metadata pages. Each fit a 390px viewport without horizontal page overflow; desktop reviewed at 1440px. Repository preview images use only the credited NASA sample or synthetic test metadata.
- Media remains local while using the tools. Public output contains static website files only. Visual correction remains an approximation; crop is explicit and discards the specified margins.

## V2.5 consumer layout and public support pages
- All 12 unit tests and nine browser/static regression scripts passed. New landing regression exercised the actual file chooser, confirmed settings reveal after file selection and collapse after clearing, checked five footer destinations and verified all eight pages on a 390px mobile viewport.
- Actual desktop and mobile screenshots were reviewed for tools and support pages. Proof crops are taken from the application’s own NASA sample comparison with an artificial overlay, not visitor content. Metadata example is clearly illustrative.
- Public pages contain original project-specific policy text, contact paths through GitHub, rights-reporting links to GitHub documentation and a non-monetary support path. No private contact details or unverified donation link is published.

## V2.6 visual theme and local thumbnail audit
- All 12 unit tests and nine regression scripts passed. Landing regression now checks the local file thumbnail and true source dimensions in the queue.
- Desktop and 390px mobile layouts reviewed; support navigation wraps with no horizontal overflow. The visible-light pastel theme, charcoal workspace and pink/yellow/mint roles are original design adaptations; no reference screenshots or third-party UI assets are embedded.
- Thumbnails are generated in browser memory from already-selected media and are not sent over the network. Prior privacy, frame tracking, crop, metadata and cancellation tests remain green.

## v75 adaptive file budgets

- Device-tier and large-MP4 regression tests cover >250 MiB admission, inspection, cleanup, and explicit lower-memory rejection.
- A valid 263,196,133-byte MP4 fixture (3-second sample padded with a free atom) cleaned under the 4 GB device budget, with identical packet data hashes, timing and offsets, and passed FFmpeg decode. This tests container safety, not real large-video export performance.
- The v73 deep-overlap engine and single-video control remain unchanged.

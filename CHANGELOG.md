# Changelog

## Live website update — 30 December 2026

- All three online tools open their native file chooser directly on the official Cloudflare Pages site; no separate editor website or redirect is required.
- Fixed duplicate exports for two selected images: each image is processed separately, duplicate filenames are disambiguated, and individual downloads and ZIP exports retain per-file settings.
- Replaced the standalone In-Page Push advertising placement with Monetag Multitag on the eligible public pages. The opaque advertising sandbox, regional consent and first-party local processing boundary remain in place; actual ad fill and format availability are not guaranteed.
- Added an independently labeled sponsored Direct Link on eligible public pages; it opens an external offer only when selected and does not access media.
- Verified the production deployment and passing 57-test regression suite; browser-advertising tests used mocked provider requests, not real paid impressions.

## v76 / 2.7.2 — 28 December 2026

- Mobile load optimization: one minified tool stylesheet, eager hero/font preloads, locally compressed WebP and WOFF2, offscreen layout deferral and lazy matching. No changes to file correction, export, advertising or privacy logic.

## v75 / 2.7.1 — 28 December 2026

- Replaced fixed image and metadata byte caps with device-aware, format-specific budgets; kept decoded-image, video duration and container parser safeguards.
- Updated UI, guides, FAQs and repository documentation to match live budgets.
- Deep overlap repair remains a single-video workflow.

## Live website release 74 — 2026-12-28
- Descriptive image/video/root headings while preserving the cinematic layout; navigation responds to the current editor mode.
- Optional MP4 metadata cleanup obeys the video output budget, uses bounded header reads and original Blob slices, and retains completed output on cleanup failure. The standalone inspector retains its separate 250 MiB cap.
- All eligible pages use the isolated advertising iframe; parent CSP is first-party, existing regional/GPC choices remain in place, and explicit tab ad opt-out follows navigation.
- Original new code is proprietary from this release; prior MIT and third-party rights are preserved.
- Source/runtime parity across main and gh-pages, complete production/staging build checks and CI definition.


## Live website update — 2026-12-28
- Published the current browser editor on the gh-pages deployment branch, with clip-wide calibration and an optional single-video deep overlap analysis pass.
- Standard two-file video batches, separate MP4/ZIP downloads and completed-result reuse remain available.
- Added device-adaptive video limits, numeric staged export progress, and verified exact frame count and compatible encoded audio preservation on the browser test.
- Published performance and comparison guides, an expanded 16-page sitemap and browser/search favicons.
- See the live branch for the current source; default-branch code and older screenshots may reflect earlier versions.

## 2.6.0 — 2026-12-25
- Pastel lilac, blush, honey and mint palette with charcoal preview, soft rounded tabs and pill controls.
- File queue displays local thumbnails, sizes and actual dimensions for loaded assets.
- Mobile support pages wrap navigation cleanly; the upload action remains prominent.

## 2.5.0 — 2026-12-25
- Consumer-facing drop zone with the actual editor controls revealed only after media is selected.
- Original visual identity, real before/after crops of a synthetic test mark on the credited NASA sample, responsive layout and complete site footer.
- About, Contact & support, Privacy Policy, Terms of Service, Disclaimer & DMCA, all linked in footer and sitemap.

## 2.4.0 — 2026-12-25
- Color-coded image, video and metadata tools with dedicated crawlable pages and original guides.
- Optional edge cropping for image and video, explicit output dimensions and per-file settings.
- Combined supported metadata cleanup after overlay or crop export.
- New responsive layout, real UI screenshots, crop tests and SEO coverage of all four public pages.

## 2.3.0 — 2026-12-25
- Default video mode follows visible overlay placement frame by frame and estimates its strength.
- Skip low-confidence frames rather than applying a stale fixed mask.
- Preview and export share the detector; manual presets remain optional.
- Add a moving-overlay and unmarked-scene browser regression.

## 2.2.0 — 2026-12-25
- Block stale preview updates and export during loading; release failed/removed file resources; preserve per-file format and quality.
- Check unsupported video tracks and dimensions; preserve relative audio/video timing instead of resetting audio to the first video frame.
- Validate malformed metadata containers, retain orientation and handle canceled ZIP work.
- Add local test runner, metadata unit tests, edge-case browser tests and static SEO validation.
- Refresh README, real screenshots, architecture, deployment, security and contribution guides.
- Static distribution build with noindex staging and verified-URL production canonical/sitemap.

## 2.1.0 — 2026-12-25
- Compact editor-first light UI, separate metadata layout and a real credited photographic demo.

## 2.0.0 — 2026-12-25
- Two-file mixed batch, streaming ZIP checksums, ROI previews, metadata tool and optional disabled sponsor dialog.

## 1.0.0 — 2026-12-25
- Initial independent editor, inverse alpha blending, local export and MIT attribution.

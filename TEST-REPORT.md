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

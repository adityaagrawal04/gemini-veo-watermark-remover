# ClearLayer 1.0 verification
- Unit tests: 4/4 (inverse blend round-trip, identity at zero gain, clamp high alpha, valid bounded geometry).
- Headless Chromium: sample image loads at 1200×800, split slider, strength/reset controls, mask zoom, PNG download, valid 2-image ZIP, clear/reset, 390 px mobile viewport without horizontal overflow. Synthetic overlay test: 2,423 changed pixels, zero outside expected region.
- MP4: synthetic 320×240 15fps fixture with silent AAC audio; output contains H.264, all 21 video frames and AAC audio, duration difference under 0.1 second. This does not certify all browser/codec/file combinations.
- Input files and downloadable output remained browser-local; media library is vendored and lazy-loaded, no runtime third-party script, ads, analytics or remote processing.
- Auto-scan is a heuristic; test with real owned media before claiming quality across model versions. Unblending cannot promise exact recovery of compressed/opaque overlays, and MP4 is re-encoded.
- Real-world user-provided Gemini/Veo files were not supplied, so validation used a directly synthesized alpha-overlay sample and a short video fixture.

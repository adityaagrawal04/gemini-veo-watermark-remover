# ClearLayer – Free Gemini & Veo Watermark Remover Online

**Remove compatible visible Gemini, Nano Banana and Google Flow/Veo watermarks from images and videos with ClearLayer's free online tools.** Inspect photo and video metadata, preview a correction, and export a new copy. The file-processing editors run locally in your browser, so selected media is not uploaded to a processing server.

<div align="center">

### [▶ Open ClearLayer — Use the free website](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/)

[Image watermark remover](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/#image) · [Veo video watermark remover](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/video.html) · [EXIF & metadata remover](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/metadata.html)

[![ClearLayer website](https://img.shields.io/badge/Website-Open%20ClearLayer-2454df?style=for-the-badge)](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/)

[![ClearLayer's actual web interface showing image, video and metadata tool navigation, upload area and local processing notice](docs/home-preview.jpg)](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/)

</div>

## Start editing online

No terminal, installation, registration or paid generation API is required to use the website.

| Free online tool | What it does | Open |
| --- | --- | --- |
| Gemini & Nano Banana image watermark remover | Preview and correct compatible visible sparkle overlays, or crop an edge. Export PNG, JPG or WebP. | [Remove image watermark](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/#image) |
| Google Flow & Veo video watermark remover | Preview a video frame, adjust alignment and render a compatible MP4 with frame-by-frame visible overlay correction. | [Remove video watermark](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/video.html) |
| Photo & video metadata remover | Inspect and remove recognized EXIF, GPS, XMP, IPTC and compatible container metadata without re-encoding the encoded media. | [Remove metadata](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/metadata.html) |

### How to use ClearLayer

1. Open the relevant free online tool above and choose **Try sample** or select media you are authorized to edit.
2. Check the before/after preview and make any needed adjustments. For metadata, use the private editor to inspect detected fields.
3. Review the result and download a new file. The original file stays unchanged.

## See ClearLayer in action

### Gemini and Nano Banana image watermark remover

[![ClearLayer image editor showing a real before-and-after comparison, correction controls and export panel](docs/editor-preview.jpg)](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/#image)

The browser-based image editor uses an inverse alpha estimate for compatible translucent overlays. Zoomed corner previews help identify alignment and check the result at useful detail. You can also choose edge cropping when that better suits the authorized edit.

### Google Flow and Veo video watermark remover

[![ClearLayer's video editor showing frame preview, watermark correction and video export controls](docs/video-preview.jpg)](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/video.html)

Compatible video clips can be decoded locally, previewed along the timeline and exported as MP4. Auto alignment follows compatible changing overlay positions and can skip uncertain matches. Video is re-encoded; source codec, compression and audio-track compatibility affect the result.

### EXIF, GPS and video metadata remover

[![ClearLayer private metadata inspector showing detected fields, preserved information, cleaned files and ZIP download](docs/metadata-preview.jpg)](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/metadata.html)

The metadata cleaner provides an inspection report and removes recognized personal or descriptive tags from supported photos and videos. Required orientation, color information and playback data are preserved where the parser supports them. Technical or unknown tags may remain.

*These are actual interface captures using the built-in credited NASA image, synthetic test overlay, demonstration video and synthetic metadata fixtures. They are not private visitor files or claimed authentic Gemini output.*

## Features and limits

- **Browser-local media processing:** no upload-processing endpoint or mandatory account.
- **Image formats:** PNG, JPEG/JPG and WebP, with original dimensions in overlay mode.
- **Video formats:** compatible MP4, MOV and WebM inputs, with local H.264 MP4 export.
- **Batch workflow:** two watermark-editor files at a time, up to 250 MB per file; individual or ZIP downloads.
- **Metadata inspection:** JPEG, PNG, WebP, MP4 and MOV; up to 500 MB combined per batch.
- **Adjustable correction:** automatic matching, manual alignment, opacity strength, edge crop, split and magnified previews.
- **Responsive interface:** image, video and metadata navigation with light and dark modes.

| Format | Visible overlay editor | Metadata cleaner |
| --- | --- | --- |
| JPEG/JPG, PNG, WebP | Yes | Yes |
| MP4 or MOV | Browser and codec dependent | Recognized container fields |
| WebM | Browser and codec dependent | Not supported |

For watermark editing, images are limited to 40 megapixels and video clips to three minutes. Video export requires a supported browser, one video track and at most one compatible audio track. Crop changes dimensions. Exact pixel restoration, universal logo compatibility, and lossless video export are not guaranteed.

## How the watermark correction works

For a compatible translucent overlay, ClearLayer uses an inverse alpha-compositing estimate rather than generative inpainting. This preserves the original frame geometry in overlay mode, but the estimate depends on opacity, geometry, compression and alignment. For supported metadata editing, the utility changes recognized metadata structures instead of re-encoding the media.

Read the [technical architecture](docs/ARCHITECTURE.md) for implementation details.

## Frequently asked questions

**Is ClearLayer free to use online?** Yes, the website does not require a subscription or sign-up to use the editors.

**Does it remove every logo or an invisible SynthID watermark?** No. ClearLayer is designed for compatible visible overlay patterns and does not target invisible AI provenance.

**Will video retain its audio?** Compatible single-track audio can be retained in the local MP4 export; unsupported track combinations may prevent export.

**Does metadata removal guarantee anonymity?** No. Visible content, technical or unsupported tags, copies and external records may still identify a file or person.

**Can I use edited media commercially?** Only if you have permission and comply with applicable copyright, provider terms and disclosure requirements.

## Website, privacy and support

[ClearLayer homepage](https://adityaagrawal04.github.io/) · [Live tools](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/) · [About the project](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/about.html) · [Contact & support](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/contact.html)

[Privacy Policy](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/privacy.html) · [Terms of Service](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/terms-of-service.html) · [Disclaimer & DMCA](https://adityaagrawal04.github.io/gemini-veo-watermark-remover/disclaimer.html)

[Report a reproducible issue](https://github.com/adityaagrawal04/gemini-veo-watermark-remover/issues) · [Support ClearLayer](https://buymeacoffee.com/adityaagrawal04)

## Project documentation

For developers and reviewers, see the [architecture](docs/ARCHITECTURE.md), [deployment and SEO guide](docs/DEPLOYMENT.md), [test report](TEST-REPORT.md), [changelog](CHANGELOG.md) and [security policy](SECURITY.md). The website is the recommended way to use ClearLayer; its deployed interface may be newer than the repository's technical documentation.

## Third-party credits

The applicable licenses and credits for bundled third-party components, reference masks and demonstration assets remain documented in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The independent website is not affiliated with Google or NASA. The code and assets have separate applicable license terms; see the repository license below.

## License & Copyright

![License: All Rights Reserved](https://img.shields.io/badge/License-All%20Rights%20Reserved-red.svg)

Copyright © 2026 **Aditya Sanjay Agrawal**. All rights reserved.  
This project is proprietary software. Copying, modifying, distributing, sublicensing, reverse-engineering, or creating derivative works without prior written permission is strictly prohibited. See [LICENSE](LICENSE) for full terms.

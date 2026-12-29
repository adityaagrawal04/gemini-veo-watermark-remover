# Deployment hardening (not a hosting migration)

All ad-eligible parent pages now load advertisements only inside an iframe using
`sandbox="allow-scripts"` without allow-same-origin, top navigation, popups, forms
or downloads. The provider is not loaded into the guide or editor document.
The metadata editor stays ad-free. Other same-origin Pages content is not an
independent security boundary; use a dedicated origin for the application and
ideally another origin for the advertising frame if deploying to a new host.

The first-party parents have meta CSP restricting scripts and frames to self,
and no-referrer policy. The iframe's broader HTTPS resource and script policy is
intentional pending an inventory of actual provider-required endpoints. Narrow
it to explicit reviewed hosts once the provider documents all required domains;
if compatibility fails, show no advertisement rather than weakening the
parent/frame sandbox. Automated local tests exercise fake objects and perform
no provider requests; they do not establish actual ad fill or compatibility.

GitHub Pages does not support arbitrary HTTP response headers. Meta CSP is not
a substitute for HTTP-only directives such as frame-ancestors. On any future
header-capable host, preserve the deployed route-specific CSP as a response
header and add the following:

- Main pages: append `frame-ancestors 'none'` to their existing CSP and set
  `X-Frame-Options: DENY`.
- Ad panel only: append `frame-ancestors 'self'` (replace with the explicitly
  authorized application origin if the panel moves to a separate origin).
  Do not set DENY on the ad panel.
- All pages: `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`,
  and `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`.
  Keep HTTPS/HSTS after confirming all subdomains are suitable.
- Serve JS modules with their correct JavaScript MIME type. Do not apply
  restrictive COEP/COOP blindly; review impact on the sandboxed ad panel.
- Verify headers on actual deployed routes (including ad-panel.html), test
  opt-out/GPC and metadata editing, and use provider-authorized testing only.

The current deployment is not represented as having these HTTP headers.

## Current Cloudflare production boundary
One Cloudflare Pages project serves all tools. The first-party public and
editor documents enforce script-src 'self'; editor documents prohibit frames
and have no advertising module. The public landing and guide pages may load
the configured Monetag Multitag zone inside a sandboxed iframe; no allow-same-origin,
top navigation, popup, forms or downloads are granted. Root-level service workers are not installed for advertising. The ad-slot response also
enforces CSP sandbox allow-scripts even if opened directly. Provider code
cannot access the website origin, file inputs, media previews or storage.
The processing documents are noindex and excluded from the public sitemap.
The labeled Direct Link is an external anchor with sponsored, nofollow, noopener and noreferrer attributes. It opens only on a visitor click and is never wired to file selection or export. It shares no media or filenames. Actual ad fill and provider compatibility remain to be observed.

The direct video picker uses a dedicated ad-free same-origin workbench under
/workbench/. Only this route allows same-origin framing. All /editor/* documents
remain unframeable; third-party advertising remains sandboxed without
allow-same-origin. The parent invokes the native chooser during the user's
click without reading, persisting, transmitting or copying the selected file.

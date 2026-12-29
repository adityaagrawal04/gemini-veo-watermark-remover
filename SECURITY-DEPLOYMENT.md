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
The public landing pages and guides load the Monetag provider tag only under
the configured consent and regional rules and do not contain media inputs.
The same public hostname serves the ad-free `/workspace` shell with a restrictive
CSP and an iframe sandbox allowing only scripts, its separate origin and
downloads. The separate processor's response policy permits framing only by
the exact production public origin; its scripts are first-party only. The
shell validates the sender's origin and window for navigation/readiness events;
the processing bridge never sends selected file information. This keeps the
user on one public address without exposing the editing document to scripts on
advertising pages. The private origin remains noindex, and the workspace shell
is excluded from the sitemap.

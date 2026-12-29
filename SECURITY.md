# Security policy

The current supported public website is release 74. Gemini Veo Watermark Remover is a browser-local media editor, not a confidentiality or forensic anonymity guarantee.

Report suspected vulnerabilities privately to the repository owner via GitHub private vulnerability reporting if enabled. Otherwise request a secure reporting channel. Do not include secrets, personal images or exploit details in public issues. Provide affected version, browser, and a minimal safe reproduction.

The release uses restrictive CSP, file size/duration/pixel limits, text-only filename rendering, checked sponsor links, malformed media guards and a pinned local media library. Browser/codec vulnerabilities or untested edge cases can still exist. Use an up-to-date browser.

See TEST-REPORT.md, docs/ARCHITECTURE.md and SECURITY-DEPLOYMENT.md. The latter explicitly distinguishes available meta policies from HTTP response headers that require a configurable host.

# Final Expo #55184 Cloudflare mobile benchmark

Tested the proposal at `8eaa81a8e67dac9db87956618ef4b158971cab99` on the SDK 58 package pins. The candidate uses the stock SSR fixture and includes the merge's shared loader-key resolution and the final Metro worker-collection fix. The stock SDK 58 and TanStack Start exports are the controls from the paired workerd run. All three used gated Cloudflare Workers Previews and one isolated Hono Worker backed by a SQLite Durable Object.

The benchmark interleaved 20 cold loads and 20 separate edit trials per build and connection in Android Chrome 134 at a 360×536 CSS-pixel viewport. The browser cache was cleared and disabled for each navigation. All requests for the SSR document used HTTP/2 at a warm Cloudflare edge (LAX). The shaped connection added 40 ms latency with 10 Mb/s down and 5 Mb/s up. Android DNS timed out before sampling, so Chromium used the shared Cloudflare IPv4 address resolved by the host for the three preview names. HTTPS still connected directly from the emulator, and the trials exclude DNS lookup latency. The edit trial began at first paint and measured from navigation to UI confirmation. A separate Hono read verified the saved revision.

Values in the table are p75 for the timed trials.

| Connection | Build | TTFB | Cold LCP | First confirmed edit | Startup JS + CSS requests |
| --- | --- | ---: | ---: | ---: | ---: |
| Observed network | Stock Expo SDK 58 | 127 ms | 324 ms | 602 ms | 6 |
| Observed network | Final Expo #55184 | 120 ms | 264 ms | 559 ms | 3 |
| Observed network | TanStack Start | 126 ms | 272 ms | 540 ms | 3 |
| 40 ms shaped | Stock Expo SDK 58 | 128 ms | 264 ms | 794 ms | 6 |
| 40 ms shaped | Final Expo #55184 | 117 ms | 256 ms | 565 ms | 3 |
| 40 ms shaped | TanStack Start | 116 ms | 260 ms | 566 ms | 3 |

All 120 measured edits persisted, with 22 requiring a second input attempt. All three builds served identical SSR editor markup and used the same test ticket. Unauthenticated document, startup-asset and API requests returned HTTP 404. The backend had no public Worker route.

[Per-trial timings](trials.csv) · [Summary, p50/p75 and paired 95% bootstrap intervals](summary.json) · [Build and startup-asset hashes](builds.json)

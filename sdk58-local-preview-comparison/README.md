# Local SDK 58 preview comparison

The optimized build applies draft head `8eaa81a8e67dac9db87956618ef4b158971cab99` to the pinned SDK 58 ticket fixture.

I saved one title edit from each interactive preview in sequence using a shared Hono test ticket on workerd. After each save, the other two open tabs displayed the new title without a reload. An independent API read through each preview returned the same final ticket at revision 3.

I timed the same three builds on one separate local workerd instance with a fresh shared Hono test ticket. The run interleaved 16 cold-browser-cache loads and 16 separate edit trials per build in headless desktop Chrome 159.0.8154.58 at 1280×800 over unthrottled loopback HTTP/1.1. First confirmed edit measures navigation to the visible saved title. An independent Hono read confirmed all 48 timed saves.

| Build | Cold-load LCP p75 | Hydration p75 | First confirmed edit p75 |
| --- | ---: | ---: | ---: |
| Stock Expo SDK 58 | 28 ms | 64 ms | 140 ms |
| Optimized Expo #55184 | 24 ms | 31 ms | 126 ms |
| TanStack Start | 32 ms | 33 ms | 127 ms |

[Raw browser timings](benchmark.json) · [Three-preview save verification](save-verification.json)

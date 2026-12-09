## Why

A production SDK 58 Expo Router SSR export can load navigator and React Native Web code before an eligible DOM-based `Slot` route needs it. The client also rebuilds routing data that the export already has. This draft measures how much of that startup work Expo can avoid under the documented SSR app configuration.

## How

The prototype defers the sitemap and optional navigator imports, prepares route matching at export, and uses Metro to keep cold route code out of the initial chunks. Eligible `Slot` routes hydrate with React DOM and load the compatibility router or React Native Web as needed.

The follow-up packages the browser ESM and CommonJS builds at the same directory depth so vendored imports and assets resolve. It fixes the Router, CLI, and Metro typechecks, retains the existing native linking and screen behavior, preserves escaped and repeated query values during `setParams`, and hands existing browser entries to the compatibility router when a route needs it. The CLI integration tests check lazy modules in emitted source maps and wait for workerd to bind before making requests.

The proposed first production step is to reuse the export-time matcher and defer optional imports. The direct DOM path should start as an experiment and share the established web navigation contract. The separate scope-hoisting experiment saved 141 Brotli bytes on this fixture and showed no hydration improvement in that run.

Codex traced the startup imports, implemented the prototype and regression tests, and ran the validation below.

## Test Plan

### Review fixes and private workerd rerun

The CLI classifies Slot routes using Metro's resolved dependencies for the browser and SSR renderer. Browser Slot retains queued actions across a compatibility handoff, preserves browser history around fragment links, and replaces the current URL for query-only navigation. Stack-specific actions replay through the compatibility reducer with the active Slot stack. The routing bridge stays mounted while a page loader is pending. Explicit compatibility prefetch warms the destination modules and loader data.

Metro retains the original executable entry when a custom run statement uses classic-script scope. Router Server declares the workspace Router release as its peer, and both packages ship in the same changeset.

I ran commit `49603dfa222f` in the upstream Expo checkout and backported its runtime changes to the stock-config SDK 58 ticket fixture for workerd. The private macOS run interleaved 16 cold Chromium loads per build per condition using the same Hono backend and the existing 40 ms, 10 Mb/s down, 5 Mb/s up, 4× CPU profile. All four builds rendered identical server editor markup and synchronized manual and agent saves. The stale edit returned HTTP 409 and the latest record rendered after reload.

| Build | Startup JS + CSS requests | Startup Brotli JS + CSS | Throttled p75 LCP | Throttled p75 hydration | Loopback p75 hydration |
| --- | ---: | ---: | ---: | ---: | ---: |
| TanStack Start | 3 | 98,129 B | 136 ms | 266 ms | 34 ms |
| Stock Expo SDK 58 | 6 | 241,553 B | 136 ms | 502 ms | 68 ms |
| Previous draft | 3 | 83,929 B | 136 ms | 241 ms | 31 ms |
| Review fixes | 3 | 84,323 B | 136 ms | 245 ms | 32 ms |

The Router, Router Server, CLI, and Metro typechecks passed. Jest passed 6,727 Router tests, 386 Router Server tests, 1,892 Metro tests, and 14 focused CLI tests. The upstream production Chromium suites passed all 10 SSR and navigation cases. The SDK 58 workerd fixture passed all six browser parity cases, including compatibility loader prefetch. The normal, blocked-pack, and runtime-only startup cases all hydrated.

**Paired SDK 58 benchmark.** One Linux run interleaved 16 cold Chromium page loads per stack and condition using the same ticket editor and Hono backend on local workerd. The patch was applied to the SDK 58 framework packages. App routes, app settings and dependency pins came from the stock fixture. The throttled profile used 40 ms latency, 10 Mb/s down, 5 Mb/s up and 4× CPU throttling.

| Metric | Stock Expo | Before review fixes | Patched Expo | TanStack Start |
| --- | ---: | ---: | ---: | ---: |
| Initial JS + CSS, Brotli (bytes) | 241,715 | 81,692 | 85,269 | 98,129 |
| Initial JS + CSS requests | 6 | 8 | 8 | 3 |
| Throttled p75 LCP (ms) | 340 | 320 | 308 | 272 |
| Throttled p75 editor hydration (ms) | 1,120 | 651 | 674 | 675 |
| Loopback p75 editor hydration (ms) | 397 | 225 | 216 | 228 |

Patched Expo sent 13.1% less initial JS and CSS than Start and hydrated within 1 ms. Its throttled p75 LCP was 36 ms slower, above the benchmark’s 10% threshold. The review fixes added 3,577 Brotli bytes over the earlier prototype. The source-map breakdown shows Expo Linking and Expo Modules Core returning to the initial bundle when the router restores the standard external-link behavior. Across routes the patch exported 171,415 Brotli bytes of JS and CSS versus 98,129 for Start. Shared saves, stale-revision rejection, reload, and cross-client updates passed.

Across the four earlier runs, the prototype before this follow-up hydrated 16–48 ms earlier than Start and met the 10% LCP threshold in two runs. The earlier paired samples and reproduction steps are archived below.

**LCP and startup request follow-up.** In the earlier paired run, p75 LCP was 308 ms for Expo and 272 ms for Start. The Chromium traces show a text LCP candidate with the same area for both stacks. Expo’s p75 TTFB was 45 ms versus 48 ms for Start, and its LCP coincided with first contentful paint. The gap appears in the browser’s time to render the SSR document. The traces did not attribute the entire difference to a single dependency.

Expo loaded the main entry, page, Metro runtime, three shared chunks, root layout, and stylesheet. The runtime, shared chunks, and layout account for the five additional requests and total 3,621 Brotli bytes. The shared chunks contain the Slot exports bridge, loader code, and route context. Start loaded its entry, route chunk, and stylesheet. Changing script priority and dropping head preloads did not yield a consistent local LCP improvement.

The default DOM Slot document contained a 10,714-byte generated React Native Web stylesheet before the ticket markup, even though that route does not mount React Native Web components. The follow-up emits a small document reset for a matched DOM-only Slot route with the default HTML wrapper. Native routes, compatibility routes, and custom HTML continue to receive the React Native Web stylesheet. The change keeps the stylesheet order and all script dependencies.

Three private Linux runs used the same SDK 58 export, documented SSR app settings, Hono backend, and local workerd fixture. Each run interleaved 16 cold loads per variant and condition. The table shows throttled p75 LCP.

| Run | Stock Expo | Expo before this fix | Expo with compact reset | TanStack Start |
| --- | ---: | ---: | ---: | ---: |
| Full paired benchmark | 356 ms | 352 ms | 324 ms | 320 ms |
| Repeat 1 | 244 ms | 248 ms | 224 ms | 236 ms |
| Repeat 2 | 316 ms | 292 ms | 280 ms | 288 ms |

The reset lowered p75 LCP by 28, 24, and 12 ms versus the Expo control. The earlier 36 ms gap to Start varied across the new controls from 4 to 32 ms. With the patch, Expo was 4 ms slower than Start on the full run and 12 and 8 ms faster in the repeats. Throttled p75 hydration was 695, 479, and 648 ms with the patch, compared with 716, 513, and 674 ms for Start. Loopback p75 LCP was unchanged in one repeat and 4 ms slower than the Expo control in the other two runs.

The uncompressed SSR document fell from 14,021 to 3,641 bytes. Independent Brotli compression reduced those files from 4,081 to 1,012 bytes. The initial client JS and CSS totaled 85,238 Brotli bytes for Expo versus 98,129 for Start. Expo still made eight requests with the same module membership and decoded sizes. The 31-byte difference from the Expo control is in the compressed client output. All shared-save checks passed. These measurements use localhost HTTP/1.1.

The Router Server typecheck and all 385 Router Server tests passed, including tests for DOM-only routes, native hosts, and custom documents. Chromium, Firefox, and WebKit had identical editor pixels, layout, and accessibility content before and after the change. Client navigation to a styled React Native Web route and Back passed in each browser.

**Metro startup chunk follow-up.** TanStack Router's compiler splits route exports into lazy imports. TanStack Start's Vite plugin records the emitted route chunks and their static import closures, then removes repeated assets across the matched route hierarchy. The Cloudflare example retains this client/server build split and configures the Vite plugin for the SSR Worker. [Route splitting source](https://github.com/TanStack/router/blob/00406620b20b0cbce778da6bedda6bf2421d6bb3/packages/router-plugin/src/core/code-splitter/compilers.ts) · [Start manifest source](https://github.com/TanStack/router/blob/00406620b20b0cbce778da6bedda6bf2421d6bb3/packages/start-plugin-core/src/start-manifest-plugin/manifestBuilder.ts) · [Cloudflare example](https://github.com/TanStack/router/tree/00406620b20b0cbce778da6bedda6bf2421d6bb3/examples/react/start-basic-cloudflare)

Metro keeps its existing lazy chunk graph and public URLs. For granular SSR exports, the CLI combines only the small, consecutive module-registration scripts already selected for the matched route. It leaves the runtime and executable entry independent. The combined script registers the original URLs after it registers all factories. If the combined request fails, the entry can still request the original chunks. Custom serialization preludes, workers, and chunks with inline maps keep their original files. Combined files are reused by routes with identical ordered groups, and additional JavaScript is bounded per export. This is a delivery change after route selection.

The same stock-config SDK 58 ticket editor and Hono backend ran on local workerd. The full comparison and both independent Linux repeats each used 16 cold Chromium loads per framework and condition. LCP and hydration are throttled p75 values in milliseconds.

| Run | Expo before LCP / hydration | Expo coalesced LCP / hydration | TanStack Start LCP / hydration |
| --- | ---: | ---: | ---: |
| Full paired benchmark | 224 / 522 | 236 / 506 | 244 / 542 |
| Repeat 1 | 268 / 626 | 260 / 594 | 256 / 646 |
| Repeat 2 | 284 / 647 | 260 / 617 | 268 / 657 |

Expo made four initial JS and CSS requests instead of eight. The five registration scripts became one file alongside the original runtime, main entry, and stylesheet. Startup JS and CSS fell from 85,238 to 83,975 Brotli bytes, compared with 98,129 bytes across three requests for Start. Keeping the original lazy files increased exported JS and CSS from 171,431 to 176,167 Brotli bytes. The optimization improved p75 hydration by 16–32 ms across the three runs. LCP increased by 12 ms in the full run and improved by 8 and 24 ms in the repeats.

CLI and Metro package typechecks and tests passed, as did the four production Chromium SSR integration tests. Source maps on the SDK 58 export confirm the startup module set stayed the same. Chromium, Firefox, and WebKit all hydrated when the combined file was blocked and requested the original chunks. Lazy Tabs downloaded on demand, and query and Back/Forward behavior passed. Shared saves and stale-write rejection passed on the same Hono backend.

**Three-request startup follow-up.** The CLI puts the Metro runtime before the small registration files already selected for the SSR route. The entry still loads independently. If the combined file is unavailable, the guarded entry downloads the standalone runtime, then runs with the existing Metro async loader. A response that initializes the runtime without registering the route still falls back to the canonical chunks. Routes with extra startup scripts keep the standalone runtime. The export retains the original lazy chunks and replaces the entry once only when no other emitted script references its original URL.

The same ticket editor, Hono backend, stock SDK 58 SSR app configuration, and local workerd benchmark ran with the previous patch, the new patch, and TanStack Start. Each Linux run used 16 cold Chromium loads per framework and condition.

| Startup metric | Expo before | Expo after | TanStack Start |
| --- | ---: | ---: | ---: |
| Initial JS + CSS requests | 4 | 3 | 3 |
| Initial JS + CSS (Brotli) | 83,975 B | 83,840 B | 98,129 B |
| All exported client JS + CSS (Brotli) | 176,167 B | 178,728 B | 98,129 B |

Throttled p75 LCP / editor hydration in milliseconds.

| Run | Expo before | Expo after | TanStack Start |
| --- | ---: | ---: | ---: |
| Full paired benchmark | 204 / 418 | 200 / 403 | 204 / 449 |
| Repeat 1 | 280 / 622 | 244 / 608 | 260 / 670 |
| Repeat 2 | 296 / 675 | 300 / 663 | 296 / 716 |

The new change moved throttled LCP by -4, -36, +4 ms and hydration by -15, -14, -12 ms across the three runs. Loopback p75 hydration rose by 3–9 ms versus the four-request build. The timing runs use local workerd over HTTP/1.1.

On the rebuilt SDK 58 export, Chromium, Firefox, and WebKit all hydrated after a blocked combined request and after a runtime-only response. The startup source maps contain the same module sources. Starting from a packed route, client navigation loaded React Native Web on demand after both normal and fallback startup. The mixed-route fixture also fetched Tabs on demand and preserved client-side Back/Forward. The Expo CLI and Metro typechecks, package tests, and the production Chromium SSR integration suite passed.

**Loopback hydration follow-up.** Three earlier 16-sample comparisons put the three-request build 3–9 ms behind at p75 on loopback. The follow-up reused the same pinned SDK 58 exports, stock Expo application configuration, Hono backend, and workerd harness. Each fresh Linux runner repeated the original benchmark and measured an additional 96 interleaved cold Chromium loads per Expo layout.

Values are editor hydration p75 in milliseconds, expressed as four requests / three requests. The last column shows the difference and paired bootstrap 95% interval for the larger loopback sample.

| Linux run | Original loopback | Original throttled | Larger loopback | Larger loopback difference |
| --- | ---: | ---: | ---: | ---: |
| 1 | 166.1 / 165.4 | 502.9 / 505.6 | 169.8 / 166.6 | -3.2 [-12.2, +4.1] |
| 2 | 198.2 / 195.5 | 621 / 604 | 199.9 / 196.2 | -3.7 [-10.2, -0.7] |

The earlier loopback slowdown did not reproduce. The three-request build had lower p75 hydration in both larger runs, with one interval spanning zero. Local tracing put p75 at 32.0 / 32.1 ms across 36 loads per layout. Removing redundant registration notifications reduced packed-script evaluation by about 0.17 ms at the median, with no measurable end-to-end improvement. Diagnostic builds that simplified the entry guard or changed React hydration priority also showed no reliable improvement. The draft retains the three-request entry and its fallback. Chromium, Firefox, and WebKit passed recovery with a blocked pack and a runtime-only response. Lazy route and navigator loading still passed.

**Private Cloudflare preview on mobile.** We put the exact previously benchmarked Expo SDK 58 export and TanStack Start build on two gated Cloudflare Workers Previews. Both served identical request-rendered ticket markup and called the same isolated Hono Worker and SQLite Durable Object. The gate rejected unauthenticated HTML, startup assets, and API reads and writes.

We ran Chrome 134 inside an Android 16 emulator with a 360 CSS-pixel viewport. Each framework and network condition had 20 cold loads and 20 separate edit trials, alternating order across pairs. We cleared and disabled the browser HTTP cache. The Cloudflare edge stayed warm, with document responses through SEA over h3. Shaping added 40 ms of latency, 10 Mbps down, and 5 Mbps up through Chrome DevTools. The emulator used the same CPU configuration throughout.

The edit test attempted input as soon as the first paint and the field were visible. It tapped the title field, entered text, and activated Save through the keyboard. Time to first confirmed edit runs from navigation through the updated title appearing in the UI. Each sample required a 200 PUT and verified the saved revision with a fresh backend read. The load-only trials measured LCP without an interaction ending LCP observation early.

Timings below are p50 / p75 in milliseconds.

| Connection | Framework | TTFB | LCP | Hydration | First confirmed edit | First touch to confirmation | Edit retries |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Observed connection | Expo SDK 58 patch | 88 / 126 | 172 / 228 | 190 / 221 | 428 / 449 | 218 / 222 | 0/20 |
| Observed connection | TanStack Start | 84 / 92 | 168 / 184 | 187 / 199 | 426 / 440 | 219 / 221 | 0/20 |
| 40 ms shaped connection | Expo SDK 58 patch | 76 / 90 | 188 / 248 | 250 / 306 | 446 / 456 | 232 / 242 | 0/20 |
| 40 ms shaped connection | TanStack Start | 81 / 106 | 212 / 244 | 300 / 336 | 435 / 449 | 228 / 242 | 0/20 |

Expo reached first confirmed edit 9 ms later at p75 on the observed connection and 7 ms later with shaping. From the first touch marker to confirmation, p75 differed by 1 ms and 0 ms respectively. All 80 edits persisted.

Both builds made three initial JS/CSS requests. The browser measured 100,795–101,041 B of encoded startup JS/CSS for Expo and 116,858–116,957 B for TanStack Start. These are synthetic mobile lab measurements on one emulator and Cloudflare location.

**Mobile LCP and first-byte follow-up.** In the original 20-load observed-connection sample, p75 LCP was 228 / 184 ms for Expo / Start. P75 TTFB was 125.9 / 92.1 ms, a 33.8 ms difference. For LCP minus TTFB calculated per navigation, p75 was 91.6 / 91.2 ms. The paired bootstrap interval for the original LCP difference was -12 / 84 ms. The first-byte tail explains most of the observed pattern. Percentiles for individual stages cannot be added.

An instrumented rerun of the previous builds put observed-connection p75 LCP at 180 / 176 ms. Worker timing placed most of the timed server interval in the one shared Hono subrequest. These are I/O timings. Cloudflare clocks do not advance during pure CPU work. [Workers timer behavior](https://developers.cloudflare.com/workers/runtime-apis/performance/)

The upstream change reuses the server’s initial compiled Slot match for document styles and rendering. The emitted ticket renderer now runs the matcher once per request, down from twice. It retains the native stylesheet and compatibility paths, and the route graph still handles client navigation. With the same asset inputs the two emitted renderers produced identical HTML. Isolated local render timing did not establish a speedup.

The final private preview rerun alternated all three builds on the same Android Chrome emulator and same synthetic backend. An initial run negotiated different HTTP versions, so the table uses a repeat with HTTP/2 for every build. It used 20 cold browser-cache loads and 20 separate edit trials per framework and connection. Each edit required a successful save and an independent backend read. All timings in the table are p75 milliseconds.

| Connection | Framework | TTFB | LCP | LCP after first byte | Hono subrequest | Confirmed edit |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Observed connection | Expo control | 106 | 204 | 81 | 48 | 501 |
| Observed connection | Expo with match reuse | 83 | 176 | 86 | 45 | 436 |
| Observed connection | TanStack Start | 83 | 168 | 86 | 46 | 440 |
| 40 ms shaped connection | Expo control | 81 | 188 | 102 | 43 | 452 |
| 40 ms shaped connection | Expo with match reuse | 81 | 188 | 107 | 41 | 449 |
| 40 ms shaped connection | TanStack Start | 82 | 176 | 96 | 43 | 446 |

The candidate’s p75 LCP moved by −28 ms on the observed connection and 0 ms with shaping compared with the Expo control. Both paired bootstrap intervals span zero. These runs establish that one matching pass was removed and leave the size of any end-to-end latency improvement uncertain. All 120 edit trials persisted.

All three builds made three JS/CSS startup requests. Expo Router and Router Server package checks and production SSR browser tests passed. This single-emulator test measures a warm Cloudflare edge and cold browser cache. The route-match change addresses repeated server work. The earlier 44 ms tail is larger than the work this patch removes.

**Browser parity.** Seven suites passed in Chromium, Firefox, and WebKit. They exercised native and JavaScript Tabs, lazy navigator downloads, loader data, route groups, head updates, sitemap and 404 responses, and client navigation to a styled React Native Web view. The source maps confirm the initial DOM Slot bundle excludes the legacy router, navigator factories, and React Native Web’s View.

Each browser passed the two reported regressions. `router.setParams` preserved repeated values containing literal `%20`, literal `%2F`, an empty string, and a comma. The Slot-to-Tabs handoff preserved `useCanGoBack`, `router.back()`, and browser Back/Forward without reloading the document. With JavaScript disabled, stock Expo, patched Expo, and TanStack Start emitted identical editor DOM. Each browser also passed keyboard save and cross-client synchronization.

**Exact Expo source.** The Router, CLI, and Metro typechecks passed. All four package Jest tasks passed. The CLI export suites passed 150 tests across request-time SSR, static rendering, granular splitting, and serializer plugins. The iOS and Android JavaScript exports completed. The npm package dry run included all 22 explicit browser export targets, and both builds resolved the packaged `react-fast-compare` module.

Earlier validation covered 32 concurrent SSR loader requests, conflicting saves, and 12,288 differential matcher cases. Physical iOS and Android devices and a deployed Cloudflare edge preview remain outstanding.

[Earlier timing samples, reproduction steps, and source diagnostics](https://github.com/rswearin/expo/tree/ca15eadac1708784463295eac0def9c4bc735a48)

## Screenshots

### Web

The demo shows a save in the patched SDK 58 editor and the resulting update in both builds. The timing labels show the original benchmark run.

https://github.com/user-attachments/assets/8b76857c-e6d3-437d-9f60-9920df1d653b

## Checklist

- [x] Compare stock Expo, the prototype, the review fixes, and TanStack Start on the same stock-config SDK 58 fixture.
- [x] Verify both reported browser parity regressions in Chromium, Firefox, and WebKit.
- [x] Verify browser package contents, package typechecks, and source regression tests.
- [ ] Agree on the rollout and complete device and deployed-edge coverage before a default rollout.

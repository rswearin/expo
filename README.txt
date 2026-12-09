Evidence for Expo PR 55184, source commit c2ccdb5eb325f48f989a75ca28eb1025944c2c3e.
The benchmark uses Expo 58.0.26, Expo Router 58.0.32, and Expo Server's workerd adapter.
The benchmark app uses web.output=server and the expo-router plugin. The candidate changes framework packages.
The control is TanStack Start 1.169.5. All variants use the same DOM ticket fixture and Hono backend.
Each Linux run interleaves 16 cold navigations per stack and mode. The throttled mode uses
40 ms latency, 10 Mbps down, 5 Mbps up, and a 4x CPU slowdown. The hydration mark is set by the editor.
The compatibility cases in browser-probes.json force the existing Router by visiting Tabs first.
The browser suites ran against the SDK 58 compatibility fixture export in macOS Chromium, Firefox, and WebKit.

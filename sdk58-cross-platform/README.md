# Expo Router SDK 58 validation

This evidence accompanies [Expo draft #55184](https://github.com/expo/expo/pull/55184). The SDK 58 fixture uses Expo 58.0.26, Expo Router 58.0.32, Expo Server 58.1.1 and React Native 0.88.1. The browser runtime and serializer changes come from draft commit `49603dfa222f`. Git confirmed that merging Expo main at `3eec2d25da22` leaves those runtime sources unchanged in the proposed head `28820bdb01e7`.

## Same app and ticket on three platforms

The app shared its Expo Router route tree, ticket editor state and backend client. It used native inputs on iOS and Android and a DOM editor with a request-time loader on web. Web ran its production export with `web.output: "server"` using the Expo workerd adapter. The native Release builds and web shared one synthetic ticket in a SQLite-backed Durable Object through the same Hono API. A loopback proxy exposed the local fixture to the two virtual devices. Only the native test configuration permitted local HTTP.

| Client | Observed before editing | Saved and independently verified | Details and Back | Evidence |
| --- | --- | --- | --- | --- |
| Chromium 159, production web SSR | Initial ticket, revision 0 | In progress, revision 1 | Passed. Compatibility route downloaded on demand. | [Screenshot](web.png) · [Run](web.json) |
| iPhone 17 simulator, iOS 27.2 | Web edit, revision 1 | Done, revision 2 | Passed | [Screenshot](ios.png) · [Run](ios.json) |
| arm64 Android 16 emulator, API 36 | iOS edit, revision 2 | To do, revision 3 | Passed | [Screenshot](android.png) · [Run](android.json) |
| Fresh Chromium navigation | Android edit, revision 3 | Read confirmed with JavaScript disabled and after hydration | Passed | [Screenshot](web-after-native.png) · [Run](web-after-native.json) |

The already-open iOS app also observed the Android edit. Both browser runs made three initial JS and CSS requests and hydrated through browser Slot. Entering Details fetched the compatibility route and its chunks. Neither run recorded a browser exception. The iOS screenshot crops the simulator status chrome.

Both native apps were fresh local Release builds with embedded JavaScript. iOS used Xcode 27.2 (27B52), Release, arm64 and the iPhone Simulator SDK. Android used Gradle 9.4.1, `:app:assembleRelease` and `-PreactNativeArchitectures=arm64-v8a`. The test apps used a separate bundle ID. The backend and web preview ran on local workerd.

## Paired workerd performance

[Raw samples and build sizes](paired-workerd.json) contain the 16 interleaved cold loads for each framework, draft variant and condition. The performance comparison uses the original stock-config SDK 58 ticket fixture. The cross-platform app runs the same editor flow and exercises a separate details route for compatibility. The smoke test's three startup requests were counted independently. The native virtual-device runs establish functional coverage.

[Earlier Cloudflare preview and iteration notes](earlier-pr-evidence.md) record the preview environment, mobile edit confirmation and the rationale for the final changes.

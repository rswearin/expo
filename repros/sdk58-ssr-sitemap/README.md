# Expo Router SSR sitemap startup reproduction

This app uses Expo SDK 58.1.2 and Expo Router 58.0.35 with `web.output: "server"`. The root layout uses `Slot` and `/` renders a single HTML heading. The generated sitemap is available separately at `/_sitemap`.

From this directory, start the production export.

```sh
npm ci
npm run export
npm run serve
```

From a second terminal in the same directory, inspect the scripts referenced by the server-rendered Home page.

```sh
npm run check
```

The check renders `/` at `http://127.0.0.1:48770/`, fetches the scripts named by its SSR HTML, and reports which scripts contain the sitemap UI marker `sitemap-system-info`. Stock Expo includes the marker in the shared entry needed for Home. The proposed change would load the UI on the sitemap route.

The repro passed all 20 Expo Doctor checks. It was verified on macOS with Node 26.13.1 and npm 11.20.0. [Observed output](verified-output.txt) · [Expo Doctor](expo-doctor.txt) · [Expo draft #55184](https://github.com/expo/expo/pull/55184)

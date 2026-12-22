# Contributing

Use Node 24.12 or newer on the 24 line, npm, Git, FFmpeg and FFprobe. Follow the README quick start, then read [architecture](ARCHITECTURE.md). Keep provider serialization out of React. Add a contract fixture and capability validation when extending the catalog. See [provider development](docs/providers.md).

Before opening a pull request run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:mcp` and `npm run test:e2e`. Use OPENFRAME_SCREENSHOTS=1 when intentionally refreshing documentation screenshots. Use a clean test home and synthetic footage. Avoid secrets, user projects, local paths, provider outputs and binaries in commits. Report any checks that could not run.

Prefer one focused behavior per change. Include migration and restore tests for storage changes. Explain user-visible workflow changes and new external data flows. Code contributions are accepted under Apache-2.0. Supply provenance and suitable redistribution rights for assets.

The [illustrated tour](docs/README.md) uses the packaged app in Daylight. Set OPENFRAME_BIN to the executable and OPENFRAME_SCREENSHOTS=1 for the editor harness. To capture only the menu, appearance, tour and export dialogs, set OPENFRAME_GUIDE=1 instead. The Voice image requires the separate [opt-in synthetic fixture test](docs/performance.md#optional-real-inference-test) with OPENFRAME_SCREENSHOTS=1. Inspect every image for private details before staging.

Run `node scripts/first-movie.mjs` after building to test the beginner lesson and a simulated key lifecycle. It substitutes the clipboard, safeStorage and HTTP calls in a separate test process. The harness must never use a real token. Set OPENFRAME_SCREENSHOTS=1 for the keys, video and lesson images. Run `node scripts/check-docs.mjs` to verify links and gallery coverage.

Run `node scripts/shot-test.mjs` after building for native file drops, the in-editor motion and voice path, and dissolve export. The test uses generated tones and sample art, blocks outbound provider fetches and exercises a temporary project. With OPENFRAME_SCREENSHOTS=1 it also refreshes the photo, transition and in-editor timing images.

Run `node scripts/create.mjs` after building for the skit, documentary and song paths. It captures the creation guide with OPENFRAME_SCREENSHOTS=1. Regenerate the sky texture with `node scripts/sky.mjs` using system FFmpeg.

Run `node scripts/planning.mjs` after building. The harness uses a synthetic credential and intercepts outbound planning requests. Keep the mock label on its screenshot. No API keys should be set in the test environment.

Run `node scripts/cast.mjs` after building to exercise song import, performer assignment, preview and handoff. Use the bundled synthetic fixtures. Adapter payloads, refusal paths and rendered audio are tested in `tests/cast.test.ts`.

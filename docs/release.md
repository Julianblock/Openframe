# Local builds and troubleshooting

Use Node 24.12+ with npm. Node 24.17.0, Electron 45.8.2, TypeScript 6, Vite 8 and FFmpeg 8.1.2 were exercised on Apple silicon running macOS 13.7.8. Review [Electron platform changes](https://www.electronjs.org/docs/latest/breaking-changes), [Vite requirements](https://vite.dev/guide/) and [builder targets](https://www.electron.build/v26/docs/targets/) before upgrading.

- macOS 13+ can use Homebrew with `brew install ffmpeg`. Both Homebrew paths are searched.
- Windows 10/11 users can install a current FFmpeg build through their package manager and put the directory containing ffmpeg.exe and ffprobe.exe on PATH. Restart the desktop app afterward.
- On Ubuntu, install ffmpeg plus a desktop environment, GTK, NSS and an unlocked Secret Service keyring. Headless UI tests need Xvfb. Use a normal user account. Do not disable Chromium sandboxing.

Check `ffmpeg -version`, `ffprobe -version`, `ffmpeg -encoders`. H.264 with libx264 and AAC are needed for video preview proxies and demo playback. VP9 needs libvpx and WebM needs libopus. Optional H.265 and AV1 depend on the installed build. If a file fails, try a conventional local H.264/AAC MP4 or PCM WAV, check free space and choose a new filename. The file picker never overwrites existing outputs. If playback is missing after externally moving a project, relink the exact original or import a portable archive to recreate caches.

## Packaging checklist

1. Use a clean checkout, run npm ci, lint, type checks, source tests, MCP and desktop tests. Verify notices and bundled file paths. The local app does not require Python or inference weights.
2. Run `npm run package` on each target OS. Artifacts are in release. The macOS ZIP is unsigned. Windows targets NSIS and Linux targets AppImage. The latter two builds still require native validation.
3. Smoke test the packaged executable by setting OPENFRAME_BIN to its absolute path and running `node scripts/e2e.mjs`. The script uses a fresh data directory. Verify the demo, export, restore, permissions and offline startup on a clean machine.
4. Before distributing, complete platform-specific license review, hardening, macOS signing and notarization, Windows signing, target testing and checksum generation. Current configuration disables publishing and Mac signing. No auto-update service is used.

## Local timing check

After building, run `node scripts/benchmark.mjs` to produce a three-minute offline music video in a temporary library. One Apple Silicon run took 69.4 seconds including the backing track, 30 illustrated skyline or landscape shots, their proxies, assembly, save and probe. The result was 180 seconds at 1280×720, 24 fps with audio. This is a single local observation while other tests ran. It does not predict inference throughput or provider turnaround.

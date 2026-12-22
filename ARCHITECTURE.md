# Architecture

OpenFrame has one trusted local process per desktop session. There is no listening application server. A separate CLI or MCP process can open the same database. Both use the same schema, edit functions, render compiler and provider code.

## Boundaries

| Location | Ownership |
|---|---|
| apps/desktop/src/main | App lifecycle, sender checks, native dialogs, secret vault, local media protocol and queue loop |
| apps/desktop/src/preload | Isolated invocation and progress subscriptions |
| apps/desktop/src/renderer | React workspace, capability controls, drag editing, transport, layout and session undo |
| packages/core | Zod domain schema, SQLite migrations, portable archives, captions, transient detection and edit primitives |
| packages/media | FFprobe, asset preparation, local demo synthesis and timeline graph |
| packages/providers | Catalog, validation, estimates, routing, HTTP serialization and reconciliation |
| packages/agent | Shared command definitions, CLI and stdio MCP |
| workers/voice_worker.py | Optional one-shot local inference. JSON on stdin, WAV in a temporary directory, one concurrent voice job, 15-minute timeout |
| scripts and tests | Artwork, notices, Electron and MCP harnesses, contract and media tests |

## Storage

Node's [SQLite API](https://nodejs.org/api/sqlite.html) runs in the main or CLI process. WAL, a busy timeout and foreign keys are enabled. The schema uses user_version. A newer schema is rejected. Projects are versioned validated documents containing clips, tracks, scenes, profiles and workflow definitions. Assets, jobs, event history and settings are separate rows. The jobs table doubles as an append-by-request estimate ledger. Saves use a revision predicate. A stale desktop writer displays an error and must reopen the project. Undo snapshots are session-only. Avoid simultaneous editing of a single project.

Media lives in UUID directories with the original, a playback proxy where needed and JPEG caches. Audio peaks live in asset metadata. Project duplication shares asset directories without copying history. Project removal drops metadata while retaining disk copies. The settings folder picker changes destinations for new imports. It does not move prior imports.

A .oframe archive is a big-endian four-byte JSON length, a UTF-8 OpenFrame/1 manifest, then the exact concatenated original bytes in manifest order. Readers limit manifests to 16 MB and 2,000 assets, validate lengths and identifiers, verify SHA-256 and rebuild caches under fresh directories. Imported jobs are historical, never scheduled. Remote IDs, key material, machine paths and export events are omitted. Use a closed-app backup of the entire data directory plus media roots for full recovery. Restore into an empty directory and set OPENFRAME_HOME to it. Absolute external media paths may need relinking. OS-encrypted credentials may need reimport.

## Guided creation

The Create conversation lives in the renderer. The first-run choice stores only the planner name or Offline. Approved AI calls use the main process vault and pinned HTTPS endpoints with redirects disabled, capped output tokens, an 85-second timeout and bounded JSON. No automatic retries run. AI output is treated as untrusted text. A strict schema limits questions, shot descriptions and suggested tasks. The model cannot set an endpoint, price, account, file path or approval. A local function maps categories and explicit preferences to catalog entries. User corrections remain available. Text usage totals live in application settings separately from the per-project media ledger.

For offline planning, the shared brief module matches a format, skips recognized answers, compiles a shot list and estimates the full run. A dropped file goes through webUtils in the sandboxed preload. The main process holds its path, validates the duration and returns the filename and milliseconds. The guide does not pass the local recording to an inference provider.

The production service checks the brief again. Paid runs require one native confirmation for the whole estimate. The queue receives one shot at a time, with no automatic replacement jobs or cross-provider fallback. The project and each finished shot are committed as work progresses. On interruption the normal queue can reconcile accepted provider IDs. Unsubmitted shots and render orchestration do not restart. Inspect the saved project before retrying to avoid duplicate charges.

Offline drafts use a seeded layered illustration, local sound and FFmpeg. Shot boundaries are rounded against a shared 24 fps clock. The service concatenates compatible local streams and uses the timeline renderer for cloud media. It probes the result and imports a separate MP4 master. Save MP4 copies that master to a new user-selected file. Subsequent editor changes require a new export.

## Editing and rendering

Times are integer milliseconds. The program monitor uses 24 fps stepping and synchronizes active HTML media against a monotonic clock. Later tracks composite above earlier ones. Solo is per track kind. Native clip volume also affects embedded sound. Use overlapping layers with fades for a dissolve. FFmpeg decodes each trim from the original, changes presentation timestamps and tempo, pads to the canvas, overlays alpha fades, delays audio and mixes to stereo. It encodes to a temporary sibling, probes streams and timing, then uses an exclusive hard link to publish the result. Filesystems without hard links need an intermediate export to a local disk. Playback proxies, seek tolerances, caption rasterization and clipping above unity can differ from final output.

## Execution

A transaction reserves estimated cost per variation. The worker claims queued requests before sending, stores returned external IDs and retries safe polls with backoff. Interrupted submissions without IDs are marked Unknown. Once a job is accepted, the app can continue polling after restart. Sync receives an idempotency key. No automatic paid resubmission or failover. Downloads are bounded in memory. Filesystem and subprocess work is asynchronous, but SQLite calls, waveform scans, caption rasterization and JSON processing still use the main thread.

See [Electron isolation guidance](https://www.electronjs.org/docs/latest/tutorial/security), [credential storage](https://www.electronjs.org/docs/latest/api/safe-storage), [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) and the [agent guide](docs/agents.md).

## Shot editing

The isolated preload resolves paths only for native File objects via Electron webUtils. The renderer receives project asset IDs. Main validates the drop, limits it to 32 media files and reuses ingestion and proxy creation. Camera moves use a validated FFmpeg zoompan filter and produce a new asset. Cloud requests retain a timeline clip identifier to recover the latest take. An explicit edit swaps a take into the shot.

A dissolve shifts the incoming clip and following clips on its track earlier. Its fade-in equals the overlap. The outgoing picture stays opaque under it and its sound fades out over that overlap. Preview and export share track ordering and the audio envelope. Fade out and in uses adjacent clip fades without changing timing. The document format stays at version 1.

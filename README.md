# OpenFrame Studio

**Your models. Your API keys. Your footage. Your workflow.**

A local-first desktop editor for planning shots, generating takes and cutting a film to music. Start with your own footage or the included 12-second demo. Edit and export offline without an account, subscription, hosted database or telemetry.

![OpenFrame Studio running on macOS with the Beyond the Ridge demo](docs/studio.png)

**0.1 local preview** · macOS ARM64 tested. Windows and Linux targets configured. Cloud adapters have fixture coverage only. See the [verification matrix](ROADMAP.md) before using a paid model.

## Quick start

Install Node 24.12+ on the 24 line, npm and a [system FFmpeg build](docs/release.md) with FFprobe, libx264 and AAC. Core workflows do not require Python. From a checkout run

```sh
npm ci
npm run dev
```

Select **Open offline demo**. Scrub the ruler, select a shot, press S to split, then trim a clip edge. Click **Export**, choose MP4 and a new destination. The demo history and the built-in image fixture are explicitly simulated. No API request or API key is needed.

![First launch and media setup](docs/welcome.png)

## Make a production

- Draft a scene in Script, split it into a storyboard and attach reusable person and location references. Choose **Compose shot** to review the generated prompt.
- Compare model capabilities and estimates. Use your own credentials and approve outgoing jobs individually. Downloaded takes stay on disk.
- Browse media, compare two takes and drag from Studio's Media tab to the timeline. Layer images, video, titles and sound. Trim, move, split, change speed, adjust levels and fade.
- Analyze a song for transients, correct markers, assemble a rough cut and add timed lyrics. Prepare short MP4 and WAV segments for lip sync.
- Switch palettes, pause decorative motion, resize the workspace or press Cmd/Ctrl K to navigate. Save an editable archive with source media.

![Storyboard with original key art and CC0 landscape footage](docs/storyboard.png)

[Editing guide](docs/editing.md) · [Agent and CLI guide](docs/agents.md) · [Platform troubleshooting](docs/release.md)

## Model support

| Integration | Current surface | Verification |
|---|---|---|
| Demo | Offline illustrative fixture | Desktop and CLI tested |
| fal.ai | FLUX, Kontext, Wan, Veo references, Stable Audio | Mocked |
| Replicate | FLUX schnell | Mocked |
| Sync Labs | Lipsync 2 multipart upload | Mocked |
| Google Vertex AI | Imagen 4 Fast | Mocked |
| ElevenLabs | Multilingual v2 speech | Mocked |
| ComfyUI, Ollama and local HTTP | Basic image graph, next scene and custom PNG/JPEG response | Mocked |

In **Provider Integrations** select a temporary key file using the native picker. OS-backed encryption is required. Keep private media out of cloud prompts unless you have permission. The app adds no markup. Estimates are local reservations, not bills. Check the provider rate and account before confirming. [Setup, official API links and limitations](docs/providers.md).

## Development

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:mcp
npm run test:e2e
npm run package
```

The final command creates a local platform artifact in release and never publishes. Regenerate the numbered illustration fixtures and app icon with `npm run demo`.

Electron isolates the React renderer from SQLite, provider secrets and filesystem access. Shared TypeScript packages implement project storage, millisecond editing, FFmpeg processing, provider orchestration and local agent tools. Data defaults to `~/.openframe-studio`. Back up both this directory and any custom media locations. See [architecture](ARCHITECTURE.md), [privacy and security](SECURITY.md) and [contributing](CONTRIBUTING.md).

## License

Original code is [Apache-2.0](LICENSE). See [third-party notices](THIRD_PARTY.md) and [demo image credits](demo/CREDITS.md). Model, provider, media and codec rights are separate.

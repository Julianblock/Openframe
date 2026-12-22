# OpenFrame Studio

**Your models. Your API keys. Your footage. Your workflow.**

A local-first desktop editor for planning shots, generating takes and cutting a film to music. Start with one sentence. Add a song if you have one, answer a few questions and watch your first cut. Edit and export offline without an account, subscription, hosted database or telemetry.

![Create a film from an idea or drop in a song](docs/welcome.png)

[Take the illustrated tour](docs/README.md) · [Keyboard shortcuts](docs/editing.md#controls) · [Voice and lip sync](docs/performance.md) · [Provider setup](docs/providers.md)

**0.7 local preview** · macOS ARM64 tested. Windows and Linux targets configured. Cloud adapters have fixture coverage only. See the [verification matrix](ROADMAP.md) before using a paid model.

## Make a performance from your own song

Drop a song on Create and choose **Set up avatars & lip sync without an AI planning call**. Bring a portrait for each performer. Listen to the song one section at a time, choose who sings and adjust the cuts. The timed still preview is free. For an older guided video, open **Cast & song projects → Set up a copy** to reuse the recording and shot plan.

![Choosing the second performer for a section of a test recording, using original illustrated fixtures](docs/cast.png)

**Animate** sends one reference and prompt to fal.ai or Runway. Review the face before approving **Sync**, which sends that video and its matching audio excerpt to Sync Labs. Each step has a separate estimate and confirmation. Singing quality and live pricing are unverified. [Follow the performance walkthrough](docs/performance.md#cast-and-song).

## Quick start

Install Node 24.12+ on the 24 line, npm and a [system FFmpeg build](docs/release.md) with FFprobe, libx264 and AAC. Core workflows do not require Python. From a checkout run

```sh
npm ci
npm run dev
```

## Connect your AI guide

Choose **OpenAI** or **Gemini**. Click **Get a key**, copy the code from the provider, then **Paste → Test connection → Save key**. Continue with that account. For a private rehearsal choose **Work offline**. You can switch later using the button above the idea box.

![OpenAI and Gemini first-run setup](docs/ai-setup.png)

The AI asks questions about your idea and writes the shot descriptions. Open **What you’ll need** to see which accounts and recordings the plan calls for. OpenFrame looks up these requirements in its model catalog. You can correct suggested tasks, choose a different model and connect a missing account before making anything.

![Example setup checklist for Kling and lip sync with a mocked planning response](docs/requirements.png)

Planning uses paid or free-tier text calls on your account. Each call requires confirmation. Media generation has a separate estimate and approval. Never paste keys into the idea box or chat.

## Make a first cut

1. Type “A music video of a midnight drive through Tokyo in the rain.” Drop in a song or leave the sample music turned on.
2. Click **Start** for a couple of questions, or **Choose for me** to skip straight to the plan. Try a skit, commercial, movie, show or YouTube video to get different questions.
3. Check the plan and click **Make my music video**. The free illustrated draft makes an animated timing sketch with illustrated skylines, coastlines or mountains. For custom people and actions, choose **AI video**, connect the account shown and review the estimated total before confirming.
4. Watch the result. **Save MP4** saves a copy. **Change plan** lets you try another version. **Edit in Studio** opens each shot and the sound on separate tracks.

| Answer in your own words | Check the plan |
|---|---|
| [![A skit follow-up question](docs/interview.png)](docs/interview.png) | [![Music video timing and visual options](docs/plan.png)](docs/plan.png) |

![An illustrated draft playing locally with an imported test track](docs/first-cut.png)

Offline mode uses local templates and keyword matching. You can inspect and edit every shot before making a movie. The song stays on this computer during planning and text-only cuts. Sync sends an approved excerpt. [See the complete walkthrough and limits](docs/README.md#start-a-project).

For an existing project use **Projects**. To practice editing, select **Studio → Open offline demo**. Scrub the ruler, press S to split a selected shot, then drag a clip edge. Demo generation history is simulated.

## Turn a picture into a video

Choose **Photo to video** and drop a JPG, PNG or WebP onto the preview. The picture appears on the timeline. Select **Shot** to return to its controls at any time.

![Photo to video with a motion description, length, account and price in the editor](docs/photo.png)

- **AI motion** can move things inside the picture. Describe what happens or pick a suggestion such as **Landscape**. Choose a model, connect the account shown and check the estimate. Confirm only if you want to send the photo and pay the provider.
- **Pan & zoom · Free** moves the camera across your picture on this computer. Choose **Make free clip**. No account needed.

Play the result and choose **Replace shot** or **Add to end**. The original stays in Project media. Drop another picture and click **+** between the shots to try a dissolve. Select a video, click **Lip sync** above the shot settings and drop a voice recording. **Add voice only** changes the sound for free. Animating a mouth requires a Sync Labs account, permission and a separate confirmation. **Export → Save MP4** saves your movie.

| [Blend two shots](docs/editing.md) | [Match a voice](docs/performance.md) |
|---|---|
| ![Timeline dissolve and transition picker](docs/transition.png) | ![Timing preview with a test tone in the editor](docs/sync-editor.png) |

## Your first movie

Choose **Studio → Make my first movie** for a free practice run with two pictures and music. Follow the strip above the preview. Choose **Make free clip**, **Replace shot**, **Dissolve**, then **Save movie → Save MP4**. Your finished video runs 7.5 seconds with the default settings.

![Practice project showing where to click Dissolve](docs/lesson.png)

## Where do I put my key?

Open **API keys & models** on the launch screen or **Setup → API keys & models** in a project. Search for the model, expand the company that bills you and select **Get a key**. Copy your key on the company's website. Back in OpenFrame, click **Paste**, confirm, then **Test connection** and **Save key**. Never paste a key into a prompt or chat.

| [Connect a provider](docs/providers.md) | [Make a video](docs/README.md#try-your-first-ai-shot) |
|---|---|
| [![Gemini connection with masked paste and test controls](docs/keys.png)](docs/keys.png) | [![Veo Fast duration, sound and estimate](docs/video.png)](docs/video.png) |

For **Veo**, open **Studio → Text to video** at launch or **Studio → More → Video**. Pick Veo 3.1 or Veo 3.1 Fast with either fal.ai or Runway. Click **Add key** beside the account name. You can also ask the assistant “Where is Veo?” to open the setup panel.

## Make a production

- Draft a scene in Script, split it into a storyboard and attach reusable person and location references. Choose **Compose shot** to review the generated prompt.
- Compare model capabilities and estimates. Use your own credentials and approve outgoing jobs individually. Downloaded takes stay on disk.
- Browse media, compare two takes and drag from the Project media bin to the timeline. Layer images, video, titles and sound. Trim, move, split, change speed, adjust levels and fade.
- Right-click clips, track lanes, footage or the preview for contextual tools. Ask the docked Assistant to navigate, seek, summarize the cut or propose an edit. Use **Setup → Start guided tour** for a walkthrough.
- Record a new line with optional local [OmniVoice voice cloning](docs/performance.md). The pretrained model is for noncommercial use only.
- Analyze a song for transients, correct markers, assemble a rough cut and add timed lyrics. Prepare short MP4 and WAV segments for lip sync.
- Choose from 12 palettes, pause decorative motion, resize the workspace or press Cmd/Ctrl K to navigate. Save an editable archive with source media.

### Inside the studio

![OpenFrame Studio running on macOS with the Beyond the Ridge demo](docs/studio.png)

Open any screenshot for a closer look. These are captures from the packaged app using demo media and synthetic test speech.

| [Plan the sequence](docs/README.md#plan-a-sequence) | [Make a cut](docs/README.md#make-a-cut) |
|---|---|
| [![Shot list and storyboard](docs/storyboard.png)](docs/storyboard.png) | [![Right-click menu and clip inspector](docs/clip-menu.png)](docs/clip-menu.png) |
| **[Ask the assistant](docs/README.md#navigate-by-chat)** | **[Follow the guided tour](docs/README.md#set-up-the-workspace)** |
| [![Project summary and approved edits in chat](docs/assistant.png)](docs/assistant.png) | [![Tour spotlight on the editing timeline](docs/tour.png)](docs/tour.png) |
| **[Clone a permitted voice locally](docs/performance.md)** | **[Check replacement audio](docs/performance.md#match-a-performance)** |
| [![A completed OmniVoice take made from synthetic speech](docs/voice.png)](docs/voice.png) | [![Source timing preview before cloud lip sync](docs/timing.png)](docs/timing.png) |
| **[Choose a workspace palette](docs/README.md#choose-a-palette)** | **[Export a movie](docs/README.md#export-a-movie)** |
| [![Daylight and eleven optional palettes](docs/palettes.png)](docs/palettes.png) | [![MP4 delivery settings](docs/export.png)](docs/export.png) |

[Editing guide](docs/editing.md) · [Agent and CLI guide](docs/agents.md) · [Platform troubleshooting](docs/release.md)

## Model support

| Integration | Current surface | Verification |
|---|---|---|
| OpenAI or Gemini planning | Creative questions, shot descriptions and setup suggestions | Mocked |
| Demo | Offline illustrative fixture | Desktop and CLI tested |
| Gemini | Omni Flash 1.2 video and Nano Banana 3 images | Mocked |
| OpenAI | GPT Image 2.6 Flare and Sunburst | Mocked |
| Runway | Gen-4 Turbo photo animation, Gen-4.5, Veo 3.1 and Fast, Kling 3 Standard and Pro, Seedance 2 and Fast, Wan 3 | Mocked |
| fal.ai | FLUX, Kontext, Wan, Veo 3.1 text, image and reference inputs, Veo Fast, Stable Audio | Mocked |
| Replicate | FLUX schnell | Mocked |
| OmniVoice | Optional local voice cloning with consent and CC BY-NC weights | Tested on Apple Silicon with a synthetic reference |
| Sync Labs | Lipsync 2, Lipsync 2 Pro and Sync 3 | Timing preview and local preparation tested, cloud mocked |
| Google Vertex AI | Imagen 4 Fast | Mocked |
| ElevenLabs | Multilingual v2 speech | Mocked |
| ComfyUI, Ollama and local HTTP | Basic image graph, next scene, assistant replies and custom PNG/JPEG response | Mocked |

![Key directory with cloud accounts and model search](docs/connections.png)

The optional **Import key** button still accepts a file containing only the token. OS-backed encryption is required. Keep private media out of cloud prompts unless you have permission. The app adds no markup. Estimates are local reservations, not bills. Check the provider rate and account before confirming. [Setup, official API links and limitations](docs/providers.md).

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

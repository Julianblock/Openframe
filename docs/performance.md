# Recording and sync

## Add dialogue without leaving the edit

In **Studio**, click a video and choose **Lip sync** in the right panel. Drop a recording or choose **Add voice**. Select the play icon under the waveform to check timing on the main preview. Open **Adjust timing in seconds** to change where each file starts. Preview plays at source speed. Use normal speed footage for alignment.

**Add voice only · Free** mutes the entire selected shot and places the chosen audio segment on a free audio row. Shorter recordings can leave silence. To animate a face, review the Sync Labs options below the timing controls. **Test a short section** lets you prepare a local pair before paying. Replacing a shot uses the complete returned take. If you generated a short test, choose **Add to end** to preserve the full shot.

![Auditioning sound against the original picture in Studio](sync-editor.png)

## A voice take on your machine

This is an optional engine for **noncommercial use only**. Read the [OmniVoice model card](https://huggingface.co/k2-fsa/OmniVoice#license) before downloading. The [upstream code](https://github.com/k2-fsa/OmniVoice) is Apache-2.0 and the published pretrained model is CC BY-NC. The app requires a rights acknowledgment and a separate noncommercial acknowledgment before it starts a take. These checks cannot verify identity or permission. Do not use recordings of other people without explicit permission. Clearly disclose synthetic speech in your work.

Install Git, curl and [uv](https://docs.astral.sh/uv/) alongside the standard development prerequisites. Allow several GB for weights, Python, PyTorch and caches. From the OpenFrame checkout, if the license suits your use, run

```sh
npm run voice:setup -- --accept-noncommercial
```

The installer fetches a fixed Git commit, builds a separate Python 3.12 environment and downloads a specific model revision. It verifies SHA-256 for both model files and the tokenizer. The worker disables Hugging Face network access. The app, package, npm install and CI do not install this engine. Restart the app after installation. Under **Setup → API keys & models → Local**, OmniVoice should read **Installed**. This checks for the interpreter and expected weight sizes. Successful generation is the functional check.

1. Open **Voice**. Import clean speech with no bed music. Select a single speaker for 3 to 20 seconds. Audition the highlighted range and type the exact words spoken in that range.
2. Type a new line of up to 600 characters. Start with Draft. Leave Target seconds empty for natural pacing, or request 1 to 30 seconds. Timing is a model target. Check the result before synchronizing it.
3. Review the consent and license boxes. **Generate local voice** queues one request. Only one voice job runs at once. See **Queue** for status or cancellation. Synthesis may take minutes. The worker times out after 15 minutes.
4. Listen to the synthetic take. **Insert take** adds it at the playhead. **Use for lip sync** selects it as replacement audio and sends nothing.

![A local take generated from synthetic reference audio in Voice studio](voice.png)

The worker prefers Apple MPS or CUDA when detected and otherwise runs on CPU. Set OPENFRAME_VOICE_CPU=1 before launch to force CPU. If synthesis fails, check your transcript and available memory and confirm FFmpeg can read the source. Use the same OPENFRAME_HOME for the installer and app. The default is ~/.openframe-studio. To uninstall, quit first and remove only the optional omnivoice and omnivoice-model subdirectories under engines. Existing reference recordings, takes and jobs remain in your library. The environment and model are separate from project archives.

## Match a performance

![Local timing monitor with a demo clip and a replacement track](timing.png)

The monitor plays the original video silently alongside replacement audio. The demo landscape demonstrates timing only. Start with a well-lit shot of a single authorized speaker whose mouth is visible. Use a dry vocal stem for singing when possible.

1. Choose **Lip sync**, import your sources and select the performance and audio. Set separate in points. Audition them together. Try **3 s test** or **Match shorter source**. The selected range is limited to 60 seconds and rounded down to a whole 25 fps frame.
2. **Save matched files locally** makes a silent H.264 MP4 and a PCM WAV with FFmpeg. Both go into the library. The originals are untouched. No API key is required. Submission also prepares this pair if needed. These files remain local if you cancel the confirmation.
3. Review the [model guide](https://sync.so/docs/models/lipsync) and [billing](https://sync.so/docs/product/billing). Select Lipsync 2, Lipsync 2 Pro or Sync 3. Check the 25 fps estimate and account limits. The queue reserves the upper estimate. Rates vary by plan and actual output frames.
4. Connect Sync Labs from **Open provider setup**. With permission, choose **Review & submit**. The native confirmation gates the cloud job. Both prepared files leave the machine if confirmed. The provider may retain the uploads. Only submit material you have rights to share.
5. Inspect the result in the queue and compare it in the library. Check fast syllables, profiles, occlusion, teeth and drift before inserting a take. Mute duplicate dialogue tracks as needed. The integration does not select a particular face. Output quality and singing remain unverified with live credentials.

## Optional real inference test

Create a synthetic English WAV with OmniVoice's upstream voice design mode. Use a duration between 4 and 5 seconds and the line “My name is Mara. I followed the river until the light began to fade.” Do not supply anyone’s personal recording. After building, run

```sh
OPENFRAME_SYNTHETIC_REFERENCE=/absolute/path/synthetic.wav node scripts/voice-test.mjs
```

The harness links the installed engine into a temporary test home. It checks both permission gates, synthesizes a different line, checks duration and zero provider fee, then verifies the selected audio in Lip sync. It never submits a cloud request. Like the editor test, OPENFRAME_BIN may point to a packaged executable.

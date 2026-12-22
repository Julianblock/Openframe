# Model setup and contracts

Catalog review date is December 21, 2026. All remote adapters have fixture coverage only. A configured key indicates encrypted material exists. None of the accounts, response hosts, access policies or prices have been tested against live billing. Verify the model page and account before approving an upload.

## Planning an idea

| Guide | Model | Standard text rates per million input / output tokens in USD |
|---|---|---|
| [OpenAI Responses](https://developers.openai.com/api/docs/guides/structured-outputs) | [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | 0.75 / 4.50 |
| [Gemini generateContent](https://ai.google.dev/api/generate-content) | [Gemini 3.1 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) | [0.25 / 1.50](https://ai.google.dev/gemini-api/docs/pricing) |

A planner receives text only after native confirmation. Normal planning has one call for questions and one for shots. Choosing defaults from the opening screen uses one call. Preflight approximates input from UTF-8 bytes plus overhead and reserves the configured output token ceiling. The local planning history estimates costs from reported token usage. Missing usage or uncertain failures increment an unknown counter. These totals span projects on the computer and are separate from media budgets. They cannot enforce an invoice cap. Set limits with your provider. Free tiers, data policies and regional pricing can differ.

Suggested tasks are editable. The guide chooses from supported automatic assembly routes. Veo 3.1 Fast uses either fal.ai or Runway. Kling 3 Standard uses Runway. FLUX stills use fal.ai or Replicate. Additional Studio features are listed separately. Model access, remaining credits, licensing and output quality require an account-specific check. Never enter secrets into a creative prompt. If a key is exposed, revoke it and issue a replacement.

## Credentials and consent

1. Choose the account below that matches your model. Your usual web subscription may have separate billing from the API. Start with a small provider spending limit. You can learn the editor using **Studio → Make my first movie** without any account.

| What you want | Where you get the key | What to pick under Generate |
|---|---|---|
| Veo 3.1 or Veo 3.1 Fast | [fal.ai](https://fal.ai/dashboard/keys) or [Runway Dev](https://dev.runway.com/) | Video → the Veo option with the same company name |
| Animate a photo with Veo 3.1 or Fast | [fal.ai](https://fal.ai/dashboard/keys) or [Runway Dev](https://dev.runway.com/) | Shot → AI motion → Veo 3.1 or Fast |
| Animate a photo with Gen-4 Turbo, Gen-4.5 or Kling 3 | [Runway Dev](https://dev.runway.com/) | Shot → AI motion → choose the model |
| Gen-4.5, Kling 3, Seedance 2, Wan 3 | [Runway Dev](https://dev.runway.com/) | Video → the matching Runway model |
| Omni Flash video or Nano Banana images | [Google AI Studio](https://aistudio.google.com/apikey) | Video or Image → the model marked Gemini |
| GPT Image | [OpenAI developer platform](https://platform.openai.com/api-keys) | Image → Flare or Sunburst |
| Wan 2.2 | [fal.ai](https://fal.ai/dashboard/keys) | Video or Image to video → Wan 2.2 |

2. From the launch screen choose **API keys & models** or select **Setup → API keys & models** while editing. Click the company, choose **Get a key**, then copy just the key. Return to the app, click **Paste**, and approve the clipboard request. Choose **Test connection** and **Save key**. The dots hide the code. Unsaved keys expire in five minutes. **Remove key** deletes the saved copy on this device. Revoke any exposed key at its provider. File import remains optional. Delete temporary plaintext key files after importing.

![Paste, test and save a Gemini key](keys.png)

3. In **Studio → More**, choose the task, model and sources. Review the actual prompt, selected files and estimate. A second native confirmation gates external submissions. Use only rights-cleared material. Obtain permission for every likeness and voice. Disclose synthetic performances appropriately.
4. Review **Generation Queue**. The job ID is available once accepted. Reuse settings creates another request when explicitly submitted. Interrupted can resume an existing remote job. Verify Unknown submissions in the provider console before retrying. Rejected results remain on disk and their estimates stay reserved.

![Cloud and local providers with the Sync Labs key import controls expanded](connections.png)

## What the test checks

The test makes a read-only account, model list or project request. It cannot guarantee access to a particular paid model. Some restricted keys allow generation but block account checks. A reachable fal catalog alone cannot confirm generation permission. If a key is rejected, check the provider, expiration and allowed permissions. A rate limit means you should wait before trying again.

The app supports **Kling through Runway**. A direct Kling key cannot be used there. Google's [video guide](https://ai.google.dev/gemini-api/docs/video) directs Gemini users to Omni Flash after retirement of the Veo preview. [OpenAI discontinued the Sora API](https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation). Select a supported video model instead. The assistant's optional language model integration uses local Ollama.

## Adapters

| Service | Contract and restrictions |
|---|---|
| Gemini | [Omni Flash 1.2](https://ai.google.dev/gemini-api/docs/omni) and [Nano Banana 3](https://ai.google.dev/gemini-api/docs/image-generation) use the Interactions API with a text prompt. Inline media is downloaded locally. Variable price, blocked by project or per-job spending limits. |
| OpenAI | [Image generation](https://developers.openai.com/api/docs/guides/image-generation) with GPT Image 2.6 Flare or Sunburst. Images API, text input, one base64 image. Variable price. |
| Runway | [Text, photo and task APIs](https://docs.dev.runwayml.com/api/) version 2024-11-06. Available lengths in this build are 4, 6 or 8 seconds. [Prices](https://docs.dev.runwayml.com/guides/pricing/) assume USD 0.01 per credit before tax. The selected model determines framing, resolution and sound. The [Runway SDK](https://github.com/runwayml/sdk-node/blob/main/src/resources/image-to-video.ts) defines the image request. The editor sends a centered 1280×720 or 720×1280 JPEG inline. |
| fal.ai | Key authorization and [queue API](https://fal.ai/docs/documentation/model-apis/inference/queue). [FLUX schnell](https://fal.ai/models/fal-ai/flux/schnell/api) uses an approximate one-megapixel estimate. [Kontext](https://fal.ai/models/fal-ai/flux-kontext/api) uses a single source. [Wan text](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video/api) and [Wan image](https://fal.ai/models/fal-ai/wan/v2.2-a14b/image-to-video/api) expose frames, size and seed. [Veo 3.1](https://fal.ai/models/fal-ai/veo3.1/api), [Fast](https://fal.ai/models/fal-ai/veo3.1/fast/api) [Fast image animation](https://fal.ai/models/fal-ai/veo3.1/fast/image-to-video/api) and [image animation](https://fal.ai/models/fal-ai/veo3.1/image-to-video/api) support a choice of duration and sound at 720p. [Veo reference](https://fal.ai/models/fal-ai/veo3.1/reference-to-video/api) uses two stills and eight seconds with audio. [Wan editing](https://fal.ai/models/fal-ai/wan/v2.7/edit-video/api) requests two seconds from a short MP4. [Stable Audio](https://fal.ai/models/fal-ai/stable-audio/api) requests 30 seconds. Inputs use inline media. Provider payload limits may be lower than local limits. |
| Replicate | Bearer token, [FLUX schnell](https://replicate.com/black-forest-labs/flux-schnell), [prediction create, read and cancel](https://replicate.com/docs/reference/http). Billed per image. |
| Sync Labs | [Multipart generation](https://sync.so/docs/api-reference/api/generate-api/create-with-files) and [polling](https://sync.so/docs/api-reference/api/generate-api/get) with x-api-key. Prepare a matched MP4 and WAV in **Lip sync**. Start with 2–5 s. A single visible face and isolated vocals are preferable. Singing is unverified. Uploads become Sync assets. [Billing](https://sync.so/docs/product/billing) depends on output frames. For matched pairs the app estimates by duration at 25 fps using the [published ranges](https://sync.so/docs/models/lipsync) and reserves the upper estimate. |
| Google Vertex AI | [Imagen REST](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/image/generate-images), us-central1, one Imagen 4 Fast image per call. Supply a project ID in Studio and a temporary OAuth access token in the key picker. Refresh manually. [Price source](https://cloud.google.com/model-garden/pricing). |
| ElevenLabs | [Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert) with xi-api-key, Multilingual v2 and your authorized voice ID. Credit conversion varies by plan. |
| ComfyUI | Start a trusted [local server](https://docs.comfy.org/development/comfyui-server/comms_routes) on 127.0.0.1 port 8188. Export a basic text-to-image graph in API format with numeric node IDs. Replace the full positive CLIPTextEncode text with {{prompt}}. Import graph in Integrations. Allowed nodes are listed in packages/providers/local.ts. Output uses SaveImage, first image only. Local graphs require an OS keyring. |
| OmniVoice | [Local setup](performance.md) for optional noncommercial voice cloning. No API key. |
| Ollama | Enter an installed local tag in Script or Assistant. [Generate API](https://docs.ollama.com/api/generate) uses port 11434. Confirm local-only operation on the server before sending confidential scripts. |
| Local HTTP | Supply a trusted service at http://127.0.0.1:8189/generate. It must accept POST JSON containing a prompt string and return raw PNG or JPEG bytes. No credentials or redirects. This is an OpenFrame extension contract. |

The demo adapter returns one of three pregenerated illustrations, regardless of prompt. It is labeled simulated and requires no network. A project or per-job limit blocks unknown prices. Estimates do not constrain the actual provider bill. Routing considers mode, configuration, preferences and budgets. It has no measured latency or quality data.

## Extending

Start with [the adapter example](provider-template.ts.txt). Document the official model endpoint, pricing date, transmitted fields and retention. Add a descriptor and capability constraints, request serialization, bounded result retrieval and fixture tests. Keep API tokens in the main process. Treat post-submit timeouts as ambiguous. Exercise rejection, missing output, rate limits and cancel semantics. Do not enable live calls in CI.

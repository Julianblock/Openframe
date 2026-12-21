# Model setup and contracts

Catalog review date is December 21, 2026. All remote adapters have fixture coverage only. A configured key indicates encrypted material exists. None of the accounts, response hosts, access policies or prices have been tested against live billing. Verify the model page and account before approving an upload.

## Credentials and consent

1. Obtain a key from the provider. Use a private temporary text file containing the token alone, with no header or quotes.
2. Choose **Setup → API keys & models**, expand the provider and choose **Import key** and select the file in the OS dialog. The main process encrypts the token. Delete the source file yourself. Remove deletes the encrypted copy. No credential is returned to React.
3. In **Studio → Generate**, choose the task, model and sources. Review the actual prompt, selected files and estimate. A second native confirmation gates external submissions. Use only rights-cleared material. Obtain permission for every likeness and voice. Disclose synthetic performances appropriately.
4. Review **Generation Queue**. The job ID is available once accepted. Reuse settings creates another request when explicitly submitted. Interrupted can resume an existing remote job. Verify Unknown submissions in the provider console before retrying. Rejected results remain on disk and their estimates stay reserved.

![Cloud and local providers with the Sync Labs key import controls expanded](connections.png)

## Adapters

| Service | Contract and restrictions |
|---|---|
| fal.ai | Key authorization and [queue API](https://fal.ai/docs/documentation/model-apis/inference/queue). [FLUX schnell](https://fal.ai/models/fal-ai/flux/schnell/api) uses an approximate one-megapixel estimate. [Kontext](https://fal.ai/models/fal-ai/flux-kontext/api) uses a single source. [Wan text](https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video/api) and [Wan image](https://fal.ai/models/fal-ai/wan/v2.2-a14b/image-to-video/api) expose frames, size and seed. [Veo reference](https://fal.ai/models/fal-ai/veo3.1/reference-to-video/api) uses two stills and eight seconds with audio. [Wan editing](https://fal.ai/models/fal-ai/wan/v2.7/edit-video/api) requests two seconds from a short MP4. [Stable Audio](https://fal.ai/models/fal-ai/stable-audio/api) requests 30 seconds. Inputs use inline media. Provider payload limits may be lower than local limits. |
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

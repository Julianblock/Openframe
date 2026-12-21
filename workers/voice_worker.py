"""One local request per process. No network or server. JSON in, PCM WAV out."""
import json
import os
import sys

os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
                  HF_HUB_DISABLE_TELEMETRY="1", PYTORCH_ENABLE_MPS_FALLBACK="1")

import soundfile as sf
import torch
from omnivoice import OmniVoice


def synthesize():
    root, reference, destination = sys.argv[1:4]
    request = json.load(sys.stdin)
    if not request["consent"] or not request["transcript"].strip():
        raise ValueError("Consent and a transcript are required")
    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    if torch.backends.mps.is_available():
        device = "mps"
    if os.getenv("OPENFRAME_VOICE_CPU") == "1":
        device = "cpu"
    if device == "cpu":
        torch.set_num_threads(min(6, os.cpu_count() or 2))
    model = OmniVoice.from_pretrained(
        root, device_map=device, dtype=torch.float32 if device == "cpu" else torch.float16
    )
    with torch.inference_mode():
        audio = model.generate(
            text=request["text"], ref_audio=reference, ref_text=request["transcript"],
            duration=request.get("duration"), num_step=request["steps"],
            postprocess_output=not request.get("duration"), pad_duration=0 if request.get("duration") else 0.1,
        )[0]
    sf.write(destination, audio, model.sampling_rate, subtype="PCM_16")


if __name__ == "__main__":
    synthesize()

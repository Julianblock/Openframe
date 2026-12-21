# Third-party materials

The [runtime inventory](docs/licenses.md) lists declared package licenses from the lockfile, including optional architectures. The application includes installed package license files in dist/NOTICES.txt where provided. electron-builder retains Electron and Chromium notices. Keep these materials with redistributed builds. Review the exact packaged target, native transitive libraries, embedded fonts and codecs before distribution. The inventory is a metadata audit, not legal clearance.

The original code is Apache-2.0. The unmodified resvg-js library and native targets declare MPL-2.0. Source for these components is available from [resvg-js](https://github.com/yisibl/resvg-js) and the versions and tarball locations are in package-lock.json. See the [MPL](https://mozilla.org/MPL/2.0/).

No standalone FFmpeg/FFprobe executable or model weights are shipped. Chromium has its own bundled playback libraries. Use a system build with the required encoders. Review the [FFmpeg license](https://ffmpeg.org/legal.html) and applicable codec rights before redistributing any codec build.

[Demo credits](demo/CREDITS.md) distinguish original procedural drawings, AI concept art and two CC0 photographs. Provider terms, model weights, custom workflows, uploaded likeness rights and generated outputs are separate from this repository's license.

The bundled Inter, Space Grotesk and IBM Plex Mono fonts are distributed through Fontsource under OFL-1.1. Provider SVGs in apps/desktop/src/renderer/marks come from [LobeHub Icons](https://github.com/lobehub/lobe-icons) via @lobehub/icons-static-svg 1.107.0 under the [MIT license](demo/LOBEHUB-LICENSE.txt). Logos identify services. Trademarks belong to their owners and imply no endorsement. Generic local interfaces use utility icons.

The optional [OmniVoice implementation](https://github.com/k2-fsa/OmniVoice) is installed separately. Its Apache-2.0 source license does not cover its [CC BY-NC pretrained model](https://huggingface.co/k2-fsa/OmniVoice#license). Neither weights nor the inference environment are redistributed here. Review all model, tokenizer, dependency, data and output terms before use.

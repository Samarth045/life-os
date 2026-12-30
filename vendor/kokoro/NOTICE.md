# Kokoro neural voice
- Kokoro model: https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231 (Apache-2.0). Model is downloaded directly from this pinned revision by Transformers.js.
- kokoro-js 1.2.1: https://github.com/hexgrad/kokoro/tree/664c76a704021239ba59c84dcbaa4d3dece01fe9/kokoro.js (Apache-2.0). Browser adapter modified only to use the existing same-origin Transformers.js runtime, a pinned model revision and one same-origin af_heart voice asset. Original source and build instructions are available at that revision.
- phonemizer 1.2.1: https://github.com/xenova/phonemizer.js/tree/6835144b7ee9043129222549c1ed2f6a27216278 (Apache-2.0 packaging, includes eSpeak NG). The exact source/build scripts and upstream engine references are provided at that revision; eSpeak NG source and GPL-3.0 license: https://github.com/espeak-ng/espeak-ng. 
- Transformers.js 3.8.1 / ONNX Runtime: existing checked runtime under vendor/whisper.
- Only public model/runtime files are fetched. Speech synthesis occurs in the browser's worker and the narration is not uploaded.

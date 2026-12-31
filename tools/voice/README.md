# The storyteller's voice

Every passage of the tale is spoken once, on a computer, and shipped as a small sound file in `voice/`. Nothing here is needed to play the game, and nothing is sent anywhere.

    node tools/voice/tale.mjs              what there is to say
    python tools/voice/tell.py             speaks what is new or has changed, and writes src/game/voice-lines.js
    python tools/voice/tell.py river-01    only the passages whose names begin like this
    python tools/voice/check.py            listens to every file again and lists what is not as it should be

A changed text, mood or setting gets a new file; all others stay. `made.json` remembers when each word is said, so a text can be cut into other pieces for the screen without speaking it again.

- `teller.py`: the voice, and what each mood does to it.
- `kokoro.py`: the speech model, and words that it would otherwise read wrongly.
- `tell.py`: puts a passage together: pace, pauses, turns, quotations.
- `mix.py`, `dsp.py`, `asr.py`: processing, measuring, and two speech recognizers that listen to the result.

## What it needs

Python 3.12 with `kokoro-onnx misaki[en] sherpa-onnx soundfile scipy pyloudnorm pyworld "setuptools<81"` and spaCy's `en_core_web_sm`, and `ffmpeg` with Opus. In the folder `SPEECH_MODELS` (default `~/speech-models`):

- `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the release `model-files-v1.0` of github.com/thewh1teagle/kokoro-onnx. The weights are Apache 2.0.
- `durations.onnx`, which says how long each sound lasts. It is a part of `kokoro-v1.0.onnx` from the release `model-files-v1.1`: `onnx.utils.extract_model(that file, "durations.onnx", ["input_ids", "style", "speed"], ["duration"])`.
- `sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8` and `sherpa-onnx-whisper-small.en` from the release `asr-models` of github.com/k2-fsa/sherpa-onnx, only to check the result.

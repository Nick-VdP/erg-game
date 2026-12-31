# Kokoro 82M on this machine: text into sound, and when every single sound of it is spoken.
# In SPEECH_MODELS (default ~/speech-models), from the releases of github.com/thewh1teagle/kokoro-onnx: model-files-v1.0/kokoro-v1.0.onnx, voices-v1.0.bin,
# and durations.onnx: the part of model-files-v1.1/kokoro-v1.0.onnx that works out how long each sound is (see README.md). The later model says the same at the same pace, but sounds duller: 5 dB less above 1 kHz.
import os, functools, numpy as np
MODELS = os.path.expanduser(os.environ.get("SPEECH_MODELS", "~/speech-models"))+"/"; THREADS = int(os.environ.get("THREADS", 2)); RATE = 24000; FRAME = 600; MOST = 505

@functools.cache
def session(name):
    import onnxruntime as rt
    o = rt.SessionOptions(); o.intra_op_num_threads = THREADS; o.add_session_config_entry("session.intra_op.allow_spinning", "0"); return rt.InferenceSession(MODELS+name, o, providers=["CPUExecutionProvider"])
@functools.cache
def vocabulary():
    import json, kokoro_onnx
    return json.load(open(os.path.dirname(kokoro_onnx.__file__)+"/config.json"))["vocab"]
@functools.cache
def reader():
    from misaki import en, espeak
    return en.G2P(trf=False, british=True, fallback=espeak.EspeakFallback(british=True))
@functools.cache
def style(mix):
    v = np.load(MODELS+"voices-v1.0.bin"); s = total = 0
    for part in mix.split("+"): name, _, w = part.partition("*"); s = s+float(w or 1)*v[name]; total += float(w or 1)
    return (s/total).astype(np.float32)
# words whose sound depends on their sense, where the reader guesses wrong: (word, what stands before or after it in the text, how it sounds)
SENSE = [("close", "her close", "klˈQs"), ("used", "used to", "jˈuːst"), ("uphill", "uphill", "ˌʌphˈɪl"), ("me", "That was me", "mˈiː"), ("you", "That was you", "jˈuː")]
def read(text):
    """[(the word or mark, its sounds, where it begins in the text)]"""
    ps, toks = reader()(text); out = []; at = 0
    for t in toks:
        i = text.find(t.text, at); at = i+len(t.text) if i >= 0 else at; sounds = t.phonemes or ""
        for word, near, how in SENSE:
            if t.text.lower() == word and near in text[max(0, i-40):i+40]: sounds = how
        out.append([t.text, sounds, max(i, 0), bool(t.whitespace)])
    return out
def ids(words):
    """The sounds as numbers for the model; and for each number the word it belongs to."""
    v = vocabulary(); n = []; of = []
    for k, (_, sounds, _, space) in enumerate(words):
        for c in sounds+(" " if space else ""):
            if c in v: n.append(v[c]); of.append(k if c != " " else -1)
    while of and of[-1] == -1: of.pop(); n.pop()
    return n, of
def feed(n, mix, speed): s = style(mix); row = min(len(s)-1, max(180, len(n)-1)); return np.array([[0, *n, 0]], dtype=np.int64), s[row].reshape(1, 256), np.array([speed], dtype=np.float32)      # below 180 the voice throws its words away
def lengths(n, mix, speed): a, b, c = feed(n, mix, speed); return session("durations.onnx").run(None, {"input_ids": a, "style": b, "speed": c})[0].ravel()
def sound(n, mix, speed): a, b, c = feed(n, mix, speed); return session("kokoro-v1.0.onnx").run(None, {"tokens": a, "style": b, "speed": c})[0].ravel().astype(np.float32)

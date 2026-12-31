# asr.py: hear(x, sr) -> what two open recognizers understood; wer(said, heard)
import os, re, functools, numpy as np
DL = os.path.expanduser(os.environ.get("SPEECH_MODELS", "~/speech-models"))+"/"
@functools.cache
def rec(kind):
    import sherpa_onnx as s
    if kind == "parakeet": d = DL + "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/"; return s.OfflineRecognizer.from_transducer(encoder=d+"encoder.int8.onnx", decoder=d+"decoder.int8.onnx", joiner=d+"joiner.int8.onnx", tokens=d+"tokens.txt", model_type="nemo_transducer", num_threads=int(os.environ.get("THREADS", 4)))
    d = DL + "sherpa-onnx-whisper-small.en/"; return s.OfflineRecognizer.from_whisper(encoder=d+"small.en-encoder.int8.onnx", decoder=d+"small.en-decoder.int8.onnx", tokens=d+"small.en-tokens.txt", num_threads=int(os.environ.get("THREADS", 4)), tail_paddings=1500)
def hear(x, sr, kind="parakeet", full=False):
    x = np.asarray(x, dtype=np.float32); x = x if x.ndim < 2 else x.mean(1); x = np.concatenate([np.zeros(int(.3*sr), np.float32), x, np.zeros(int(.5*sr), np.float32)])
    r = rec(kind); s = r.create_stream(); s.accept_waveform(sr, x); r.decode_stream(s); return s.result if full else s.result.text.strip()
norm = lambda t: re.sub(r"[^a-z0-9' ]", " ", t.lower().replace("-", " ")).split()
def wer(a, b):
    a, b = norm(a), norm(b); d = list(range(len(b)+1))
    for i, w in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, v in enumerate(b, 1): p, d[j] = d[j], min(d[j]+1, d[j-1]+1, p+(w != v))
    return d[-1], len(a)
def starts(x, sr, text_sentences):
    """When each sentence begins, and what was heard. Finds the first word of each in what the recognizer heard."""
    import difflib
    r = hear(x, sr, full=True); words = []; 
    for tok, t in zip(r.tokens, r.timestamps):
        if tok.startswith((" ", "▁")) or not words: words.append([tok.strip(" ▁"), t-.3])
        else: words[-1][0] += tok
    got = [(re.sub(r"[^a-z0-9']", "", w.lower()), t) for w, t in words]; got = [g for g in got if g[0]]; want = []; firsts = []
    for s in text_sentences: firsts.append(len(want)); want += norm(s)
    m = difflib.SequenceMatcher(None, want, [g[0] for g in got], autojunk=False); at = {}
    for a, b, n in m.get_matching_blocks():
        for i in range(n): at[a+i] = got[b+i][1]
    return [at.get(i) for i in firsts], r.text.strip()

SAME = [("kilometer", "kilometre"), ("any more", "anymore"), ("alright", "all right"), ("fairy", "ferry"), ("rode", "rowed"), ("clothes to", "close to"), ("clothes, to", "close, to"), ("everyday", "every day"), ("road", "rowed"), ("turn around", "turn round"), ("okay", "ok")]        # written differently, or sounding the same: not a mistake of the voice
TWINS = {a: b for b, *l in (w.split() for w in ("two too", "morning mourning", "close clothes", "here hear", "there their", "sea see", "no know", "one won", "for four", "by buy bye", "son sun", "wood would", "blew blue", "through threw", "weather whether", "write right", "of off", "its it's", "aunt aren't", "wait weight", "hole whole", "week weak", "pair pear", "oars ores or", "maybe may", "knot not", "in inn", "hour our", "where wear", "made maid", "piece peace", "steps steppes", "grey gray", "colour color", "harbour harbor", "sail sale", "tail tale", "ferry fairy", "rowed rode road", "mist missed", "ice eyes")) for a in l}
def flat(t):
    t = re.sub(r"[a-z']+", lambda m: TWINS.get(m.group(), m.group()), t.lower())
    for a, b in SAME: t = t.replace(a, b)
    for a, b in ((20, "twenty"), (30, "thirty"), (50, "fifty"), (10, "ten"), (40, "forty"), (19, "nineteen"), (600, "six hundred"), (211, "two hundred and eleven")): t = re.sub(rf"\b{a}\b", b, t)
    return t
def wrong(text, x, sr):
    """Words that both recognizers, a large one and Whisper, did not hear as they are written; and what each heard."""
    p = hear(x, sr); a = wer(flat(text), flat(p))[0]
    if not a: return 0, p, ""
    w = hear(x, sr, "whisper") if len(x)/sr < 29 else p; return min(a, wer(flat(text), flat(w))[0]), p, w

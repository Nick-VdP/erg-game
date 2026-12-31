# tell.py [ids or beginnings of ids ...] [--again]: speaks every passage of the tale that is new or has changed, and nothing else. Then it writes src/game/voice-lines.js.
#   --again: these ones anew, whatever is there.  --list: only says what would be spoken.  --index: speaks nothing, only writes voice-lines.js from what is there (also while another one is speaking).
# The name of a file is made from the sound in it: a phone keeps such a file for ever, so another sound has to have another name. made.json remembers what was said how, in which file, and when each word is said; so a passage that has not changed is not spoken again.
import sys, os, json, re, hashlib, subprocess, tempfile; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, soundfile as sf
from scipy import signal, ndimage
import kokoro as k, dsp, mix, teller
GAME = os.path.dirname(os.path.dirname(HERE)); FILES = GAME+"/voice/"; MADE = HERE+"/made.json"; INDEX = GAME+"/src/game/voice-lines.js"
WAY = 4          # raise it when anything below changes the sound: then everything is spoken anew
SR = k.RATE; EARLY = .08; MOST = 168;         # how much earlier a piece is shown than said; and the most words a minute
SOUNDS = set("ˈˌːʲ ")

def plain(text):
    """The text as it is said, and where in it something new begins (the bars)."""
    out = ""; bars = []
    for i, part in enumerate(re.split(r"\s*\|\s*", text.strip())): 
        if i: out += " "; bars.append(len(out))
        out += re.sub(r"\s+", " ", part)
    return out, bars
def sentences(words):
    """[(first word, last word)]: a sentence goes on when somebody has been quoted: "Stop!" he called."""
    out = []; a = 0
    for i, (w, _, _, _) in enumerate(words):
        if w not in ".?!": continue
        j = i
        while j+1 < len(words) and words[j+1][0] in ("”", ".", "!", "?"): j += 1
        nxt = words[j+1][0] if j+1 < len(words) else "A"
        if i < a or (words[j][0] == "”" and nxt[:1].islower()): continue
        out.append((a, j)); a = j+1
    if a < len(words): out.append((a, len(words)-1))
    return out
def arc(sents, words, text, how):
    """For every sentence (pace, pitch, level, pauses). The turn of a mood lies at the first Then, But, And or So in the second half."""
    first, then = teller.mood(how); n = len(sents); turn = n
    if then: starts = [words[a][0] if words[a][0] != "“" else words[min(a+1, len(words)-1)][0] for a, _ in sents]; turn = next((i for i in range(max(1, int(n*.4)), n) if starts[i] in ("Then", "But", "And", "So")), max(1, round(n*.6)))
    out = [list(first if i < turn else then) for i in range(n)]
    if n > 3: out[-1][0] *= .97          # he always comes to rest at the end
    return out, turn
def chunks(sents, words, arcs, bars, turn):
    """Sentences that are said in one breath of the model: what belongs together, not too long, never over a turn or a bar."""
    size = lambda a, b: len(k.ids(words[a:b+1])[0]); out = []
    for i, (a, b) in enumerate(sents):
        new = not out or i == turn or words[a][2] in bars or size(out[-1][0], b) > 330 or (i == len(sents)-1 and len(sents) > 3 and size(a, b) > 110 and size(out[-1][0], b) > 260)
        if new: out.append([a, b, [i]])
        else: out[-1][1] = b; out[-1][2].append(i)
    return out
def fitted(n, of, words, goal):
    """The speed at which one sound lasts goal seconds on the average. The model hurries in long texts and dawdles in short ones; most of that is taken back, not all."""
    v = {b: a for a, b in k.vocabulary().items()}; let = [i for i in range(len(n)) if of[i] >= 0 and words[of[i]][0][0].isalnum()]; count = sum(v[n[i]] not in SOUNDS for i in let); speed = .8
    for _ in range(3): is_ = k.lengths(n, teller.VOICE["mix"], speed)[1:-1][let].sum()*k.FRAME/SR/max(1, count); speed = float(np.clip(speed*(is_/goal), .55, 1.25))
    return speed
def wanted(words, i, j, factor, bars, long):
    """How long the silence between word i and word j should be; None: as it comes."""
    marks = "".join(w[0] for w in words[i+1:j]); nxt = words[j][0]; p = teller.VOICE["pause"]
    if [w[0] for w in words[j:j+2]] == ["That", "was"] and words[min(j+3, len(words)-1)][0] == "." and re.search(r"[.]", marks): return p*1.8*factor          # That was you.
    if any(b == words[m][2] for b in bars for m in range(i+1, j+1)): return p*1.7*factor
    if re.search(r"[.?!]", marks):
        if "”" in marks and nxt[:1].islower(): return .16           # "Stop!" he called.
        t = p*factor*(1.12 if long < 4 else .82 if long > 12 else 1)
        return t*(1.25 if "?" in marks else 1)*(1.2 if nxt in ("But", "Then") else 1)*(1.12 if "“" in marks else 1)
    if "“" in marks: return .24*factor
    if "”" in marks: return .2
    if re.search(r"[,;:—–]", marks): return teller.VOICE["comma"]*(1.9 if ":" in marks else 1)*min(1.3, factor)
    return None
def quiet(x, a, b):
    """The longest quiet stretch between two moments: (from, to) in samples, or None."""
    n = SR//200; lo, hi = max(0, int(a*SR)//n), min(len(x)//n, int(b*SR)//n+1); e = np.sqrt((x[lo*n:hi*n].reshape(-1, n)**2).mean(1)) if hi > lo else np.zeros(0); q = e < np.sqrt((x**2).mean())*10**(-26/20); best = None; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if best is None or j-i > best[1]-best[0]: best = (i, j)
            i = j
        else: i += 1
    return best and ((lo+best[0])*n, (lo+best[1])*n)

def hiss(x, a, b):
    """Where, between two moments, a word that ends softly has turned into mere breath: nearly everything lies above 2500 Hz, and it is much quieter than the word."""
    n = SR//100; high = signal.sosfilt(signal.butter(4, 2500, "high", fs=SR, output="sos"), x[int(a*SR):int(b*SR)]); y = x[int(a*SR):int(b*SR)]; m = len(y)//n
    if m < 6: return None
    p = (y[:m*n].reshape(m, n)**2).mean(1)+1e-12; h = (high[:m*n].reshape(m, n)**2).mean(1); q = (h > .4*p) & (p < p.max()*.08) & (p > 1e-8); i = next((i for i in range(m-2) if q[i:i+3].all()), None); return None if i is None else a+max(0, i-1)*.01

def still(x, a, b): y = x[int(a*SR):int(b*SR)]; return len(y) < 50 or np.sqrt((y**2).mean()) < np.sqrt((x**2).mean())*10**(-42/20)

def told(text, how, more="", hurry=1):
    """One passage: (samples, [when each word begins], words). hurry: a little faster or slower as a whole, when a word went wrong."""
    text, bars = plain(text); 
    if more: text = f"{text} {more.strip()}"
    words = k.read(text); sents = sentences(words); arcs, turn = arc(sents, words, text, how); V = teller.VOICE; sound = []; at = {}; tone = []; end = 0; of_sent = {w: i for i, (a, b) in enumerate(sents) for w in range(a, b+1)}
    talk = [i for i, w in enumerate(words) if w[0][0].isalnum() and w[1]]
    for a, b, inside in chunks(sents, words, arcs, bars, turn):
        ws = words[a:b+1]; n, of = k.ids(ws); pace = np.mean([arcs[i][0] for i in inside]); high = np.mean([arcs[i][1] for i in inside])/100; speed = fitted(n, of, ws, V["letter"]*V["down"]/pace*(1+high))*hurry
        x = k.sound(n, V["mix"], speed); d = k.lengths(n, V["mix"], speed); edge = np.concatenate([[0], np.cumsum(d)])*k.FRAME/SR; first = {}; last = {}
        for i, w in enumerate(of):
            if w >= 0: first.setdefault(w+a, edge[i+1]); last[w+a] = edge[i+2]
        mine = [w for w in talk if a <= w <= b]
        # after a sentence the model likes to breathe out, and it sounds like a "th": from the last sound on there is nothing
        air = np.ones(len(x), np.float32); soft = "aeiouəɑɒɔʊʌɜɪɛæAIWYQːmnŋlᵊ"
        def tail(w):
            if words[w][1][-1:] not in soft: return last[w]+.15
            h = hiss(x, first[w]+.10, last[w]+.25); return min(last[w]+.07, h) if h else last[w]+.07
        for i, j in zip(mine, mine[1:]+[None]):
            if j is not None and not re.search(r"[.?!]", "".join(w[0] for w in words[i+1:j])): continue
            s, e = int(tail(i)*SR), int((first[j]-.12)*SR) if j is not None else len(x); f = int(.05*SR)
            if e-s > 2*f: air[s:s+f] = np.linspace(1, .02, f); air[s+f:e-f] = .02; air[e-f:e] = np.linspace(.02, 1, f) if j is not None else .02
        x = x*air
        # the silences: made as long as the text asks for, where there is one
        cuts = []
        for i, j in zip(mine, mine[1:]):
            f = arcs[of_sent[i]][3]; s, e = sents[of_sent[i]]; goal = wanted(words, i, j, f, bars, sum(s <= t <= e for t in talk)); 
            if goal is None: continue
            q = quiet(x, last[i]-.12, first[j]+.12); have = (q[1]-q[0])/SR if q else 0; real = bool(re.search(r"[.?!]", "".join(w[0] for w in words[i+1:j])))
            if q is None and not real: continue
            mid = (q[0]+q[1])//2 if q else int((last[i]+first[j])/2*SR); add = int((goal-have)*SR)
            if add > 0 or (add < -.12*SR and have > goal*1.35): cuts.append((mid, max(add, -int((have-.06)*SR)), j, q))
        t = [first[w] for w in mine]; y = []; pos = 0; shift = np.zeros(len(t))
        for mid, add, j, q in cuts:
            half = max(0, -add)//2; piece = x[pos:mid-half].copy(); pos = mid+max(0, -add)-half; f = min(len(piece), int(.012*SR)); piece[-f:] *= np.linspace(1, 0, f); y += [piece, np.zeros(max(0, add), np.float32)]; x[pos:pos+f] *= np.linspace(0, 1, len(x[pos:pos+f]))
            shift[mine.index(j):] += add/SR
        x = np.concatenate(y+[x[pos:]]); t = np.array(t)+shift
        # its own silence before and after goes; the pause to the next piece is set like all others
        q0 = max(0, int((t[0]-.09)*SR)); q1 = quiet(x, max(0, t[-1]), len(x)/SR); stop = min(len(x), (q1[0] if q1 else len(x))+int(.05*SR)); x = x[q0:stop].copy(); t -= q0/SR; f = int(.02*SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        if sound: s, e = sents[of_sent[a]-1]; g = max(.1, wanted(words, max(w for w in talk if w < a), mine[0], arcs[of_sent[a]-1][3], bars, sum(s <= w <= e for w in talk)) or .3)-.14; gap = np.zeros(int(max(0, g)*SR), np.float32); sound.append(gap); end += len(gap)
        for w, s in zip(mine, t): at[w] = end/SR+s
        for i in inside: tone.append((end/SR+t[mine.index(next(w for w in mine if of_sent[w] == i))], arcs[i][1]/100, arcs[i][2]))
        sound.append(x); end += len(x)
    x = np.concatenate(sound); grid = np.arange(len(x)//240+2)/100; high = np.interp(grid, [q[0] for q in tone], [q[1] for q in tone]); level = np.interp(grid, [q[0] for q in tone], [q[2] for q in tone])
    if how.endswith("then very quiet"): level -= 2.2*np.clip((grid-tone[min(turn, len(tone)-1)][0])/max(1, grid[-1]-tone[min(turn, len(tone)-1)][0]), 0, 1)
    # whoever is quoted: a shade higher or softer, from the first word of it to the last
    for q in re.finditer("“[^”]*”?", text):
        inner = [w for w in talk if q.start() <= words[w][2] < q.end()]
        if inner:
            p, l = teller.shade(text[:q.start()], q.group(), text[q.end():]); after = [at[w] for w in talk if w > inner[-1]]; m = (grid >= at[inner[0]]-.04) & (grid < (after[0]-.04 if after else 1e9)); high[m] += p/100; level[m] += l
    high = ndimage.gaussian_filter1d(high, 4); level = ndimage.gaussian_filter1d(level, 5); rate = V["down"]*(1+high); later = np.concatenate([[0], np.cumsum(.01/rate)]); grid = np.append(grid, grid[-1]+.01)
    out = np.arange(int(np.interp(len(x)/SR, grid, later)*SR))/SR; fine = signal.resample_poly(x, 4, 1); y = ndimage.map_coordinates(fine, [np.interp(out, later, grid)*SR*4], order=3, mode="nearest").astype(np.float32); y *= 10**(np.interp(out, later[:-1], level)/20)
    y = mix.polish(y, SR, to=V["loud"], **V["eq"]); begin = [float(np.interp(at[w], grid, later))+.02 for w in talk]
    guess = begin[:]
    for i, t in enumerate(guess):         # after a silence the ear knows better than the model; but it may not take the next word for this one
        o = dsp.onset(y, SR, t, min(.25, (t-guess[i-1])*.8) if i else .25, min(.2, (guess[i+1]-t)*.45) if i+1 < len(guess) else .2); begin[i] = t if o is None or (i and o <= begin[i-1]+.03) else o if o <= t+.05 or still(y, t, o-.02) else t+.05       # a soft f or h is nearly silence, but not quite
    return y, begin, [words[w] for w in talk], text

def opus(x, rate=28):
    """Writes the sound into voice/ and returns the name of the file."""
    with tempfile.TemporaryDirectory() as d:
        sf.write(d+"/a.wav", x, SR, subtype="PCM_16"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", d+"/a.wav", "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", f"{rate}k", "-vbr", "on", "-application", "audio", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", d+"/a.ogg"], check=True)
        sound = open(d+"/a.ogg", "rb").read(); name = hashlib.sha1(sound).hexdigest()[:10]+".ogg"; open(FILES+name, "wb").write(sound); return name
def key(p): return hashlib.sha256(json.dumps([WAY, p["text"], p["mood"], p.get("more") or "", teller.VOICE, teller.mood(p["mood"])], sort_keys=True).encode()).hexdigest()[:10]
def good(p):
    """told(), listened to again: a passage in which both recognizers miss a word is told once more, a little slower or faster; the best is kept."""
    import asr
    best = None
    for h in (1, .965, 1.03):
        x, at, words, text = told(p["text"], p["mood"], p.get("more") or "", h); hurried = len(words)/len(x)*SR*60/MOST
        if len(words) > 12 and hurried > 1.02 and "fast" not in p["mood"]: x, at, words, text = told(p["text"], p["mood"], p.get("more") or "", h/hurried)        # many small words are said at the same pace of sounds, and still seem to be in a hurry
        bad, a, b = asr.wrong(text, x, SR)
        if best is None or bad < best[0]: best = (bad, x, at, words, a, b)
        if not bad: break
    return best
def places(p, made, whole=None):
    """What the game has to know of a passage: its file, how long it is, when each piece of it begins."""
    starts = []; text, _ = plain(p["text"]); at = 0
    for s in p["pieces"]: i = text.find(s, at); assert i >= 0, (p["id"], s); starts.append(i); at = i+len(s)
    begin = 0; off = 0
    if whole: full, _ = plain(whole["text"]); off = len(full)-len(text)
    when = [next(t for t, c in zip(made["at"], made["chars"]) if c >= off+s) for s in starts]
    if whole: begin = max(0, when[0]-.12)
    parts = [round(max(0, t-EARLY-begin), 2) for t in when]; return dict(file=made["file"], seconds=round(made["seconds"]-begin, 2), parts=parts, says=p["says"], **({"from": round(begin, 2)} if whole else {}))

if __name__ == "__main__":
    flags = {a for a in sys.argv[1:] if a.startswith("--")}; only = [a for a in sys.argv[1:] if not a.startswith("--")]; tale = json.loads(subprocess.run(["node", HERE+"/tale.mjs"], capture_output=True, text=True, check=True).stdout); by = {p["id"]: p for p in tale}; made = json.load(open(MADE)) if os.path.exists(MADE) else {}; os.makedirs(FILES, exist_ok=True); new = 0
    for p in tale:
        if p.get("end") or "--index" in flags: continue
        q = key(p); there = q in made and os.path.exists(FILES+made[q]["file"])
        if only and not any(p["id"].startswith(o) for o in only): continue
        if there and "--again" not in flags: continue
        new += 1
        if "--list" in flags: print(p["id"], p["mood"]); continue
        bad, x, at, words, a, b = good(p); name = opus(x); made[q] = dict(file=name, seconds=round(len(x)/SR, 2), at=[round(t, 2) for t in at], chars=[w[2] for w in words]); json.dump(made, open(MADE, "w"), separators=(",", ":")); print(f"{p['id']:15s} {len(x)/SR:5.1f} s  {len(words)/len(x)*SR*60:3.0f} words a minute" + (f"\n   LISTEN TO THIS ONE: {bad} words heard differently\n     {a}\n     {b}" if bad else ""), flush=True)
    if "--list" in flags: sys.exit()
    out = {}
    for p in tale:
        q = key(by[p["of"]] if p.get("end") else p)
        if q in made and os.path.exists(FILES+made[q]["file"]): out[p["id"]] = places(p, made[q], by[p["of"]] if p.get("end") else None)
    keep = {o["file"] for o in out.values()}
    if "--index" not in flags and not only:
        for f in os.listdir(FILES):
            if f not in keep: os.remove(FILES+f)
        json.dump({q: m for q, m in made.items() if m["file"] in keep}, open(MADE, "w"), separators=(",", ":"))
    open(INDEX, "w").write("// Made by tools/voice/tell.py. Which file tells which passage of the tale, how long it is, and when each piece of it begins.\nexport const LINES = {\n"+",\n".join(f"  {json.dumps(i)}: {json.dumps(o)}" for i, o in out.items())+"\n};\n"); print(f"{len(out)} of {len(tale)} are there, {new} spoken now; {len(keep)} files, {sum(m['seconds'] for m in made.values() if m['file'] in keep)/60:.1f} minutes, {sum(os.path.getsize(FILES+f) for f in keep)/1e6:.1f} MB")

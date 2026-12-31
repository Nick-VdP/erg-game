# check.py [ids or beginnings of ids ...]: listens to every recording as it will be played, and lists what is not as it should be. table.json keeps all numbers.
import sys, os, json, re, subprocess; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, dsp, asr, tell, difflib
SR = 24000
def load(f): r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout; return np.frombuffer(r, np.float32)
def said(x, text):
    """When each word of the text was heard: {where it stands in the text: seconds}; and what was heard."""
    r = asr.hear(x, SR, full=True); got = []
    for tok, t in zip(r.tokens, r.timestamps):
        if tok.startswith((" ", "▁")) or not got: got.append([tok.strip(" ▁"), t-.3])
        else: got[-1][0] += tok
    norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower()); got = [(norm(w), t) for w, t in got if norm(w)]; want = [(norm(m.group()), m.start()+len(m.group())-len(m.group().lstrip("“‘"))) for m in re.finditer(r"\S+", text) if norm(m.group())]
    at = {}
    for a, b, n in difflib.SequenceMatcher(None, [w for w, _ in want], [w for w, _ in got], autojunk=False).get_matching_blocks():
        for i in range(n): at[want[a+i][1]] = got[b+i][1]
    return at, r.text.strip()
if __name__ == "__main__":
    only = sys.argv[1:]; tale = json.loads(subprocess.run(["node", HERE+"/tale.mjs"], capture_output=True, text=True, check=True).stdout); by = {p["id"]: p for p in tale}; L = json.loads("{"+open(tell.INDEX).read().split("= {", 1)[1].rsplit("};", 1)[0]+"}"); rows = []
    for p in tale:
        if p["id"] not in L or (only and not any(p["id"].startswith(o) for o in only)): continue
        l = L[p["id"]]; x = load(tell.FILES+l["file"])[int(l.get("from", 0)*SR):]; text, _ = tell.plain(p["text"]); full = f"{text} {p['more']}" if p.get("more") else text; at, a = said(x, text) if not p.get("end") else ({}, full); b = ""; bad = asr.wer(asr.flat(full), asr.flat(a))[0]; notes = []; late = []; i = 0       # the end of another passage has been listened to with it
        if bad: b = asr.hear(x, SR, "whisper") if len(x)/SR < 29 else a; bad = min(bad, asr.wer(asr.flat(full), asr.flat(b))[0]); i = 0; late = []
        if bad: notes.append(f"{bad} words: {a} | {b}")
        for s, t in zip(p["pieces"], l["parts"]):
            i = text.find(s, i); c = i+len(s)-len(s.lstrip("“")); o = dsp.onset(x, SR, t+tell.EARLY); w = at.get(c)
            late.append((t-o) if o is not None else np.nan)
            if o is not None and not -.15 <= t-o <= 0: notes.append(f"{t-o:+.2f} s: {s[:40]}")
            if w is not None and abs(t+tell.EARLY-w) > .28: notes.append(f"recognizer {t+tell.EARLY-w:+.2f} s: {s[:40]}")
            i += len(s)
        g = [q[1]-q[0] for q in dsp.pauses(x, SR, floor=-36, least=.1) if q[0] > .1 and q[1] < len(x)/SR-.1]; m, r = dsp.pitch(x, SR); c = dsp.clicks(x, SR); loud = dsp.lufs(x, SR); pace = len(full.split())/len(x)*SR*60
        if c: notes.append(f"clicks at {[round(float(q), 2) for q in c]}")
        if max(g, default=0) > 1.75: notes.append(f"a silence of {max(g):.1f} s")
        if len(text.split()) > 12 and not 118 <= pace <= 178: notes.append(f"{pace:.0f} words a minute")
        if len(x) > 3*SR and abs(loud+19.2) > 1.3: notes.append(f"{loud:.1f} LUFS")
        if not 95 <= m <= 135: notes.append(f"pitch {m:.0f} Hz")
        rows.append(dict(id=p["id"], seconds=round(len(x)/SR, 1), pace=round(pace), pitch=round(float(m)), range=round(float(r), 1), loud=round(loud, 1), pauses=[round(q, 2) for q in g], late=[None if np.isnan(q) else round(float(q), 2) for q in late], wrong=bad, notes=notes)); print(f"{p['id']:15s} {len(x)/SR:5.1f} s {pace:4.0f} wpm {m:4.0f} Hz {r:4.1f} st {loud:6.1f} LUFS, longest silence {max(g, default=0):.2f}" + "".join("\n      "+n for n in notes), flush=True)
    json.dump(rows, open(os.environ.get("TABLE", "/tmp/table.json"), "w"), indent=1); v = [q for r in rows for q in r["late"] if q is not None]; print(f"{len(rows)} heard; pieces after a silence: from {min(v):+.2f} to {max(v):+.2f} s against the voice, median {np.median(v):+.2f}; {sum(bool(r['notes']) for r in rows)} with a remark")

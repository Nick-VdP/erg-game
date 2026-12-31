# dsp.py: measuring and gentle processing. Everything mono float32 unless said otherwise.
import numpy as np
from scipy import signal
def f0(x, sr):
    import pyworld as w; x = x.astype(np.float64); f, t = w.harvest(x, sr, f0_floor=55, f0_ceil=420, frame_period=5); return f, t
def pitch(x, sr):
    f, _ = f0(x, sr); v = f[f > 0]; return (np.median(v), 12*np.log2(np.percentile(v, 90)/np.percentile(v, 10))) if len(v) > 10 else (0, 0)
def env(x, sr, ms=10):
    n = int(sr*ms/1000); k = len(x)//n; return 20*np.log10(np.sqrt((x[:k*n].reshape(k, n).astype(np.float64)**2).mean(1))+1e-7), n
def pauses(x, sr, floor=-38, least=.12):
    """Quiet stretches: [(from, to)] in seconds, relative to the loudest speech."""
    e, n = env(x, sr); q = e < np.percentile(e, 95)+floor; out = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if (j-i)*n/sr >= least: out.append((i*n/sr, j*n/sr))
            i = j
        else: i += 1
    return out
def trim(x, sr, floor=-42, before=.03, after=.09):
    e, n = env(x, sr); on = np.where(e > np.percentile(e, 95)+floor)[0]
    if not len(on): return x
    a, b = max(0, int(on[0]*n-before*sr)), min(len(x), int((on[-1]+1)*n+after*sr)); y = x[a:b].copy(); i, o = int(.012*sr), int(.06*sr); y[:i] *= np.sin(np.linspace(0, np.pi/2, i))**2; y[-o:] *= np.cos(np.linspace(0, np.pi/2, o))**2; return y
def lufs(x, sr):
    import pyloudnorm as p; y = np.concatenate([x, np.zeros(max(0, int(.45*sr)-len(x)))]); return p.Meter(sr).integrated_loudness(y.astype(np.float64))
def clicks(x, sr):
    """Jumps that stand alone: a third difference far above its surroundings."""
    d = np.abs(np.diff(x, 3)); n = sr//200; k = len(d)//n; q = d[:k*n].reshape(k, n); top = q.max(1); mid = np.median(q, 1); out = []
    for i in np.where((top > .004) & (top > 6*mid))[0]:
        at = i*n+int(q[i].argmax()); w = 3*n; b = d[max(0, at-w):max(1, at-6)].max(); a = d[at+6:at+w].max() if at+6 < len(d) else 0
        if d[at] > 3.5*max(a, b): out.append(at/sr)
    return out
def onset(x, sr, t, before=.25, after=.2, floor=-27):
    """The moment near t at which the voice sets in after a silence, or None if there is no silence before it."""
    n = sr//200; a = max(0, int((t-before)*sr)//n*n); b = min(len(x), int((t+after)*sr)); k = (b-a)//n
    if k < 10: return None
    e = np.sqrt((x[a:a+k*n].reshape(k, n)**2).mean(1)); low = e < np.sqrt((x**2).mean())*10**(floor/20)
    if a == 0: low = np.concatenate([np.ones(12, bool), low]); at = -12
    else: at = 0
    good = [i for i in range(10, len(low)) if not low[i] and low[i-10:i].all()]
    return (a+(good[0]+at)*n)/sr if good else None

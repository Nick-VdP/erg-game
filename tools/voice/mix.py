# mix.py: gentle processing of a spoken line, and laying lines over the game's own sound
import numpy as np
from scipy import signal
import dsp
def biquad(kind, f, sr, gain=0, q=.707):
    A = 10**(gain/40); w = 2*np.pi*f/sr; c, s = np.cos(w), np.sin(w); al = s/(2*q)
    if kind == "peak": b, a = [1+al*A, -2*c, 1-al*A], [1+al/A, -2*c, 1-al/A]
    elif kind == "hp": b, a = [(1+c)/2, -(1+c), (1+c)/2], [1+al, -2*c, 1-al]
    elif kind == "lp": b, a = [(1-c)/2, 1-c, (1-c)/2], [1+al, -2*c, 1-al]
    else:
        g = 2*np.sqrt(A)*al; k = 1 if kind == "low" else -1
        b = [A*((A+1)-k*(A-1)*c+g), k*2*A*((A-1)-k*(A+1)*c), A*((A+1)-k*(A-1)*c-g)]; a = [(A+1)+k*(A-1)*c+g, -k*2*((A-1)+k*(A+1)*c), (A+1)+k*(A-1)*c-g]
    return np.array(b)/a[0], np.array(a)/a[0]
def eq(x, sr, bands):
    for k, f, g, q in bands: x = signal.lfilter(*biquad(k, f, sr, g, q), x)
    return x
def compress(x, sr, over=-22, ratio=2.2, attack=8, release=140, knee=8):
    """A slow, soft hand on the fader: quiet word ends come up, loud ones down."""
    e = np.sqrt(signal.lfilter([1-np.exp(-1/(sr*.010))], [1, -np.exp(-1/(sr*.010))], x**2)+1e-12); L = 20*np.log10(e); d = L-over; g = np.where(d < -knee/2, 0, np.where(d > knee/2, d*(1-1/ratio), (d+knee/2)**2/(2*knee)*(1-1/ratio)))
    a, r = np.exp(-1/(sr*attack/1000)), np.exp(-1/(sr*release/1000)); n = max(1, sr//2000); h = g[::n]; a, r = a**n, r**n; out = np.empty_like(h); s = 0.
    for i, v in enumerate(h): s = (a if v > s else r)*(s-v)+v; out[i] = s
    return x*10**(-np.interp(np.arange(len(x)), np.arange(len(h))*n, out)/20)
def limit(x, top=.84):
    m = np.abs(x).max(); return x if m <= top else np.sign(x)*np.where(np.abs(x) < .6*top, np.abs(x), .6*top+.4*top*np.tanh((np.abs(x)-.6*top)/(.4*top)))
def air(x, sr, out=48000):
    return signal.resample_poly(x, out//np.gcd(out, sr), sr//np.gcd(out, sr)) if sr != out else x
def polish(x, sr, warm=1.5, clear=1.5, to=-19):
    """Dry and finished: rumble out, a little warmth, a little clearness, calm loudness. For voice/: the room comes from the game."""
    x = np.concatenate([np.zeros(int(.02*sr)), x, np.zeros(int(.05*sr))]); x = eq(x, sr, [("hp", 65, 0, .7), ("low", 190, warm, .7), ("peak", 330, -1.5, .9), ("peak", 3100, clear, .8), ("high", 7500, -1.0, .7)])
    x = x*10**((-20-dsp.lufs(x, sr))/20); x = compress(x, sr); x = x*10**((to-dsp.lufs(x, sr))/20); return limit(x).astype(np.float32)
def older(x, sr, down=.94):
    """A larger, slower body: played a little slower, like a tape. Pitch and the size of the throat go down together, without any artefact of its own."""
    from fractions import Fraction
    f = Fraction(down).limit_denominator(50); return signal.resample_poly(x, f.denominator, f.numerator).astype(np.float32)

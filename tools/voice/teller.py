# The storyteller: his voice, and how a mood changes the way he tells. Small steps only: over the whole tale it has to be the same man in the same chair.
VOICE = dict(
    mix="bm_george*.6+bm_lewis*.4",      # a mixture of two voices of Kokoro 82M (Apache 2.0): nobody's own voice
    letter=.0985,                         # seconds for one sound of speech, on the average: the pace he always comes back to (about 150 words a minute)
    down=.97,                            # played this much slower, like a tape: a larger, older body
    pause=.62, comma=.17,                # seconds of silence after a sentence, and at a comma
    eq=dict(warm=1.0, clear=2.5), loud=-19)

# mood word: times the pace, pitch in percent, level in dB, times the pauses
WORDS = {
    "warm": (1, .3, 0, 1), "unhurried": (.98, 0, 0, 1.05), "quiet": (.97, -.3, -.6, 1.1), "still": (.95, -.5, -.8, 1.2), "wonder": (.96, .8, -.2, 1.15), "thoughtful": (.96, -.2, 0, 1.1), "thinking": (.96, 0, 0, 1.1), "remembering": (.97, -.3, 0, 1.1), "memory": (.97, -.3, 0, 1.1),
    "serious": (.97, -.8, 0, 1.05), "sober": (.97, -.8, 0, 1.05), "matter": (1, -.4, 0, .95), "tense": (1.03, .2, 0, .92), "building": (1.04, .6, .3, .9), "gathering": (1.02, .4, .2, .95), "glad": (1.03, 1.2, .3, .95), "bright": (1.02, 1.2, .3, .95), "happy": (1.03, 1.2, .2, .95), "lively": (1.05, 1.2, .4, .9), "excited": (1.06, 1.4, .5, .88), "laughing": (1.03, 1.5, .3, .95), "cheerful": (1.03, 1.3, .3, .95), "playful": (1.04, 1.4, .3, .92),
    "amused": (1.01, 1, .1, 1), "smile": (1, 1, 0, 1), "smiling": (.98, .9, 0, 1), "light": (1.02, .8, 0, 1), "easy": (1.01, .5, 0, 1), "content": (.98, .3, -.1, 1.05), "comfortable": (1, .3, 0, 1), "proud": (.99, .8, .2, 1), "surprised": (1.02, 1.2, .1, 1.05), "curious": (1.01, .6, 0, 1), "amazed": (.98, .9, 0, 1.1), "moved": (.95, 0, -.2, 1.15), "awed": (.95, 0, -.3, 1.2), "wide": (.96, .3, 0, 1.15), "vast": (.92, -.3, -.8, 1.35),
    "solemn": (.95, -.6, -.3, 1.2), "movement": (1.01, .7, 0, 1), "clear": (.98, .4, 0, 1.1), "recognising": (.97, .2, -.1, 1.15), "present": (.97, .2, 0, 1.15), "evening": (.97, -.1, -.3, 1.1), "earnest": (.97, -.4, -.2, 1.1), "puzzled": (.98, .2, -.2, 1.1), "dangerous": (.98, -.3, -.1, 1.05), "reasonable": (1, .1, 0, 1), "surprise": (1.01, .9, 0, 1.1), "singing": (.96, .6, .1, 1.1), "uncovering": (.96, 0, -.1, 1.2), "understanding": (.96, -.2, -.3, 1.15), "starting": (.96, -.2, -.3, 1.15),
    "sad": (.95, -.8, -.3, 1.1), "lonely": (.95, -.8, -.3, 1.15), "shadow": (.96, -.8, -.2, 1.1), "dark": (.96, -1, -.1, 1.1), "cold": (.98, -.8, 0, 1.05), "uneasy": (.98, -.5, 0, 1.1), "worried": (1.01, 0, 0, 1), "afraid": (1.03, .3, 0, .95), "ominous": (.96, -1, 0, 1.1), "shock": (.95, -.6, -.2, 1.2), "ashamed": (.96, -.7, -.4, 1.1), "confession": (.95, -.8, -.5, 1.15), "harder": (.96, -.8, -.2, 1.1), "honest": (.97, -.5, -.2, 1.05),
    "tender": (.95, .2, -.6, 1.15), "gentle": (.96, .2, -.5, 1.1), "soft": (.95, 0, -.8, 1.15), "hushed": (.94, -.3, -1.1, 1.2), "whispered": (.93, -.4, -1.3, 1.2), "low": (.96, -1, -.5, 1.1), "close": (.97, -.6, -.6, 1.05), "private": (.96, -.6, -.6, 1.1), "deep": (.96, -.8, 0, 1), "calm": (.98, -.2, 0, 1.05), "simple": (.97, 0, 0, 1.05), "plain": (.95, -.4, 0, 1.2), "slow": (.93, -.3, 0, 1.2), "old": (.95, -.8, 0, 1.15),
    "fast": (1.1, .8, .4, .75), "sudden": (.95, 0, -.5, 1.3), "relieved": (.98, .4, -.1, 1.1), "hopeful": (1, .8, 0, 1), "waking": (.97, .6, -.2, 1.05), "colour": (1.02, 1, .1, 1), "grateful": (.97, .3, -.2, 1.1), "friendly": (1.01, .7, 0, 1), "kind": (.99, .4, 0, 1), "cosy": (1, .5, -.1, 1), "tired": (.95, -.6, -.4, 1.15), "breath": (1.02, .3, -.2, 1.15), "respect": (.97, 0, 0, 1.05), "dry": (.98, -.3, 0, 1.1), "listening": (.96, 0, -.5, 1.15), "discovery": (.95, 0, 0, 1.25), "important": (.92, -.5, 0, 1.4), "heart": (.95, 0, -.2, 1.25), "hardest": (.92, -.6, -.1, 1.35), "goodbye": (.95, -.2, -.4, 1.2), "blame": (1, 0, 0, 1),
}
STRONG = {"very": 1.4, "little": .5, "almost": .7, "perhaps": .5}       # and how much of it
NOT = {"no", "without", "not"}

def mood(text):
    """The mood of a passage: (pace, pitch, level, pauses) at its beginning, and after its turn (or None): "warm, then uneasy"."""
    def mean(part):
        got = []; words = [w.strip(".,:;'") for w in part.lower().replace("-", " ").replace(":", " ").split()]
        for i, w in enumerate(words):
            if w not in WORDS or (i and words[i-1] in NOT): continue
            k = next((STRONG[q] for q in words[max(0, i-2):i] if q in STRONG), 1); a, b, c, d = WORDS[w]; got.append((1+(a-1)*k, b*k, c*k, 1+(d-1)*k))
        return tuple(sum(g[i] for g in got)/len(got) for i in range(4)) if got else (1, 0, 0, 1)
    import re
    a, *b = re.split(r",? then ", text, maxsplit=1); return mean(a), mean(b[0]) if b else None

def shade(before, said, after):
    """What somebody says is told a shade differently, never in a funny voice: pitch in percent and level in dB. What he himself said, he says as himself."""
    near = after[:40].lower()
    if " i said" in " "+near or "i said" in before[-24:].lower(): return 0, .3
    if "child" in before[-90:].lower()+near: return 2.6, .2
    if "old woman" in before[-90:].lower(): return 1.4, -.6
    if "you " in " "+near[:12] or before.rstrip().lower().endswith(("you said,", "word \u201csoon", "that was")): return .9, -.2
    return 1.6, .3

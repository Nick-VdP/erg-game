// Lets the things in a world follow what is being told about them, however long the telling takes.
/** stage: whose storyteller. Returns told(id): is this passage being told now? and since(id, words): seconds since these words of it were said; below zero they are still to come, and -99 if it is not being told at all. */
export function telling(stage) {
  const now = id => { const n = stage.voice?.now; return n?.passage.id === id ? n : null; };
  return {
    told: id => !!now(id),
    since(id, words) { const n = now(id), q = n?.all.find(p => p.text.includes(words)); return q ? n.t - q.from - .072 * q.text.indexOf(words) : -99; },
  };
}

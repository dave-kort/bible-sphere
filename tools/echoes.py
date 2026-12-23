"""Find candidate 'hidden echoes': verse pairs that sound alike but have no cross-reference between them.
Usage: python3 tools/echoes.py EMBEDDINGS.npy OUT.json [SCORES.json]
EMBEDDINGS: one unit vector per verse in bsb.json order (all-MiniLM-L6-v2, mean pooled).
SCORES: optional {"a-b": 1..9} ratings from a local language model; pairs under 5 are dropped and the best come first."""
import json, sys, math, os, re
import numpy as np
from collections import defaultdict
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
J = lambda f: json.load(open(R + f))
V = np.load(sys.argv[1]); ch = J('bsb.json'); T = [t for c in ch for t in c[2]]; N = len(T)
book = np.array([c[0] for c in ch for _ in c[2]]); chap = np.array([k for k, c in enumerate(ch) for _ in c[2]])
link = defaultdict(set)
for i, a in enumerate(J('xref.json')):
    for k in range(0, len(a), 3):
        for d in range(a[k + 1] + 1): link[i].add(a[k] + d); link[a[k] + d].add(i)
# "no link" is strict: nothing between the two verses or their immediate neighbours, so parallel passages drop out
near = lambda a, b: any(y in link[x] for x in range(max(0, a - 5), min(N, a + 6)) for y in range(max(0, b - 5), min(N, b + 6)))
lex, conc = J('orig/lex.json'), J('orig/conc.json')
name = lambda l: l[4].startswith('N:')
HIST, SYN = set(range(8, 16)), {39, 40, 41}  # books that retell the same events
pairs = defaultdict(list)
for x, d in enumerate(conc):
    if name(lex[x]) or not d: continue
    v = np.cumsum(d)
    if 2 <= len(v) <= 14:
        for i in range(len(v)):
            for j in range(i + 1, len(v)):
                if book[v[j]] != book[v[i]] and not (book[v[i]] in HIST and book[v[j]] in HIST) and not (book[v[i]] in SYN and book[v[j]] in SYN): pairs[int(v[i]), int(v[j])].append((x, len(v)))
words = []
for (a, b), xs in pairs.items():
    s = float(V[a] @ V[b]); w = sum(math.log(N / n) for _, n in xs)
    if (len(xs) >= 2 and s > .25 or s > .5) and s < .93 and len(T[a]) > 25 and len(T[b]) > 25 and not near(a, b):
        words.append((w * (.35 + s), a, b, [x for x, _ in sorted(xs, key=lambda q: q[1])][:4], s))
words.sort(reverse=True)
# the same thought in both Testaments, by meaning alone
O = np.where(book < 39)[0]; Q = np.where(book >= 39)[0]; ok = np.array([len(t) > 45 for t in T]); sense = []
for s0 in range(0, len(O), 2000):
    o = O[s0:s0 + 2000]; S = V[o] @ V[Q].T; S[~ok[o]] = 0; S[:, ~ok[Q]] = 0
    for r, c in zip(*np.where(S > .62)): sense.append((float(S[r, c]), int(o[r]), int(Q[c])))
sense = [x for x in sorted(sense, reverse=True) if not near(x[1], x[2])]
def spread(L, ia, ib, cap, n):  # variety: no verse twice, no pair of chapters twice, no book pair hogging the list
    seen, bp, out = set(), defaultdict(int), []
    for x in L:
        a, b = x[ia], x[ib]; k = (chap[a], chap[b]); p = (book[a], book[b])
        if a in seen or b in seen or k in seen or bp[p] >= cap: continue
        seen |= {a, b, k}; bp[p] += 1; out.append(x)
        if len(out) >= n: break
    return out
if len(sys.argv) > 3:
    sc = json.load(open(sys.argv[3])); g = lambda x: sc.get(f'{x[1]}-{x[2]}', 0)
    words, sense = [sorted((x for x in L if g(x) >= 5), key=g, reverse=True) for L in (words, sense)]
W, Z = spread(words, 1, 2, 6, 450), spread(sense, 1, 2, 7, 450)
use = sorted({x for w in W for x in w[3]})
json.dump({'lex': {str(x): [lex[x][1], lex[x][2], lex[x][3]] for x in use}, 'words': [[a, b, xs] for _, a, b, xs, _ in W], 'sense': [[a, b] for _, a, b in Z]}, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(words), len(sense), len(W), len(Z))

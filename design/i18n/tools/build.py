"""Build i18n dictionaries from translation tables.

python3 build.py <i18n-dir>
Every <i18n-dir>/src/*.py defines T = {"English": [de, fr, it, cs, es, pt], ...}. They are merged in
file-name order (later files win) and written to <i18n-dir>/<lang>.json, which i18n.js reads.
Thousands groups like "22 000" get a no-break space so numbers don't split across lines.
"""
import json, os, re, sys, runpy
L = ["de", "fr", "it", "cs", "es", "pt"]
d = sys.argv[1]
T = {}
for f in sorted(os.listdir(os.path.join(d, "src"))):
    if f.endswith(".py"):
        part = runpy.run_path(os.path.join(d, "src", f))["T"]
        for k, v in part.items():
            assert len(v) == 6, (f, k)
        T.update(part)
for i, l in enumerate(L):
    with open(os.path.join(d, l + ".json"), "w", encoding="utf-8") as fh:
        json.dump({k: re.sub(r"(\d) (\d{3})", "\\1\u00a0\\2", v[i]) for k, v in T.items()}, fh, ensure_ascii=False, indent=0)
print("wrote", len(T), "keys x", len(L), "to", d)

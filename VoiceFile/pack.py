"""Stable line/voice keys, independent of the order in which a case is played."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parent
src=root/'src'
cast=json.loads((src/'cast.json').read_text(encoding='utf8'))
lines=json.loads((src/'lines.json').read_text(encoding='utf8'))
def filename(i,t):
    key=(cast[i]['voice']+'|'+t).encode('utf8')
    return src/'clips'/('%d_%s.mp3'%(i,hashlib.sha256(key).hexdigest()[:16]))
def inventory():
    for i,group in enumerate(lines):
        for j,t in enumerate(group):
            yield i,j,t,filename(i,t)

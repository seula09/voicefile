from pathlib import Path
import base64,json
from pack import inventory,lines
root=Path(__file__).resolve().parent
src=root/'src'
def get(f):return (src/f).read_text(encoding='utf-8')
def url(f):return 'data:image/'+('svg+xml' if f.endswith('svg') else 'webp')+';base64,'+base64.b64encode((src/'assets'/f).read_bytes()).decode()
def jsvar(k,values):return 'const '+k+'='+json.dumps(values,ensure_ascii=False).replace('</','<\\/')+';\n'
html=get('index.html').replace('mark.svg',url('mark.svg')).replace('<link rel="stylesheet" href="main.css">','<style>'+get('assets/main.css')+'\n'+get('view.css')+'</style>')
data=jsvar('cases',[json.loads(get(f'case{i}.json')) for i in (1,2,3)])
data+=jsvar('portraits',[url(f'portrait-{i}.webp') for i in range(4)])+jsvar('scenes',[url(f'scene-{i}.webp') for i in range(3)])
data+=jsvar("cast",json.loads(get("cast.json")))
samples=[{} for _ in lines]
for actor,index,text,path in inventory():
    samples[actor][text]=base64.b64encode(path.read_bytes()).decode('ascii')
data+=jsvar('clips',samples)
js="'use strict';\n"+data+'\n'.join(get(name+'.js') for name in ['state','base','rules','audio','voices','app','finish'])
assert '</script' not in js.lower()
block=""
html=html.replace('<script src="app.js" defer></script>',block+'<script>\n'+js+'\n</script>')
(root/'game.html').write_text(html,encoding='utf-8')

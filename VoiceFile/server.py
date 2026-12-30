"""GPU interview application. Audio is processed in memory."""
import portal
from pathlib import Path
from typing import Literal
import re,json
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel,Field,ConfigDict
ROOT=Path(__file__).resolve().parent
CASES=[json.loads(p.read_text(encoding="utf8")) for p in sorted((ROOT/'src').glob('case*.json'))]
app=FastAPI(title="VOICE FILE GPU",docs_url=None,redoc_url=None,openapi_url=None)
portal.install(app,CASES)
Index=Literal[0,1,2]
class State(BaseModel):
    model_config=ConfigDict(extra="forbid",strict=True)
    case_id:Index
    done:list[str]=Field(max_length=30)
    who:Index
class Query(State):
    item:int=Field(ge=-1,le=5)
    q:str=Field(max_length=700)
class Solution(State):
    motive:Index
    method:Index
    picks:list[int]=Field(min_length=1,max_length=2)
def items(c,done):
    ids=[0]+[r['give'] for r in c['steps'] if r['key'] in done and 'give' in r]
    if c['id']==0 and {'mailShown','keyShown'}<=set(done):ids.append(5)
    return sorted(ids)
def check(p):
    c=CASES[p.case_id]
    seen=set()
    for k in p.done:
        step=next((r for r in c['steps'] if r['key']==k),None)
        if not step or k in seen or not set(step['need'])<=seen:raise HTTPException(422,'Invalid progress')
        seen.add(k)
    return c
@app.get('/',response_class=HTMLResponse)
def page():
    file="game.html"
    return (ROOT/file).read_text(encoding="utf8")
@app.get('/record.js')
def worklet():
    from fastapi.responses import FileResponse
    return FileResponse(ROOT/"src/record.js",media_type="application/javascript")
@app.post('/api/turn')
def turn(p:Query):
    c=check(p)
    if p.item!=-1 and p.item not in items(c,p.done):raise HTTPException(422,'Locked clue')
    pool=[r for r in c['steps'] if r['who']==p.who and set(r['need'])<=set(p.done)
          and (r['item']==p.item if p.item!=-1 else re.search(r['match'],p.q))]
    r=next((r for r in pool if r['key'] not in p.done),pool[-1] if pool else {})
    key=r.get('key','')
    done=p.done+([key] if key and key not in p.done else [])
    return dict(key=key,done=done,items=items(c,done),reply=r.get('again' if key in p.done else 'say',''))
@app.post('/api/score')
def score(p:Solution):
    c=check(p)
    ids=items(c,p.done)
    if len(ids)!=len(c['clues']) or len(set(p.picks))!=len(p.picks) or not set(p.picks)<=set(ids):
        raise HTTPException(422,'Check evidence')
    return dict(points=[40*(p.who==c['answer']),sum(c['clues'][i]['score'] for i in p.picks),
                        15*(p.motive==c['motive']),15*(p.method==c['method'])])


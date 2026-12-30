"""Run with python test_server.py after building. Tests the same turns as check.cjs."""
import json
from pathlib import Path
from fastapi.testclient import TestClient
from server import app, CASES
import portal
client=TestClient(app)
assert '사건을 선택하세요' in client.get('/').text and '학교 서버' not in client.get('/').text
assert client.get('/gpu/status').status_code==403
client.headers.update({'X-Voicefile':portal.KEY})
assert client.get('/gpu/status').status_code==503
assert client.post('/gpu/prepare').status_code==404
assert client.get('/record.js').status_code==200
for i,p,r in json.loads(Path('vectors.json').read_text(encoding='utf8')):
    answer=client.post('/api/turn',json={'case_id':i,**p})
    assert answer.status_code==200, answer.text
    assert all(answer.json()[k]==v for k,v in r.items()),(answer.json(),r)
for c in CASES:
    i=c['id']
    base={'case_id':i,'done':[],'who':0}
    assert client.post('/api/turn',json={**base,'item':4,'q':''}).status_code==422
    p={**base,'who':c['answer'],'picks':[n for n,v in enumerate(c['clues']) if v['score']==15],'motive':c['motive'],'method':c['method']}
    assert client.post('/api/score',json=p).status_code==422
    for step in c['steps']:
        if step['item']<0: continue
        body={**base,'who':step['who'],'q':'','item':step['item']}
        res=client.post('/api/turn',json=body)
        if res.status_code!=200:continue
        base['done']=res.json()['done']
    p['done']=[r['key'] for r in c['steps']]
    assert client.post('/api/score',json=p).json()['points']==[40,30,15,15]
    assert client.post('/api/score',json={**p,'picks':[1,1]}).status_code==422
    p.update(who=(p['who']+1)%3,motive=(p['motive']+1)%3,method=(p['method']+1)%3,picks=[0])
    assert client.post('/api/score',json=p).json()['points']==[0,5,0,0]
    print(c['title'],'API + scoring OK')
session_headers={'Origin':'http://testserver','X-Voicefile-Open':'1','Sec-Fetch-Site':'same-origin'}
local=TestClient(app)
assert local.post('/local/session',headers=session_headers).json()['key']==portal.KEY
assert local.post('/local/session',headers={**session_headers,'Origin':'https://example.org'}).status_code==403
assert local.post('/local/session',headers={**session_headers,'Sec-Fetch-Site':'cross-site'}).status_code==403
assert local.post('/local/session',headers={**session_headers,'host':'example.org'}).status_code==403
assert local.post('/local/session').status_code==403
assert local.post('/gpu/tts',headers={'X-Voicefile':'old'},json={'text':'안녕','speaker':0}).status_code==403
print('Local session and cross-origin rejection OK')

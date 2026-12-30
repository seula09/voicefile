"""Local interview endpoints, protected with a per-launch session key."""
import json, secrets, dialogue, traceback
from fastapi import HTTPException,Request,Response
from pydantic import BaseModel,Field
from models import ROOT,REPOS
KEY=secrets.token_urlsafe(24)
CAST=json.loads((ROOT/'src/cast.json').read_text(encoding='utf8'))
engine=None
diagnostic=None

def active():
    if engine is None:
        raise HTTPException(503,"GPU 모델이 준비되지 않았어요.")
    return engine

class Utterance(BaseModel):
    speaker:int=Field(ge=0,le=5)
    text:str=Field(min_length=1,max_length=300)
class Intent(BaseModel):
    case_id:int=Field(ge=0,le=2)
    who:int=Field(ge=0,le=2)
    text:str=Field(min_length=1,max_length=240)
    previous:str=Field(max_length=300,default='')
    done:list[str]=Field(max_length=30,default_factory=list)

def install(app,cases):
    @app.middleware('http')
    async def gate(request:Request,call_next):
        if request.url.hostname not in ('127.0.0.1','localhost','testserver'):
            return Response('Local only',status_code=403)
        if request.url.path.startswith('/gpu/') or request.url.path.startswith('/api/'):
            if not secrets.compare_digest(request.headers.get('X-Voicefile','').encode(),KEY.encode()):
                return Response("연결 주소를 다시 확인하세요.",status_code=403)
        response=await call_next(request)
        response.headers['X-Frame-Options']='DENY'
        response.headers['Cross-Origin-Resource-Policy']='same-origin'
        response.headers['X-Content-Type-Options']='nosniff'
        response.headers['Cache-Control']='no-store'
        response.headers['Referrer-Policy']='same-origin'
        return response
    @app.post('/local/session')
    def session(request:Request):
        # Require a same-origin browser POST. Do not enable CORS or grant file URLs a key.
        if (request.headers.get('origin')!=str(request.base_url).rstrip('/')
            or request.headers.get('x-voicefile-open')!='1'
            or request.headers.get('sec-fetch-site','same-origin')!='same-origin'):
            raise HTTPException(403,'이 PC에서 열린 탭으로 접속하세요.')
        return {'key':KEY}
    @app.get('/gpu/status')
    def status():
        return dict(models={k:v[0] for k,v in REPOS.items()},runtime=active().status(),
                    checked=bool(diagnostic))
    @app.post('/gpu/stt')
    async def stt(request:Request,rate:int):
        from starlette.concurrency import run_in_threadpool
        if not 8000<=rate<=192000:raise HTTPException(422,"지원하지 않는 샘플레이트입니다.")
        data=await request.body()
        if not data or len(data)%2 or len(data)>rate*2*31:raise HTTPException(422,"녹음 길이를 확인하세요.")
        return {"text":await run_in_threadpool(active().transcribe,data,rate)}
    @app.post('/gpu/intent')
    def intent(p:Intent):
        kind=dialogue.smalltalk(p.text)
        if kind:
            actor=CAST[cases[p.case_id]['people'][p.who]['face']]
            return dict(intent='chat',reply=dialogue.generate(active(),kind,p.text,p.previous,actor))
        labels={'other':'그 외의 주제 또는 무관한 질문','name':'이름, 직업, 자기소개','alibi':'사건 당시 위치, 시간, 행적, 알리바이','relation':'당사자 간 관계나 다툼','hello':'인사','thanks':'감사'}
        for step in cases[p.case_id]['steps']:
            if step['who']==p.who and set(step['need'])<=set(p.done) and len(labels)<10:
                labels['step:'+step['key']]=step['tip']
        return {'intent':active().choose(p.text,p.previous,labels)}
    @app.post('/gpu/tts')
    def tts(p:Utterance):
        model=active()
        speaker=CAST[p.speaker]["voice"]
        try:
            audio=model.synthesize(p.text,speaker)
            if not audio.startswith(b'RIFF') or len(audio)<45:
                raise ValueError('Empty WAV')
            return Response(content=audio,media_type="audio/wav")
        except Exception as err:
            traceback.print_exc()
            msg=str(err).lower()
            reason='GPU 메모리 부족' if 'out of memory' in msg else 'CUDA 연산 오류' if 'cuda' in msg else '음성 출력 오류' if isinstance(err,ValueError) else 'TTS 합성 오류'
            print(f'[TTS] {speaker} / {reason} / {type(err).__name__}',flush=True)
            raise HTTPException(503,reason) from err

"""Test the exact speech -> text -> intent pipeline before serving the game."""
import io, json, wave
from datetime import datetime, timezone
from models import ROOT, REPOS

def exercise(engine):
    import torch
    with torch.random.fork_rng(devices=[0] if engine.device.startswith('cuda') else []):
        torch.random.default_generator.manual_seed(42)
        if engine.device.startswith('cuda'):
            torch.cuda.manual_seed(42)
        raw=engine.synthesize('그날 밤 어디에 있었어요?', 'Sohee')
    with wave.open(io.BytesIO(raw),'rb') as f:
        result=engine.transcribe(f.readframes(f.getnframes()), f.getframerate())
    if not result:
        raise RuntimeError('테스트 음성을 인식하지 못했습니다. 다시 실행하세요.')
    topic=engine.choose(result,'',dict(other='기타',name='이름',alibi='행적',
                                       relation='관계',hello='인사',thanks='감사'))
    print('  테스트 음성 인식 결과', result, '· 질문 분류', topic, flush=True)
    return result,topic

def check(engine):
    import torch
    result,topic=exercise(engine)
    status=engine.status()
    if set(status['stats'])!=set(REPOS) or not all(
        s['device']=='cuda:0' and s['calls']>=1 for s in status['stats'].values()):
        raise RuntimeError('세 모델의 CUDA 연산을 확인하지 못했습니다.')
    report={'checked_at':datetime.now(timezone.utc).isoformat(), 'gpu':status['name'],
            'cuda':torch.version.cuda,'torch':str(torch.__version__),'models':REPOS,
            'test':{'text':result,'intent':topic},'runtime':status}
    (ROOT/'GPU-check.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    if topic!='alibi':
        print('  참고: 테스트 문장을 예상과 다르게 분류했습니다. 음성 질문과 추천 질문을 비교해 보세요.')
    print('  GPU 검사 통과  3/3  ·  '+status['name']+'  ·  cuda:0',flush=True)
    # The in-game counters start at zero so real microphone calls are distinguishable.
    for key in REPOS:
        engine.stats[key]={'calls':0,'device':None,'ms':0}
    return report

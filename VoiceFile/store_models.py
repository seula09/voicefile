"""Verified local model store. Fetch only missing files; resume incomplete downloads."""
from pathlib import Path
import hashlib, http.client, json, os, shutil, ssl, time, urllib.request, urllib.error
from models import MODELS, ROOT, REPOS

CAT=json.loads((ROOT/'catalog.json').read_text(encoding='utf8'))
MB=1024**2

def valid(path, meta):
    if not path.is_file() or path.stat().st_size != meta['size']:
        return False
    h=hashlib.sha256()
    with path.open('rb') as data:
        for block in iter(lambda:data.read(4*MB), b''):
            h.update(block)
    return h.hexdigest()==meta['sha']

def validate(key, folder):
    for name,meta in CAT[key].items():
        if not valid(folder/name,meta):
            raise ValueError(f'{key}/{name} 파일이 없거나 내용이 다릅니다.')

def transfer(url, path, meta, context):
    tmp=path.with_name(path.name+'.part')
    size=meta['size']
    for attempt in range(5):
        try:
            pos=tmp.stat().st_size if tmp.exists() else 0
            if pos==size and valid(tmp,meta):
                tmp.replace(path)
                return
            if pos>=size:
                tmp.unlink()
                pos=0
            req=urllib.request.Request(url,headers={'User-Agent':'VoiceFile/2.0','Accept-Encoding':'identity'})
            if pos:
                req.add_header('Range',f'bytes={pos}-')
            with urllib.request.urlopen(req,context=context,timeout=100) as response:
                if response.status==200:
                    pos=0
                elif response.status!=206 or not response.headers.get('Content-Range','').startswith(f'bytes {pos}-'):
                    raise ValueError('이어받기 응답이 잘못되었습니다.')
                tick=0
                with tmp.open('ab' if pos else 'wb') as out:
                    while chunk:=response.read(MB):
                        pos+=len(chunk)
                        if pos>size:
                            raise ValueError('예상 파일 크기를 초과했습니다.')
                        out.write(chunk)
                        if size>20*MB and (time.monotonic()-tick>1 or pos==size):
                            print(f'\r  {path.name}   {pos/size:5.1%}   {pos/MB:.0f} / {size/MB:.0f} MiB  ',end='',flush=True)
                            tick=time.monotonic()
            if size>20*MB:
                print()
            if pos<size:
                raise IOError('다운로드 중 연결이 끊겼습니다.')
            if not valid(tmp,meta):
                tmp.unlink()
                raise ValueError('파일 무결성 검사 실패')
            tmp.replace(path)
            return
        except (OSError,ValueError,http.client.HTTPException) as error:
            if isinstance(getattr(error,'reason',error),ssl.SSLCertVerificationError):
                raise RuntimeError('HTTPS 인증서 검증 실패. Windows 신뢰 저장소 또는 VOICEFILE_CA 설정을 확인하세요.') from error
            if isinstance(error,urllib.error.HTTPError) and error.code==416:
                tmp.unlink(missing_ok=True)
            if attempt==4:
                raise RuntimeError(f'{path.name} 다운로드 실패. 연결을 확인하고 다시 실행하세요.') from error
            print(f'\n  {path.name} 재시도 {attempt+1}/4 ({type(error).__name__})',flush=True)
            time.sleep(2**attempt)

def fetch_missing():
    context=None
    for i,(key,(repo,rev)) in enumerate(REPOS.items(),1):
        print(f'  {i}/3  {repo} 파일 확인 중',flush=True)
        for name,meta in CAT[key].items():
            path=MODELS/key/name
            if valid(path,meta):
                continue
            if os.getenv('VOICEFILE_OFFLINE')=='1':
                raise RuntimeError(f'오프라인 상태에서 {key}/{name} 검증 실패')
            if context is None:
                context=ssl.create_default_context()
                if os.environ.get('VOICEFILE_CA'):
                    context.load_verify_locations(cafile=os.environ['VOICEFILE_CA'])
            path.parent.mkdir(parents=True,exist_ok=True)
            part=path.with_name(path.name+'.part')
            already=part.stat().st_size if part.is_file() else 0
            if shutil.disk_usage(path.parent).free < max(0,meta['size']-already)+64*MB:
                raise RuntimeError('모델을 저장할 디스크 공간이 부족합니다.')
            if path.exists():
                backup=path.with_name(path.name+'.original-'+str(time.time_ns()))
                print('  다른 버전의 파일 보관',backup)
                path.rename(backup)
            transfer(f'https://huggingface.co/{repo}/resolve/{rev}/{name}?download=true',path,meta,context)
        print('  검증 완료',flush=True)

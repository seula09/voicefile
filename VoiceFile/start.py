"""Launch on the Windows user's loopback interface only."""
import argparse, os, socket, threading, time, webbrowser
from pathlib import Path
ROOT=Path(__file__).resolve().parent
os.chdir(ROOT)
os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',
                  DO_NOT_TRACK='1',TOKENIZERS_PARALLELISM='false')
HOST='127.0.0.1'

def serve(sock,auto_open=True):
    import uvicorn
    from server import app
    port=sock.getsockname()[1]
    url=f'http://{HOST}:{port}/'
    service=uvicorn.Server(uvicorn.Config(app,host=HOST,port=port,access_log=False,
                           proxy_headers=False,log_level='warning'))
    def ready():
        while not service.started:
            if service.should_exit:
                return
            time.sleep(.1)
        print('\n[5/5] VOICE FILE 실행 중 · 종료하려면 이 창에서 Ctrl+C를 누르세요.',flush=True)
        print('브라우저가 열리지 않으면 아래 주소 전체를 Chrome에 붙여 넣으세요. 이 주소는 공유하지 마세요.\n'+url,flush=True)
        if auto_open:
            try:
                webbrowser.open(url,new=2)
            except Exception:
                print('브라우저에서 위 주소를 열어 주세요.',flush=True)
    threading.Thread(target=ready,daemon=True).start()
    service.run(sockets=[sock])

def main():
    args=argparse.ArgumentParser()
    args.add_argument('--port',type=int,default=8765)
    args.add_argument('--no-browser',action='store_true')
    args.add_argument('--check-only',action='store_true')
    args.add_argument('--download-only',action='store_true')
    opt=args.parse_args()
    from models import require_gpu,Engine,MODELS
    from store_models import fetch_missing
    if opt.download_only:
        fetch_missing()
        return
    with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as sock:
        if hasattr(socket,'SO_EXCLUSIVEADDRUSE'):
            sock.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        try:
            sock.bind((HOST,opt.port))
        except OSError as e:
            raise SystemExit(f'{opt.port} 포트를 사용할 수 없습니다. 기존 실행 창을 닫거나 Start-Windows.cmd --port 8766 으로 실행하세요.') from e
        print('[3/5] GPU 연산 확인 및 모델 다운로드',flush=True)
        print('  GPU',require_gpu(),'\n  모델 폴더',MODELS,flush=True)
        fetch_missing()
        print('[4/5] 세 모델을 불러와 테스트 음성으로 CUDA 연산을 확인합니다.',flush=True)
        from selftest import check
        import portal
        engine=Engine()
        portal.diagnostic=check(engine)
        portal.engine=engine
        if not opt.check_only:
            serve(sock,not opt.no_browser)

if __name__=='__main__':
    try:
        main()
    except KeyboardInterrupt:
        pass
    except Exception as e:
        import traceback
        traceback.print_exc()
        print('\n실행 중단',str(e)[:350])
        print('실행 오류별 해결 방법은 README.md에 있습니다. 원인을 해결한 뒤 같은 파일을 다시 실행하세요.')
        raise SystemExit(1)

"""One-click Windows installation. No global Python packages are changed."""
import hashlib, os, shutil, struct, subprocess, sys, venv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
os.environ.update(PYTHONUTF8='1', PYTHONNOUSERSITE='1', PIP_DISABLE_PIP_VERSION_CHECK='1',
                  HF_HUB_DISABLE_TELEMETRY='1', DO_NOT_TRACK='1')
os.environ.pop("PYTHONPATH", None)
wheel = os.getenv('VOICEFILE_CUDA', 'cu128')
if wheel not in ('cu126', 'cu128', 'cu129'):
    raise SystemExit('VOICEFILE_CUDA 값이 올바르지 않습니다.')
if not (3,10) <= sys.version_info[:2] <= (3,12) or struct.calcsize('P') != 8:
    raise SystemExit('64비트 Python 3.11을 설치한 뒤 Start-Windows.cmd를 실행하세요.')
env = ROOT / '.venv'
if os.name == 'nt' and not (env/'Scripts/python.exe').is_file():
    env = Path(os.environ['LOCALAPPDATA'])/'VoiceFile'/('py%d%d-' % sys.version_info[:2] + wheel)
python = env / ('Scripts/python.exe' if os.name=='nt' else 'bin/python')

def run(*args, capture=False):
    result = subprocess.run([str(python), *args], check=True,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode('utf8').strip()

def install():
    print('[1/5] NVIDIA GPU와 Python 환경 확인', flush=True)
    if shutil.which('nvidia-smi'):
        subprocess.run(['nvidia-smi','--query-gpu=name,memory.total,driver_version','--format=csv'])
    print('실행 환경', env, flush=True)
    if not python.exists():
        venv.EnvBuilder(with_pip=True).create(env)
    stamp=env/'voicefile-install.txt'
    sig=hashlib.sha256((ROOT/'requirements.txt').read_bytes()+('torch-2.8.0+'+wheel).encode()).hexdigest()
    if '--repair' in sys.argv:
        sys.argv.remove('--repair')
        stamp.unlink(missing_ok=True)
    if stamp.is_file() and stamp.read_text().strip()==sig:
        print('[2/5] 설치한 패키지 재사용', flush=True)
        return
    print('[2/5] CUDA용 PyTorch 및 음성 처리 패키지 설치', flush=True)
    pip = ['-m','pip','install','--timeout','120','--retries','5']
    ca = os.getenv('VOICEFILE_CA')
    if ca:
        if not Path(ca).is_file():
            raise SystemExit('VOICEFILE_CA 인증서 파일을 찾을 수 없습니다.')
        pip.extend(['--cert',ca])
    v=tuple(map(int,run('-c','import pip;print(pip.__version__)',capture=True).split('.')[:2]))
    if v < (25,2):
        opt = ['--use-feature=truststore'] if (22,2) <= v < (24,2) else []
        run(*pip,*opt,'--upgrade','pip>=25.2')
    run(*pip,'--no-cache-dir','--resume-retries','6','torch==2.8.0+'+wheel,
        '--extra-index-url','https://download.pytorch.org/whl/'+wheel)
    run(*pip,'--no-cache-dir','-r','requirements.txt')
    run('-m','pip','check')
    run('-c','import torch,transformers,fastapi,numpy; assert torch.version.cuda')
    stamp.write_text(sig)

def main():
    install()
    if '--install-only' in sys.argv:
        return 0
    return subprocess.call([str(python),'-u','start.py',*sys.argv[1:]])

if __name__=='__main__':
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit(0)
    except (subprocess.CalledProcessError,OSError) as exc:
        print('설치 또는 실행 중 중단됐습니다.', exc)
        print('인증서 오류가 뜨면 Windows의 신뢰된 인증서와 네트워크를 확인하세요. README.md 참고.')
        raise SystemExit(1)

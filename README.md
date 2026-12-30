# VOICE FILE

**용의자에게 직접 질문하고, 목소리로 들은 진술을 증거와 대조하는 한국어 수사 웹 게임**

플레이어는 윤슬아 형사가 되어 세 사건을 수사합니다. 사건마다 용의자 세 명을 심문하고, 새로 찾은 기록을 제시해 앞뒤가 맞지 않는 진술을 확인합니다. 음성 인식과 질문 분류, 음성 합성은 Windows PC의 NVIDIA GPU에서 처리하도록 설계했습니다.

[Windows 실행](#windows-실행) · [AI 모델](#ai-모델) · [로컬 서빙](#로컬-서빙) · [GPU 실행](#gpu-실행) · [오류 해결](#오류-해결) · [발표 대본](#발표-대본)

![첫 사건의 배경인 한빛 인공지능 연구소](VoiceFile/src/assets/scene-0.webp)

## Windows 실행

1. [프로젝트 ZIP 다운로드](https://github.com/seula09/voicefile/archive/refs/heads/main.zip) 후 **모두 압축 풀기**를 선택합니다.
2. 압축을 푼 폴더에서 [Start-Windows.cmd](Start-Windows.cmd)를 더블 클릭합니다. 첫 실행에는 인터넷 연결이 필요합니다.
3. GPU 검사가 끝나면 자동으로 열린 브라우저에서 사건을 선택합니다. 실행 창은 게임을 마칠 때까지 열어 둡니다.

PowerShell에서는 실행 파일이 있는 폴더에서 아래 한 줄을 입력합니다.

```powershell
.\Start-Windows.cmd
```

[설치 및 문제 해결 가이드](docs/WINDOWS.md)에서 마이크 권한, 다운로드 재개, GPU 메모리 부족 문제를 확인할 수 있습니다. [game.html](VoiceFile/game.html)을 직접 열면 키보드와 저장된 음성으로 진행할 수 있습니다. 실시간 음성 인식과 합성은 실행 파일을 이용하세요.

## 첫 사건의 심문 예시

> **윤슬아 형사**　몇 시에 퇴근하셨어요?
>
> **조은진**　아홉 시 반쯤이요. 정문에 사원증 찍고 나왔어요.

야간 출입 기록을 열면 조은진의 사원증으로 **21시 30분에 나갔다가 22시 12분에 다시 들어온 기록**이 보입니다. 이제 형사는 “왜 다시 들어왔어요?”라고 물을 수 있습니다.

| 사건 | 용의자 |
| --- | --- |
| 연구소의 마지막 음성 | 조은진, 정은유, 김서연 |
| 커튼콜 뒤의 살인 | 유채민, 정은유, 조은진 |
| 막차의 빈 좌석 | 김서연, 유채민, 정은유 |

## AI 모델

| 기능 | 사용 모델 | 입력과 출력 |
| --- | --- | --- |
| 음성 인식(STT) | [Whisper Small](https://huggingface.co/openai/whisper-small) | 16kHz 음성을 한국어 질문으로 변환합니다. |
| 질문 의도 분류 | [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) | 질문이 퇴근 시각, 알리바이, 인물 관계 등 어느 주제에 해당하는지 분류합니다. |
| 음성 합성(TTS) | [Qwen3-TTS 12Hz 0.6B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice) | 답변 문장과 화자 이름을 받아 인물별 WAV 음성을 만듭니다. |

### 누가 답변을 정할까?

Qwen3는 현재 용의자와 수사 단계에 맞는 주제 중에서 질문의 의도를 분류합니다. 게임은 질문의 키워드와 확보한 증거, 앞선 진술을 함께 확인해 대사를 고릅니다. 핵심 진술과 증거 공개 조건을 시나리오에 정의해, 아직 확보하지 못한 증거를 용의자가 먼저 언급하거나 앞선 대화와 모순되는 자백을 하는 일을 줄였습니다.

인사나 안부처럼 사건의 결론에 영향을 주지 않는 대화는 Qwen3가 허용된 표현을 조합해 답합니다.

### 인물별 목소리

같은 인물은 사건이 바뀌어도 같은 화자로 답합니다. 게임의 **목소리 듣기**에서 네 사람이 같은 문장을 읽는 소리를 비교할 수 있습니다.

| 조은진 | 정은유 | 김서연 | 유채민 |
| --- | --- | --- | --- |
| `Sohee` | `Serena` | `Vivian` | `Ono_Anna` |

## 로컬 서빙

모델 서빙은 웹페이지의 요청을 받아 모델을 실행하고 결과를 돌려주는 과정입니다. Uvicorn이 같은 PC의 `127.0.0.1:8765`에서 서버를 실행하고, FastAPI가 요청 경로에 따라 Python 함수를 호출합니다. 모델을 설치한 뒤에는 외부 AI 서비스로 음성을 보낼 필요가 없고 별도의 유료 API 키도 필요하지 않습니다.

```mermaid
sequenceDiagram
    actor D as 윤슬아 형사
    participant B as 브라우저
    participant S as FastAPI
    participant G as 로컬 GPU
    D->>B: 몇 시에 퇴근하셨어요?
    B->>S: POST /gpu/stt
    S->>G: Whisper로 한국어 음성 인식
    G-->>S: 인식한 질문
    S-->>B: 질문 텍스트
    B->>S: POST /gpu/intent
    S->>G: Qwen3로 질문 주제 분류
    G-->>S: 퇴근 시각
    S-->>B: 질문 주제
    B->>S: POST /api/turn
    S-->>B: 진술과 새로 공개할 증거
    B->>S: POST /gpu/tts
    S->>G: Qwen3-TTS에 대사와 화자 전달
    G-->>S: 합성한 음성
    S-->>B: WAV 응답
    B-->>D: 조은진의 답변 재생
```

**음성 질문** 버튼을 누르고 질문을 마치면 브라우저는 약 1초간의 침묵을 감지해 녹음을 끝냅니다. 인식한 문장 끝에 물음표를 하나 붙여 자동 전송합니다. 마이크는 다음 질문에서 버튼을 다시 누를 때만 켜집니다.

서버는 사용자의 원본 녹음을 파일로 저장하지 않습니다. 브라우저는 대화 기록과 수사 진행 상황을 로컬 저장소에 보관합니다.

## GPU 실행

대상 환경은 **Windows, NVIDIA RTX A4000 16GB, Python 3.11**입니다. PyTorch가 CUDA를 통해 세 모델의 추론을 실행합니다.

- 첫 실행 때 약 5GB의 모델 파일을 내려받습니다. 이후에는 파일 크기와 SHA-256 해시를 검사해 정상 파일을 재사용합니다.
- 시작 시 여유 GPU 메모리가 8GiB 미만이면 Whisper와 Qwen3를 시스템 메모리에 두고 사용할 때만 GPU로 옮깁니다. 음성 합성 모델은 GPU에 유지합니다.
- 한 번에 하나의 모델만 추론하도록 잠금을 사용합니다. 지원 장치에서는 BF16, 그 외에는 FP16으로 연산합니다.

### 실행 여부 확인

Windows 실행 패키지에서 `Start-Windows.cmd`를 열면 프로그램이 테스트 문장을 합성하고 다시 받아쓴 뒤 질문 의도를 분류합니다. 세 모델이 모두 `cuda:0`에서 연산을 마쳤을 때만 **GPU 검사 통과 3/3**을 표시합니다. 게임의 **GPU 정보**에서는 시작 검사를 제외한 모델별 호출 횟수와 최근 처리 시간을 확인할 수 있습니다.

개발 환경에서는 CPU로 한국어 음성 합성, 음성 인식, 알리바이 질문 분류를 연동해 확인했습니다. 실제 RTX A4000에서의 실행 여부는 해당 PC의 시작 검사 결과로 확인합니다.

## 오류 해결

음성 버튼을 눌러도 소리가 나오지 않아 요청을 추적한 결과, 이전 실행에서 발급한 접속 키로 음성 합성을 요청하면 서버가 `403 Forbidden`을 반환하는 현상을 재현했습니다.

1. 브라우저가 같은 출처의 `/local/session`에서 현재 접속 키를 받습니다.
2. 요청이 403으로 거절되면 키를 갱신하고 같은 요청을 한 번만 다시 보냅니다.
3. 실시간 합성에 실패하면 **인물과 대사가 모두 일치할 때만** 미리 합성한 음성을 재생합니다. 화면에는 실시간 합성과 구분해 **저장 음성**이라고 표시합니다.

테스트에서 이전 키로 요청했을 때 403을 확인했고, 새 키로 요청하자 서버가 `200 OK`와 함께 약 4.3초 길이의 WAV 음성을 반환했습니다.

## 주요 소스 파일

| 구현 영역 | 소스 |
| --- | --- |
| 실행과 모델 설치 | [bootstrap.py](VoiceFile/bootstrap.py), [start.py](VoiceFile/start.py), [store_models.py](VoiceFile/store_models.py) |
| GPU 추론과 시작 검사 | [models.py](VoiceFile/models.py), [selftest.py](VoiceFile/selftest.py) |
| 로컬 서버와 세션 관리 | [server.py](VoiceFile/server.py), [portal.py](VoiceFile/portal.py) |
| 음성 녹음과 재생 | [audio.js](VoiceFile/src/audio.js), [voices.js](VoiceFile/src/voices.js), [cast.json](VoiceFile/src/cast.json) |
| 질문 분석과 사건 진행 | [rules.js](VoiceFile/src/rules.js), [dialogue.py](VoiceFile/dialogue.py), [첫 사건 데이터](VoiceFile/src/case1.json) |

Qwen3-TTS 추론 코드의 [Apache 2.0 라이선스](VoiceFile/qwen_tts/LICENSE)를 포함했습니다. 모델 가중치는 저장소에 포함하지 않으며 각 모델의 사용 조건은 위 모델 링크에서 확인할 수 있습니다.


</details>

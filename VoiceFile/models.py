"""All three networks run in the same local process. No hosted inference."""
import io, os, re, time, threading, wave
from pathlib import Path
from contextlib import contextmanager
import numpy as np
ROOT=Path(__file__).resolve().parent
MODELS=Path(os.environ.get("VOICEFILE_MODELS",ROOT/"models")).resolve()
# Locate only the previous edition's data directories. Never import code from them.
if os.name=='nt' and not os.environ.get('VOICEFILE_MODELS') and not MODELS.exists():
    for base in dict.fromkeys([ROOT.parent.parent,Path.home()/'Downloads']):
        for old in (base/'VoiceFile-Local-Windows'/'VoiceFile', base/'VoiceFile-Local-Windows'/'VoiceFile-Local-Windows'/'VoiceFile'):
            folder=old/'models'
            if folder.is_dir() and not folder.is_symlink() and all((folder/sub/'model.safetensors').is_file() for sub in ('stt','tts','llm','tts/speech_tokenizer')):
                MODELS=folder.resolve()
                print('기존 모델 확인',MODELS,flush=True)
                break
        if MODELS.exists():break
REPOS={
 "stt":("openai/whisper-small","973afd24965f72e36ca33b3055d56a652f456b4d"),
 "llm":("Qwen/Qwen3-0.6B","c1899de289a04d12100db370d81485cdf75e47ca"),
 "tts":("Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice","85e237c12c027371202489a0ec509ded67b5e4b5")
}
os.environ.update(DO_NOT_TRACK="1",HF_HUB_DISABLE_TELEMETRY="1",TOKENIZERS_PARALLELISM="false")
def require_gpu():
    import torch
    if not torch.cuda.is_available() or torch.version.cuda is None:
        raise RuntimeError("CUDA를 사용할 수 없습니다. NVIDIA 드라이버와 CUDA용 PyTorch를 확인하세요. CPU로 전환하지 않습니다.")
    torch.ones(2,device="cuda:0").sum().item()
    return torch.cuda.get_device_name(0)

def spoken(text):
    for k,v in [('USB','유에스비'),('CCTV','씨씨티비'),('B-04','비 공 사'),('K-07','케이 공 칠'),('3억','삼억'),('12A','십이 에이'),('QR','큐알'),('…','.'),('“',''),('”','')]:
        text=text.replace(k,v)
    return text

def wav_bytes(samples,rate):
    y=np.asarray(samples,dtype=np.float32).flatten()
    if len(y)<rate//8 or not np.isfinite(y).all() or np.max(np.abs(y))<1e-5:
        raise ValueError("음성 합성 출력 오류")
    y-=np.mean(y)
    y*=min(.085/max(.0001,np.std(y)),.90/np.max(np.abs(y)))
    idx=np.flatnonzero(np.abs(y)>.009)
    if idx.size:y=y[max(0,idx[0]-rate//12):idx[-1]+rate//6]
    buf=io.BytesIO()
    with wave.open(buf,'wb') as out:
        out.setparams((1,2,rate,0,"NONE","none"))
        out.writeframes((y*32767).astype("<i2").tobytes())
    return buf.getvalue()

class Engine:
    def __init__(self):
        self.name=require_gpu()
        self.device="cuda:0"
        import torch
        self.dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        self.swap=torch.cuda.mem_get_info(0)[0]<8*1024**3 or os.getenv("VOICEFILE_SWAP")=="1"
        self._load()
    def _load(self):
        os.environ.update(HF_HUB_OFFLINE="1",TRANSFORMERS_OFFLINE="1")
        import torch
        from transformers import AutoModelForCausalLM,AutoTokenizer,WhisperForConditionalGeneration,WhisperProcessor
        from qwen_tts import Qwen3TTSModel
        self.lock=threading.Lock()
        self.stats={k:{"calls":0,"ms":0,"device":None} for k in REPOS}
        self.active=None
        opts=dict(dtype=self.dtype,local_files_only=True,attn_implementation="sdpa")
        target="cpu" if self.swap else self.device
        print("Whisper 로딩",flush=True)
        self.processor=WhisperProcessor.from_pretrained(str(MODELS/"stt"),local_files_only=True)
        self.stt=WhisperForConditionalGeneration.from_pretrained(str(MODELS/"stt"),**opts).eval().to(target)
        print("Qwen3 로딩",flush=True)
        self.tokenizer=AutoTokenizer.from_pretrained(str(MODELS/"llm"),local_files_only=True)
        self.llm=AutoModelForCausalLM.from_pretrained(str(MODELS/"llm"),**opts).eval().to(target)
        print("Qwen3-TTS 로딩",flush=True)
        self.tts=Qwen3TTSModel.from_pretrained(str(MODELS/"tts"),device_map=self.device,**opts)
        self.tts.model.eval()
        codec=self.tts.model.speech_tokenizer
        codec.model.eval().to(self.device)
        codec.device=self.tts.device=torch.device(self.device)
        self.networks={"stt":self.stt,"llm":self.llm,"tts":self.tts.model}
        self.check_device(codec.model)
        self.check_device(self.tts.model)
    def check_device(self,model):
        if any(str(p.device)!=self.device for p in model.parameters()):
            raise RuntimeError("모델 장치가 일치하지 않습니다.")
    @contextmanager
    def inference(self,key):
        import torch
        with self.lock,torch.inference_mode():
            net=self.networks[key]
            self.active=key
            start=time.monotonic()
            try:
                if self.swap and key!="tts":net.to(self.device)
                self.check_device(net)
                yield
                if self.device.startswith("cuda"):torch.cuda.synchronize(0)
                elapsed=round((time.monotonic()-start)*1000)
                self.stats[key]=dict(calls=self.stats[key]['calls']+1,ms=elapsed,device=self.device)
                print(f"[{self.device}] {key.upper()} {elapsed} ms",flush=True)
            finally:
                self.active=None
                if self.swap and key!="tts":
                    net.to("cpu")
                    torch.cuda.empty_cache()
    def status(self):
        import torch
        return dict(name=self.name,device=self.device,swap=self.swap,active=self.active,
                    allocated=round(torch.cuda.memory_allocated(0)/1048576) if self.device.startswith("cuda") else 0,
                    stats=self.stats.copy())
    def transcribe(self,pcm,rate):
        from scipy.signal import resample_poly
        from math import gcd
        wave_in=np.frombuffer(pcm,dtype="<i2").astype(np.float32)/32768
        if not wave_in.size or np.max(np.abs(wave_in))<.004:return ""
        div=gcd(16000,rate)
        audio=resample_poly(wave_in,16000//div,rate//div)
        with self.inference("stt"):
            f=self.processor(audio,sampling_rate=16000,return_tensors="pt",return_attention_mask=True)
            ids=self.stt.generate(f.input_features.to(self.device,self.dtype),
                attention_mask=f.attention_mask.to(self.device),language="ko",task="transcribe",
                do_sample=False,max_new_tokens=120)
            return self.processor.batch_decode(ids,skip_special_tokens=True)[0].strip()
    def choose(self,question,previous,labels):
        # Qwen generates a short Korean intent label. Only eligible game branches are accepted.
        topics={'other':'기타','name':'자기소개','alibi':'행적','relation':'관계','hello':'인사','thanks':'감사',
                'entry':'퇴근','usb':'재방문','voice':'음성','saw':'목격','cam':'카메라','order':'점검지시',
                'key':'열쇠','mailShown':'메일','keyShown':'서명','contract':'계약','cue':'암전',
                'request':'변경요청','memo':'분장실','gate':'출입','ledger':'장부','end':'동기','ticket':'검표',
                'broadcast':'방송','witness':'좌석','file':'녹음','truth':'실종'}
        allowed={topics[k.split(':')[-1]]:k for k in labels}
        pairs=["이름 알려줘 => 자기소개","그날 밤 어디 있었어? => 행적","둘이 아는 사이인가요? => 관계",
               "안녕하세요 => 인사","고맙습니다 => 감사","너 범인이지? => 기타"]
        pairs.extend(f"{example} => {topics[key[5:]]}" for key,example in labels.items() if key.startswith('step:'))
        clean=re.sub(r'[<>\r\n=]',' ',question)
        prompt="질문의 주제 분류. 주제 목록: "+", ".join(allowed)+"\n"+"\n".join(pairs)+"\n"+clean+" =>"
        with self.inference("llm"):
            batch=self.tokenizer(prompt,return_tensors="pt",add_special_tokens=False).to(self.device)
            result=self.llm.generate(**batch,do_sample=False,max_new_tokens=7,
                         eos_token_id=[self.tokenizer.eos_token_id,self.tokenizer.encode("\n",add_special_tokens=False)[0]],
                         pad_token_id=self.tokenizer.pad_token_id)
            raw=self.tokenizer.decode(result[0,batch.input_ids.shape[-1]:],skip_special_tokens=True).strip()
            return allowed.get(raw.split('\n')[0].strip(),'other')
    def synthesize(self,text,speaker):
        with self.inference("tts"):
            waves,rate=self.tts.generate_custom_voice(text=spoken(text),language="Korean",speaker=speaker,
                non_streaming_mode=True,max_new_tokens=min(480,60+len(text)*5),
                temperature=.72,subtalker_temperature=.85)
            return wav_bytes(waves[0],rate)

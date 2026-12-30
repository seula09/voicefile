const micHint='질문할 때마다 ‘음성 질문’을 누르세요. 말이 끝나면 자동 전송돼요.'
let stage=micHint
function status(text){stage=text;$('stage').textContent=playingLine||text}
$('ai').onclick=audioHelp
function audioIcon(){
 const desc=s.audio?'음성 출력 끄기':'음성 출력 켜기';$('sound').innerHTML=icon(s.audio?'speaker':'mute');$('sound').title=desc;$('sound').setAttribute('aria-label',desc)
}
const fileMode=location.protocol==='file:'
let accessKey=location.hash?.slice(1)||'',refreshing=null
if(location.hash)history.replaceState(null,'',location.pathname+location.search)
try{if(!accessKey)accessKey=sessionStorage.getItem('voice-key')||''}catch{}
async function renewSession(){
 if(refreshing)return refreshing
 refreshing=(async()=>{
  const r=await fetch('/local/session',{method:'POST',mode:'same-origin',cache:'no-store',headers:{'X-Voicefile-Open':'1'}})
  if(!r.ok)throw Error('접속 인증 실패 · 새 실행 창의 주소로 열어 주세요.')
  const {key}=await r.json()
  if(!key)throw Error('접속 키가 없습니다.')
  accessKey=key
  try{sessionStorage.setItem('voice-key',key)}catch{}
 })()
 try{await refreshing}finally{refreshing=null}
}
async function api(url,body,signal,asBytes=false){
 if(fileMode)throw Error('GPU는 Start-Windows.cmd로 실행하세요.')
 if(!accessKey)await renewSession()
 const headers={'X-Voicefile':accessKey}
 const opts={headers,signal,mode:'same-origin',cache:'no-store'}
 if(body!==undefined){
  opts.method='POST'
  if(body instanceof Int16Array){opts.body=body;headers['Content-Type']='application/octet-stream'}
  else{opts.body=JSON.stringify(body);headers['Content-Type']='application/json'}
 }
 let r=await fetch(url,opts)
 if(r.status===403){
  await renewSession()
  headers['X-Voicefile']=accessKey
  r=await fetch(url,opts)
 }
 if(!r.ok){
  if(r.status===403)throw Error('403 접속 인증 오류 · 새 실행 창의 주소로 접속하세요.')
  let message='로컬 요청 오류 '+r.status
  try{const detail=(await r.json()).detail;if(typeof detail==='string')message=detail.slice(0,65)}catch{}
  throw Error(message)
 }
 return asBytes?r.arrayBuffer():r.json()
}
let listening=null
function asQuestion(raw){
 const trimEnd=t=>t.replace(/[\s.?!…。！？,，、~～]+$/u,'')
 const body=trimEnd(trimEnd(raw.trim()).slice(0,239))
 return /[\p{L}\p{N}]/u.test(body)?body+'?':''
}
function cancelMic(){listening?.cancel()}
async function listen(dictating=false){
 if(!c||busy)return
 if(fileMode)return toast('음성 질문은 Start-Windows.cmd로 실행한 창에서 사용할 수 있어요.')
 if(listening){if(listening.dictating)listening.stop();else cancelMic();return}
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)return toast('마이크를 쓰려면 실행 창의 127.0.0.1 주소로 열어 주세요.')
 const record=s,who=s.i
 const live=()=>s===record&&who===record.i&&!document.hidden&&
   (dictating?$('dialog').open:!s.result&&!$('dialog').open&&!$('room').hidden)
 if(!live())return
 silence();if(s.audio)warmVoice()
 const field=$(dictating?'reason':'question'),prior=field.value
 const btn=$(dictating?'dictate':'mic'),label=btn.innerHTML
 const chunks=[],controller=new AbortController()
 let stream,ac,node,source,timeout,stopping=false,total=0,voiced=0,quiet=0,rate
 const token=listening={dictating,stop,cancel}
 function release(){
  clearTimeout(timeout)
  stream?.getTracks().forEach(t=>t.stop())
  if(node){node.port.onmessage=null;node.disconnect()}
  source?.disconnect()
  if(ac&&ac.state!=='closed')ac.close().catch(()=>{})
  stream=node=source=ac=null
 }
 function cancel(){
  if(listening!==token)return
  listening=null;controller.abort();release()
  btn.innerHTML=label;btn.classList.remove('recording');btn.setAttribute('aria-pressed','false')
  status(micHint)
 }
 function fail(text){if(listening===token){cancel();toast(text)}}
 async function stop(){
  if(stopping||listening!==token)return
  stopping=true;release()
  if(voiced<.13)return fail('목소리가 들리지 않았어요. 다시 눌러 주세요.')
  status('Whisper · 음성 인식 중')
  if(dictating)btn.textContent='음성 인식 중'
  const pcm=new Int16Array(total)
  let at=0
  for(const chunk of chunks)for(const v of chunk)pcm[at++]=Math.round(Math.min(1,Math.max(-1,v))*32767)
  try{
   const {text}=await api('gpu/stt?rate='+rate,pcm,controller.signal)
   if(listening!==token)return
   cancel()
   if(!live())return
   const q=dictating?text.trim():asQuestion(text)
   if(!q)return toast('인식한 내용이 없어요. 다시 시도해 주세요.')
   if(dictating){
    field.value=(prior+' '+q).trim().slice(0,600)
    field.dispatchEvent(new Event('input'));field.focus()
   }else{field.value=q;ask(q)}
  }catch{fail('Whisper 연결을 확인해 주세요.')}
 }
 btn.innerHTML=icon('stop')+(dictating?'입력 완료':'인식 취소')
 btn.classList.add('recording');btn.setAttribute('aria-pressed','true')
 status('마이크를 준비하고 있어요.')
 try{
  ac=new AudioContext()
  await ac.resume()
  if(listening!==token)return
  const input=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
  if(listening!==token){input.getTracks().forEach(t=>t.stop());return}
  stream=input
  await ac.audioWorklet.addModule('record.js')
  if(listening!==token)return
  rate=ac.sampleRate
  source=ac.createMediaStreamSource(stream)
  node=new AudioWorkletNode(ac,'voicefile-recorder')
  node.port.onmessage=({data})=>{
   if(listening!==token||stopping)return
   chunks.push(data);total+=data.length
   const span=data.length/rate
   let sum=0
   for(const v of data)sum+=v*v
   if(Math.sqrt(sum/data.length)>.011){voiced+=span;quiet=0}else quiet+=span
   if((voiced>.13&&quiet>(dictating?1.65:.94))||total>=rate*28)stop()
  }
  source.connect(node);node.connect(ac.destination)
  status('듣는 중 · 질문을 마치면 자동 전송해요.')
  timeout=setTimeout(stop,29000)
 }catch{fail('마이크 권한과 Chrome 접속 주소를 확인하세요.')}
}
$('mic').onclick=()=>listen()
addEventListener('visibilitychange',()=>{if(document.hidden)cancelMic()})
addEventListener('pagehide',()=>{cancelMic();silence()})
async function audioHelp(){
 if(fileMode){
  openBox('저장된 음성 재생','<p>지금은 HTML 파일을 직접 열어 저장된 인물별 음성을 사용합니다. 음성 인식과 GPU 합성은 Start-Windows.cmd로 실행하세요.</p>'+button('voiceTest','인물별 목소리 듣기')+button('done','확인'))
  $('voiceTest').onclick=compareVoices;$('done').onclick=close;return
 }
 openBox('GPU 정보 · 음성 대화','<div class="well" id="machine">이 PC의 GPU 확인 중</div><p>질문마다 음성 질문을 누르세요. 말이 끝나면 물음표를 붙여 전송하고 마이크가 꺼져요.</p><p>Whisper가 음성을 글로 바꾸고 Qwen3가 질문을 해석해요. 인사와 안부는 정해진 표현 범위에서 생성하고, 사건 진술은 수사 기록에 맞춰 답해요. Qwen3-TTS가 인물별 목소리를 만들어요.</p><small>녹음과 질문은 이 PC에서 처리해요. 원본 녹음은 파일로 저장하지 않아요. 수사 기록은 이 브라우저에 남아요.</small>'+button('voiceTest','인물별 목소리 듣기')+button('done','확인'))
 $('voiceTest').onclick=compareVoices;$('done').onclick=close
 const target=$('machine')
 try{
  const {runtime:r,models,checked}=await api('gpu/status')
  target.innerHTML='<p>'+esc(lastAudio)+'</p><h3>'+esc(r.name)+' · '+esc(r.device)+'</h3><small>'+(checked?'GPU 검사 통과 3/3 · ':'')+'PyTorch 할당 메모리 '+r.allocated+' MiB<br>아래 횟수는 시작 검사를 제외한 실제 사용량이에요.</small>'+Object.entries(r.stats).map(([k,v])=>'<p>'+esc(models[k])+'<br><small>'+(v.calls?esc(v.device)+' · '+v.calls+'회 · 최근 '+v.ms+' ms':'아직 실행 전')+'</small></p>').join('')
 }catch{target.textContent='실행 창의 주소 전체로 다시 접속해 주세요.'}
}

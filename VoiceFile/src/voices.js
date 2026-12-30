// Live TTS first. Never substitute a different actor or line.
function speakerIndex(slot){
 const p=c?.people?.[slot]
 if(!p||cast[p.face]?.name!==p.name)throw Error('Unknown character')
 return p.face
}
const sample=cast[0].sample
let ctxOut,playingLine='',previewIndex=-1,seriesTimer
let synthesis=null
function syncAudio(){
 status(stage)
 if(!$('voiceState'))return
 $('voiceState').textContent=playingLine||'이름을 누르거나 네 명을 차례로 들어 보세요.'
 $('voiceStop').disabled=previewIndex<0
 for(const b of document.querySelectorAll('[data-sample]')){
  const selected=Number(b.dataset.sample)===previewIndex
  b.setAttribute('aria-pressed',String(selected))
  b.classList.toggle('picked',selected)
 }
}
function announce(msg='',n=-1){playingLine=msg;previewIndex=n;syncAudio()}
function warmVoice(){
 try{
  if(!ctxOut||ctxOut.state==='closed')ctxOut=new AudioContext()
  if(ctxOut.state!=='running')ctxOut.resume().catch(()=>{})
 }catch{}
}
function silence(){
 speechId++
 synthesis?.abort();synthesis=null
 clearTimeout(seriesTimer)
 if(voice){voice.onended=null;try{voice.stop();voice.disconnect()}catch{}voice=null}
 document.body.classList.remove('talking')
 if(playingLine||previewIndex!==-1)announce()
}
let lastAudio='아직 재생한 음성이 없습니다.'
function audioReason(error){
 if(error.name==='EncodingError')return '음성 파일을 읽지 못했어요.'
 if(error.name==='NotAllowedError')return '브라우저의 소리 재생 권한을 허용하세요.'
 if(error.name==='TypeError')return '실행 창이 켜져 있는지 확인하세요.'
 return error.message||'소리 재생 설정을 확인하세요.'
}
async function getClip(n,text){
 const req=synthesis=new AbortController()
 let issue=''
 try{
  if(!fileMode){
   try{
    const wav=await api('gpu/tts',{speaker:n,text},req.signal,true)
    const buffer=await ctxOut.decodeAudioData(wav)
    return {buffer,kind:'GPU 합성'}
   }catch(err){
    if(req.signal.aborted)throw err
    issue=audioReason(err)
    console.warn('VOICE FILE /gpu/tts',issue)
   }
  }
  const audio=clips[n]?.[text]
  if(typeof audio!=='string')throw Error(issue||'저장된 음성이 없어요. GPU 실행 창을 열어 주세요.')
  const raw=atob(audio),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return {buffer:await ctxOut.decodeAudioData(bytes.buffer),kind:'저장 음성',issue}
 }finally{if(synthesis===req)synthesis=null}
}
async function speak(text,n=null,force=false,preview=false,series=false){
 silence()
 if((!s.audio&&!force)||listening)return
 if(n===null)n=speakerIndex(s.i)
 const id=speechId,p=cast[n],label=preview?n:-1
 if(!text||!p)return
 const currentId=()=>id===speechId&&!listening
 function fail(message){
  if(!currentId())return
  cancelMic();silence();announce(p.name+' · '+message)
  if(!preview)toast(message)
 }
 warmVoice()
 try{
  if(!ctxOut)return fail('브라우저의 소리 재생 권한을 확인해 주세요.')
  announce(p.name+(fileMode?' · 음성 준비 중':' · GPU 음성 합성 중'),label)
  const {buffer,kind,issue}=await getClip(n,text)
  if(!currentId())return
  if(ctxOut.state!=='running')return fail('다시 듣기를 눌러 소리를 켜 주세요.')
  lastAudio=p.name+' · '+kind+(issue?' ('+issue+')':'')
  if(issue&&!preview)toast(issue+' · 같은 대사의 저장 음성을 재생해요.')
  const src=voice=ctxOut.createBufferSource()
  src.buffer=buffer;src.connect(ctxOut.destination)
  src.onended=()=>{
   src.disconnect()
   if(!currentId())return
   voice=null
   document.body.classList.remove('talking')
   if(series&&n<3){
    announce(p.name+' · 재생 완료',n)
    seriesTimer=setTimeout(()=>{if(currentId())speak(sample,n+1,true,true,true)},300)
   }else{
    announce(series?'네 명의 목소리를 모두 들었어요.':preview?p.name+' · 재생 완료':'')
   }
  }
  src.start()
  document.body.classList.add('talking')
  announce((series?(n+1)+' / 4 · ':'')+p.name+' · '+kind+' 재생 중',label)
 }catch(err){if(currentId()){lastAudio=audioReason(err);fail(lastAudio)}}
}
function compareVoices(){
 if(busy)return
 const rows=cast.slice(0,4).map((p,n)=>'<button data-sample="'+n+'" class="outline sample" aria-pressed="false"><span class="portrait" style="background-image:url('+portraits[n]+')"></span><span><strong>'+p.name+'</strong><small>'+p.voice+'</small></span>'+icon('speaker')+'</button>').join('')
 openBox('인물별 목소리','<div class="well"><h3>같은 문장으로 비교하기</h3><p>“'+sample+'”</p></div><div class="voicegrid">'+rows+'</div><p role="status" id="voiceState"></p><small id="compareHelp">'+(fileMode?'저장된 인물별 음성을 재생해요.':'Qwen3-TTS가 GPU에서 합성합니다. 연결이 끊기면 같은 대사의 저장 음성으로 표시해요.')+'</small><div class="flex">'+button('voiceSeries','네 명 연속 듣기','hot')+button('voiceStop','재생 중지')+button('voiceDone','확인')+'</div>')
 for(const b of document.querySelectorAll('[data-sample]'))b.onclick=()=>{
  const n=Number(b.dataset.sample)
  if(previewIndex===n)silence()
  else speak(sample,n,true,true)
 }
 $('voiceSeries').onclick=()=>speak(sample,0,true,true,true)
 $('voiceStop').onclick=silence
 $('voiceDone').onclick=close
 syncAudio()
}
$('compare').onclick=compareVoices
$('sound').onclick=()=>{s.audio=!s.audio;save();audioIcon();if(s.audio&&c&&!$('room').hidden&&!listening&&!busy)speak(current());else silence()}
$('repeat').onclick=()=>{if(c&&!busy){cancelMic();speak(current(),null,true)}}
audioIcon()

const one=q=>document.querySelector(q)
const all=q=>Array.from(document.querySelectorAll(q))
const on=(id,fn)=>$(id).onclick=fn
const code=i=>'CASE 0'+(i+1)
const button=(id,text,style='outline')=>'<button class="'+style+'" id="'+id+'">'+text+'</button>'
const npc=(p,i)=>'<button class="card '+(s.i===i?'selected':'')+'" data-person="'+i+'" aria-pressed="'+(s.i===i)+'">'+portrait(i)+'<span><strong>'+p.name+'</strong><small>'+p.role+'</small></span>'+(s.i===i?'<span class="status"><span class="playing">'+bars(5)+'</span>심문 중</span>':'<span class="idle">'+(s.answers[i]?icon('check'):'')+'</span>')+'</button>'
function home(){
 if(busy)return
 close();save();db.active=null;c=null;s={audio:db.audio};draft=null;save()
 $('room').hidden=true;$('shelf').hidden=false;document.body.classList.add('home')
 document.title='VOICE FILE · 사건 선택'
 $('cases').innerHTML=cases.map((v,n)=>{
  const rec=db.records[n]
  const go=rec?.result?'결과 보기 · '+rec.result.total+'점':rec?'수사 계속하기 · '+rec.items.length+'/'+v.clues.length:'사건 열기'
  return '<button class="cover" data-case="'+n+'"><img src="'+scenes[n]+'" alt=""><span class="code">'+code(n)+'</span><span class="blocktext"><span class="category">'+v.genre+' 사건<span>8~15분</span></span><strong>'+v.title+'</strong><span class="desc">'+v.blurb+'</span><span class="go">'+go+icon('arrow')+'</span></span></button>'
 }).join('')
 all('[data-case]').forEach(b=>b.onclick=()=>{const i=+b.dataset.case;if(db.records[i])enter(i);else briefing(i,true)})
 window.scrollTo(0,0)
}
function playClip(n,v=c){
 const a=v.clues[n]
 if(a.audio==null)return
 warmVoice()
 const text=v.id===2&&n===2?cast[5].full:a.text
 speak(text,a.audio,true)
}
function briefing(n,first=false){
 const v=cases[n],m=v.clues[0]
 openBox(first?'사건 브리핑':'사건 개요','<img class="banner" alt="" src="'+scenes[n]+'"><div><h3>'+code(n)+'　'+v.title+'</h3><small>'+v.place+' · '+v.time+'</small></div><p>'+v.blurb+'</p><div class="well"><h3>'+m.title+'　'+m.time+'</h3><p>'+m.text+'</p>'+(m.audio!=null?button('playIntro',icon('speaker')+' 음성 듣기'):'')+'</div><div><h3>윤슬아 형사의 목표</h3><p>'+v.goal+'</p></div><small>용의자 3명 · 증거 '+v.clues.length+'개 · 약 8~15분<br>'+(location.protocol==='file:'?'저장된 음성으로 재생합니다. GPU와 마이크는 Start-Windows.cmd로 실행하세요.':'이 PC의 GPU에서 인물별 음성을 만들어요.')+' 음성 질문에는 마이크 권한이 필요해요. 키보드만으로도 수사를 마칠 수 있어요.</small>'+button('begin',first?'용의자 만나기':'심문으로 돌아가기','hot'))
 if($('playIntro'))on('playIntro',()=>playClip(0,v))
 on('begin',()=>first?enter(n):close())
}
function enter(n,fromClick=true){
 close();c=cases[n];s=db.records[n]||fresh();s.audio=db.audio;s.started=true;db.active=n;draft=null
 document.body.classList.remove('home');$('room').hidden=false;$('shelf').hidden=true
 one('.case').textContent=code(n);one('.casetitle h1').textContent=c.title;document.title='VOICE FILE · '+c.title
 $('notice').hidden=true;$('question').value='';$('elapsed').textContent=clock(s.elapsed)
 render();save();window.scrollTo(0,0)
 if(s.result)results()
 else if(fromClick&&s.audio){warmVoice();speak(current())}
}
function render(){
 const i=s.i,p=c.people[i]
 $('scene').src=portraits[p.face];$('scene').alt=p.name+' 심문실'
 $('speaker').textContent=p.name;$('quote').textContent=current()
 $('cam').textContent='CAM 0'+(i+1);$('tension').textContent='윤슬아 형사 · 질문 '+s.history.length+'회'
 $('unread').hidden=!s.unread
 $('suspects').innerHTML=c.people.map(npc).join('')
 $('collected').innerHTML='<em>'+s.items.length+'</em> / '+c.clues.length
 $('evidence').innerHTML=c.clues.map((a,n)=>'<button data-clue="'+n+'" class="proof '+(s.items.includes(n)?'':'locked')+'">'+(s.items.includes(n)?art(a.image)+a.title:'<span class="art">'+icon('lock')+'</span>미발견')+'</button>').join('')
 $('question').placeholder=innerWidth<681?'질문을 입력하세요':'질문을 입력하거나 마이크로 말하세요'
 $('finish').querySelector('span').textContent=s.result?'결과 보기':'최종 추리'
 const steps=nextSteps(),local=steps.filter(r=>r.who===i)
 const prompts=[...new Set([...local.map(r=>r.tip),'그때 어디에 있었어요?',c.id===0?'민수 씨와 어떤 사이죠?':c.id===1?'연출가와 어떤 사이죠?':'서하나 씨와 어떤 사이죠?'])].slice(0,3)
 $('suggest').innerHTML=prompts.map(h=>'<button>'+h+'</button>').join('')
 $('hintbar').hidden=s.stuck<2||!!s.result
 if(!$('hintbar').hidden){
  const need=steps[0]
  $('hintbar').innerHTML=need?'<span>다음 질문 · '+person(need.who)+'에게 “'+need.tip+'”</span><button id="hintMove">질문 준비</button>':'증거가 모였어요. 최종 추리에서 판단을 내려 보세요.'
  if(need)on('hintMove',()=>prepare(need))
 }
}
function select(n,auto=true){
 if(busy)return
 cancelMic();silence();s.i=n;draft=null;$('question').value='';$('notice').hidden=true;render();save()
 if(auto&&!s.answers[n]&&s.audio){warmVoice();speak(current())}
}
function prepare(r){
 close();select(r.who,false);$('question').value=r.tip;$('question').focus()
}
function hint(){
 const r=nextSteps()[0]
 if(!r)return openBox('수사 힌트','<p>증거를 다 모았어요. 수사 노트에서 진술을 대조하고 최종 추리를 제출해 보세요.</p>')
 const use=s.items.includes(r.item)
 openBox('수사 힌트','<p>'+person(r.who)+'의 진술을 더 확인해 보세요.</p><div class="well">“'+r.tip+'”</div>'+button('move','질문 준비하기','hot')+(use?button('showIt',c.clues[r.item].title+' 제시하기'):''))
 on('move',()=>prepare(r))
 if(use)on('showIt',()=>{close();select(r.who,false);clue(r.item)})
}
async function ask(raw,item=-1){
 if(busy||!c)return
 if(s.result)return results()
 const question=raw.trim().slice(0,240)
 if(!question)return $('question').focus()
 draft=null
 close()
 busy=true
 if(s.audio)warmVoice()
 $('notice').hidden=true;$('speaker').textContent='윤슬아 형사';$('quote').textContent=question
 $('question').disabled=true;$('mic').disabled=true
 const info=analyze(question,item),who=s.i
 const start=Date.now()
 try{
  status(location.protocol==='file:'?'질문 확인 중':'Qwen3 · 질문 해석 중')
  if(item<0&&location.protocol!=='file:'){
   const {intent:topic,reply:chat}=await api('gpu/intent',{case_id:c.id,who,text:question,done:s.done,previous:s.answers[who]||''})
   if(topic==='chat'&&chat){
    info.q='';info.explicit='chat';info.chat=chat
   }else if(!info.explicit&&!matching(c,{who,done:s.done,item,q:info.q})){
    const step=c.steps.find(r=>'step:'+r.key===topic&&r.who===who&&readyFor(r,s.done))
    if(step)info.q=step.tip.toLowerCase().replace(/[^가-힣a-z0-9]/g,'')
    else if(['name','relation','hello','thanks'].includes(topic))info.explicit=topic
    else if(topic==='alibi')info.category='장소'
   }
  }
  const res=await callGame('turn' ,{who,done:s.done,item,q:info.q})
  const a=info.chat?{tag:'hello',reply:info.chat}:chooseReply(res,info,item)
  a.notes=a.note?[a.note]:[]
  await new Promise(r=>setTimeout(r,Math.max(0,210-(Date.now()-start))))
  const found=res.items.filter(n=>!s.items.includes(n))
  s.stuck=res.done.length>s.done.length?0:Math.min(s.stuck+1,5)
  s.done=res.done;s.items=res.items;s.answers[who]=a.reply
  if(!['hello','thanks','repeat','other'].includes(a.tag))s.trace[who]=a.tag
  s.history.push({q:question,a:a.reply,who,notes:a.notes,at:s.elapsed,category:info.category})
  if(a.note)s.unread=true
  $('question').value='';render();save()
  if(found.length)notice('새 증거　'+found.map(j=>c.clues[j].title).join(' · '))
  else if(a.note)notice(a.note)
  if(!dialog.open&&!document.hidden)speak(a.reply)
 }catch(err){cancelMic();console.error(err);render();toast('실행 창이 열려 있는지 확인하고 창에 나온 주소로 다시 접속해 주세요.')}
 finally{status(micHint);busy=false;$('question').disabled=$('mic').disabled=false}
}
function clue(n){
 if(busy)return
 if(!s.items.includes(n)){
   openBox('미발견 증거','<p>관련 인물의 진술을 확인하거나 확보한 기록을 제시하면 새 증거가 열려요.</p>'+button('getHint','수사 힌트 보기'))
   on('getHint',hint);return
 }
 const a=c.clues[n]
 openBox(a.title+' · '+a.time,art(a.image)+'<p>'+a.text+'</p>'+(a.audio!=null?button('hear',icon('speaker')+' 다시 듣기'):'')+(s.result?'':'<h3>누구에게 제시할까요?</h3><div class="flex">'+c.people.map((p,i)=>button('show'+i,p.name,i===s.i?'hot':'outline')).join('')+'</div>'))
 if($('hear'))on('hear',()=>playClip(n))
 if(!s.result)c.people.forEach((p,i)=>on('show'+i,()=>{select(i,false);ask('['+a.title+' 제시] 이 기록을 어떻게 설명하시겠어요?',n)}))
}
function notes(tab=0){
 s.unread=false;$('unread').hidden=true;save()
 const entries=[...s.history].reverse()
 const body=[
  entries.flatMap(h=>h.notes.map(t=>'<div class="log"><small>'+person(h.who)+'　'+clock(h.at)+'</small>'+esc(t)+'</div>')).join('')||'<p>새로 확인한 사실이 여기에 기록돼요.</p>',
  c.people.map((p,n)=>'<div class="log"><small>'+p.name+' · '+p.role+'</small><div class="comparison"><div><b>첫 진술</b>'+p.intro+'</div><div><b>확인한 사실</b>'+ (entries.filter(h=>h.who===n).flatMap(h=>h.notes).map(esc).join('<br>')||'아직 확인한 진술이 없어요.')+'</div></div></div>').join(''),
  entries.map(h=>'<div class="log"><small>'+clock(h.at)+' · '+h.category+'</small><strong>윤슬아 형사　'+esc(h.q)+'</strong><p>'+person(h.who)+'　'+esc(h.a)+'</p></div>').join('')||'<p>대화를 시작하면 질문과 답변이 저장돼요.</p>',
  '<textarea id="memo" rows="8" maxlength="3000" placeholder="시간, 장소, 의심스러운 진술을 적어 보세요.">'+esc(s.memo)+'</textarea><small>이 기기의 브라우저에 자동 저장돼요.</small>'
 ]
 openBox('수사 노트 · 윤슬아 형사','<div class="tabs">'+['단서','진술 대조','대화 기록','메모'].map((v,n)=>button('tab'+n,v,'ghost '+(n===tab?'picked':''))).join('')+'</div>'+body[tab])
 body.forEach((_,n)=>on('tab'+n,()=>notes(n)))
 if($('memo'))$('memo').oninput=e=>{s.memo=e.target.value;save()}
}
function reset(){
 const id=c.id
 openBox('이 사건을 다시 시작할까요?','<p>이 사건에 저장된 대화, 증거, 메모와 점수가 삭제돼요. 다른 사건의 기록은 유지됩니다.</p><div class="flex">'+button('cancel','취소')+button('yes','초기화','hot')+'</div>')
 on('cancel',close);on('yes',()=>{delete db.records[id];s.started=false;home();briefing(id,true)})
}
function help(){
 openBox('사용 방법','<div><h3>윤슬아 형사의 수사 방법</h3><p>용의자를 선택하고 직접 질문하거나 추천 질문을 눌러 보세요. 음성으로 질문할 때마다 ‘음성 질문’을 누르세요. 말이 끝나면 물음표를 붙여 자동 전송하고 마이크를 꺼요.</p></div><p>증거함에서 기록을 열고 보여 줄 사람을 고르세요. 수사 노트에서 처음 했던 말과 새로 확인한 사실을 대조할 수 있어요.</p><p>모든 증거를 찾으면 핵심 인물과 증거 1~2개, 동기와 경위를 고르세요. 목소리나 음성 입력 여부는 점수에 영향을 주지 않아요.</p><small>각 사건은 독립된 허구의 이야기입니다. 같은 인물도 사건에 따라 다른 역할을 맡아요. 수사 기록은 현재 브라우저에 저장돼요.</small>'+button('voiceInfo','음성 기능 및 데이터 안내')+(c?button('erase','이 사건 초기화'):''))
 on('voiceInfo',audioHelp)
 if(c)on('erase',reset)
}
on('toList',home);on('guide',()=>{if(!busy)hint()});on('brief',()=>briefing(c.id));on('notes',()=>notes());on('help',()=>{if(!busy)help()})
on('suspects',e=>{const b=e.target.closest('[data-person]');if(b&&+b.dataset.person!==s.i)select(+b.dataset.person)})
on('evidence',e=>{const b=e.target.closest('[data-clue]');if(b)clue(+b.dataset.clue)})
on('suggest',e=>{if(e.target.matches('button'))ask(e.target.textContent)})
$('ask').onsubmit=e=>{e.preventDefault();ask($('question').value)}
$('question').oninput=()=>{draft=null;if(listening)cancelMic()}
setInterval(()=>{if(c&&s.started&&!s.result&&!document.hidden){$('elapsed').textContent=clock(++s.elapsed);if(s.elapsed%5===0)save()}},1000)
addEventListener('pagehide',save)

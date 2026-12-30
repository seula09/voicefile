function finish(){
 if(busy)return
 if(s.result)return results()
 if(s.items.length!==c.clues.length){
  const count=c.clues.length-s.items.length
  openBox('최종 추리','<div class="well"><h3>아직 확인하지 못한 증거가 '+count+'개 있어요.</h3><p>기록을 모두 모은 다음 인물과 근거를 골라 주세요.</p></div>'+button('continue','수사 계속하기','hot')+button('tips','다음 질문 힌트'))
  on('continue',close);on('tips',hint);return
 }
 const a=s.selection||{who:-1,picks:[],motive:-1,method:-1,reason:''}
 s.selection=a
 const group=(title,key,values,cls='')=>'<div><h3>'+title+'</h3><div class="'+cls+'">'+values.map((v,i)=>'<button data-field="'+key+'" data-index="'+i+'" class="outline '+(cls?'':'choice')+'">'+v+'</button>').join('')+'</div></div>'
 openBox('최종 추리 · 윤슬아 형사',group(c.id===2?'1. 실종에 관여한 핵심 인물은?':'1. 범인은 누구인가요?','who',c.people.map((p,i)=>portrait(i)+p.name),'choose')+group('2. 근거로 삼은 증거 1~2개','picks',c.clues.map(v=>v.title),'evid')+group('3. 동기는 무엇이었나요?','motive',c.motives)+group('4. 사건은 어떻게 일어났나요?','method',c.methods)+'<div><h3>나의 설명 <small>선택 · 채점 제외</small></h3><textarea id="reason" rows="3" maxlength="600" placeholder="단서를 어떻게 연결했나요?">'+esc(a.reason)+'</textarea>'+button('dictate',icon('mic')+' 음성으로 작성')+'</div><small>제출하면 이 사건의 결말이 공개됩니다. 제출 전까지 선택을 바꿀 수 있어요.</small><div class="flex">'+button('back','심문으로')+button('submit','추리 제출','hot')+'</div>')
 const options=all('[data-field]')
 function refresh(){
  options.forEach(b=>{const {field:k,index:i}=b.dataset;const yes=k==='picks'?a.picks.includes(+i):a[k]===+i;b.classList.toggle('picked',yes);b.setAttribute('aria-pressed',yes)})
  save()
 }
 refresh()
 options.forEach(b=>b.onclick=()=>{
  const {field:k,index:i}=b.dataset
  if(k==='picks'){
   if(a.picks.includes(+i))a.picks=a.picks.filter(n=>n!==+i)
   else if(a.picks.length>=2)return toast('선택한 증거를 하나 해제한 뒤 변경해 주세요.')
   else a.picks.push(+i)
  }else a[k]=+i
  refresh()
 })
 $('reason').oninput=()=>{a.reason=$('reason').value;save()}
 on('dictate',()=>listen(true));on('back',close)
 on('submit',async()=>{
  if(listening)return toast('음성 입력을 마친 뒤 제출해 주세요.')
  if([a.who,a.motive,a.method].includes(-1)||!a.picks.length)return toast('인물과 증거, 동기와 경위를 모두 골라 주세요.')
  if(busy)return
  busy=true
  a.reason=$('reason').value.trim()
  const {who,picks,motive,method}=a
  try{
   all('#inside button').forEach(b=>b.disabled=true)
   const {points}=await callGame('score',{who,picks,method,motive,done:s.done})
   s.result={...a,points,total:points.reduce((x,y)=>x+y,0)}
   save();render();results()
  }catch{toast('제출할 수 없어요. 선택을 확인한 뒤 다시 시도해 주세요.');all('#inside button').forEach(b=>b.disabled=false)}
  finally{busy=false}
 })
}
function results(){
 const a=s.result,head=['핵심 인물','증거 연결','동기','경위'],max=[40,30,15,15]
 const wrong=(k,values)=>a[k]===c[k]?'':'<small>내 선택　'+values[a[k]]+'</small>'
 openBox('수사 결과 · '+c.title,'<div class="result">'+a.total+'<span style="font-size:1.2rem"> / 100점</span></div><div class="well">'+a.points.map((v,i)=>'<div class="stat"><span>'+head[i]+'</span><strong>'+v+' / '+max[i]+'</strong></div>').join('')+'</div><div><h3>'+(a.who===c.answer?'핵심 인물을 찾았어요':'다시 살펴볼 인물')+'</h3><div class="answername">'+portrait(c.answer)+'<strong>'+person(c.answer)+' · '+c.people[c.answer].role+'</strong></div>'+(a.who!==c.answer?'<p>지목한 '+person(a.who)+'의 진술이 달라진 이유는 아래에서 확인할 수 있어요.</p>':'')+'<p>'+c.truth+'</p></div><div class="well"><h3>동기와 경위</h3>'+wrong('motive',c.motives)+'<p>'+c.motives[c.motive]+'</p>'+wrong('method',c.methods)+'<p>'+c.methods[c.method]+'</p></div>'+(a.reason?'<div class="log"><small>윤슬아 형사의 설명</small>'+esc(a.reason)+'</div>':'')+'<div><h3>시간순으로 본 사건</h3>'+c.timeline.map(([t,e])=>'<div class="stat"><b>'+t+'</b><p>'+e+'</p></div>').join('')+'</div><div class="well"><h3>선택한 근거와 놓친 단서</h3>'+c.clues.map((v,i)=>'<p><strong class="'+(a.picks.includes(i)?'accent':'')+'">'+(a.picks.includes(i)?'선택 · ':v.score===15?'핵심 · ':'')+v.title+'</strong> <small>'+(a.picks.includes(i)?'+'+v.score+'점':'')+'</small><br>'+v.why+'</p>').join('')+'</div><div><h3>세 사람이 숨긴 사실</h3>'+c.people.map(p=>'<div class="stat"><b>'+p.name+'</b><p>'+p.secret+'</p></div>').join('')+'</div><div class="flex">'+button('restart','다시 수사')+button('home','사건 목록','hot')+'</div>')
 on('restart',reset);on('home',home)
}
on('finish',finish)
status(stage)
if(cases[db.active]&&db.records[db.active])enter(db.active,false)
else home()

if(fileMode){
 $('privacy').textContent='저장된 음성으로 재생 중입니다. GPU와 음성 질문을 쓰려면 Start-Windows.cmd를 실행하세요.'
 $('ai').textContent='저장 음성'
}else{
 renewSession().catch(()=>{ $('privacy').textContent='로컬 연결을 확인하세요. 이전 창을 닫고 새 Start-Windows.cmd로 실행하세요.' })
}

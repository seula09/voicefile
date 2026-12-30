// Shared data-driven paths. The standalone edition evaluates these locally.
function readyFor(step,done){return step.need.every(k=>done.includes(k))}
function unlocked(c,done){
 const ids=[0,...c.steps.filter(r=>done.includes(r.key)&&r.give!=null).map(r=>r.give)]
 if(c.id===0&&done.includes('mailShown')&&done.includes('keyShown'))ids.push(5)
 return ids.sort((a,b)=>a-b)
}
function matching(c,p){
 const {who,done,item,q}=p
 if(item!==-1&&!unlocked(c,done).includes(item))throw Error('locked')
 const pool=c.steps.filter(r=>r.who===who&&readyFor(r,done)&&(item!==-1?r.item===item:new RegExp(r.match).test(q)))
 return pool.find(r=>!done.includes(r.key))||pool.at(-1)
}
function localTurn(c,p){
 const r=matching(c,p),done=p.done.slice()
 if(r&&!done.includes(r.key))done.push(r.key)
 return {key:r?.key||'',done,items:unlocked(c,done)}
}
function localScore(c,p){
 const ids=unlocked(c,p.done)
 if(ids.length!==c.clues.length||!p.picks.length||p.picks.length>2||new Set(p.picks).size!==p.picks.length||p.picks.some(n=>!ids.includes(n))||![p.who,p.motive,p.method].every(n=>[0,1,2].includes(n)))throw Error('invalid')
 return {points:[p.who===c.answer?40:0,p.picks.reduce((a,n)=>a+c.clues[n].score,0),p.motive===c.motive?15:0,p.method===c.method?15:0]}
}
async function callGame(type,p){
 if(location.protocol==='file:')return type==='turn'?localTurn(c,p):localScore(c,p)
 return await api('api/'+type,{case_id:c.id,...p})
}
function intent(q,item){
 if(item!==-1||/기록|증거|장부|카드|대장|cctv|암전|녹음|메일|계약|메시지|열쇠|방송|문서|시트|카메라|출입|좌석|티켓|승차권|영상|파일|목소리|점검|거짓/.test(q))return '증거'
 if(/관계|친했|어떤사이|다퉜|싸웠|아는사이|분쟁|갈등|왜싸|연인이|가족/.test(q))return '관계'
 if(/어디|어느곳|장소|동선|있었|계셨|방문|위치|지하|무대뒤|승강장/.test(q))return '장소'
 if(/시간|시각|몇시|몇분|언제|밤|시쯤|시경|퇴근|알리바이|당시|어제|뭐했|뭐하|때|시였|[0-9]시/.test(q))return '시간'
 return '일반'
}
function analyze(question,item){
 const q=question.toLowerCase().replace(/[^가-힣a-z0-9]/g,'').replace(/시시티비|씨씨티브이|시시티브이/g,'cctv')
 const category=intent(q,item),last=s.trace[s.i]
 let words=q,explicit=''
 if(item<0){
   if(c.id===0&&/민수|피해자|실종자/.test(q)&&/마지막|언제봤|언제보|언제만|본게|봤어요|마주쳤/.test(q)&&!/메시지|음성|통화|연락/.test(q))explicit='lastSeen'
   else if(c.id===0&&s.i===0&&s.done.includes('voice')&&/삭제|지웠|지운|지워/.test(q)&&/왜|이유/.test(q))explicit='erased'
   else if(c.id===0&&s.i===0&&s.done.includes('saw')&&/색깔|무슨색|들고|손에|파란/.test(q))explicit='color'
   else if(c.id===0&&s.i===2&&/열쇠|대장|빌렸|빌려|반납|k07|대여|잠금|지하출입/.test(q))words='열쇠'
   else if(c.id===0&&s.i===0&&/마주|목격|봤|누굴|누구를|계단/.test(q)&&s.done.includes('voice')&&s.done.includes('usb'))words='목격'
   else if(c.id===0&&s.i===0&&/목소리|메시지|메세지|음성|연락/.test(q))words='음성'
   else if(c.id===2&&s.i===1&&/방송|안내|멘트|원본|소리/.test(q))words='방송'
   else if(c.id===0&&s.i===2&&s.done.includes('cam')&&/몇분|얼마나|시작|다시켰|언제켰/.test(q))explicit='duration'
   else if(c.id===0&&s.i===2&&s.done.includes('cam')&&/누구|누가|지시|시켰|요청/.test(q)&&!/누가(직접)?(껐|끈)/.test(q))words='지시'
   else if(c.id===0&&s.i===1&&s.items.includes(5)&&/거래|계약|신고|왜|가뒀|동기|잠갔|얼마|자백/.test(q))words='신고'
   else if(c.id===1&&s.i===1&&s.done.includes('cue')&&/누가|시킨|왜|부탁|요청/.test(q))words='요청'
   else if(c.id===1&&s.i===2&&s.done.includes('ledger')&&/공개|살인|자백|범인|이유|동기|왜/.test(q))words='동기'
   else if(c.id===2&&s.i===0&&s.done.includes('file')&&s.done.includes('witness')&&/이유|왜|도왔|계획|자발|제보/.test(q))words='계획'
   else if(c.id===1&&s.i===2&&s.done.includes('gate')&&s.done.includes('memo')&&/장부|후원|정산|돈|원본/.test(q))words='장부'
   else if(/성함|자기소개|누구세요|직업|이름이|무슨일을하/.test(q))explicit='name'
   else if(category==='관계')explicit='relation'
   else if(/^(안녕|반가워|여보세요)/.test(q)&&q.length<10)explicit='hello'
   else if(/^(고마|감사|수고)/.test(q))explicit='thanks'
   else if(/다시말|한번더말|잘못들/.test(q)&&s.answers[s.i])explicit='repeat'
   else if(last&&/^(그럼|근데|그래서|그게|그건|그때|정확히|대체|그사람은|그러면)?(왜|몇분|얼마나|언제|몇시|누구|누가|무슨말|어디|그래서|더자세|자세히|확실|정말|그다음|그뒤|그후|어떻게|계속)/.test(q)&&q.length<=8&&!/다시|방송|카메라|문을|빌렸|서명|소리|점검|지시|기록|녹화|메모|카드|목소리|연출|기자|통로|부탁|장부|파일|녹음|출입|음성|시각을|열쇠|계약|승차|메일|목도리|암전|목격|보셨|시켰|마주|싸웠|퇴근|점검|자료실/.test(q)){
     if(last==='relation')explicit='relation'
     else if(last==='cam'&&/누구|누가|왜/.test(q))words='지시'
     else if(last==='entry'&&/왜|그뒤|다음/.test(q))words='다시'
     else if(last==='cue'&&/왜|누구|누가/.test(q))words='요청'
     else if(last==='file'&&/왜|도왔/.test(q))words='계획'
     else if(last==='usb'&&/누구|누가|그뒤|다음/.test(q))words='목격'
     else if(last==='ledger'&&/왜|그뒤/.test(q))words='동기'
     else if(c.steps.some(x=>x.key===last))explicit=last
   }
 }
 return {q:explicit?'':words,category,explicit,raw:q}
}
function nextSteps(){return c.steps.filter(r=>readyFor(r,s.done)&&!s.done.includes(r.key))}
function chooseReply(res,info,item){
 const i=s.i,p=c.people[i],name=p.name
 const step=c.steps.find(x=>x.key===(info.explicit||res.key))
 const previous=s.answers[i],alternate=(a,b)=>previous===a?b:a
 let tag=step?.key||info.explicit||'other',reply='',note=''
 if(tag==='lastSeen')reply=['아홉 시쯤 논문 얘기로 다퉜을 때예요. 그 뒤엔 얼굴을 못 봤어요.','업무 얘기를 하긴 했습니다. 정확한 시각까지는 기억이 안 나네요.','열 시 십 분쯤이었어요. 로비 화면에 지하로 내려가는 모습이 보였어요.'][i]
 else if(tag==='erased')reply='제가 복사한 자료까지 문제가 될까 봐 겁이 났어요. 덜컥 지워 버렸죠.'
 else if(tag==='color')reply='파란색이요. 번호는 안 보였는데 열쇠 색깔은 기억나요.'
 else if(tag==='duration')reply='십오 분이에요. 열 시 오 분부터 이십 분까지요.'
 else if(step){
  const fresh=!s.done.includes(step.key)
  reply=alternate(step.say,step.again)
  if(fresh)note=step.note
  if(!fresh&&info.explicit===step.key&&previous!==step.again)reply=step.again
  if(!fresh&&step.key==='entry'&&s.done.includes('usb'))reply='아홉 시 반에 나갔다가 열 시 십이 분에 다시 들어왔어요. USB 때문이었어요.'
  if(!fresh&&step.key==='mailShown'&&s.done.includes('keyShown'))reply='제 계정으로 보낸 게 맞습니다. 원본은 지하 보관함에 있어요.'
  if(!fresh&&step.key==='key'&&/반납|돌려/.test(info.raw))reply='정은유 소장님이 열 시 이십삼 분에 직접 돌려주셨어요.'
  if(!fresh&&step.key==='saw'&&/언제|몇시/.test(info.raw))reply='열 시 십팔 분쯤이요. 지하 계단에서 마주쳤어요.'
  if(!fresh&&step.key==='voice'&&/언제|몇시/.test(info.raw))reply='열 시 십오 분에 메시지가 왔어요. 민수 씨가 제게 남긴 마지막 연락이에요.'
  if(!fresh&&step.key==='cue'&&/몇분|몇초|얼마나/.test(info.raw))reply='딱 구십 초요. 시작은 아홉 시 이십칠 분이었습니다.'
  if(!fresh&&step.key==='gate')reply=alternate(step.again,'그때는 이미 무대 뒤로 들어가던 중이었어요. 출입증을 찍은 건 저예요.')
  if(c.id===0&&res.items.includes(5)&&!s.items.includes(5)){
   reply='네, 지하로 내려간 건 맞습니다. B-04를 열어 보세요. 그 안에 계약서 원본이 있어요.'
   note='진술 번복 · 정은유의 지하 방문을 확인하고 B-04에서 계약서를 찾았다.'
  }
 }else if(tag==='name')reply=[
 [
  "조은진이에요. 민수 씨랑 같은 팀에서 일해요.",
  "연구소장 정은유입니다.",
  "김서연입니다. 연구소 보안을 맡고 있어요."
 ],
 [
  "유채민이에요. 이번 공연에서 주연을 맡았어요.",
  "조명 감독 정은유입니다.",
  "저는 조연출 조은진이에요."
 ],
 [
  "김서연이에요. 방송국에서 프로듀서로 일해요.",
  "유채민입니다. 그날 열차의 차장이었어요.",
  "정은유입니다. 맞은편 자리에 앉아 있었어요."
 ]
][c.id][i]
 else if(tag==='relation')reply=alternate(p.relation,[['논문에 이름을 빼겠다는데 저도 화가 났죠.','연구 결과를 외부에 공개하는 문제였어요.','밤마다 마주치면 인사하는 정도였어요.'],['배역을 다른 사람에게 주겠다고 하셨어요.','오랫동안 함께 무대를 만들어 왔습니다.','후원금 문제로 자주 불려 갔어요.'],['저희가 같이 취재한 제보 때문이에요.','승객 한 분 한 분을 다 알지는 못해요.','사진이 없었으면 누군지도 몰랐을 거예요.']][c.id][i])
 else if(tag==='hello')reply=alternate('안녕하세요, 윤슬아 형사님. 어떤 일부터 말씀드릴까요?','네, 듣고 있어요. 편하게 물어보세요.')
 else if(tag==='thanks')reply=alternate('또 생각나는 게 있으면 말씀드릴게요.','네, 형사님.')
 else if(tag==='repeat')reply=previous
 else if(item!==-1){
   const relevant=c.steps.find(x=>x.item===item&&!s.done.includes(x.key))
   reply=relevant&&relevant.who!==i?'그건 '+c.people[relevant.who].name+' 씨한테 직접 물어보시는 게 좋겠어요.':alternate('이 자료만 가지고는 잘 모르겠어요. 다른 기록도 같이 볼 수 있을까요?','제가 직접 확인한 부분은 없어요. 그때 있었던 사람에게 물어봐 주세요.')
 }else if(/범인|납치|죽였|자백|살인|누가했|실종|수상|의심/.test(info.q))reply=alternate('제가 보지 못한 일까지 단정할 순 없어요. 시간을 맞춰 보셨어요?','단정하기 전에 그날 기록부터 확인해 주세요.')
 else if(['시간','장소'].includes(info.category)){
   const changed=[...c.steps].reverse().find(r=>r.who===i&&s.done.includes(r.key)&&r.note.includes('번복'))
   reply=changed?alternate(changed.again,changed.say):alternate(p.alibi,p.intro)
   tag='alibi'
 }else{
   const pending=nextSteps().find(r=>r.who===i)
   reply=alternate(['어떤 부분을 말씀하시는 거예요?','어느 기록을 보신 건지 먼저 알 수 있을까요?','잠시만요. 그게 무슨 뜻이죠?','제가 잘못 들었나 봐요. 한 번만 더 말씀해 주세요.'][p.face],pending?'제가 아는 얘기부터 차근차근 물어봐 주세요.':'제가 아는 건 말씀드렸어요. 다른 분 얘기도 들어 보셨어요?')
 }
 return {reply,note,tag}
}

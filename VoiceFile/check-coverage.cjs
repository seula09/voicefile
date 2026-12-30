// Exercise all unlock states including evidence shown to a different suspect,
// alternative wording on repetition, and context-dependent follow-ups.
const fs=require('node:fs'),assert=require('node:assert/strict')
const lines=require('./src/lines.json')
const engine=Function('c','s',fs.readFileSync('src/rules.js','utf8')+';return {analyze,chooseReply,localTurn,nextSteps,unlocked}')
const counts=new Set(),missing=new Set()
let attempts=0
for(const id of [1,2,3]){
 const c=require('./src/case'+id+'.json'),states=new Set()
 function visit(done){
  const key=[...done].sort().join('|')
  if(states.has(key))return
  states.add(key)
  const s={i:0,trace:[],answers:[],done,items:[0]},e=engine(c,s)
  s.items=e.unlocked(c,done)
  for(const [who,p] of c.people.entries()){
   s.i=who
   const speech=(text,item=-1)=>{
    const info=e.analyze(text,item)
    const res=e.localTurn(c,{q:info.q,item,who,done})
    for(let a=0;a<2;a++){
     const v=e.chooseReply(res,info,item)
     s.answers[who]=v.reply
     if(!lines[p.face].includes(v.reply))missing.add(p.name+' '+v.reply)
     counts.add(p.name+v.reply)
     attempts++
    }
   }
   s.answers[who]=p.intro;s.trace[who]=''
   for(const item of s.items)speech('',item)
   for(const question of ['안녕하세요','감사해요','이름이 뭐야','무슨 관계죠','그때 어디에 있었죠','무슨 말인가요','혹시 범인이에요','민수 씨를 마지막으로 본 건 언제죠','왜 지웠나요','열쇠 색깔은','언제 반납했어요','몇 분이나 걸렸나요','몇 시에 목격했나요','몇 시에 메시지를 받았죠','카메라 점검 시간은','언제 암전이었어요',...c.steps.map(r=>r.tip)])speech(question)
   for(const tag of done.filter(tag=>c.steps.some(r=>r.key===tag&&r.who===who))){
    s.trace[who]=tag
    for(const q of ['왜','언제','몇 분','누가','좀 더 자세히','다시 말해 주세요'])speech(q)
   }
  }
  for(const r of e.nextSteps())visit([...done,r.key])
 }
 visit([])
 console.log(c.title,states.size,'states')
}
console.log(attempts,'turns tested',counts.size,'unique responses',missing.size,'missing')
assert.deepEqual([...missing],[])

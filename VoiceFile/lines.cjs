// Export the exact lines used at runtime, including alternate and follow-up responses.
const fs=require('node:fs')
const cases=[1,2,3].map(i=>JSON.parse(fs.readFileSync('src/case'+i+'.json')))
const rules=fs.readFileSync('src/rules.js','utf8')
const cast=JSON.parse(fs.readFileSync('src/cast.json'))
const bank=cast.map((p,i)=>new Set(i<4?[p.sample]:[]))
for(const c of cases){
 const s={i:0,done:[],items:[0],trace:[],answers:[]}
 const {chooseReply,analyze}=Function('s','c',rules+';return {chooseReply,analyze}')(s,c)
 for(const [i,p] of c.people.entries()){
  s.i=i
  if(cast[p.face].name!==p.name)throw Error(p.name)
  const add=x=>{if(!x)throw Error('missing line');bank[p.face].add(x)}
  ;[p.intro,p.alibi,p.relation].forEach(add)
  function run(tag,raw='',item=-1,items=[0]){
   const info=analyze(raw,item)
   if(tag)info.explicit=tag
   const res={key:tag,items}
   for(let trial=0;trial<2;trial++){
    const a=chooseReply(res,info,item)
    add(a.reply);s.answers[i]=a.reply
   }
  }
  s.done=[]
  for(const tag of ['name','relation','hello','thanks'])run(tag)
  for(const q of ['범인','기타','어디'])run('',q)
  if(c.id===0){
   run('lastSeen')
   if(i===0){run('erased');run('color')}
   if(i===2)run('duration')
  }
  for(const step of c.steps.filter(r=>r.who===i)){
   add(step.say);add(step.again)
   s.done=c.steps.map(r=>r.key)
   run(step.key,'언제몇분반납')
   if(c.id===0&&['keyShown','mailShown'].includes(step.key))run(step.key,'',step.item,[0,5])
  }
  s.done=c.steps.map(r=>r.key);run('','기타')
  for(const [idx] of c.clues.entries()){
   run('','',idx)
   for(const r of c.steps.filter(x=>x.item===idx)){
    s.done=c.steps.filter(x=>x!==r).map(x=>x.key)
    run('','',idx)
   }
  }
 }
 for(const [n,a] of c.clues.entries())if(a.audio!=null)
  bank[a.audio].add(c.id===2&&n===2?cast[5].full:a.text)
}
const lines=bank.map(b=>[...b])
if(require.main===module)console.log(JSON.stringify(lines,null,1))
module.exports={lines,cast}

const fs=require('node:fs'),assert=require('node:assert/strict')
const cases=[1,2,3].map(n=>JSON.parse(fs.readFileSync('src/case'+n+'.json')))
const engine=fs.readFileSync('src/rules.js','utf8')
const test=Function('c','s','person',engine+';return {analyze,chooseReply,localTurn,localScore,nextSteps,unlocked}')
let vectors=[]
for(const c of cases){
 let s={i:0,done:[],items:[0],answers:[],trace:[]}
 let e=test(c,s,n=>c.people[n].name)
 const turn=(who,text,item=-1)=>{
  s.i=who
  const info=e.analyze(text,item),p={who,done:s.done,item,q:info.q}
  const res=e.localTurn(c,p)
  vectors.push([c.id,p,res])
  const a=e.chooseReply(res,info,item)
  s.done=res.done;s.items=res.items;s.trace[who]=a.tag;s.answers[who]=a.reply
  return {res,a}
 }
 assert.equal(c.people.length,3)
 assert.equal(new Set(c.people.map(x=>x.name)).size,3)
 assert.throws(()=>turn(0,'',3))
 for(const step of c.steps){
  const {res,a}=turn(step.who,step.tip)
  if(!s.done.includes(step.key))console.error(c.title,step.tip,'matched',res.key,'expected',step.key,'=>',a.reply)
 }
 assert.equal(s.items.length,c.clues.length)
 const proof=c.clues.map((x,i)=>x.score===15?i:-1).filter(i=>i>=0)
 const p={who:c.answer,done:s.done,picks:proof,motive:c.motive,method:c.method}
 assert.deepEqual(e.localScore(c,p).points,[40,30,15,15])
 assert.throws(()=>e.localScore(c,{...p,picks:[1,1]}))
 assert.throws(()=>e.localScore(c,{...p,done:[]}))
 const seen=new Set()
 function walk(done){
  const stamp=done.slice().sort().join('/')
  if(seen.has(stamp))return
  seen.add(stamp)
  const state={i:0,trace:[],done,items:e.unlocked(c,done),answers:[]}
  const game=test(c,state,n=>c.people[n].name)
  const steps=game.nextSteps()
  if(!steps.length)assert.equal(state.items.length,c.clues.length)
  for(const r of steps){
    state.i=r.who
    for(const prev of ['',...done.filter(k=>c.steps.some(x=>x.key===k&&x.who===r.who))]){
     state.trace[r.who]=prev
     const info=game.analyze(r.tip,-1)
     const result=game.localTurn(c,{who:r.who,done,item:-1,q:info.q})
     assert.equal(result.key,r.key,[c.title,r.tip,prev,done,result.key].join(' | '))
    }
    walk(done.concat(r.key))
  }
 }
 walk([])
 console.log(c.title,seen.size,'states OK')
 s={i:0,done:[],items:[0],answers:[],trace:[]}
 e=test(c,s,n=>c.people[n].name)
 const path=[[[0,-1,'어젯밤 언제 나갔니'],[0,1],[0,0],[0,0],[2,0],[2,3],[2,3],[1,4],[1,2]],[[1,0],[0,1],[2,1],[2,2]],[[1,0],[1,0],[2,1],[0,2]]][c.id]
 for(const [who,item,q=''] of path)turn(who,q,item)
 assert.equal(s.items.length,c.clues.length)
 console.log('cross-examination OK')
}
fs.writeFileSync('vectors.json',JSON.stringify(vectors))

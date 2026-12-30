const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const files=fs.readFileSync('game.html','utf8')
const src=files.split('<script>')[1].split('</script>')[0]
const elements={}
const button=id=>elements[id]??={classList:{add(){},remove(){},toggle(){}},setAttribute(){},value:'',hidden:false}
let plays=0,stops=0,renewals=0,attempts=0,errors=0,denied=false
const env={
 window:{},document:{body:button('body'),querySelectorAll:()=>[]},
 AbortController,atob,console:{warn(){},error(){errors++}},setTimeout,clearTimeout,
 location:{protocol:'http:'},sessionStorage:{getItem(){return 'old'},setItem(){}},
 addEventListener(){},$:button,icon:()=>'',toast(){},
 AudioContext:class{
  constructor(){this.state='running'}
  createBufferSource(){return {connect(){},disconnect(){},start(){plays++},stop(){stops++}}}
  async decodeAudioData(raw){assert.ok(raw.byteLength>999);return {}}
 },
 fetch:async(path,opts)=>{
  if(path==='/local/session'){
   assert.equal(opts.headers['X-Voicefile-Open'],'1');renewals++;return {ok:true,json:async()=>({key:'fresh'})}
  }
  assert.equal(path,'gpu/tts')
  attempts++
  if(denied||opts.headers['X-Voicefile']!=='fresh')return {status:403,ok:false}
  return {ok:true,status:200,arrayBuffer:async()=>new ArrayBuffer(2000)}
 }
}
vm.createContext(env)
const run=code=>vm.runInContext(code,env)
run(src.slice(0,src.indexOf('const $='))+'\n'+['audio','voices'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n'))
;(async()=>{
 await run('speak(sample,0,true,true)')
 assert.equal(renewals,1);assert.equal(attempts,2);assert.equal(plays,1);assert.match(run('lastAudio'),/GPU 합성/)
 await run('speak(sample,1,true,true)')
 assert.equal(stops,1);assert.equal(plays,2);assert.equal(renewals,1)
 denied=true
 await run('speak(sample,2,true,true)')
 assert.equal(plays,3);assert.equal(renewals,2);assert.match(run('lastAudio'),/저장 음성.*403/)
 await run('speak("저장된적없는대사입니다",2,true,true)')
 assert.equal(plays,3)
 assert.equal(errors,0)
 console.log('403 -> renewal -> replay, stop previous speaker, exact fallback only OK')
})().catch(e=>{console.error(e);process.exitCode=1})

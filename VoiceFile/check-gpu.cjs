// Exercise the real JS recording lifecycle with simulated PCM and HTTP responses.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
let capture,opens=0,stops=0,turns=0,plays=0
const calls=[],els={},get=id=>els[id]??={hidden:false,innerHTML:'',value:'',setAttribute(){},classList:{add(){},remove(){}}}
class Context{
 constructor(){this.audioWorklet={async addModule(){}};this.sampleRate=16000;this.state='running'}
 async resume(){} async close(){}
 createMediaStreamSource(){return {connect(){},disconnect(){}}}
 async decodeAudioData(){return {}}
 createBufferSource(){return {connect(){},start(){plays++},stop(){},disconnect(){}}}
}
class Worklet{
 constructor(){this.port={};capture=this}
 connect(){} disconnect(){}
}
const cases=[1,2,3].map(i=>require('./src/case'+i+'.json'))
const s={audio:true,i:0,history:[],items:[0],done:[],trace:[],answers:[],elapsed:0,stuck:0}
const env={s,c:cases[0],cast:require('./src/cast.json'),$:get,AbortController,setTimeout,clearTimeout,location:{},sessionStorage:{getItem(){return 'local'}},
 document:{hidden:false,body:get('body'),querySelectorAll(){return []}},addEventListener(){},navigator:{mediaDevices:{async getUserMedia(){opens++;return {getTracks(){return [{stop(){stops++}}]}}}}},
 isSecureContext:true,AudioContext:Context,AudioWorkletNode:Worklet,voice:null,speechId:0,busy:false,draft:null,dialog:get('dialog'),
 render(){},save(){},notice(){},close(){vm.runInContext('cancelMic();silence()',env)},toast:console.log,console,icon(){return ''},
 async fetch(path,opts){
  calls.push(path)
  if(path.startsWith('gpu/stt'))assert.ok(opts.body.length>=16000)
  if(path==='api/turn')turns++
  return {ok:true,async arrayBuffer(){return new ArrayBuffer(128)},async json(){
   if(path.startsWith('gpu/stt'))return {text:'그날 밤 어디 있었어요？？'}
   if(path==='gpu/intent')return {intent:'alibi'}
   return {done:[],items:[0]}
  }}
 }}
env.window=env;vm.createContext(env)
const app=fs.readFileSync('src/app.js','utf8')
vm.runInContext(['rules','audio','voices'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n')+'\n'+app.slice(app.indexOf('async function ask('),app.indexOf('function clue(')),env)
;(async()=>{
 await get('mic').onclick()
 for(let n=0;n<20;n++)capture.port.onmessage({data:new Float32Array(1024).fill(n<5?.18:0)})
 await new Promise(r=>setTimeout(r,320))
 assert.equal(s.history[0].q,'그날 밤 어디 있었어요?')
 assert.equal(stops,1);assert.equal(turns,1);assert.equal(plays,1)
 env.voice.onended()
 assert.equal(vm.runInContext('listening',env),null)
 assert.equal(opens,1)
 await get('mic').onclick();await get('mic').onclick()
 assert.equal(stops,2);assert.equal(turns,1)
 assert.deepEqual(calls,['gpu/stt?rate=16000','gpu/intent','api/turn','gpu/tts'])
 console.log('Microphone lifecycle, voice activity, punctuation, one-shot auto-send, API order, playback, cancel OK')
})().catch(e=>{console.error(e);process.exitCode=1})

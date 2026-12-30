let useServer=true
const ns='voicefile.gpu.1'
let db={audio:true,records:{},active:null}
try{const loaded=JSON.parse(localStorage.getItem(ns));if(loaded?.records)db=loaded}catch{}
let s={audio:db.audio},c=null,draft=null,busy=false,toastTimer,noteTimer,voice,speechId=0
const person=i=>c.people[i].name
const current=()=>s.answers[s.i]||c.people[s.i].intro
const portrait=i=>'<span class="portrait" style="background-image:url('+portraits[c.people[i].face]+')"></span>'
const fresh=()=>({i:0,trace:[],answers:[],history:[],items:[0],done:[],memo:'',elapsed:0,stuck:0,started:false,unread:false,audio:db.audio})
let warn=false
function save(){
 db.audio=s.audio
 if(c&&s.started)db.records[c.id]=s
 try{localStorage.setItem(ns,JSON.stringify(db))}catch{if(!warn){warn=true;toast('이 환경에서는 기록을 새로고침 후에도 보관할 수 없어요.')}}
}

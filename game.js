let state={}
try{state=JSON.parse(localStorage.tideworks||'{}')}catch{}
let {n=1,seed=Math.floor(Math.random()*4294967296),voice=false,sound=true}=state
still=state.still??matchMedia('(prefers-reduced-motion: reduce)').matches
let b=level(n,seed),path=state.path||[b.start],menu=false,index=0,items=[],audio,hint=''
const won=()=>path.at(-1)===b.goal
function save(){
 try{localStorage.tideworks=JSON.stringify({n,seed,voice,sound,still,path})}catch{}
}
function fresh(advance){
 if(advance)n++
 seed=Math.floor(Math.random()*4294967296)
 b=level(n,seed);path=[b.start];menu=false
}
function actions(){
 const list=[]
 const add=(name,run,to)=>list.push({name,run,to})
 if(menu){
  add('Back to game',()=>menu=false)
  add('Speech · '+(voice?'On':'Off'),()=>{voice=!voice;window.speechSynthesis?.cancel()})
  add('Sound · '+(sound?'On':'Off'),()=>sound=!sound)
  add('Motion · '+(still?'Off':'On'),()=>still=!still)
  add('Restart board',()=>{path=[b.start];menu=false})
  add('New board',()=>fresh(false))
 }else if(won())add('Next level',()=>fresh(true))
 else{
  const i=path.at(-1)
  dirs.forEach((name,d)=>{
   const j=step(i,d,b.w,b.h)
   if(j<0||path.includes(j)||b.rocks.includes(j)||path.length>b.limit)return
   if(j===b.goal&&!b.stars.every(x=>path.includes(x)))return
   add(name+(j===b.goal?' to OUT':b.stars.includes(j)?' to ring':''),()=>path.push(j),j)
  })
  if(path.length>1)add('Undo',()=>path.pop())
  add('Hint',()=>{
   const r=route(b,path)
   if(!r||r.length+path.length-2>b.limit){hint='Undo a move and try again.';index=items.findIndex(a=>a.name==='Undo')}
   else{index=items.findIndex(a=>a.to===r[1]);hint='Try '+items[index].name+'.'}
  })
  add('Options',()=>menu=true)
 }
 return list
}
function update(speak=true){
 items=actions()
 const action=items[index],left=b.limit-path.length+1,got=b.stars.filter(i=>path.includes(i)).length
 const blocked=!items.some(a=>a.to!==undefined)
 $('stage').textContent='Level '+String(n).padStart(2,'0')
 $('zone').textContent=n<4?'01 / Springs':n<10?'02 / Canal':n<17?'03 / Locks':'04 / Deep water'
 $('task').textContent=menu?'Options':won()?'Water delivered!':blocked?(left?'Dead end':'Out of moves'):got<b.stars.length?'Collect the rings':'Reach OUT'
 $('help').textContent=hint||(menu?'Confirm to change a setting. Back returns to your pipe.':won()?'Connected in '+(path.length-1)+' moves. Confirm to continue.':blocked?'Choose Undo to take back a pipe.':got<b.stars.length?'Pass through every orange ring before reaching OUT.':n===1?'Follow the yellow arrow. Confirm to lay a pipe, or cycle to change direction.':'Connect to the green outlet. Pipes cannot cross. Use Undo to go back.')
 $('moves').textContent=left+' left'
 $('rings').textContent=got+' / '+b.stars.length
 $('choice').textContent=action.name
 draw(b,path,action.to)
 if(voice&&speak&&window.speechSynthesis){
  speechSynthesis.cancel()
  speechSynthesis.speak(new SpeechSynthesisUtterance((speak==='full'?$('task').textContent+'. '+left+' moves left. ':'')+action.name))
 }
 save()
}
function press(confirm){
 hint=''
 if(confirm){
  const action=items[index]
  index=0;action.run()
 }else index=(index+1)%items.length
 update(confirm?'full':true)
 if(sound&&window.AudioContext){
  audio??=new AudioContext()
  const t=audio.currentTime
  ;(won()?[392,494,587,784]:[confirm?440:290]).forEach((freq,i)=>{
   const o=audio.createOscillator(),g=audio.createGain(),start=t+i*.14
   o.frequency.value=freq;g.gain.setValueAtTime(.09,start);g.gain.exponentialRampToValueAtTime(.001,start+.22)
   o.connect(g).connect(audio.destination);o.start(start);o.stop(start+.23)
  })
 }
}
window.addEventListener('keydown',e=>{
 if(['Space','Enter','NumpadEnter'].includes(e.code)){
  e.preventDefault()
  if(!e.repeat)press(e.code!=='Space')
 }
})
$('next').onclick=()=>press(false)
$('go').onclick=()=>press(true)
window.onresize=()=>update(false)
update('full')

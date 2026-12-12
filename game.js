let stored={}
try{stored=JSON.parse(localStorage.tideworksArcade||'{}')}catch{}
let {voice=false,sound=true,best=0,run}=stored
still=stored.still??matchMedia('(prefers-reduced-motion: reduce)').matches
let mode=run?.mode||'title',b=run?.b,round=run?.round||0,score=run?.score||0
let seed=run?.seed,spare=run?.spare??true,index=0,row,items=[],audio
function save(){
 try{
  localStorage.tideworksArcade=JSON.stringify({voice,sound,best,still,
   run:{b,round,score,seed,spare,mode:mode==='cell'||mode==='options'?returnMode:mode}})
 }catch{}
}
let returnMode='row'
function start(){
 seed=Math.floor(Math.random()*4294967296)
 round=score=0;spare=true;deal()
}
function deal(legacy=false){
 b=level(round,seed+round*7919,legacy).b
 selectRow()
}
function selectRow(){
 mode='row'
 const i=ahead(b)
 index=Math.max(0,actions().findIndex(a=>a.value===Math.floor(i/b.w)))
}
function tone(freq){
 if(!sound||!window.AudioContext)return
 audio??=new AudioContext()
 const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=freq;g.gain.setValueAtTime(.085,t);g.gain.exponentialRampToValueAtTime(.001,t+.19)
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.2)
}
function finish(){
 mode='result';index=0
 if(b.wet.length>=b.goal)score+=points(b)
 best=Math.max(best,score)
 tone(b.wet.length>=b.goal?780:118)
}
function pump(){
 mode='pump';index=0
 advance(b)
 if(b.done)finish()
 else tone(310+b.wet.length*22)
 render()
 if(mode==='pump')setTimeout(pump,still?100:340)
}
function actions(){
 const list=[]
 const add=(label,run,value)=>list.push({label,run,value})
 const options=()=>add('Options',()=>{returnMode=mode;mode='options'})
 if(mode==='title'){
  add('Start game',start)
  add('How to play',()=>mode='rules')
  options()
 }else if(mode==='rules'){
  add('Next · Water',()=>mode='rules2')
  add('Back',()=>mode='title')
 }else if(mode==='rules2'){
  add('Start game',start)
  add('Back',()=>mode='title')
 }else if(mode==='options'){
  add('Back',()=>mode=returnMode)
  add('Speech · '+(voice?'On':'Off'),()=>{voice=!voice;window.speechSynthesis?.cancel()})
  add('Sound · '+(sound?'On':'Off'),()=>sound=!sound)
  add('Motion · '+(still?'Off':'On'),()=>still=!still)
  if(returnMode==='row')add('End game…',()=>mode='quit')
 }else if(mode==='quit'){
  add('Keep playing',selectRow)
  add('End game',()=>{mode='title';round=score=0;b=null})
 }else if(mode==='row'||mode==='cell'){
  for(let y=0;y<b.h;y++){
   const cells=Array.from({length:b.w},(_,x)=>y*b.w+x).filter(i=>open(b,i))
   if(mode==='row'&&cells.length)add('Row '+(y+1),()=>{
    row=y;mode='cell';index=Math.max(0,cells.indexOf(ahead(b)))
   },y)
   if(mode==='cell'&&row===y)for(const i of cells){
    add((i in b.tiles?'Replace −50':'Place')+' · Col '+(i%b.w+1),()=>{
     place(b,i)
     if(b.done)finish()
     else selectRow()
    },i)
   }
  }
  if(mode==='cell')add('Back to rows',selectRow)
  else{
   if(b.used)add('Run water…',()=>mode='check')
   options()
  }
 }else if(mode==='check'){
  add('Keep building',selectRow)
  add('Run water now',pump)
 }else if(mode==='result'){
  if(b.wet.length>=b.goal&&round<2)add('Next round',()=>{round++;deal()})
  else if(b.wet.length<b.goal&&spare)add('Use spare · Retry',()=>{spare=false;deal(b.w===5+round)})
  else add('Play again',start)
  add('Main menu',()=>{mode='title';round=score=0;b=null})
 }
 return list
}
function copy(){
 const n=b.wet.length,win=n>=b.goal
 switch(mode){
 case 'title':return ['Three rounds','Feed the flow','Keep the water moving through three boards. Fill more pipes for a higher score.']
 case 'rules':return ['1 / 2 · Build','Pick a row, then a tile','Space cycles. Enter selects. Pieces cannot rotate. Build ahead or park a piece anywhere. Replacing a dry pipe costs 50.']
 case 'rules2':return ['2 / 2 · Flow','Beat the spill','Water moves one pipe per placement after the head start. Reach the target before it spills. Crosses go straight both ways. One retry per game.']
 case 'options':return ['Settings','Options','Space cycles through settings. Enter changes the selected option.']
 case 'quit':return ['End this run?','Return to menu?','Your current game will end. Your best score stays saved.']
 case 'check':return ['Final flush','Run water now?','No more building. Water will run to the first gap. Fall short of the target and you lose the round.']
 case 'pump':return ['Final flush','Water running','Watch how far the water gets.']
 case 'result':return [win?'+'+points(b)+' points':spare?'One spare available':'No spares left',
  win?round===2?'Run complete!':'Round clear!':spare?'Pipe burst!':'Game over',
  (win?n+' pipes filled. '+(b.bonus?'Cross bonus +'+b.bonus+'. ':''):'Flow stopped at '+n+' of '+b.goal+'. ')+(win&&round<2?'Next target is '+[5,8,11][round+1]+' pipes.':!win&&spare?'Retry the same deal.':'Best score '+best+'.')]
 }
 const a=items[index]
 if(a.label==='Run water…')return ['Finish early','Run water','Let the water flow through your layout without placing more pipes.']
 if(a.label==='Options')return ['Settings','Options','Adjust speech, sound or motion, or end this game.']
 return [mode==='row'?'Choose row':'Choose column',win?'Target met!': 'Fill '+b.goal+' pipes',
 win?'Extend for 100 per pipe or choose Run water. A spill now clears the round.':
 !b.used?'Start at the orange arrow. The blue marker shows where water enters next.':
 mode==='cell'?'Gold previews your piece. Confirm to fit it. Wet pipes are locked.':
 b.used<b.delay?'Build ahead. Park unwanted pieces away from your route. Crosses carry water straight.':
 'Each placement moves water one pipe. A gap or wrong opening causes a spill.']
}
function render(speak=true){
 document.body.dataset.mode=mode
 if(!b)b=level(0,477).b
 items=actions()
 const action=items[index],texts=copy()
 ;['zone','task','help'].forEach((id,i)=>$(id).textContent=texts[i])
 $('stage').textContent='Round '+(round+1)+'/3'
 $('score').textContent=mode==='title'?'Best '+best:(score+(mode==='result'?0:points(b)))+' pts'
 $('meter').replaceChildren(...Array.from({length:b.goal},(_,i)=>{
  const segment=document.createElement('i')
  if(i<b.wet.length)segment.className='lit'
  return segment
 }))
 $('spare').textContent=spare?'◆ Spare available':'◇ Spare used'
 $('menu').replaceChildren(...items.map((a,i)=>{
  const line=document.createElement('div')
  line.textContent=a.label
  if(i===index)line.className='active'
  return line
 }))
 $('distance').textContent='Flow '+b.wet.length+' / '+b.goal
 $('pressure').textContent=b.done?'Stopped':b.used<b.delay?'Starts in '+(b.delay-b.used)+(b.delay-b.used===1?' tile':' tiles'):'1 per tile'
 $('choice').textContent=action?.label||'Flowing…'
 $('piece').textContent='Now · '+names[b.deck[b.used]]
 for(let i=0;i<5;i++){
  const p=b.deck[b.used+i]
  preview('q'+i,p);$('q'+i).ariaLabel=(i?'Next '+i:'Current')+' '+names[p]
 }
 draw(b,mode,action?.value)
 if(voice&&speak&&mode!=='pump'&&window.speechSynthesis){
  speechSynthesis.cancel()
  speechSynthesis.speak(new SpeechSynthesisUtterance((speak==='full'?texts[1]+'. '+(mode==='row'?$('piece').textContent+'. '+$('pressure').textContent:texts[2])+'. ':'')+$('choice').textContent))
 }
 save()
}
function press(confirm){
 if(mode==='pump')return
 tone(confirm?450:280)
 if(confirm){const a=items[index];index=0;a.run()}
 else index=(index+1)%items.length
 render(confirm?'full':true)
}
window.addEventListener('keydown',e=>{
 if(['Space','Enter','NumpadEnter'].includes(e.code)){
  e.preventDefault()
  if(!e.repeat)press(e.code!=='Space')
 }
})
$('next').onclick=()=>press(false)
$('go').onclick=()=>press(true)
new ResizeObserver(()=>draw(b,mode,items[index]?.value)).observe($('base'))
if(mode==='pump')pump()
else render('full')

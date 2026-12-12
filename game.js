let stored={}
try{stored=JSON.parse(localStorage.tideworksArcade||'{}')}catch{}
const scan=window.NarbeScanManager,speech=window.NarbeVoiceManager
// An explicit one-switch launch avoids requiring a second switch for setup.
if(new URLSearchParams(location.search).get('scan')==='auto')scan.setAutoScan(true)
let {sound=true,best=0,run}=stored
try{
 if(typeof stored.voice==='boolean'&&!localStorage.getItem('narbe-voice-settings'))
  speech.updateSettings({ttsEnabled:stored.voice})
}catch{}
still=stored.still??matchMedia('(prefers-reduced-motion: reduce)').matches
let mode=run?.mode||'title',b=run?.b,round=run?.round||0,score=run?.score||0
let seed=run?.seed,spare=run?.spare??true,index=-1,row,items=[],audio
// Keep a round-local stack. Each snapshot precedes both placement and flow.
let undoStack=run?.undoStack||[]
function canUndo(){
 return undoStack.length>0&&['row','cell','result'].includes(mode)
}
function undoPlacement(){
 if(!canUndo())return
 const previous=undoStack.pop()
 b=previous.board
 score=previous.score
 scores=previous.scores
 best=previous.best
 returnMode='row'
 selectRow()
}
let runId=run?.runId||('old-'+seed),page=0,scoreReturn='title'
let scores=Array.isArray(stored.scores)?stored.scores:[]
if(!scores.length&&best>0)scores.push({id:'legacy',score:best})
function bank(){
 if(!score)return
 const entry={id:runId,score,round:round+1,date:new Date().toLocaleDateString('en-GB')}
 scores=[entry,...scores.filter(x=>x.id!==runId)]
  .sort((a,b)=>b.score-a.score||(b.round||0)-(a.round||0)).slice(0,10)
}
function showScores(){
 page=0;scoreReturn=mode;mode='scores'
}
function scoreboard(){
 const rows=scores.slice(5*page,5*page+5)
 $('ranks').replaceChildren(...rows.map((entry,i)=>{
  const tr=document.createElement('tr')
  if(entry.id===runId)tr.className='current'
  for(const value of [5*page+i+1,entry.score,entry.round??'—',entry.date??'Earlier']){
   const td=document.createElement('td')
   td.textContent=value
   tr.append(td)
  }
  return tr
 }))
 if(!rows.length){
  const cell=$('ranks').insertRow().insertCell()
  cell.colSpan=4;cell.textContent='Clear a round to set a score.'
 }
}
function save(){
 try{
  localStorage.tideworksArcade=JSON.stringify({sound,best,still,scores,
   run:{b,undoStack,round,score,seed,spare,runId,mode:mode==='scores'?scoreReturn:mode==='cell'?'row':mode==='options'?returnMode:mode}})
 }catch{}
}
let returnMode='row'
function start(){
 seed=Math.floor(Math.random()*4294967296)
 runId=Date.now()+'-'+seed
 round=score=0;spare=true;deal()
}
function deal(legacy=false,classic=false){
 undoStack=[]
 b=level(round,seed+round*7919,legacy,classic).b
 selectRow()
}
function selectRow(){
 mode='row'
}
function tone(freq){
 if(!sound||!window.AudioContext)return
 audio??=new AudioContext()
 const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=freq;g.gain.setValueAtTime(.085,t);g.gain.exponentialRampToValueAtTime(.001,t+.19)
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.2)
}
function finish(){
 mode='result'
 if(cleared(b)){score+=points(b);bank()}
 best=Math.max(best,score)
 tone(cleared(b)?780:118)
}
function pump(){
 undoStack=[]
 mode='pump'
 if(b.hold)b.hold--;else advance(b)
 if(b.done)finish()
 else tone(310+b.wet.length*22)
 openScreen()
 if(mode==='pump')setTimeout(pump,still?100:340)
}
function actions(){
 const list=[]
 const add=(label,run,value,id)=>list.push({label,run,value,
  id:id??(value!=null?mode+'-'+value:label.split(' · ')[0])})
 const options=()=>add('Options',()=>{returnMode=mode;mode='options'})
 if(mode==='scores'){
  add('Back',()=>mode=scoreReturn)
  if(scores.length>5)add(page?'Ranks 1–5':'Ranks 6–10',()=>page=1-page)
  scores.slice(page*5,page*5+5).forEach((entry,i)=>add('Read rank '+(page*5+i+1),()=>{}))
 }else if(mode==='guide'){
  add('Back to board',selectRow)
 }else if(mode==='tally'){
  add('Back to result',()=>mode='result')
 }else if(mode==='title'){
  add('Start game',start)
  add('How to play',()=>mode='rules')
  add('High scores',showScores)
  options()
 }else if(mode==='rules'){
  add('Next · Water',()=>mode='rules2')
  add('Back',()=>mode='title')
 }else if(mode==='rules2'){
  add('Start game',start)
  add('Back',()=>mode='title')
 }else if(mode==='options'){
  add('Back',()=>mode=returnMode)
  const prefs=scan.getSettings()
  add('Speech · '+(speech.getSettings().ttsEnabled?'On':'Off'),()=>speech.toggleTTS())
  add('Voice · '+speech.getVoiceDisplayName(speech.getCurrentVoice()),()=>speech.cycleVoice())
  add('Auto Scan · '+(prefs.autoScan?'On — One switch':'Off — Two switches'),()=>scan.toggleAutoScan())
  add('Scan speed · '+prefs.scanInterval/1000+' s',()=>scan.cycleScanSpeed())
  add('Sound · '+(sound?'On':'Off'),()=>sound=!sound)
  add('Motion · '+(still?'Off':'On'),()=>still=!still)
  if(returnMode==='row')add('End game…',()=>mode='quit')
 }else if(mode==='quit'){
  add('Keep playing',selectRow)
  add('End game',()=>{mode='title';round=score=0;b=null;undoStack=[]})
 }else if(mode==='row'||mode==='cell'){
  for(let y=0;y<b.h;y++){
   const cells=Array.from({length:b.w},(_,x)=>y*b.w+x).filter(i=>open(b,i))
   if(mode==='row'&&cells.length)add('Row '+(y+1),()=>{
    row=y;mode='cell'
   },y)
   if(mode==='cell'&&row===y)for(const i of cells){
    add((i in b.tiles?'Replace −50':'Place')+' · Col '+(i%b.w+1),()=>{
     const before={board:JSON.parse(JSON.stringify(b)),score,scores,best}
     if(!place(b,i))return
     undoStack.push(before)
     if(b.done)finish()
     else selectRow()
    },i)
   }
  }
  if(canUndo())add('Undo placement',undoPlacement)
  if(mode==='cell')add('Back to rows',selectRow)
  else{
   if(b.tank!=null)add('Board guide',()=>mode='guide')
   if(b.used)add('Run water…',()=>mode='check')
   options()
  }
 }else if(mode==='check'){
  add('Keep building',selectRow)
  add('Run water now',pump)
 }else if(mode==='result'){
  if(cleared(b))add('Next round',()=>{round++;deal()})
  else if(!cleared(b)&&spare&&b.end==null)add('Use spare · Retry',()=>{spare=false;deal(round<3&&b.w===5+round,!b.fixed)})
  else add('Play again',start)
  if(canUndo())add('Undo placement',undoPlacement)
  add('Score details',()=>mode='tally')
  add('High scores',showScores)
  add('Main menu',()=>{mode='title';round=score=0;b=null;undoStack=[]})
 }
 return list
}
function copy(){
 const n=b.wet.length,win=cleared(b)
 if(items[index]?.run===undoPlacement)return ['Undo','Take back one pipe','Restore the previous piece, water position and score. Confirm to undo.']
 switch(mode){
 case 'scores':{
  const rank=index-1-Number(scores.length>5)+5*page
  const entry=rank>=5*page?scores[rank]:null
  return ['Local top 10','High scores',entry?'Rank '+(rank+1)+'. '+entry.score+' points. '+(entry.round?'Cleared round '+entry.round+'. '+entry.date:'Earlier best.'):'One entry per run on this browser. Select a rank to hear it with speech enabled.']
 }
 case 'guide':return ['Fixed pipes','Board guide',b.gate!=null?'Violet ports link top and bottom. Follow the white arrow. Blue +2 pauses flow. Gold star adds 500.'+(b.end!=null?' Fill '+b.goal+' then reach OUT.':''):'Blue +2 holds water for two placements and adds 300 points. Gold star adds 500. Neither pipe can move.']
 case 'tally':return ['Score details',win?'Banked '+points(b):'No points banked',
  'Flow '+n*100+' · Extra '+Math.max(0,n-b.goal)*50+' · Specials '+b.bonus+' · Clear '+(win?500:0)+' · Replaced −'+b.penalty+' · Unused −'+waste(b)]
 case 'title':return ['Endless arcade','Feed the flow','Clear a board to bank your score. Keep going for as many rounds as you like.']
 case 'rules':return ['1 / 2 · Build','Pick a row, then a tile','Space cycles. Enter selects. Pieces cannot rotate. Build ahead or park a piece anywhere. Replacing a dry pipe costs 50.']
 case 'rules2':return ['2 / 2 · Flow','Beat the spill','Reach the target before a spill. Crosses go straight both ways. One section per placement. Boards marked OUT require delivery and have no retry.']
 case 'options':return ['Settings','Options','Select Auto Scan for one switch. Scan speed runs from 1 to 5 seconds.']
 case 'quit':return ['End this run?','Return to menu?','Your current game will end. Your best score stays saved.']
 case 'check':return ['Final flush','Run water now?',b.end!=null?'Fill '+b.goal+' and reach OUT. No retry or undo after this.':'Running water ends building and clears Undo. Unused pipes cost 50 each.']
 case 'pump':return ['Final flush','Water running','Watch how far the water gets.']
 case 'result':return [win?'+'+points(b)+' points':spare&&b.end==null?'One spare available':'Run ended',
  win?'Round clear!':b.end!=null||!spare?'Game over':'Pipe burst!',
  win?n+' filled. Bonuses +'+(b.bonus+Math.max(0,n-b.goal)*50)+'. Unused −'+waste(b)+'. '+'Next target '+goalFor(round+1)+'.':
  b.end!=null?(b.delivered?'Reached OUT too early. ':'Missed OUT. ')+n+' of '+b.goal+' filled. Both goals are required.':
  'Flow stopped at '+n+' of '+b.goal+'. '+(spare?'Retry the same deal.':'Best '+best+'.')]
 }
 const a=items[index]||{}
 if(a.label==='Board guide')return ['Help','Special pipes','Confirm to review the symbols and rules.']
 if(a.label==='Run water…')return ['Finish early','Run water','Let the water flow through your layout without placing more pipes.']
 if(a.label==='Options')return ['Settings','Options','Adjust speech, sound or motion, or end this game.']
 return [mode==='row'?'Choose row':'Choose column',b.end!=null?'Fill '+b.goal+' → OUT':win?'Target met!': 'Fill '+b.goal+' pipes',
 b.hold?'Reservoir +300. Water pauses for '+b.hold+' more placement'+(b.hold===1?'':'s')+'.':
 b.end!=null?'Violet edges link. Follow the white arrow. Reach OUT after '+b.goal+' or lose the run.':
 win?'Each extra pipe earns 150. Run water to finish. Unused pipes cost 50 each.':
 b.gate!=null?'Violet ports link top and bottom. Follow the white arrow. Blue +2 pauses flow. Gold star adds 500.':
 b.tank!=null?'Fixed pipes. Blue +2 buys two placements. Gold star earns 500. Choose Board guide for details.':
 !b.used?'Start at the orange arrow. The blue marker shows where water enters next.':
 mode==='cell'?'Gold previews your piece. Confirm to fit it. Wet pipes are locked.':
 b.used<b.delay?'Build ahead. Park unwanted pieces away from your route. Crosses carry water straight.':
 'Each placement moves water one pipe. A gap or wrong opening causes a spill.']
}
function paint(){
 document.body.dataset.mode=mode
 if(!b)b=level(0,477).b
 const action=items[index],texts=copy()
 $('undo').hidden=!['row','cell','result'].includes(mode)
 $('undo').disabled=!canUndo()
 $('undo').classList.toggle('selected',action?.run===undoPlacement)
 ;['zone','task','help'].forEach((id,i)=>$(id).textContent=texts[i])
 if(mode==='scores')scoreboard()
 $('stage').textContent=mode==='scores'?'Top 10':'Round '+(round+1)
 $('score').textContent=['title','scores'].includes(mode)?'Best '+best:(score+(b.done?0:points(b)))+' pts'
 $('meter').replaceChildren(...Array.from({length:b.goal},(_,i)=>{
  const segment=document.createElement('i')
  if(i<b.wet.length)segment.className='lit'
  return segment
 }))
 $('spare').textContent=b.end!=null?'OUT · No retry':spare?'◆ Spare available':'◇ Spare used'
 $('menu').replaceChildren(...items.map((a,i)=>{
  const line=document.createElement('div')
  line.textContent=a.label
  if(i===index)line.className='active'
  return line
 }))
 $('distance').textContent='Flow '+b.wet.length+' / '+b.goal
 $('pressure').textContent=b.done?'Stopped':b.hold?'Pause '+b.hold:b.used<b.delay?'Starts in '+(b.delay-b.used)+(b.delay-b.used===1?' tile':' tiles'):'1 per tile'
 const auto=scan.getSettings().autoScan
 const paused=document.body.classList.contains('parked')
 const hint=paused?'Enter to start scanning':auto?'Scanning…':'Space to scan'
 $('choice').textContent=action?.label||(mode==='pump'?'Flowing…':hint)
 $('nextText').textContent=auto&&scan.getSettings().spaceBrake?'Brake':'Next'
 $('goText').textContent=paused?'Resume':'Confirm'
 $('titleHint').textContent=hint
 $('stepMode').textContent=auto?'One switch':'Two switches'
 $('piece').textContent='Now · '+names[b.deck[b.used]]
 for(let i=0;i<5;i++){
  const p=b.deck[b.used+i]
  preview('q'+i,p);$('q'+i).ariaLabel=(i?'Next '+i:'Current')+' '+names[p]
 }
 draw(b,mode,action?.value)
}

// Stationary choices share one controller. Only a confirmed flush owns the clock.
const HOLD_MS=650
let controller,pressed=null,reverseTimer,braking=false
const parentFocus=new Map()
function spoken(item){
 if(mode==='scores'&&item.label.startsWith('Read rank'))return copy()[2]
 if(mode==='cell'&&item.value!=null)return names[b.deck[b.used]]+'. '+item.label
 return item.label
}
function openScreen(restoreId=null,notice=''){
 items=actions()
 if(mode==='pump'){
  controller.setSuspended(true)
  controller.open([],{startParked:false})
 }else{
  if(controller.getState().suspended)controller.setSuspended(false)
  controller.open(items,{restoreId,startParked:restoreId===null})
  if(restoreId===null||notice){
   const intro=mode==='row'?
    [$('task').textContent,$('piece').textContent,$('pressure').textContent,!b.used?$('help').textContent:'']:
    [$('task').textContent,$('help').textContent]
   if(controller.getState().parked)intro.push('Parked. Press Enter to start scanning')
   else if(mode==='title')intro.push(scan.getSettings().autoScan?'One switch. Enter selects.':'Space scans. Enter selects.')
   controller.announceCurrent([notice,...intro].filter(Boolean).join('. '))
  }
 }
 save()
}
function refresh(){
 if(!controller||mode==='pump')return
 items=actions()
 controller.setItems(items)
}
function activate(item){
 const from=mode,oldPage=page
 const undoing=item.run===undoPlacement
 tone(undoing?380:450)
 item.run()
 if(mode==='pump'||from==='check'&&mode==='result')return
 if(mode===from&&page===oldPage&&!undoing){
  refresh()
  controller.announceCurrent()
  save()
  return
 }
 const back=item.label.startsWith('Back')||item.label.startsWith('Keep')
 if(!back&&mode!==from)parentFocus.set(from,item.id)
 const restore=back?parentFocus.get(mode)??null:null
 openScreen(restore,undoing?'Placement undone':'')
}
function releaseInput(){
 clearTimeout(reverseTimer)
 pressed=null
 controller.setInputHeld(false)
}
function cancelInput(){
 releaseInput()
 scan.resetInputState()
}
function reverse(){
 if(pressed?.key!=='Space'||pressed.brake)return
 pressed.reversed=true
 controller.step(-1)
 reverseTimer=setTimeout(reverse,scan.getScanInterval())
}
function down(e){
 if(!['Space','Enter','NumpadEnter'].includes(e.code))return
 e.preventDefault()
 if(e.repeat||pressed||mode==='pump'||controller.getState().suspended)return
 pressed={key:e.code}
 if(e.code==='Space'&&controller.brakePress()){pressed.brake=true;return}
 controller.setInputHeld(true)
 if(e.code==='Space')reverseTimer=setTimeout(reverse,HOLD_MS)
}
function up(e){
 if(!['Space','Enter','NumpadEnter'].includes(e.code))return
 e.preventDefault()
 if(!pressed||pressed.key!==e.code)return
 const {brake,reversed}=pressed
 releaseInput()
 if(mode==='pump')return
 if(brake){controller.brakeRelease();return}
 if(e.code==='Space'){
  if(!reversed){tone(280);controller.step(1)}
 }else controller.select()
}
function pointer(action){
 if(mode==='pump'||pressed)return
 if(action==='undo'){if(canUndo())activate({run:undoPlacement,label:'Undo placement',id:'undo'})}
 else if(action==='go')controller.select()
 else if(!controller.brakePress())controller.step(1)
 else controller.brakeRelease()
}
if(!b)b=level(0,477).b
controller=scan.createChoiceScan({
 choice:true,holdThreshold:HOLD_MS,statusHost:$('parkHost'),
 getElement:()=>$('choice'),getLabel:spoken,
 onHighlight(item,state){
  index=state.index
  braking=state.braked
  document.body.classList.toggle('parked',state.parked)
  document.body.classList.toggle('braked',braking)
  document.body.classList.toggle('blank',index<0)
  paint()
 },
 onSelect:activate
})
scan.subscribe(refresh)
speech.onSettingsChange(refresh)
NarbePlatform.lifecycle.onActivity(active=>{if(!active)cancelInput()})
window.addEventListener('narbe-input-cancelled',cancelInput)
window.addEventListener('keydown',down)
window.addEventListener('keyup',up)
for(const id of ['next','go','undo'])$(id).onclick=()=>pointer(id)
new ResizeObserver(()=>draw(b,mode,items[index]?.value)).observe($('base'))
if(mode==='pump')pump()
else openScreen()

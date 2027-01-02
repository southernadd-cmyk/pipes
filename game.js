const saveKey=PipesProfileStorage.browserKey(window)
let stored={}
try{stored=PipesProfileStorage.read(localStorage,saveKey)}catch{}
const scan=window.NarbeScanManager,speech=window.NarbeVoiceManager
const keyboardNavigation=window.pipesKeyboardNavigation===true
// An explicit one-switch launch avoids requiring a second switch for setup.
if(!keyboardNavigation&&new URLSearchParams(location.search).get('scan')==='auto')scan.setAutoScan(true)
let {sound=true,best=0,run}=stored
let medals=stored.medals||{},jobs=stored.jobs||{}
const medalNames=['No medal','Bronze','Silver','Gold']
let contract=contracts.find(j=>j.id===stored.activeJob&&jobs[j.id]?.b)
if(contract)run=jobs[contract.id]
let selectedJob=null,contractPage=contract?Math.floor(contracts.indexOf(contract)/3):0
try{
 if(typeof stored.voice==='boolean'&&!localStorage.getItem('narbe-voice-settings'))
  speech.updateSettings({ttsEnabled:stored.voice})
}catch{}
still=stored.still??matchMedia('(prefers-reduced-motion: reduce)').matches
let hubDisplay=null
function effectiveStill(){return still||hubDisplay?.reducedMotion===true}
function receiveHubDisplay(e){
 if(e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='switch-hub-display-settings-changed')return
 const p=e.data.settings
 if(!p||typeof p.highContrast!=='boolean'||typeof p.largeText!=='boolean'||typeof p.reducedMotion!=='boolean'||!['yellow','cyan','white','pink'].includes(p.highlight))return
 hubDisplay={highContrast:p.highContrast,largeText:p.largeText,reducedMotion:p.reducedMotion,highlight:p.highlight}
 const d=document.documentElement.dataset
 d.hubContrast=String(p.highContrast);d.hubLarge=String(p.largeText);d.hubHighlight=p.highlight
 drawCurrent()
}
let mode=run?.mode||'title',b=run?.b,round=run?.round||0,score=run?.score||0
let seed=run?.seed,spare=run?.spare??true,index=-1,row,items=[]
// Keep a round-local stack. Each snapshot precedes both placement and flow.
let undoStack=run?.undoStack||[]
// Older saved rounds cannot prove that Undo was never used.
let usedUndo=run?.usedUndo??Boolean(run?.b),roundAwarded=run?.roundAwarded===true
function canUndo(){
 return undoStack.length>0&&['row','cell','result'].includes(mode)
}
function undoPlacement(){
 if(!canUndo())return
 usedUndo=true
 const previous=undoStack.pop()
 b=previous.board
 score=previous.score
 if(!contract){scores=previous.scores;best=previous.best}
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
// A training board is disposable. Keep the live deal, undo and scores untouched.
const lessons=[
 keyboardNavigation?['Keyboard','Tab moves forward, Shift+Tab moves back. Enter or Space activates the focused button. Choose Next choices to see more.']:['Switches','Two switches: the Next switch moves, the Select switch chooses. Hold Next to go back. The blank step lets you rest.'],
 keyboardNavigation?['Switch mode','To use switch scanning, return to the Hub and launch the game in switch mode. Your scan settings remain saved.']:['One switch','Enable Auto Scan in Options. Wait for the highlight and press your switch to choose. If parked, press your switch once to start scanning.'],
 ['Read the queue','Place the gold piece first. The next four follow left to right. You cannot rotate a piece. Park spare shapes on unused tiles.'],
 ['Connect openings','Water leaves the orange arrow. Match both openings. An elbow turns water. A cross carries it straight along either axis.'],
 ['Build ahead','Select a row and then a column. Gold previews the pipe. Use Undo to take back placements. Wet pipes and marked pipes lock.'],
 ['Water pressure','The countdown counts placements. Once water starts, each placement advances one section. Take as long as you like to scan.'],
 ['Finish a board','Fill the target before spilling. Run water commits the layout and clears Undo. A gap or a mismatched opening stops flow.'],
 ['Special pipes','Blue +2 holds water for two placements. Gold stars earn 500. Follow white arrows. Violet openings join opposite edges.'],
 ['Delivery','Every third board requires OUT after the target. Arrive early or spill and the run ends. Other boards share one retry.'],
 ['High scores','Bank 100 per section and 50 extra beyond target. A double crossing adds 250. Replaced and unused pieces cost 50 each.']
]
const trainingCells=[5,6,10]
const trainingModes=['practiceRow','practiceCell','practiceMiss','practiceDone']
let demo,practiceRow,lesson=0,helpFrom='title',trained=!!stored.trained
function beginPractice(){
 demo={w:4,h:3,start:4,dir:0,wet:[],rocks:[],tiles:{},goal:3,delay:1,
       used:0,deck:[0,4,2,0,1,6,3,5],bonus:0,penalty:0}
 mode='practiceRow'
}
function practiceActions(add){
 const target=trainingCells[demo.used]
 if(mode==='practiceDone'){
  add(helpFrom==='title'?'Start game':'Return to board',()=>helpFrom==='title'?start():selectRow())
  add('Practise again',beginPractice)
 }else if(mode==='practiceMiss'){
  add('Try again',()=>mode='practiceRow')
 }else if(mode==='practiceRow'){
  for(let y=0;y<3;y++)add('Row '+(y+1),()=>{
   practiceRow=y
   mode=y===Math.floor(target/4)?'practiceCell':'practiceMiss'
  },y)
 }else{
  for(let x=0;x<4;x++){
   const cell=practiceRow*4+x
   if(open(demo,cell))add('Place · Col '+(x+1),()=>{
    if(cell!==target){mode='practiceMiss';return}
    place(demo,cell)
    if(demo.used===3){mode='practiceDone';trained=true}
    else mode='practiceRow'
   },cell)
  }
  add('Back to rows',()=>mode='practiceRow')
 }
 add('Instructions',()=>{lesson=0;mode='manual'})
 add('Leave practice',()=>mode=helpFrom)
}
function trainingCopy(){
 if(mode==='practiceDone')return ['Practice clear','Three pipes filled!','You joined a straight and two bends. In a real game, build ahead before the countdown ends.']
 const target=trainingCells[demo.used]
 return ['Practice '+(demo.used+1)+'/3',mode==='practiceCell'?'Choose column '+(target%4+1):'Choose row '+(Math.floor(target/4)+1),
  mode==='practiceMiss'?'Try the marked square. You can try as often as you like. Nothing has been lost.':
  ['Start beside the orange arrow. Fit the horizontal pipe in row 2, column 2.',
   'Water comes from the left. Turn it down with the elbow in row 2, column 3.',
   'Water now enters from above. Turn it right in row 3, column 3.'][demo.used]]
}

// Pending decisions never survive a reload. Restore the uncommitted result.
let pendingResult
let targetSpoken=!!run?.targetSpoken
let introduced=new Set(Array.isArray(stored.introduced)?stored.introduced:[])
let introKey=null
function specialLessons(){
 return [
  ['rocks',b.rocks.length>0,'Obstacles','Blocked squares cannot hold pipes. Build around them.'],
  ['tank',b.tank!=null,'Reservoir (+2)','Water pauses here for two placements. It earns 300 bonus points. This pipe is fixed.'],
  ['gold',b.gold!=null,'Gold star','Send water through this fixed pipe to earn 500 bonus points.'],
  ['arrow',b.arrow!=null,'One-way pipe','Water must follow the white arrow. Flow in the opposite direction spills.'],
  ['gate',b.gate!=null,'Violet portals','Water leaving through one violet portal returns through the other, on the opposite edge in the same column.'],
  ['end',b.end!=null,'End square (OUT)','Fill at least '+b.goal+' pipes before sending water to OUT. Reaching OUT early or spilling ends the run.']
 ].filter(entry=>entry[1])
}
function nextIntroduction(){
 const entry=specialLessons().find(entry=>!introduced.has(entry[0]))
 introKey=entry?.[0]??null
 mode=entry?'specialIntro':'row'
}
function introductionCells(board=b,key=introKey){
 const cells=key==='rocks'?board.rocks:key==='gate'?[board.gate,board.gate==null?null:board.gate+board.w*(board.h-1)]:
  ['tank','gold','arrow','end'].includes(key)?[board[key]]:[]
 return cells.filter(i=>Number.isInteger(i)&&i>=0&&i<board.w*board.h)
}
function currentIntroduction(){return specialLessons().find(entry=>entry[0]===introKey)}
function acknowledgeIntroduction(){introduced.add(introKey);nextIntroduction()}
function resumeMode(){
 if(mode==='contracts'||mode==='briefing')return 'title'
 if(mode==='tools')return 'row'
 if(inspectionModes.includes(mode)||mode==='cell')return 'row'
 if(trainingModes.includes(mode)||mode==='manual')return helpFrom
 switch(mode){
 case 'specialIntro':return 'row'
 case 'resultConfirm':return 'result'
 case 'exitConfirm':return exitReturn
 case 'restartConfirm':return 'pause'
 case 'scores':return scoreReturn
 case 'resetConfirm':
 case 'options':return returnMode
 default:return mode
 }
}
function snapshot(){
 return {b,undoStack,usedUndo,roundAwarded,round,score,seed,spare,runId,targetSpoken,mode:resumeMode()}
}
function playJob(job,restart=false){
 contract=job
 contractPage=Math.floor(contracts.indexOf(job)/3)
 const saved=jobs[job.id]
 round=score=0;spare=false;usedUndo=roundAwarded=targetSpoken=false
 undoStack=[]
 if(saved?.b&&!restart){
  b=saved.b;undoStack=saved.undoStack||[];usedUndo=!!saved.usedUndo
  if(b.done){mode='result';return}
 }else b=contractBoard(job)
 nextIntroduction()
}
function leaveJob(keep){
 if(keep)jobs[contract.id]={...snapshot(),mode:'row'}
 else delete jobs[contract.id]
 contract=null
 returnToTitle()
 mode='contracts'
}
function save(){
 try{
  if(contract)jobs[contract.id]=snapshot()
  else stored.run=snapshot()
  PipesProfileStorage.write(localStorage,saveKey,{sound,best,still,scores,trained,introduced:[...introduced],
   run:stored.run,jobs,medals,activeJob:contract?.id})
 }catch{}
}
let returnMode='row'
function start(){
 seed=Math.floor(Math.random()*4294967296)
 runId=Date.now()+'-'+seed
 round=score=0;spare=true;deal()
}
function deal(legacy=false,classic=false){
 usedUndo=false;roundAwarded=false
 targetSpoken=false
 undoStack=[]
 b=level(round,seed+round*7919,legacy,classic).b
 nextIntroduction()
}
function selectRow(){
 mode='row'
}
SafeAudio.setEnabled(sound)
function tone(freq){
 if(!sound)return
 const cue=freq===118?'lose':freq===780?'win':freq===280?'hover':freq===450?'select':'score'
 SafeAudio.play(cue,.32)
}
let helpCall=null
function clearHelp(){
 if(!helpCall)return
 clearTimeout(helpCall.timer)
 helpCall=null
 NarbeCommunicationSpeech.stop()
 speech.cancel()
 controller.setInputHeld(false)
}
function requestHelp(){
 clearHelp()
 const call=helpCall={}
 const message='I need help, please! I need help, please!'
 const offline=new URLSearchParams(location.search).get('hubOffline')==='1'||navigator.onLine===false
 controller.setInputHeld(true)
 $('help').textContent=offline?'I need help, please! Trying a local voice…':'Asking for help aloud…'
 const finish=result=>{
  if(helpCall!==call)return
  clearTimeout(call.timer)
  helpCall=null
  $('help').textContent=['end','ended'].includes(result?.reason)?
   'Help request spoken. Select again to repeat.':offline?'I need help, please! Speech could not be confirmed offline. Show this message to someone nearby.':'Speech could not be confirmed. Check your speaker.'
  if(!pressed)controller.setInputHeld(false)
 }
 call.timer=setTimeout(()=>finish(null),12000)
 try{
  const ticket=NarbeCommunicationSpeech.help(()=>speech.speak(message,{force:true}),message)
  Promise.resolve(ticket?.finished).then(finish,()=>finish(null))
 }catch{finish(null)}
}
function returnToTitle(){
 mode='title';round=score=0;b=null;undoStack=[];spare=true
}
function exitToHub(){
 // The Hub accepts only this public navigation signal. No game data is sent.
 window.parent.postMessage({action:'focusBackButton'},'*')
 mode=exitReturn
}
let exitReturn='title'
function commitRoundAchievement(){
 if(contract){
  const rank=contractResult(contract,b).medal
  medals[contract.id]=Math.max(rank,medals[contract.id]||0)
  return
 }
 if(roundAwarded||!b?.done||!cleared(b))return
 roundAwarded=true
 globalThis.PipesHubAchievements?.completed(runId,round,usedUndo)
}
function finish(){
 mode='result'
 if(contract){
  if(!canUndo())commitRoundAchievement()
  tone(contractResult(contract,b).medal?780:118)
  return
 }
 if(cleared(b)){score+=points(b);bank();if(!canUndo())commitRoundAchievement()}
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
 if(mode==='pump')setTimeout(pump,effectiveStill()?100:340)
}
// Board inspection has no execution path to place(), advance() or bank().
const directions=['right','down','left','up']
const inspectionModes=['inspect','survey','readCell','specialGroups','readSpecial','readDetail']
let inspectRow=0,detail=null,detailParent='inspect'
function coordinates(i){
 return 'Row '+(1+Math.floor(i/b.w))+', column '+(1+i%b.w)
}
function describeCell(i){
 if(i<0)return 'Board edge. Water would spill.'
 return coordinates(i)+'. '+cellContents(i)
}
function cellContents(i){
 const parts=[]
 if(i===b.start)parts.push('Inlet facing right')
 else if(i===b.end)parts.push('Outlet. Fill '+b.goal+' before delivery')
 else if(b.rocks.includes(i))parts.push('Blocked')
 else{
  if(i===b.tank)parts.push('Reservoir. Pauses for two placements. 300 points')
  if(i===b.gold)parts.push('Gold star. 500 bonus points')
  if(i===b.arrow)parts.push('One way '+directions[b.only]+'. Enter from the '+directions[opposite(b.only)])
  if(b.gate!=null&&(i===b.gate||i===b.gate+(b.h-1)*b.w))
   parts.push(i===b.gate?'Top link to bottom':'Bottom link to top')
  if(i in b.tiles){
   parts.push(b.tiles[i]===6?'Cross. Two straight channels, no turns':names[b.tiles[i]].replace(' + ',' and '))
   parts.push(b.wet.includes(i)?'Wet':b.fixed?.includes(i)?'Fixed':'Replaceable')
  }else parts.push('Empty')
 }
 if(!b.done&&i===ahead(b))parts.push('Next flow from '+directions[opposite(b.dir)])
 return parts.join('. ')+'.'
}
function stopReport(){
 const {cell,why}=flowStop(b)
 const cause=why==='Wrong way'?why+'. Arrow points '+directions[b.only]:
  why==='No matching opening'?'No opening on the '+directions[opposite(b.dir)]:
  why==='Board edge'?'Board edge ('+directions[b.dir]+')':why
 return cause+'. '+coordinates(cell)+'. '+b.wet.length+' of '+b.goal+' filled.'+
  (b.end!=null&&!b.delivered?' Missed OUT.':'')
}
function flowReport(){
 if(b.done)return stopReport()
 const head=b.wet.at(-1)??b.start,j=ahead(b)
 const status=b.hold?'Pause for '+b.hold+' placements.':b.used<b.delay?'Starts in '+(b.delay-b.used)+' placements.':'Flowing.'
 return b.wet.length+' filled. '+status+' '+coordinates(head)+', facing '+directions[b.dir]+'. '+describeCell(j)
}
// Keep every group short even when late boards contain ten obstacles.
let specialGroup
function specialGroups(board){
 const {start,end,gate,w,h,rocks,fixed=[]}=board
 const groups=[['Inlet and outlet', [start,end].filter(i=>i!=null)]]
 if(end==null)groups[0][0]='Inlet'
 if(fixed.length)groups.push(['Fixed pipes',fixed])
 if(gate!=null)groups.push(['Portals',[gate,gate+w*(h-1)]])
 const blocked=[...rocks].sort((a,b)=>a-b)
 for(let i=0;i<blocked.length;i+=5){
  const range=blocked.length>5?' '+(i+1)+' to '+Math.min(i+5,blocked.length):''
  groups.push(['Obstacles'+range,blocked.slice(i,i+5)])
 }
 return groups
}
function inspectActions(add){
 const read=(title,text,cell=null)=>()=>{
  detail={title,text,cell};detailParent=mode;mode='readDetail'
 }
 if(mode==='inspect'){
  add('Water position',read('Water position',flowReport(),ahead(b)))
  add('Pipe queue',read('Pipe queue',b.deck.slice(b.used,b.used+5).map((p,k)=>(k?'Next '+k:'Now')+', '+names[p].replace(' + ',' and ')).join('. ')))
  add('Inspect rows',()=>mode='survey')
  add('Special tiles',()=>mode='specialGroups')
  add('Round summary',read('Round '+(round+1),b.w+' columns, '+b.h+' rows. '+b.wet.length+' of '+b.goal+' filled. '+(contract?contract.task+' Unlimited retries.':b.end!=null?'Finish at OUT. No retry.':spare?'One spare left.':'Spare used.')))
  add('Back to game',selectRow)
 }else if(mode==='specialGroups'){
  for(const [label,cells] of specialGroups(b)){
   add(label,()=>{specialGroup={label,cells};mode='readSpecial'})
  }
  add('Back',()=>mode='inspect')
 }else if(mode==='survey'){
  for(let i=0;i<b.h;i++)add('Row '+(i+1),()=>{inspectRow=i;mode='readCell'},i)
  add('Back',()=>mode='inspect')
 }else if(mode==='readDetail'){
  add('Back',()=>mode=detailParent)
  add('Repeat',()=>{})
  add('Return to game',selectRow)
 }else{
  const cells=mode==='readCell'?Array.from({length:b.w},(_,x)=>inspectRow*b.w+x):
   specialGroup.cells
  for(const i of cells)add(mode==='readCell'?'Column '+(i%b.w+1):coordinates(i),read('Tile details',describeCell(i),i),i)
  add('Back',()=>mode=mode==='readCell'?'survey':'specialGroups')
 }
}
function inspectCopy(){
 const selected=items[index]
 if(mode==='readDetail')return ['Inspection',detail.title,detail.text]
 if(mode==='specialGroups')return ['Inspection','Special tiles','Choose a group. Fixed pipes include reservoirs, bonus pipes and one-way pipes when present.']
 if(mode==='survey')return ['Inspection','Choose a row','Every column is included, even if its pipe is locked.']
 if(mode==='inspect')return ['Inspection','Read the board','Choose what to inspect. Water stays still. Return to the game when ready.']
 return ['Inspection',mode==='readCell'?'Row '+(inspectRow+1):specialGroup.label,
  selected?.value!=null?describeCell(selected.value):'Choose a tile to hear its details again.']
}

function actions(){
 const list=[]
 const add=(label,run,value,id)=>list.push({label,run,value,
  id:id??(value!=null?mode+'-'+value:label.split(' · ')[0])})
 const exitOption=()=>{if(parent!==window)add('Exit game…',()=>{exitReturn=mode;mode='exitConfirm'})}
 const options=()=>add('Options',()=>{returnMode=mode;mode='options'})
 if(inspectionModes.includes(mode)){
  inspectActions(add)
 }else if(trainingModes.includes(mode)){
  practiceActions(add)
 }else if(mode==='manual'){
  if(lesson<lessons.length-1)add('Next page',()=>lesson++)
  if(lesson>0)add('Previous page',()=>lesson--)
  add('Guided practice',beginPractice)
  add('Back',()=>mode=helpFrom)
 }else if(mode==='scores'){
  add('Back',()=>mode=scoreReturn)
  if(scores.length>5)add(page?'Ranks 1–5':'Ranks 6–10',()=>page=1-page)
  scores.slice(page*5,page*5+5).forEach((entry,i)=>add('Read rank '+(page*5+i+1),()=>{}))
 }else if(mode==='specialIntro'){
  add('Continue',acknowledgeIntroduction)
  add('Repeat explanation',()=>{})
 }else if(mode==='guide'){
  add('Back to board',selectRow)
 }else if(mode==='tally'){
  add('Back to result',()=>mode='result')
 }else if(mode==='title'){
  if(trained)add('Start game',start)
  add('How to play',()=>{helpFrom='title';beginPractice()})
  if(!trained)add('Start game',start)
  add('Waterworks',()=>{contractPage=0;mode='contracts'})
  add('High scores',showScores)
  options()
  exitOption()
 }else if(mode==='contracts'){
  for(const job of contracts.slice(contractPage*3,contractPage*3+3)){
   const suffix=(jobs[job.id]?'Saved · ':'')+medalNames[medals[job.id]||0]
   add(job.name+' · '+suffix,()=>{selectedJob=job;mode='briefing'},null,job.id)
  }
  add(contractPage?'Previous contracts':'More contracts',()=>{contractPage=contractPage?0:1})
  add('Back to main menu',()=>mode='title')
 }else if(mode==='briefing'){
  add(jobs[selectedJob.id]?'Resume contract':'Start contract',()=>playJob(selectedJob))
  add('Back to contracts',()=>mode='contracts')
 }else if(mode==='tools'){
  add('Back to rows',selectRow)
  add('Pause',()=>mode='pause')
  add('Inspect board',()=>mode='inspect')
  if(b.tank!=null)add('Board guide',()=>mode='guide')
  if(b.used)add('Run water…',()=>mode='check')
  add('How to play',()=>{helpFrom='row';lesson=0;mode='manual'})
 }else if(mode==='pause'){
  add('Continue',selectRow)
  add('I Need Help',requestHelp)
  options()
  add(contract?'Restart contract…':'Restart game…',()=>mode='restartConfirm')
  if(contract)add('Save and leave',()=>leaveJob(true))
  else add('Main menu…',()=>mode='quit')
  exitOption()
 }else if(mode==='restartConfirm'){
  add('Back',()=>mode='pause')
  if(contract)add('Restart contract',()=>playJob(contract,true))
  else add('Restart from round 1',start)
 }else if(mode==='exitConfirm'){
  add('Back',()=>mode=exitReturn)
  add('Exit to Hub',exitToHub)
 }else if(mode==='options'){
  const prefs=scan.getSettings()
  add('Text to speech · '+(speech.getSettings().ttsEnabled?'On':'Off'),()=>speech.toggleTTS())
  add('Voice · '+speech.getVoiceDisplayName(speech.getCurrentVoice()),()=>speech.cycleVoice())
  add('Graphics · '+(graphics.get().choice==='hub'?'Hub ':'')+NarbeGraphics.title(graphics.get().mode),()=>graphics.cycle(),null,'graphics')
  add('Motion · '+(effectiveStill()?'Off':'On'),()=>still=!still)
  if(!keyboardNavigation){
   add('Auto Scan · '+(prefs.autoScan?'On — One switch':'Off — Two switches'),()=>scan.toggleAutoScan())
   add('Scan speed · '+prefs.scanInterval/1000+' s',()=>scan.cycleScanSpeed())
  }
  add('Sound effects · '+(sound?'On':'Off'),()=>{sound=!sound;SafeAudio.setEnabled(sound)})
  add('Reset progress…',()=>mode='resetConfirm')
  add('Back',()=>mode=returnMode)
 }else if(mode==='resetConfirm'){
  add('Back to options',()=>mode='options')
  add('Erase OH NO, PIPES! progress',()=>{
   returnToTitle()
   contract=null;jobs={};medals={}
   best=0;scores=[];trained=false;targetSpoken=false;introduced.clear()
   seed=undefined;runId=null;pendingResult=null
   parentFocus.clear()
  })
 }else if(mode==='quit'){
  add('Back to pause',()=>mode='pause')
  add('End game',returnToTitle)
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
  if(mode==='cell')add('Back to rows',selectRow)
  else{
   if(canUndo())add('Undo placement',undoPlacement)
   add('Board controls',()=>mode='tools')
  }
 }else if(mode==='check'){
  add('Keep building',selectRow)
  add('Run water now',pump)
 }else if(mode==='resultConfirm'){
  add('Back to result',()=>{pendingResult=null;mode='result'})
  add('Confirm · '+pendingResult.label,()=>{
   const action=pendingResult.run
   pendingResult=null
   action()
  })
 }else if(mode==='result'){
  const leave=(label,run)=>{
   const commit=()=>{commitRoundAchievement();run()}
   if(!canUndo())return add(label,commit)
   add(label+'…',()=>{pendingResult={label,run:commit};mode='resultConfirm'})
  }
  if(contract){
   leave('Contracts',()=>leaveJob(false))
   if(canUndo())add('Undo placement',undoPlacement)
   leave('Try again',()=>playJob(contract,true))
   add('Medal details',()=>mode='tally')
   return list
  }
  if(cleared(b))leave('Next round',()=>{round++;deal()})
  else if(spare&&b.end==null)leave('Use spare · Retry',()=>{spare=false;deal(round<3&&b.w===5+round,!b.fixed)})
  else leave('Play again',start)
  if(canUndo())add('Undo placement',undoPlacement)
  add('Score details',()=>mode='tally')
  add('High scores',showScores)
  leave('Main menu',returnToTitle)
 }
 return list
}
function copy(){
 const n=b.wet.length,win=cleared(b)
 if(items[index]?.run===undoPlacement)return ['Undo','Take back one pipe','Restore the previous piece, water position and score. Confirm to undo.']
 if(inspectionModes.includes(mode))return inspectCopy()
 if(trainingModes.includes(mode))return trainingCopy()
 if(mode==='manual')return ['Page '+(lesson+1)+' / '+lessons.length,...lessons[lesson]]
 if(mode==='contracts'){
  const job=contracts.find(j=>j.id===items[index]?.id)
  return ['Waterworks · Page '+(contractPage+1)+' of 2','Choose a contract',job?job.task:'Earn medals by wasting fewer pipes. Unlimited retries.']
 }
 if(mode==='briefing'){
  const limit=selectedJob.gold
  return ['Waterworks',selectedJob.name,selectedJob.task+(limit?' For Gold, waste at most one pipe.':' For Gold, waste no pipes.')+' Unused and replaced pipes count.']
 }
 if(contract){
  const result=b.done?contractResult(contract,b):null
  if(mode==='result')return [contract.name,result.medal?medalNames[result.medal]+' medal':'Contract missed',
   stopReport()+(result.missed?' '+result.missed+'.':'')]
  if(mode==='tally')return ['Medal details',result.loss+' wasted',
   'Unused '+waste(b)/50+'. Replaced '+b.penalty/50+'. Complete the job for Bronze. Silver up to '+(contract.gold+1)+' wasted. Gold up to '+contract.gold+'.']
  if(mode==='restartConfirm')return ['Restart',contract.name,'Discard this attempt and try the same board again? Your best medal stays.']
  if(mode==='row'||mode==='cell')return [mode==='row'?'Choose row':'Choose column',contract.name,contract.task+
   (b.hold?' Water paused for '+b.hold+' more.':'')]
 }
 switch(mode){
 case 'scores':{
  const rank=index-1-Number(scores.length>5)+5*page
  const entry=rank>=5*page?scores[rank]:null
  return ['Local top 10','High scores',entry?'Rank '+(rank+1)+'. '+entry.score+' points. '+(entry.round?'Cleared round '+entry.round+'. '+entry.date:'Earlier best.'):'One entry per run on this browser. Select a rank to hear it with speech enabled.']
 }
 case 'specialIntro':return ['New board feature',...currentIntroduction().slice(2)]
 case 'guide':return ['Fixed pipes','Board guide',b.gate!=null?'Violet ports link top and bottom. Follow the white arrow. Blue +2 pauses flow. Gold star adds 500.'+(b.end!=null?' Fill '+b.goal+' then reach OUT.':''):'Blue +2 holds water for two placements and adds 300 points. Gold star adds 500. Neither pipe can move.']
 case 'tally':return ['Score details',win?'Banked '+points(b):'No points banked',
  'Flow '+n*100+' · Extra '+Math.max(0,n-b.goal)*50+' · Specials '+b.bonus+' · Clear '+(win?500:0)+' · Replaced −'+b.penalty+' · Unused −'+waste(b)]
 case 'title':if(items[index]?.label==='Waterworks')return ['Waterworks','Contracts','Choose a fixed board. Earn medals for using pipes efficiently.']
  return trained?['Endless arcade','Feed the flow','Keep the water moving. Play as many rounds as you like.']:
  ['Welcome','Connect the pipes',keyboardNavigation?'Tab to How to play and activate for guided practice. Start game skips practice.':scan.getSettings().autoScan?'Wait for How to play to highlight and press your switch for guided practice. Start game skips practice.':'Use the Next switch to highlight How to play, then the Select switch to practise. Start game skips practice.']
 case 'resetConfirm':return ['Reset progress','Erase progress?','This erases your current game, Undo history, practice, contracts, medals and scores. Your settings stay. Choose Back to cancel.']
 case 'options':if(items[index]?.id==='graphics')return ['Settings','Graphics',graphics.label()]
  return ['Settings','Options',keyboardNavigation?'Keyboard navigation is active. Switch scanning preferences are unchanged.':'Select Auto Scan for one switch. Scan speed runs from 1 to 5 seconds.']
 case 'tools':return ['Board controls','Water paused','Inspect the board, run the water or pause for help and settings.']
 case 'pause':return ['Paused','Game paused',items[index]?.run===requestHelp?'Ask for help aloud twice, even if speech is off. This does not send a message.':'Choose Continue to resume. Options changes speech, scanning and sound without leaving this game.']
 case 'exitConfirm':return ['Exit game','Return to Hub?','Your game is saved on this device. Select Back to stay.']
 case 'restartConfirm':return ['Restart','Start over?','Restarting clears your current game and Undo history. Your high scores stay saved.']
 case 'quit':return ['End this run?','Return to menu?','Your current game will end. Your best score stays saved.']
 case 'check':return ['Final flush','Run water now?',contract?'This ends building and clears Undo. You can retry the contract.':b.end!=null?'Meet the target and reach OUT. No retry or undo after this.':'Running water ends building and clears Undo. Unused pipes cost 50 each.']
 case 'pump':return ['Final flush','Water running','Watch how far the water gets.']
 case 'resultConfirm':return ['Leave round',pendingResult.label+'?',
  'This clears Undo for this round. Choose Back to keep your result and review the last placement.']
 case 'result':return [win?'+'+points(b)+' points':spare&&b.end==null?'One spare available':'Run ended',
  win?'Round clear!':b.end!=null||!spare?'Game over':'Pipe burst!',
  stopReport()]
 }
 const a=items[index]||{}
 if(a.label==='Inspect board')return ['Inspection','Read the board','Check the water, queue or any tile without placing a pipe.']
 if(a.label==='Board guide')return ['Help','Special pipes','Confirm to review the symbols and rules.']
 if(a.label==='Run water…')return ['Finish early','Run water','Let the water flow through your layout without placing more pipes.']
 if(a.label==='Pause')return ['Pause','Game controls','Resume, request help, adjust settings or leave the game.']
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
// A scrollable information region is reachable with Tab only when needed.
function updateInformationFocus(){
 if(!keyboardNavigation)return
 const info=$('information')
 info.tabIndex=info.scrollHeight>info.clientHeight+1?0:-1
}
// Follow only the existing current choice at extreme zoom. Preserve all
// board, queue and help information in the reflow; ordinary layouts stay fixed.
function revealShortChoice(){
 if(keyboardNavigation||!matchMedia('(max-width:600px) and (max-height:360px)').matches)return
 const panel=$('panel'),root=document.scrollingElement
 const target=mode==='title'?$('menu').querySelector('.active'):!panel.hidden?panel.querySelector('.active'):$('choice')
 if(!target||!root)return
 if(!panel.hidden&&panel.contains(target)){
  const a=target.getBoundingClientRect(),d=panel.getBoundingClientRect(),top=d.top+panel.clientTop,bottom=top+panel.clientHeight
  if(a.top<top||a.height>panel.clientHeight)panel.scrollTop+=a.top-top
  else if(a.bottom>bottom)panel.scrollTop+=a.bottom-bottom
 }
 // Keep the board and the current row/column visible together whenever
 // their actual heights fit. Otherwise reveal the label without losing the board.
 if(target===$('choice'))root.scrollTop=0
 const a=target.getBoundingClientRect()
 if(a.top<0||a.height>innerHeight)root.scrollTop+=a.top
 else if(a.bottom>innerHeight)root.scrollTop+=a.bottom-innerHeight
}
function paint(){
 document.body.dataset.mode=mode
 if(!b)b=level(0,477).b
 const action=items[index],texts=copy()
 const training=trainingModes.includes(mode)
 const board=training?demo:b
 $('undo').hidden=!['row','cell','result'].includes(mode)
 $('undo').disabled=!canUndo()
 $('undo').classList.toggle('selected',action?.run===undoPlacement)
 ;['zone','task','help'].forEach((id,i)=>$(id).textContent=texts[i])
 if(mode==='scores')scoreboard()
 $('stage').textContent=contract?'Waterworks':training?'Training':mode==='scores'?'Top 10':'Round '+(round+1)
 $('score').textContent=contract?medalNames[medals[contract.id]||0]:training?'No score':['title','scores'].includes(mode)?'Best '+best:(score+(board.done?0:points(b)))+' pts'
 $('meter').replaceChildren(...Array.from({length:board.goal},(_,i)=>{
  const segment=document.createElement('i')
  if(i<board.wet.length)segment.className='lit'
  return segment
 }))
 $('spare').textContent=contract?'Unlimited retries':training?'Practice only':board.end!=null?'OUT · No retry':spare?'◆ Spare available':'◇ Spare used'
 const panel=$('panel')
 const host=mode==='title'?$('menu'):panel
 const showPanel=!keyboardNavigation&&['contracts','briefing','inspect','specialGroups','options','tools','pause','resetConfirm','restartConfirm','exitConfirm','quit','resultConfirm','check'].includes(mode)
 panel.hidden=!showPanel
 // A hidden title button must not remain a candidate for external scanners.
 if(!showPanel&&panel.childElementCount){
  panel.replaceChildren()
  delete panel.dataset.screen
 }
 if(mode!=='title'&&$('menu').childElementCount){
  $('menu').replaceChildren()
  delete $('menu').dataset.screen
 }
 if(!keyboardNavigation&&(showPanel||mode==='title')){
  // Keep each button mounted while Auto Scan moves the highlight.
  if(host.dataset.screen!==mode){
   host.replaceChildren()
   host.dataset.screen=mode
  }
  items.forEach((a,i)=>{
   const line=host.children[i]||host.appendChild(document.createElement('button'))
   if(line.textContent!==a.label)line.textContent=a.label
   line.classList.toggle('active',i===index)
   line.onclick=()=>{
    if(pressed||pointerHold||host.dataset.screen!==mode)return
    if(mode!=='title'&&index!==i)controller.open(items,{restoreId:a.id})
    activate(a)
   }
  })
  while(host.children.length>items.length)host.lastChild.remove()
 }
 $('distance').textContent='Flow '+board.wet.length+' / '+board.goal
 $('pressure').textContent=board.done?'Stopped':board.hold?'Pause '+board.hold:board.used<board.delay?'Starts in '+(board.delay-board.used)+(board.delay-board.used===1?' tile':' tiles'):'1 per tile'
 const auto=scan.getSettings().autoScan
 const paused=document.body.classList.contains('parked')
 const hint=paused?'Press your switch to start scanning':auto?'Wait for the highlight · Press your switch to choose':'Next switch moves · Select switch chooses'
 const tileChoice=mode==='cell'&&action?.value!=null
 $('actionText').textContent=tileChoice?action.label+' · Row '+(row+1):action?.label||(mode==='pump'?'Flowing…':hint)
 $('nextText').textContent=auto&&scan.getSettings().spaceBrake?'Pause scan':'Next'
 $('nextRole').hidden=auto
 $('goRole').textContent=auto?'YOUR SWITCH':'SELECT SWITCH'
 $('goText').textContent=paused?'Resume':'Confirm'
 $('titleHint').textContent=hint
 $('stepMode').textContent=auto?'One switch':'Two switches'
 $('piece').textContent='Now · '+names[board.deck[board.used]]
 for(let i=0;i<5;i++){
  const p=board.deck[board.used+i]
  preview('q'+i,p);$('q'+i).ariaLabel=(i?'Next '+i:'Current')+' '+names[p]
 }
 drawCurrent()
 if(keyboardNavigation)requestAnimationFrame(updateInformationFocus)
 else revealShortChoice()
}

// Stationary choices share one controller. Only a confirmed flush owns the clock.
const HOLD_MS=650
let controller,pressed=null,reverseTimer,braking=false
const parentFocus=new Map()
// Conventional keyboard actions use the same game transitions, not a
// second copy of the rules. Only the visible native page participates in Tab.
function createKeyboardController(){
 let list=[],choicePage=0,capacity=0,suspended=false,generation=0,rendering=false
 const host=$('keyboardActions'),pages=$('keyboardPages'),previous=$('keyboardPrevious'),next=$('keyboardNext')
 const perPage=()=>innerHeight<500?4:6
 const focusId=()=>document.activeElement?.dataset.pipesChoice
 function label(a){
  if(mode==='scores'&&a.label.startsWith('Read rank')){
   const rank=Number(a.label.split(' ').at(-1)),entry=scores[rank-1]
   if(entry)return a.label+'. '+entry.score+' points. '+(entry.round?'Cleared round '+entry.round+'. '+entry.date:'Earlier best.')
  }
  if(mode==='cell'&&a.value!=null)return a.label+'. '+names[b.deck[b.used]]+'. '+describeCell(a.value)
  if(mode==='practiceCell'&&a.value!=null)return a.label+'. '+names[demo.deck[demo.used]]+'. Row '+(practiceRow+1)
  const detail=spoken(a)
  return detail===a.label?a.label:a.label+'. '+detail
 }
 function clearFocus(){
  if(index!==-1){index=-1;paint()}
 }
 function focused(i){
  if(i===index)return
  index=i;paint()
  if(!rendering&&list[i])speech.speak(label(list[i]))
 }
 function render(keep,move,preferredPage=choicePage){
  const epoch=++generation
  capacity=perPage()
  const count=Math.max(1,Math.ceil(list.length/capacity))
  const selected=list.findIndex(a=>a.id===keep)
  choicePage=selected>=0?Math.floor(selected/capacity):Math.min(Math.max(0,preferredPage),count-1)
  const first=choicePage*capacity
  rendering=true
  index=-1
  host.replaceChildren(...list.slice(first,first+capacity).map((a,j)=>{
   const button=document.createElement('button')
   button.type='button';button.textContent=a.label
   button.dataset.pipesChoice=a.id
   button.setAttribute('aria-label',label(a))
   button.addEventListener('focus',()=>{if(epoch===generation)focused(first+j)})
   button.addEventListener('click',()=>{if(epoch===generation&&!suspended){focused(first+j);activate(a)}})
   return button
  }))
  previous.disabled=choicePage===0
  next.disabled=choicePage>=count-1
  pages.hidden=count<=1
  $('keyboardPageLabel').textContent=(choicePage+1)+' / '+count
  if(move){
   const button=Array.from(host.children).find(e=>e.dataset.pipesChoice===keep)||host.firstElementChild
   if(button)button.focus()
   else {$('brief').tabIndex=-1;$('brief').focus()}
  }
  rendering=false
  paint()
 }
 function changePage(delta){
  if(suspended)return
  const count=Math.max(1,Math.ceil(list.length/capacity))
  const wanted=Math.min(Math.max(0,choicePage+delta),count-1)
  if(wanted!==choicePage){render(null,true,wanted);api.announceCurrent()}
 }
 previous.onclick=()=>changePage(-1);next.onclick=()=>changePage(1)
 document.addEventListener('focusout',()=>queueMicrotask(()=>{
  if(!document.activeElement?.dataset.pipesChoice)clearFocus()
 }))
 window.addEventListener('blur',clearFocus)
 const api={
  getState:()=>({index,suspended,parked:false,braked:false}),
  setSuspended(value){suspended=value},
  setInputHeld(){},
  open(nextList,opts={}){list=nextList;render(opts.restoreId,document.hasFocus(),0)},
  setItems(nextList){
   const keep=focusId(),hadFocus=document.hasFocus()&&$('keyboardControls').contains(document.activeElement)
   list=nextList;render(keep,hadFocus)
  },
  announceCurrent(intro=''){
   const a=list[index],message=[intro,a?label(a):''].filter(Boolean).join('. ')
   if(message)speech.speak(message)
  },
  resize(){
   if(perPage()===capacity)return
   const keep=focusId(),move=document.hasFocus()&&$('keyboardControls').contains(document.activeElement)
   render(keep,move)
  },
  // Scanner controls are hidden and never driven in this session.
  step(){},select(){},brakePress(){return false},brakeRelease(){}
 }
 return api
}
function spoken(item){
 if(mode==='title'&&item.label==='Waterworks')return 'Waterworks contracts. Six challenges with medals.'
 if(item.id==='graphics')return graphics.label()
 if((mode==='readCell'||mode==='readSpecial')&&item.value!=null)return describeCell(item.value)
 if(mode==='readDetail'&&item.label==='Repeat')return 'Repeat details'
 if(mode==='scores'&&item.label.startsWith('Read rank'))return copy()[2]
 if(mode==='contracts'){
  const job=contracts.find(j=>j.id===item.id)
  if(job)return item.label+'. '+job.task
 }
 if(mode==='cell'&&item.value!=null)return item.label+'. '+names[b.deck[b.used]]+'. '+describeCell(item.value)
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
   const first=mode==='row'&&!targetSpoken&&speech.getSettings().ttsEnabled
   if(first)targetSpoken=true
   const intro=mode==='row'?
    [first&&contract?contract.task:first?'Fill '+b.goal+' pipes'+(b.end!=null?' then reach OUT':''):'',$('piece').textContent,$('pressure').textContent]:
    mode==='cell'?['Row '+(row+1)+'. Choose column']:
    [$('task').textContent,$('help').textContent]
   if(controller.getState().parked)intro.push('Parked. Press your switch to start scanning')
   else if(mode==='title')intro.push(keyboardNavigation?'Tab moves. Enter or Space selects.':scan.getSettings().autoScan?'One switch. Wait for the highlight and press your switch to choose.':'Next switch moves. Select switch chooses.')
   controller.announceCurrent([notice,...intro].filter(Boolean).join('. '))
  }
 }
 if(keyboardNavigation){
  const status=[$('task').textContent,mode==='row'||mode==='cell'?$('piece').textContent:'',mode==='row'||mode==='cell'?$('pressure').textContent:'',notice].filter(Boolean).join('. ')
  if($('keyboardStatus').textContent!==status)$('keyboardStatus').textContent=status
 }
 save()
}
function refresh(){
 if(!controller||mode==='pump')return
 items=actions()
 controller.setItems(items)
}
function activate(item){
 if(item.run===requestHelp){requestHelp();return}
 clearHelp()
 const from=mode,oldPage=page,oldLesson=lesson
 const undoing=item.run===undoPlacement
 tone(undoing?380:450)
 item.run()
 if(mode==='readDetail'&&item.label==='Repeat'){controller.announceCurrent(detail.text);return}
 if(from==='specialIntro'){
  if(item.label==='Repeat explanation'){controller.announceCurrent(copy().slice(1).join('. '));return}
  openScreen();return
 }
 if(mode==='pump'||from==='check'&&mode==='result')return
 if(mode===from&&page===oldPage&&lesson===oldLesson&&!undoing){
  refresh()
  controller.announceCurrent()
  save()
  return
 }
 const back=item.label==='Continue'||item.label.startsWith('Back')||item.label.startsWith('Keep')
 if(!back&&mode!==from)parentFocus.set(from,item.id)
 const restore=back?parentFocus.get(mode)??null:null
 openScreen(restore,undoing?'Placement undone':'')
}
function releaseInput(){
 clearTimeout(reverseTimer)
 pressed=null
 if(!helpCall)controller.setInputHeld(false)
}
function cancelInput(){
 endPointer()
 clearHelp()
 releaseInput()
 scan.resetInputState()
}
function reverse(){
 if(pressed?.key!=='Space'||pressed.brake)return
 clearHelp()
 pressed.reversed=true
 controller.step(-1)
 reverseTimer=setTimeout(reverse,scan.getScanInterval())
}
function down(e){
 if(keyboardNavigation){if(e.repeat&&['Enter','NumpadEnter','Space'].includes(e.code)&&e.target?.closest?.('button'))e.preventDefault();return}
 if(!['Space','Enter','NumpadEnter'].includes(e.code))return
 e.preventDefault()
 if(e.repeat||pressed||pointerHold||mode==='pump'||controller.getState().suspended)return
 pressed={key:e.code}
 if(e.code==='Space'&&controller.brakePress()){pressed.brake=true;return}
 controller.setInputHeld(true)
 if(e.code==='Space')reverseTimer=setTimeout(reverse,HOLD_MS)
}
function up(e){
 if(keyboardNavigation)return
 if(!['Space','Enter','NumpadEnter'].includes(e.code))return
 e.preventDefault()
 if(!pressed||pressed.key!==e.code)return
 const {brake,reversed}=pressed
 releaseInput()
 if(mode==='pump')return
 if(brake){controller.brakeRelease();return}
 if(e.code==='Space'){
  if(!reversed){clearHelp();tone(280);controller.step(1)}
 }else controller.select()
}
function pointer(action){
 if(keyboardNavigation)return
 if(mode==='pump'||pressed||pointerHold)return
 if(action==='undo'){if(canUndo())activate({run:undoPlacement,label:'Undo placement',id:'undo'})}
 else if(action==='go')controller.select()
 else if(!controller.brakePress()){clearHelp();controller.step(1)}
 else controller.brakeRelease()
}
if(!b)b=level(0,477).b
controller=keyboardNavigation?createKeyboardController():scan.createChoiceScan({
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
if(keyboardNavigation){
 $('keyboardControls').hidden=false
 const info=$('information')
 info.setAttribute('role','region')
 info.setAttribute('aria-label','Board and round information')
 updateInformationFocus()
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(updateInformationFocus)
  observer.observe(info)
  for(const child of info.children)observer.observe(child)
 }
 window.addEventListener('resize',()=>controller.resize())
}
scan.subscribe(refresh)
speech.onSettingsChange(refresh)
NarbePlatform.lifecycle.onActivity(active=>{if(!active)cancelInput()})
window.addEventListener('resize',()=>requestAnimationFrame(revealShortChoice))
window.addEventListener('narbe-input-cancelled',cancelInput)
window.addEventListener('keydown',down)
window.addEventListener('keyup',up)
// Pointer holds use the same brake clock as Space. Capture keeps release
// reliable even when the pointer leaves the button.
let pointerHold=null
function beginPointer(event){
 if(!event.isPrimary||event.button!==0||pointerHold||pressed||mode==='pump')return
 const target=event.currentTarget
 const brake=target===$('next')&&scan.getSettings().autoScan&&scan.getSettings().spaceBrake
 if(!brake&&target!==$('go')&&target!==$('choice'))return
 pointerHold={id:event.pointerId,brake,wasBraked:braking}
 target.setPointerCapture(event.pointerId)
 if(brake)controller.brakePress()
 else controller.setInputHeld(true)
}
function endPointer(event){
 if(!pointerHold||event&&event.pointerId!==pointerHold.id)return
 const {brake,wasBraked}=pointerHold
 pointerHold=null
 if(!brake){
  if(!helpCall)controller.setInputHeld(false)
  return
 }
 controller.brakeRelease()
 // Cancellation is never a short tap that should latch the brake.
 if(event?.type!=='pointerup'&&braking!==wasBraked&&braking){
  controller.brakePress()
  controller.brakeRelease()
 }
}
for(const id of ['next','choice','go']){
 const control=$(id)
 control.addEventListener('pointerdown',beginPointer)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])
  control.addEventListener(type,endPointer)
}
$('next').onclick=event=>{
 if(event.detail&&scan.getSettings().autoScan&&scan.getSettings().spaceBrake)return
 pointer('next')
}
for(const id of ['go','undo'])$(id).onclick=()=>pointer(id)
$('choice').onclick=()=>pointer('go')

$('water').onclick=event=>{
 if(pressed||pointerHold||!['row','cell','practiceRow','practiceCell','survey','readCell'].includes(mode))return
 const board=trainingModes.includes(mode)?demo:b
 const rect=$('base').getBoundingClientRect()
 const size=Math.min(rect.width/(board.w+.12),rect.height/(board.h+.12))
 const x=Math.floor((event.clientX-rect.left-rect.width/2)/size+board.w/2)
 const y=Math.floor((event.clientY-rect.top-rect.height/2)/size+board.h/2)
 if(x<0||y<0||x>=board.w||y>=board.h)return
 const cell=y*board.w+x
 if(!['survey','readCell'].includes(mode)&&!open(board,cell))return
 if(['row','practiceRow','survey'].includes(mode)){
  const rowAction=items.find(a=>a.value===y)
  if(!rowAction)return
  activate(rowAction)
 }
 if(!['cell','practiceCell','readCell'].includes(mode))return
 const tile=items.find(a=>a.value===cell)
 if(tile)activate(tile)
}
// A native table supports screen-reader table navigation. Keep it out of the
// switch cycle and update only changed cells, not the reader's virtual cursor.
function updatePipeMap(board){
 const map=$('pipeMap')
 map.hidden=mode==='title'||mode==='scores'
 if(map.hidden)return
 const body=map.tBodies[0]
 if(body.rows.length!==board.h+1||body.rows[0].cells.length!==board.w+1){
  body.replaceChildren()
  for(let y=0;y<=board.h;y++){
   const tr=body.insertRow()
   for(let x=0;x<=board.w;x++){
    if(x&&y){tr.insertCell();continue}
    const th=document.createElement('th')
    th.scope=y?'row':'col'
    th.textContent=y?'Row '+y:x?'Column '+x:'Row'
    tr.appendChild(th)
   }
  }
 }
 for(let i=0;i<board.w*board.h;i++){
  const cell=body.rows[1+Math.floor(i/board.w)].cells[1+i%board.w]
  const value=board===b?cellContents(i):
   i===board.start?'Inlet facing right':i in board.tiles?names[board.tiles[i]]:'Empty'
  if(cell.textContent!==value)cell.textContent=value
 }
}
function describeBoard(board,display,selected){
 updatePipeMap(board)
 const canvas=$('base')
 if(mode==='title'){canvas.setAttribute('aria-label','Example of water flowing through connected pipes');return}
 const parts=['Pipe board: '+board.h+' rows by '+board.w+' columns.']
 if((display==='row'||display==='survey')&&selected!=null)parts.push('Highlighted row '+(selected+1)+'.')
 if(display==='cell'&&selected==null)parts.push('Selected row '+(1+(mode==='practiceCell'?practiceRow:row))+'.')
 if(display==='cell'&&selected!=null)parts.push('Highlighted row '+(1+Math.floor(selected/board.w))+', column '+(1+selected%board.w)+'.')
 if(board!==b){
  parts.push('Practice. Inlet in row 2, column 1.')
  for(const i of Object.keys(board.tiles))parts.push('Row '+(1+Math.floor(i/board.w))+', column '+(1+i%board.w)+': '+names[board.tiles[i]]+'.')
 }else{
  if(b.deck[b.used]!=null)parts.push('Current pipe: '+names[b.deck[b.used]]+'.')
  parts.push(flowReport())
  for(let i=0;i<b.w*b.h;i++){
   const portal=b.gate!=null&&(i===b.gate||i===b.gate+(b.h-1)*b.w)
   if(i===b.start||i===b.end||i in b.tiles||b.rocks.includes(i)||portal||i===b.arrow||i===b.tank||i===b.gold)parts.push(describeCell(i))
  }
  parts.push('Other cells are empty.')
  if(mode==='row'||mode==='cell')parts.push('Choose Board controls, then Inspect board to review each tile.')
 }
 canvas.setAttribute('aria-label',parts.join(' '))
}
function drawCurrent(){
 const training=trainingModes.includes(mode)
 const display=mode==='survey'?'row':mode==='practiceRow'?'row':mode==='practiceCell'?'cell':mode
 const marker=mode==='result'?flowStop(b).cell:training?trainingCells[demo.used]:mode==='readDetail'?detail.cell:
  mode==='readCell'||mode==='readSpecial'?items[index]?.value:null
 describeBoard(training?demo:b,display,items[index]?.value)
 draw(training?demo:b,display,items[index]?.value,marker,mode==='specialIntro'?introductionCells():[])
}
graphics.subscribe(()=>{if(mode==='options')refresh();else drawCurrent()})
new ResizeObserver(drawCurrent).observe($('base'))
try{
 if(window.parent!==window&&window.parent.location.origin===location.origin&&/^\/switch\/(?:index\.html)?$/.test(window.parent.location.pathname)){
  window.addEventListener('message',receiveHubDisplay)
  window.parent.postMessage({type:'switch-hub-display-settings-request'},location.origin)
 }
}catch{}
if(mode==='pump')pump()
else {if(mode==='row'&&run?.b)nextIntroduction();openScreen()}

const {level,place,advance,exit,points,cleared,waste,step,open}=require('./logic')
const assert=require('node:assert/strict')
for(let seed=0;seed<3000;seed++){
 const {b,witness}=level(seed%3,seed)
 assert.equal(b.w,7+seed%3)
 assert.equal(b.h,seed%3===2?6:5)
 assert(!place(b,b.start))
 for(const i of witness)assert(place(b,i))
 while(!b.done)advance(b)
 assert(cleared(b),String(seed))
 assert(points(b)>=500+b.goal*100)
}
let b={w:4,h:4,start:4,tiles:{5:6,6:5,2:4,1:3,9:1},dir:0,wet:[],bonus:0,rocks:[]}
for(let i=0;i<6;i++)advance(b)
assert.deepEqual(b.wet,[5,6,2,1,5,9])
assert.equal(b.bonus,250)
assert(!place(b,5))
assert.equal(exit(1,0),-1)
assert.equal(exit(0,0),0)
console.log('3000 playable deals, crossings and locking passed')
for(const round of [1,2]){
 const {b,witness}=level(round,212)
 for(const i of b.fixed)assert(!open(b,i))
 for(const i of witness){
  const before=b.wet.length,hold=b.hold
  assert(place(b,i))
  if(!hold&&b.used>=b.delay)assert.equal(b.wet.length-before,1)
  if(hold)assert.equal(b.wet.length,before)
 }
 while(!b.done)advance(b)
 assert.equal(b.bonus,800)
 assert.equal(waste(b),50)
 assert(cleared(b))
}
const five={w:8,h:4,start:8,tiles:{},wet:[],dir:0,bonus:0,rocks:[]}
for(let i=9;i<=13;i++){five.tiles[i]=6;five.wet.push(i)}
five.wet.push(8)
for(let i=0;i<5;i++)advance(five)
assert.equal(five.bonus,3750)
for(let seed=0;seed<1000;seed++){
 const {b,witness}=level(2,seed)
 assert(!open(b,b.end))
 assert.equal(step(b,b.gate,3),b.gate+45)
 assert.equal(step(b,b.gate+45,1),b.gate)
 const reverse={...b,dir:(b.only+2)%4,wet:[step(b,b.arrow,b.only)]}
 advance(reverse)
 assert.equal(reverse.leak,b.arrow)
 for(const i of witness){
  const n=b.wet.length,paused=b.hold>0
  place(b,i)
  assert.equal(b.wet.length-n,paused||b.used<3?0:1)
 }
 while(!b.done)advance(b)
 assert(b.delivered&&cleared(b))
 assert(!cleared({...b,delivered:false}))
 assert(!cleared({...b,wet:b.wet.slice(0,10)}))
}
console.log('Constant single flow, reservoir, wrap, one-way and outlet checks passed')
for(let i=0;i<3000;i++){
 const stage=3+i%100
 const {b,witness}=level(stage,i)
 for(const j of witness){
  const n=b.wet.length,paused=b.hold>0
  assert(place(b,j))
  assert.equal(b.wet.length-n,paused||b.used<b.delay?0:1)
 }
 while(!b.done)advance(b)
 assert(cleared(b))
}
console.log('3000 extended deals passed through round 103')

for(let seed=0;seed<10000;seed++){
 const {b,witness}=level(seed%104,seed)
 const distance=(a,c)=>Math.abs(a%b.w-c%b.w)+Math.abs(Math.floor(a/b.w)-Math.floor(c/b.w))
 const specials=[b.tank,b.gold,b.arrow].filter(i=>i!=null)
 for(const i of specials){
  assert(i%b.w>0&&i%b.w<b.w-1&&i>=b.w&&i<b.w*(b.h-1))
  assert(distance(b.start,i)>=2)
  for(const j of specials)if(i!==j)assert(distance(i,j)>=2)
 }
 if(b.end!=null)assert(distance(b.start,b.end)>=4)
 for(const i of witness)assert(place(b,i))
 while(!b.done)advance(b)
 assert(cleared(b))
}
console.log('10000 spatially validated deals passed')

const {events}=require('./hub-achievements')
const first=events('run-1',0,false)
assert.deepEqual(first.map(e=>e.achievementId||e.eventId),['puzzle-cleared','perfect-plumbing'])
assert.equal(events('run-1',0,true).length,1)
assert.equal(events('run-1',0,undefined).length,1)
assert.equal(events('run-1',0,true)[0].occurrenceId,first[0].occurrenceId)
assert.notEqual(events('run-1',1,false)[0].occurrenceId,first[0].occurrenceId)
assert.deepEqual(events(null,0,false),[])
const manifest=require('./hub.config.json')
assert.equal(manifest.keyboardNavigation,1)
assert.equal(manifest.hubs.switch,true)
assert.equal(manifest.hubs.benny,false)
assert.equal(manifest.achievements.length,4)
assert.equal(manifest.achievements.find(a=>a.id==='master-plumber').progress.target,25)
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'game.js'),'utf8')
assert.match(source,/usedUndo=true\s+const previous=undoStack.pop/)
assert.match(source,/if\(!canUndo\(\)\)commitRoundAchievement\(\)/)
assert.match(source,/const commit=\(\)=>\{commitRoundAchievement\(\);run\(\)\}/)
console.log('Hub achievement signals, unique round IDs and commit guards passed')

const profileStorage=require('./profile-storage');
const origin='https://example.com',p1='a'.repeat(32),p2='b'.repeat(32);
const key=id=>profileStorage.saveKey('?hubProfile='+id,true,origin,'/switch/',origin);
const map=new Map([['tideworksArcade',JSON.stringify({best:999})]]);
const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
assert.notEqual(key(p1),key(p2));
assert.deepEqual(profileStorage.read(storage,key(p1)),{});
assert.equal(profileStorage.write(storage,key(p1),{best:100,run:{seed:1}}),true);
assert.deepEqual(profileStorage.read(storage,key(p2)),{});
assert.equal(profileStorage.write(storage,key(p2),{best:200,run:{seed:2}}),true);
assert.deepEqual(profileStorage.read(storage,key(p1)),{best:100,run:{seed:1}});
assert.deepEqual(profileStorage.read(storage,'tideworksArcade'),{best:999});
assert.equal(profileStorage.saveKey('',false,'','',origin),'tideworksArcade');
for(const invalid of [profileStorage.saveKey('?hubProfile='+p1,false,origin,'/switch/',origin),profileStorage.saveKey('?hubProfile='+p1,true,'https://other.com','/switch/',origin),profileStorage.saveKey('?hubProfile=bad',true,origin,'/switch/',origin),profileStorage.saveKey('?hubProfile='+p1+'&hubProfile='+p2,true,origin,'/switch/',origin)]){
 assert.equal(invalid,null);assert.equal(profileStorage.write(storage,invalid,{best:0}),false)
}
assert.match(source,/PipesProfileStorage\.read\(localStorage,saveKey\)/);
assert.match(source,/PipesProfileStorage\.write\(localStorage,saveKey,/);
assert.doesNotMatch(source,/localStorage\.tideworksArcade/);
console.log('Profile save isolation and legacy preservation passed');

// HUB-A02e: validate the actual message receiver and preserve the local motion setting.
{
 const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require('node:path').join(__dirname,'game.js'),'utf8');
 const block=source.slice(source.indexOf('let hubDisplay=null'),source.indexOf('let mode=run?.mode'));
 const parent={},document={documentElement:{dataset:{}}};let draws=0;
 const ctx={window:{parent},document,location:{origin:'https://example.test'},still:false,drawCurrent:()=>draws++};
 vm.runInNewContext(block+';this.receive=receiveHubDisplay;this.motion=effectiveStill;',ctx);
 const msg={source:parent,origin:ctx.location.origin,data:{type:'switch-hub-display-settings-changed',settings:{highContrast:true,largeText:true,reducedMotion:true,highlight:'pink'}}};
 ctx.receive({...msg,source:{}});ctx.receive({...msg,origin:'https://other.test'});ctx.receive({...msg,data:{...msg.data,settings:{...msg.data.settings,highlight:'invalid'}}});assert.equal(draws,0);
 ctx.receive(msg);assert.equal(ctx.motion(),true);assert.equal(ctx.still,false);assert.equal(document.documentElement.dataset.hubHighlight,'pink');
 ctx.receive({...msg,data:{...msg.data,settings:{highContrast:false,largeText:false,reducedMotion:false,highlight:'cyan'}}});assert.equal(ctx.motion(),false);assert.equal(document.documentElement.dataset.hubHighlight,'cyan');
 console.log('PASS temporary hub display settings');
}

// Each fixed job has a verified Gold solution. No solver runs during play.
{
 const {contracts,contractBoard,contractResult,flowStop}=require('./logic')
 const routes={cross:[6,7,2,1,11,16],spring:[10,9,18,38,37,36,27],port:[0,19,9,34,1,46,30,28,31],works:[15,9,16,11,10,25,18],border:[2,19,20,40,47,46,45,36,27,37,39],stations:[0,19,9,42,46,1,38,47,31,40,32,24]}
 for(const job of contracts){
  const board=contractBoard(job)
  assert.equal(flowStop(board),null)
  for(const i of routes[job.id])assert(place(board,i))
  while(!board.done)advance(board)
  const before=JSON.stringify(board)
  assert.equal(contractResult(job,board).medal,3)
  assert.equal(JSON.stringify(board),before)
  if(job.id==='works'){
   // Unused pipes reduce medals, but replacing any pipe misses the objective.
   assert.equal(contractResult(job,{...board,tiles:{...board.tiles,0:0}}).medal,2)
   assert.equal(contractResult(job,{...board,tiles:{...board.tiles,0:0,1:0}}).medal,1)
   assert.equal(contractResult(job,{...board,penalty:50}).medal,0)
  }else{
   assert.equal(contractResult(job,{...board,penalty:50}).medal,2)
   assert.equal(contractResult(job,{...board,penalty:100}).medal,1)
  }
  const missing=job.id==='cross'?{crosses:0}:job.id==='spring'?{gold:-1}:job.id==='works'?{penalty:50}:job.id==='border'?{gate:-1}:{arrow:-1}
  assert.equal(contractResult(job,{...board,...missing}).medal,0)
 }
 const stopped={...contractBoard(contracts[0]),wet:[6],done:true,leak:7}
 assert.equal(flowStop(stopped).why,'Gap')
 assert.deepEqual(flowStop({...stopped,leak:-1}),{why:'Board edge',cell:6})
 assert.equal(flowStop({...stopped,rocks:[7]}).why,'Obstacle')
 assert.equal(flowStop({...stopped,tiles:{7:1}}).why,'No matching opening')
 assert.equal(flowStop({...stopped,arrow:7,only:2,tiles:{7:0}}).why,'Wrong way')
 assert.equal(flowStop({...stopped,end:7,delivered:true}).why,'Reached OUT too early')
 assert.equal(flowStop({...stopped,end:7,delivered:true,goal:1}).why,'Reached OUT')
 console.log('Six Gold solutions, medal thresholds, objectives and stop reasons passed')
}

// Exercise the actual game actions and profile serialisation without rendering.
{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
 const logic=fs.readFileSync(path.join(__dirname,'logic.js'),'utf8')
 const script=source.slice(0,source.indexOf('if(!b)b=level(0,477).b\ncontroller='))
 const saves=new Map(),localStorage={getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v)}
 const win={location:{search:'',origin:'https://example.test'},NarbeScanManager:{getSettings:()=>({})}}
 win.parent=win
 const key='tideworksArcade'
 saves.set(key,JSON.stringify({best:700,scores:[{id:'old',score:700}],trained:true}))
 function launch(){
  const ctx=vm.createContext({assert,localStorage,window:win,parent:win,location:win.location,URLSearchParams,
   matchMedia:()=>({matches:false}),PipesProfileStorage:profileStorage,SafeAudio:{setEnabled(){},play(){}},
   PipesHubAchievements:{completed(){throw Error('A contract awarded an Endless achievement')}}})
  vm.runInContext(logic+'\n'+script+`
   function choose(label){
    const a=actions().find(x=>x.label.startsWith(label))
    assert(a,mode+' missing '+label)
    a.run();save()
   }
   function fit(i){
    choose('Row '+(1+Math.floor(i/b.w)))
    const action=actions().find(a=>a.value===i)
    assert(action);action.run();save()
   }
  `,ctx)
  return code=>vm.runInContext(code,ctx)
 }
 let run=launch()
 run(`choose('Waterworks');choose('Double back');choose('Start contract');fit(6)
      choose('Board controls');choose('Pause');choose('Save and leave')
      assert.equal(jobs.cross.b.used,1);choose('Spring water');choose('Start contract');save()`)
 run=launch()
 run(`assert.equal(contract.id,'spring');leaveJob(true);choose('Double back');choose('Resume')
      assert.equal(b.used,1);choose('Undo placement');assert.equal(b.used,0)
      for(const i of [6,7,2,1,11,16])fit(i)
      assert.equal(medals.cross,undefined)
      undoStack=[];while(!b.done)advance(b);finish();save()
      assert.equal(copy()[1],'Gold medal');assert.equal(medals.cross,3)
      choose('Contracts');assert(!jobs.cross);assert(jobs.spring)
      choose('More contracts');choose('Street repairs');choose('Start contract');choose('Continue');fit(15)
      choose('Board controls');choose('Pause');choose('Save and leave');assert.equal(jobs.works.b.used,1)
      choose('Street repairs');choose('Resume');assert.equal(b.used,1);choose('Undo placement')
      for(const i of [15,9,16,11,10,25,18])fit(i)
      undoStack=[];while(!b.done)advance(b);finish();save();assert.equal(medals.works,3)
      choose('Contracts');choose('Previous contracts');choose('Back to main menu');choose('Start game');save()`)
 const state=JSON.parse(saves.get(key))
 assert.equal(state.medals.cross,3)
 assert.equal(state.medals.works,3)
 assert.equal(state.best,700)
 assert.deepEqual(state.scores,[{id:'old',score:700}])
 assert.equal(state.run.round,0)
 assert.equal(state.run.mode,'row')
 assert.equal(state.activeJob,undefined)
 console.log('Contract resume, Undo, medals and Endless isolation passed')
}

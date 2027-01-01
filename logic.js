// Ports are ordered clockwise. A crossing has two independent channels.
const ports=['EW','NS','NE','ES','SW','WN','NESW']
const names=['Horizontal','Vertical','Up + right','Right + down','Down + left','Left + up','Cross']
const compass='ESWN'
const opposite=d=>(d+2)%4
function step(b,i,d){
 if(b.gate!=null){
  const far=b.gate+b.w*(b.h-1)
  if(i===b.gate&&d===3)return far
  if(i===far&&d===1)return b.gate
 }
 const j=i+[1,b.w,-1,-b.w][d]
 return j<0||j>=b.w*b.h||Math.abs(j%b.w-i%b.w)>1?-1:j
}
function exit(piece,d){
 const p=ports[piece],entry=compass[opposite(d)]
 if(!p?.includes(entry))return -1
 return piece===6?d:compass.indexOf(p.replace(entry,''))
}
function goalFor(stage){return Math.min(16,[5,8][stage]??(9+stage))}
function candidateLevel(stage,seed,legacy=false,classic=legacy){
 const round=Math.min(2,stage)
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const b={w:legacy?5+round:7+round,h:legacy?(round?5:4):(round===2?6:5),goal:goalFor(stage),delay:5-round,
  tiles:{},rocks:[],deck:[],used:0,wet:[],dir:0,penalty:0,bonus:0}
 b.start=b.w*(1+Math.floor(random()*(b.h-2)))
 if(round===2&&!classic&&stage%3!==0){
  b.gate=pick([1,2,3])

 }
 // Construct a legal route, reserving sensible positions for special pieces.
 let route,dirs,arrowIndex,tankIndex,goldIndex
 const distance=(a,c)=>Math.abs(a%b.w-c%b.w)+Math.abs(Math.floor(a/b.w)-Math.floor(c/b.w))
 const interior=i=>i%b.w>0&&i%b.w<b.w-1&&i>=b.w&&i<b.w*(b.h-1)
 let accepted=false
 for(let attempt=0;attempt<20000&&!accepted;attempt++){
  delete b.end
  arrowIndex=tankIndex=goldIndex=-1
  route=[b.start];dirs=[0]
  while(route.length<=b.goal){
   const j=step(b,route.at(-1),dirs.at(-1))
   if(j<0||route.includes(j))break
   route.push(j)
   const next=[0,1,2,3].filter(d=>step(b,j,d)>=0&&!route.includes(step(b,j,d)))
   if(!next.length)break
   dirs.push(pick(next))
  }
  if(dirs.length<=b.goal||dirs.filter((d,i)=>i&&d!==dirs[i-1]).length<2+round)continue
  if(b.gate!=null){
   if(!route.some((i,k)=>k>0&&Math.abs(i-route[k-1])>b.w))continue
   if(stage%3===2){
    b.end=step(b,route.at(-1),dirs.at(-1))
    if(b.end<0||distance(b.start,b.end)<4||[b.gate,b.gate+b.w*(b.h-1)].includes(b.end))continue
   }
  }
  if(round&&!classic){
   const candidates=route.map((cell,k)=>k).filter(k=>k>=2&&k<route.length-1&&interior(route[k])&&distance(b.start,route[k])>=2)
   const tanks=candidates.filter(k=>k<=5)
   const triples=[]
   for(const t of tanks){
    for(const g of candidates.filter(k=>k>=5&&k>t&&distance(route[t],route[k])>=2)){
     if(b.gate==null){triples.push([t,g,-1]);continue}
     for(const a of candidates.filter(k=>k>=5&&k!==g&&k!==t&&dirs[k]===dirs[k-1]&&distance(route[t],route[k])>=2&&distance(route[g],route[k])>=2)){
      triples.push([t,g,a])
     }
    }
   }
   if(!triples.length)continue
   ;[tankIndex,goldIndex,arrowIndex]=pick(triples)
  }
  accepted=true
 }
 if(!accepted)return null
 const free=Array.from({length:b.w*b.h},(_,i)=>i).filter(i=>!route.includes(i)&&i!==b.end)
 for(let k=0;k<Math.min(10,round*3+Math.max(0,stage-2));k++)b.rocks.push(free.splice(Math.floor(random()*free.length),1)[0])
 const order=route.slice(1).map((cell,i)=>{
  let piece=ports.findIndex((_,p)=>exit(p,dirs[i])===dirs[i+1])
  if(piece<2&&random()<.35)piece=6
  return {cell,piece}
 })
 if(!classic){
  b.fixed=[];b.crosses=0;b.hold=0
  if(round){
   b.tank=route[tankIndex]
   if(b.gate!=null){b.arrow=route[arrowIndex];b.only=dirs[arrowIndex]}
   b.gold=route[goldIndex]
   for(let k=order.length-1;k>=0;k--){
    const {cell,piece}=order[k]
    if(cell!==b.tank&&cell!==b.gold&&cell!==b.arrow)continue
    b.fixed.push(cell)
    b.tiles[cell]=piece===6?dirs[k]%2:piece
    order.splice(k,1)
   }
  }
 }
 const witness=[]
 function deal(item){witness.push(item.cell);b.deck.push(item.piece)}
 if(!round)deal(order.shift())
 while(order.length){
  const batch=order.splice(0,round===0||round===2&&witness.length?2:3)
  while(batch.length)deal(batch.splice(Math.floor(random()*batch.length),1)[0])
  if(order.length&&witness.length<=3&&round!==0)deal({cell:pick(free),piece:pick([0,1,2,3,4,5,6])})
 }
 while(b.deck.length<160)b.deck.push(b.fixed&&b.deck.length%5===4?6:Math.floor(random()*7))
 return {b,witness}
}
function level(stage,seed,legacy=false,classic=legacy){
 for(let retry=0;retry<32;retry++){
  const result=candidateLevel(stage,(seed+Math.imul(retry,2654435761))>>>0,legacy,classic)
  if(!result)continue
  const {b,witness}=result
  const probe={...b,tiles:{...b.tiles},wet:[],deck:[...b.deck]}
  if(!witness.every(i=>place(probe,i)))continue
  for(let n=0;n<b.w*b.h*4&&!probe.done;n++)advance(probe)
  if(probe.done&&cleared(probe))return result
 }
 throw new Error('Unable to generate a validated level')
}
function open(b,i){
 return Number.isInteger(i)&&i>=0&&i<b.w*b.h&&i!==b.start&&i!==b.end&&!b.fixed?.includes(i)&&!b.rocks.includes(i)&&!b.wet.includes(i)
}
function ahead(b){return step(b,b.wet.at(-1)??b.start,b.dir)}
function cleared(b){
 return b.wet.length>=b.goal&&(b.end==null||b.delivered===true)
}
function advance(b){
 if(b.done)return
 const j=ahead(b)
 if(j===b.end){b.delivered=true;b.done=true;return}

 const d=exit(b.tiles[j],b.dir)
 if(d<0||(j===b.arrow&&b.dir!==b.only)){
  b.done=true;b.leak=j;return
 }
 if(b.wet.includes(j)){
  b.crosses=(b.crosses||0)+1
  b.bonus+=250+(b.crosses===5?2500:0)
 }
 if(j===b.tank){b.hold=2;b.bonus+=300}
 if(j===b.gold)b.bonus+=500
 b.wet.push(j);b.dir=d
}

function place(b,i){
 if(b.done||!open(b,i))return false
 if(i in b.tiles)b.penalty+=50
 b.tiles[i]=b.deck[b.used++]
 if(b.used>=b.delay){
  if(b.hold){b.hold--;return true}
  advance(b)
 }
 return true
}
function waste(b){
 return Object.keys(b.tiles).filter(i=>!b.fixed?.includes(+i)&&!b.wet.includes(+i)).length*50
}
function points(b){
 const extra=Math.max(0,b.wet.length-b.goal)*50
 return Math.max(0,b.wet.length*100+extra+b.bonus-b.penalty-(b.done?waste(b):0)+(cleared(b)?500:0))
}
// Only completed boards have a stop report. No route is simulated.
function flowStop(b){
 if(!b.done)return null
 const edge=b.leak===-1
 const cell=b.delivered?b.end:edge?(b.wet.at(-1)??b.start):b.leak
 const why=b.delivered?(cleared(b)?'Reached OUT':'Reached OUT too early'):
  edge?'Board edge':cell===b.start?'Back at the inlet':
  b.rocks.includes(cell)?'Obstacle':cell===b.arrow&&b.dir!==b.only?'Wrong way':
  cell in b.tiles?'No matching opening':'Gap'
 return {cell,why}
}

const contracts=[
 {id:'cross',name:'Double back',task:'Fill 6. Pass through the same cross twice.',gold:0},
 {id:'spring',name:'Spring water',task:'Fill 8. Use both the reservoir and the gold pipe.',gold:1},
 {id:'port',name:'Port authority',task:'Fill 11. Use the one-way pipe and deliver to OUT.',gold:1},
 {id:'works',name:'Street repairs',task:'Fill 7 around the obstacles. Never replace a pipe.',gold:0},
 {id:'border',name:'Over the edge',task:'Fill 13. Send water through the violet portals.',gold:1},
 {id:'stations',name:'All stations',task:'Fill 14. Use the reservoir, gold and one-way pipe, then deliver to OUT.',gold:1}
]
function contractBoard(job){
 if(job.id==='cross'){
  const b=level(0,42).b
  Object.assign(b,{w:5,h:4,start:5,goal:6,delay:5})
  b.deck.splice(0,6,6,5,4,3,1,1)
  return b
 }
 if(job.id==='works'){
  const b=level(0,100).b
  Object.assign(b,{start:14,goal:7,delay:4,rocks:[8,12,17,19,23,24]})
  b.deck.splice(0,7,0,3,5,4,0,2,1)
  return b
 }
 if(job.id==='border')return level(4,100).b
 if(job.id==='stations')return level(5,99).b
 return level(job.id==='spring'?1:2,42).b
}
function contractResult(job,b){
 const loss=(waste(b)+b.penalty)/50
 const far=b.gate+b.w*(b.h-1)
 const wrapped=b.gate!=null&&b.wet.some((cell,i)=>i>0&&
  ((cell===b.gate&&b.wet[i-1]===far)||(cell===far&&b.wet[i-1]===b.gate)))
 const specials=()=>!b.wet.includes(b.tank)?'Use the reservoir':!b.wet.includes(b.gold)?'Use the gold pipe':''
 const missed=job.id==='cross'?(!b.crosses?'Cross twice':''):
  job.id==='spring'?specials():
  job.id==='works'?(b.penalty?'Avoid replacing pipes':''):
  job.id==='border'?(!wrapped?'Use the violet portals':''):
  (job.id==='stations'?specials():'')||(!b.wet.includes(b.arrow)?'Use the one-way pipe':'')
 const medal=!b.done||!cleared(b)||missed?0:loss<=job.gold?3:loss===job.gold+1?2:1
 return {medal,loss,missed}
}
if(typeof module!=='undefined')module.exports={flowStop,contracts,contractBoard,contractResult,level,advance,place,open,exit,points,ahead,cleared,waste,step,goalFor}

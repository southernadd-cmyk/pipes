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
function level(stage,seed,legacy=false,classic=legacy){
 const round=Math.min(2,stage)
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const b={w:legacy?5+round:7+round,h:legacy?(round?5:4):(round===2?6:5),goal:goalFor(stage),delay:5-round,
  tiles:{},rocks:[],deck:[],used:0,wet:[],dir:0,penalty:0,bonus:0}
 b.start=b.w*(1+Math.floor(random()*(b.h-2)))
 if(round===2&&!classic&&stage%3!==0){
  b.gate=pick([1,2,3])

 }
 // Construct a legal route, then scramble small batches within the head start.
 let route,dirs,arrowIndex
 do{
  arrowIndex=-1
  route=[b.start];dirs=[0]
  while(route.length<=b.goal){
   const j=step(b,route.at(-1),dirs.at(-1))
   if(j<0||route.includes(j))break
   route.push(j)
   const next=[0,1,2,3].filter(d=>step(b,j,d)>=0&&!route.includes(step(b,j,d)))
   if(!next.length)break
   dirs.push(pick(next))
  }
  if(b.gate!=null&&dirs.length>b.goal){
   const wrapped=route.some((i,k)=>k>0&&Math.abs(i-route[k-1])>b.w)
   if(!wrapped)continue
   arrowIndex=dirs.findIndex((d,k)=>k>=5&&d===dirs[k-1]&&route[k]%b.w!==b.gate)
   if(stage%3===2)b.end=step(b,route.at(-1),dirs.at(-1))
  }
 }while((b.gate!=null&&(arrowIndex<0||b.end<0||
  [b.gate,b.gate+b.w*(b.h-1)].includes(b.end)))||dirs.length<=b.goal||dirs.filter((d,i)=>i&&d!==dirs[i-1]).length<2+round)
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
   b.tank=route[b.gate!=null?4:3]
   if(b.gate!=null){b.arrow=route[arrowIndex];b.only=dirs[arrowIndex]}
   b.gold=pick(route.slice(5).filter(i=>i!==b.arrow))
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
if(typeof module!=='undefined')module.exports={level,advance,place,open,exit,points,ahead,cleared,waste,step,goalFor}

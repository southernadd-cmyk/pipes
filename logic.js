// Ports are ordered clockwise. A crossing has two independent channels.
const ports=['EW','NS','NE','ES','SW','WN','NESW']
const names=['Horizontal','Vertical','Up + right','Right + down','Down + left','Left + up','Cross']
const compass='ESWN'
const opposite=d=>(d+2)%4
function step(b,i,d){
 const j=i+[1,b.w,-1,-b.w][d]
 return j<0||j>=b.w*b.h||Math.abs(j%b.w-i%b.w)>1?-1:j
}
function exit(piece,d){
 const p=ports[piece],entry=compass[opposite(d)]
 if(!p?.includes(entry))return -1
 return piece===6?d:compass.indexOf(p.replace(entry,''))
}
function level(round,seed,legacy=false){
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const b={w:legacy?5+round:7+round,h:legacy?(round?5:4):(round===2?6:5),goal:[5,8,11][round],delay:5-round,
  tiles:{},rocks:[],deck:[],used:0,wet:[],dir:0,penalty:0,bonus:0}
 b.start=b.w*(1+Math.floor(random()*(b.h-2)))
 // Construct a legal route, then scramble small batches within the head start.
 let route,dirs
 do{
  route=[b.start];dirs=[0]
  while(route.length<=b.goal){
   const j=step(b,route.at(-1),dirs.at(-1))
   if(j<0||route.includes(j))break
   route.push(j)
   const next=[0,1,2,3].filter(d=>step(b,j,d)>=0&&!route.includes(step(b,j,d)))
   if(!next.length)break
   dirs.push(pick(next))
  }
 }while(dirs.length<=b.goal||dirs.filter((d,i)=>i&&d!==dirs[i-1]).length<2+round)
 const free=Array.from({length:b.w*b.h},(_,i)=>i).filter(i=>!route.includes(i))
 for(let k=0;k<round*3;k++)b.rocks.push(free.splice(Math.floor(random()*free.length),1)[0])
 const order=route.slice(1).map((cell,i)=>{
  let piece=ports.findIndex((_,p)=>exit(p,dirs[i])===dirs[i+1])
  if(piece<2&&random()<.35)piece=6
  return {cell,piece}
 })
 const witness=[]
 function deal(item){witness.push(item.cell);b.deck.push(item.piece)}
 if(!round)deal(order.shift())
 while(order.length){
  const batch=order.splice(0,round===0||round===2&&witness.length?2:3)
  while(batch.length)deal(batch.splice(Math.floor(random()*batch.length),1)[0])
  if(order.length&&witness.length<=3&&round!==0)deal({cell:pick(free),piece:pick([0,1,2,3,4,5,6])})
 }
 while(b.deck.length<80)b.deck.push(Math.floor(random()*7))
 return {b,witness}
}
function open(b,i){
 return Number.isInteger(i)&&i>=0&&i<b.w*b.h&&i!==b.start&&!b.rocks.includes(i)&&!b.wet.includes(i)
}
function ahead(b){return step(b,b.wet.at(-1)??b.start,b.dir)}
function advance(b){
 const j=ahead(b),d=exit(b.tiles[j],b.dir)
 if(d<0){b.done=true;b.leak=j;return}
 if(b.wet.includes(j))b.bonus+=250
 b.wet.push(j);b.dir=d
}
function place(b,i){
 if(b.done||!open(b,i))return false
 if(i in b.tiles)b.penalty+=50
 b.tiles[i]=b.deck[b.used++]
 if(b.used>=b.delay)advance(b)
 return true
}
function points(b){return Math.max(0,b.wet.length*100+b.bonus-b.penalty+(b.wet.length>=b.goal?500:0))}
if(typeof module!=='undefined')module.exports={level,advance,place,open,exit,points,ahead}

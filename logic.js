const dirs=['Right','Down','Left','Up']
function step(i,d,w,h){
 const j=i+[1,w,-1,-w][d]
 return j<0||j>=w*h||Math.abs(i%w-j%w)>1?-1:j
}
function route(b,path){
 const {w,h,stars,goal,rocks}=b
 // Breadth first search over position, visited cells and collected rings.
 const need=stars.filter(i=>!path.includes(i))
 const queue=[[path.at(-1)]]
 for(let k=0;k<queue.length&&k<20000;k++){
  const p=queue[k],i=p.at(-1)
  if(i===goal){if(need.every(j=>p.includes(j)))return p; continue}
  for(let d=0;d<4;d++){
   const j=step(i,d,w,h)
   if(j>=0&&!rocks.includes(j)&&!path.includes(j)&&!p.includes(j))queue.push([...p,j])
  }
 }
}
function level(n,seed){
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const w=n<=3?5:n<=8?6:7,h=n<=3?4:5
 const cells=Array.from({length:w*h},(_,i)=>i)
 for(let attempt=0;;attempt++){
  const start=w*(n===1?1:Math.floor(random()*h))
  const goal=w*(1+(n===1?1:Math.floor(random()*h)))-1
  const stars=[],rocks=[],b={w,h,start,goal,stars,rocks}
  const free=()=>cells.filter(i=>i!==start&&i!==goal&&!stars.includes(i)&&!rocks.includes(i))
  for(let k=0;k<(n<4?0:n<10?1:n<17?2:3);k++)stars.push(pick(free().filter(i=>i%w>0&&i%w<w-1)))
  for(let k=0;k<Math.min(9,Math.floor(n/2));k++)rocks.push(pick(free()))
  const solution=route(b,[start])
  if(!solution||solution.length<Math.min(13,w+Math.floor(n/3)))continue
  return {...b,limit:solution.length-1+(n<4?6:n<8?4:n<13?2:n<16?1:0)}
 }
}
if(typeof module!=='undefined')module.exports={level,route,step}

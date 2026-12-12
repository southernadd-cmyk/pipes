const {level,route,step}=require('./logic')
const assert=require('node:assert/strict')
for(let seed=0;seed<2000;seed++){
 const n=seed%40+1,b=level(n,seed),p=route(b,[b.start])
 assert.equal(p.at(-1),b.goal)
 assert(p.length-1<=b.limit)
 assert(b.stars.every(i=>p.includes(i)))
 assert.equal(new Set(p).size,p.length)
 p.slice(1).forEach((j,k)=>assert(!b.rocks.includes(j)&&[0,1,2,3].some(d=>step(p[k],d,b.w,b.h)===j)))
}
console.log('2000 routes passed')

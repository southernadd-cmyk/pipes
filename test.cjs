const {level,place,advance,exit,points}=require('./logic')
const assert=require('node:assert/strict')
for(let seed=0;seed<3000;seed++){
 const {b,witness}=level(seed%3,seed)
 assert(!place(b,b.start))
 for(const i of witness)assert(place(b,i))
 while(!b.done)advance(b)
 assert(b.wet.length>=b.goal)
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

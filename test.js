const assert=require('node:assert/strict'), r=require('./solver')
const profile=[[100,100],[115,200],[145,140],[125,190]]
const front=[[60,100],[140,100],[100,200],[80,135],[120,135],[70,160],[130,160],[40,170],[160,170]]
const base=[profile,front,profile.map(([x,y])=>[200-x,y])]
const same=base.map(p=>p.map(([x,y])=>[x*2+12,y*2+9]))
assert.deepEqual(Object.values(r.fit(same,base).humanoitDelta),[0,0,0,0,0,0])
const ref=structuredClone(base)
ref[0][2][0]+=10
ref[2][2][0]-=10
ref[1][3][0]-=4
const fit=r.fit(ref,base)
assert.equal(fit.humanoitDelta.noseDepth,10)
assert.equal(fit.humanoitDelta.noseWidth,10)
ref[2][2][0]+=20
assert.deepEqual(r.fit(ref,base).blocked,['noseDepth'])
const doc={version:1,name:'Test',head:{preset:'neutral',values:{noseDepth:98},expression:{blink:1}},look:{test:true}}
const changed=r.apply(doc,fit.humanoitDelta)
assert.equal(changed.head.values.noseDepth,100)
assert.equal(doc.head.values.noseDepth,98)
assert.deepEqual(changed.look,doc.look)
assert.deepEqual(changed.head.expression,doc.head.expression)
assert.deepEqual(r.apply(doc,r.fit(base,base).humanoitDelta),doc)
assert.throws(()=>r.apply(doc,{other:1}))
assert.throws(()=>r.apply({},{}))
assert.throws(()=>r.fit([],base))
assert.throws(()=>r.measure([[1,2],[1,2],[1,2],[1,2]],0))
console.log('Solver and face copy checks passed')

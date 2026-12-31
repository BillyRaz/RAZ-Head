import assert from 'node:assert/strict'
import {faceAdapter} from '../humanoit.mjs'
const doc={head:{values:{a:0,b:1},expression:{blink:1}},look:{hair:'bun'}}
const controls=['a','b'].map(id=>({id,min:-100,max:100,step:1,group:id+'Group'}))
const adapter=faceAdapter(doc,controls,({values:{a,b}})=>[a+b,a-b])
const {candidate,report}=adapter.fit([31,29])
assert.equal(report.status,'converged')
assert.equal(report.history.length,3)
assert.deepEqual(report.history[0].columns[1].derivative,[1,-1])
assert.deepEqual(candidate,{...doc,head:{...doc.head,values:{a:30,b:1}}})
assert.deepEqual(adapter.read(),{a:0,b:1})
assert.equal(adapter.fit([8,-4],{locks:['bGroup']}).candidate.head.values.b,1)
assert.equal(adapter.fit([8,-4],{weights:[1,0],locks:['b']}).candidate.head.values.a,7)
const bad=faceAdapter(doc,controls,h=>[h.values.a<0?NaN:0])
assert.throws(()=>bad.fit([1]),/measurement/)
assert.deepEqual(bad.read(),doc.head.values)
assert.equal(adapter.fit([500,500]).candidate.head.values.a,50)
console.log('Measured solve, bounds, locks, confidence and rollback passed')
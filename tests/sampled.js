const assert=require('node:assert/strict')
const propose=require('../sampled')
const samples={base:[[1,2]],h:.1,samples:{nose:[[[1.2,2.1]],[[.8,1.9]]]}}
const result=propose(samples,p=>p.flat(),[1.4,2.2])
assert.equal(result.state.nose,.2)
assert.ok(result.error<1e-6)
assert.throws(()=>propose({...samples,h:0},p=>p.flat(),[1,2]))
console.log('Offline Jacobian prediction passed')
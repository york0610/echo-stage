import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sceneOutput,sceneChanged,stepDuration,fadeProgress} from '../scenes.js'
import {analyze,arrange,songBeat} from '../analysis.js'
import {punk,punkLook} from '../punk.js'
import {defaults,validLook} from '../show.js'

test('All 18 looks share tone and timing without replacing authored snapshots',()=>{
  const raw=defaults().bank[0],before=structuredClone(punk)
  for(const [i] of punk.entries()){
    const p=punkLook(i,raw),l=sceneOutput(p,15,15)
    assert(validLook(l))
    assert.equal(l.fade,15)
    assert.deepEqual([l.palette,l.ink,l.laserColor],[15,15,15])
    assert.equal(sceneOutput(p,-1,-1),p)
    assert.equal(sceneOutput(p,30,0).fade,0)
    assert(!sceneChanged({base:p,...l},p,sceneOutput(p,15,10)))
    assert(sceneChanged({base:p,...l},p,sceneOutput(p,14,15)))
    assert(sceneChanged({base:p,...l},{...p},l))
  }
  assert.deepEqual(punk,before)
  assert.equal(stepDuration(8,120,10),4000)
  assert(stepDuration(4,190,100)>10000)
  assert.equal(fadeProgress(20,20,0),1)
  assert.equal(fadeProgress(20,20,1000),0)
  assert.equal(fadeProgress(520,20,1000),.5)
  assert.equal(fadeProgress(4040,20,1000),1)
})

test('Uncorrelated noise is not a beat, but strong attacks remain detectable over it',()=>{
  let seed=3
  const noise=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)-.5
  const rate=11025
  for(const n of [6,30,60]){
    const samples=Float32Array.from({length:rate*n},noise)
    assert.throws(()=>analyze(samples,rate),/TAP/)
    for(let t=.2;t<n;t+=.375){
      for(let i=0;i<150;i++)samples[Math.floor(t*rate)+i]+=2*Math.sin(i*.1)*Math.exp(-i/45)
    }
    const plan=analyze(samples,rate)
    assert(Math.abs(plan.bpm-160)<.3)
    assert(plan.slow>=158&&plan.fast<=162)
  }
})

test('Adaptive grid follows changing tempos and skips silence before and after attacks',()=>{
  for(const [a,b] of [[140,165],[120,144],[160,152],[148,183],[90,100],[168,156]]){
    const rate=11025,samples=new Float32Array(rate*48),times=[]
    for(let t=1.2;t<47.9;t+=60/(t<24?a:b)){
      times.push(t)
      for(let i=0;i<150;i++)samples[Math.floor(t*rate)+i]=Math.sin(i*.1)*Math.exp(-i/45)*(t<24?.4:1)
    }
    const plan=analyze(samples,rate),rows=arrange(plan)
    assert.equal(plan.beats.length,times.length)
    assert(Math.abs(plan.slow-Math.min(a,b))<=1)
    assert(Math.abs(plan.fast-Math.max(a,b))<=1)
    for(const [i,t] of times.entries()){
      assert(Math.abs(plan.beats[i]-t)<.025)
      assert(Math.abs(songBeat(t,plan)-songBeat(times[0],plan)-i)<.075)
    }
    assert.equal(rows[0].at,1.2)
    assert(rows.every(r=>punk[r.preset]&&r.attack>=0&&r.attack<=100&&r.bass>=0&&r.bass<=100))
    assert.equal(arrange(plan,120,.5,false)[0].at,.5)
    assert.equal(songBeat(.5,{offset:.5,bpm:120}),32)
  }
})

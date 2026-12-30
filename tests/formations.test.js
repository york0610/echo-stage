import test from 'node:test'
import assert from 'node:assert/strict'
import {rig,groups,microphones} from '../rig.js'
import {counts,formations,zone,groupMask,phaseIndex,tintIndex} from '../formations.js'
import {aim,intensity} from '../motion.js'
import {defaults,validLook,readShow} from '../show.js'
import {builtins,punkLook} from '../punk.js'
import {LiveRig} from '../live.js'

const fixtures=k=>rig.filter(f=>f.group===k)
test('Chases follow physical rows and both vertical towers, including split rows',()=>{
  assert.equal(Object.keys(counts).length,16)
  assert.equal(Object.values(counts).reduce((a,b)=>a+b),224)
  assert.equal(groupMask(...Object.keys(groups)),65535)
  assert.throws(()=>groupMask('invalid'))
  for(const f of rig){
    const z=zone(f)
    assert(z.weights.every(w=>Number.isFinite(w)&&w>=0&&w<=1))
    assert(z.radius>=0&&z.radius<=1)
    if(f.group==='beam')assert.equal(z.n,12)
    if(['wing','side','strip'].includes(f.group))assert.equal(z.n,8)
    if(f.group==='pixel')assert.equal(z.n,f.y>1?4:16)
  }
  const towers=fixtures('wing')
  for(let i=0;i<8;i++){
    const left=zone(towers[i]),right=zone(towers[i+8])
    assert.equal(phaseIndex(8,left,14),i*1.5)
    assert.equal(phaseIndex(8,right,14),i*1.5)
    assert.equal(phaseIndex(4,left,12),0)
    assert.equal(phaseIndex(4,right,12),6)
  }
})
test('All factory looks use programmed groups, stable face light and valid beam endpoints',()=>{
  assert.equal(builtins.length,24)
  assert.equal(new Set(builtins.map(p=>p.look.formation)).size,formations.length-1)
  assert.equal(new Set(builtins.map(p=>JSON.stringify(Object.keys(groups).map(k=>p.look[k])))).size,24)
  const show=defaults()
  const source={...show.bank[1],screenC:10,mods:{104:{tilt:4.4}}}
  for(const [i,p] of builtins.entries()){
    const l=punkLook(i,source)
    assert(validLook(l),p.name)
    assert.equal(l.screenC,10)
    assert.deepEqual(l.mods,source.mods)
    assert.equal(l.fxMask&groupMask('front','profile'),0)
    for(const f of rig){
      const z=zone(f),mask=groupMask(f.group)
      if(l.fxMask&mask)assert(l[f.group]>0)
      const value=intensity(l,f.i,.33,mask,z)
      assert(value>=0&&value<=1)
      assert([0,1].includes(tintIndex(l.formation,z,f.i)))
      if(f.group==='beam')assert(aim(l,f.x,f.i,1.3).every(Number.isFinite))
    }
  }
})
test('Band presets separate the vocal and guitar positions and mirror the chorus',()=>{
  const [,verse,chorus,,solo]=defaults().bank
  for(const [l,target] of [[verse,1],[solo,0]]){
    const lit=fixtures('profile').filter(f=>zone(f).weights[l.formation]>.5)
    assert.equal(lit.length,4)
    assert(lit.every(f=>f.i%3===target))
  }
  for(const f of fixtures('beam')){
    const [x,,z]=aim(solo,f.x,f.i,1.1)
    assert(Math.abs(x-microphones[0][0])<1.15)
    assert.equal(z,microphones[0][2])
    const mirror=fixtures('beam').find(m=>m.x===-f.x&&m.z===f.z)
    const a=aim(chorus,f.x,f.i,1.1),b=aim(chorus,mirror.x,mirror.i,1.1)
    assert.deepEqual(a,[-b[0],b[1],b[2]])
  }
})
test('Stacking rhythm and movement in either order keeps movement geometry',()=>{
  for(const ids of [[4,9],[9,4]]){
    const r=new LiveRig(),base=defaults().bank[4]
    r.command(0,'live',1,null,0,120)
    for(const id of ids)r.command(0,'pad',id,{mode:'hold'},0)
    const mixed=r.mix(base,0)
    assert.equal(mixed.formation,5)
    assert.equal(mixed.rhythm,12)
    assert.equal(mixed.pattern,6)
    r.command(0,'release')
    assert.equal(r.mix(base,0),base)
  }
})
test('Existing custom scenes, cues and clips keep legacy fixture layouts',()=>{
  const data=defaults()
  data.names[1]='開始畫面'
  data.bank[1].mods={101:{pan:-2.5}}
  data.layers=[{id:'abcdef1234567890',at:0,end:2,offset:0,power:70,fadeIn:1,fadeOut:2,name:'solo',track:'beam',look:structuredClone(data.bank[1])}]
  for(const l of [...data.bank.filter(Boolean),...data.cues.map(c=>c.look),data.layers[0].look])delete l.formation
  const next=readShow(data)
  assert.equal(next.names[1],'開始畫面')
  for(const l of [...next.bank.filter(Boolean),...next.cues.map(c=>c.look),next.layers[0].look])assert.equal(l.formation,0)
  assert.deepEqual(next.layers[0].look.mods,data.bank[1].mods)
  assert.deepEqual(readShow(next),next)
})

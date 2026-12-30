import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,readShow,insertCue,cueAt,retime,copy,detailCSV,cueCSV} from '../show.js'
import {readFileSync} from 'node:fs'
import {beamTarget,modulation} from '../motion.js'
import {motion,rhythm} from '../show.js'
import {rig,screens,byID,adjust,plotCSV} from '../rig.js'
import {newClock,advance,aim,intensity,moveFactors,rhythmFactors} from '../motion.js'
import {motionDefaults} from '../show.js'
test('A cue is a snapshot, including independent screens',()=>{
  const s=defaults()
  const look={...s.bank[1],screenR:5}
  insertCue(s,4.12,1,look);look.screenR=0
  assert.equal(cueAt(s,4.11).slot,0)
  assert.equal(cueAt(s,4.12).look.screenR,5)
  assert.equal(cueAt(s,8).slot,1)
  insertCue(s,4.12,2,s.bank[2])
  assert.equal(s.cues.length,7)
  assert.equal(cueAt(s,4.12).slot,2)
  assert.deepEqual(readShow(JSON.parse(JSON.stringify(s))),s)
})
test('Reject invalid or unordered show data',()=>{
  const s=defaults();s.bank[0].sky=200;assert.throws(()=>readShow(s))
  const t=defaults();t.cues.reverse();assert.throws(()=>readShow(t))
})
test('Rig has 224 unique IDs, valid coordinates and an export row per light',()=>{
  assert.equal(rig.length,224)
  assert.equal(byID.size,224)
  assert(rig.every(f=>[f.x,f.y,f.z].every(Number.isFinite)))
  assert.equal(plotCSV().split('\r\n').length,225)
  assert.equal(detailCSV(defaults().bank[0]).split('\r\n').length,225)
})
test('Selections and independent centre LED survive cue edits and show round trip',()=>{
  const s=defaults(),look=copy(s.bank[0])
  s.sets=[{name:'左右',ids:[101,112,703]}]
  assert(adjust(look,s.sets[0].ids,'pan',-25))
  assert(adjust(look,s.sets[0].ids,'color','#6699ff'))
  assert.equal(look.mods[703].pan,undefined)
  assert(!adjust(look,[101,9999],'dim',20))
  assert(!adjust(look,[102],'pan',100))
  look.screenC=8;look.textC='團名'
  insertCue(s,4.5,0,look,'燈位測試')
  adjust(look,[101],'pan',33)
  const c=cueAt(s,4.5)
  assert.equal(c.look.mods[101].pan,-25)
  assert(!retime(s,4.5,{at:8,name:'重複',fade:0}))
  assert(retime(s,4.5,{at:13.24,name:'新段落',fade:34}))
  assert.equal(cueAt(s,13.24).look.fade,34)
  assert.equal(cueAt(s,13.24).look.textC,'團名')
  assert.equal(cueCSV(s).split('\r\n').length,8)
  assert.deepEqual(readShow(JSON.parse(JSON.stringify(s))),s)
  s.bank[1].mods['8888']={dim:0}
  assert.throws(()=>readShow(s))
})
test('V1 workspaces retain original scenes, timings and wing artwork',()=>{
  const s=defaults()
  const convert=({mods,side,back,profile,panel,haze,textL,textC,textR,screenC,...v})=>v
  const bank=s.bank.slice(0,6).map(convert);bank[0].screenL=1;bank[0].sky=17
  const old={bank,bpm:95,cues:[{slot:0,at:3.52,look:bank[0]}]}
  const migrated=readShow(old)
  assert.equal(migrated.bank.length,24)
  assert.equal(migrated.bank[0].sky,17)
  assert.equal(migrated.cues[0].look.screenL,1)
  assert.equal(migrated.cues[0].at,3.52)
  assert.equal(migrated.cues[0].look.screenC,7)
})
test('All screens have matching physical and texture aspect ratios',()=>{
  for(const s of screens){
    const ratio=s.side==='C'?16/9:9/16
    assert(Math.abs(s.width/s.height-ratio)<1e-8)
    assert.equal(s.px/s.py,ratio)
  }
})
test('V2 migration keeps groups, cue levels and existing IDs. Added lights start dark',()=>{
  const original=JSON.parse(readFileSync(new URL('./v2.json',import.meta.url)))
  const s=readShow(original)
  assert.equal(s.version,3)
  assert.deepEqual(s.sets,original.sets)
  for(const [i,cue] of s.cues.entries()){
    for(const [key,value] of Object.entries(original.cues[i].look))assert.deepEqual(cue.look[key],value)
    for(const k of ['roof','wing','strip','apron','laser','smoke','prism','gobo'])assert.equal(cue.look[k],0)
  }
})
test('Every motion and rhythm is finite and the new optics round trip',()=>{
  for(let i=0;i<24;i++)for(const t of [0,.1,1.3,180]){
    for(const [k] of motion.entries())assert(beamTarget(k,10,i,t).every(Number.isFinite))
    for(const [k] of rhythm.entries()){const n=modulation(k,i,t);assert(n>=0&&n<=1.001)}
  }
  const s=defaults()
  const l=Object.assign(s.bank[4],{prism:3,spin:-82,gobo:7,laserMode:4,bladeAngle:-65,screenR:12,fitR:1,smoke:46,wing:75})
  insertCue(s,2,4,l)
  assert.deepEqual(readShow(JSON.parse(JSON.stringify(s))),s)
  s.bank[4].gobo=8;assert.throws(()=>readShow(s))
})
test('Still mode freezes movement, optics, laser and haze, retaining a live copy for editing',()=>{
  const show=defaults(),s=show.bank[2],clock=newClock()
  Object.assign(s,{spin:29,orbit:-46,wind:39,laserSpeed:74,moveRate:7,pattern:17})
  advance(clock,s,4.2,8.4)
  assert(Object.values(clock).every(t=>t!==0))
  s.still={...clock}
  insertCue(show,4,2,s)
  const first=aim(s,6,5,clock.phase)
  for(const t of [1,7,1000]){
    advance(clock,s,t,t*2)
    assert.deepEqual(clock,s.still)
    assert.equal(intensity(s,5,t,1),1)
    assert.deepEqual(aim(s,6,5,clock.phase),first)
  }
  s.still=null
  advance(clock,s,1,2)
  assert.notDeepEqual(aim(s,6,5,clock.phase),first)
  const reloaded=readShow(JSON.parse(JSON.stringify(show)))
  const cue=cueAt(reloaded,4).look
  advance(clock,cue,20,40)
  assert.deepEqual(aim(cue,6,5,clock.phase),first)
  assert.deepEqual(clock,cue.still)
  cue.still.scan=null
  assert.throws(()=>readShow(reloaded))
})
test('Movement multipliers, reversal, old motion paths, independent depth and target mask',()=>{
  const s=defaults().bank[0],c=newClock()
  s.formation=0
  for(let i=0;i<24;i++)for(let pattern=0;pattern<motion.length;pattern++){
    s.pattern=pattern
    const p=beamTarget(pattern,4,i,2)
    assert(aim(s,4,i,2).every((x,k)=>Math.abs(x-p[k])<1e-10))
  }
  for(const [i,v] of moveFactors.entries()){
    s.moveRate=i;s.reverse=0
    advance(c,s,1,2)
    assert(Math.abs(c.phase-s.speed*.018*v)<1e-9)
    s.reverse=1
    advance(c,s,1,2)
    assert.equal(c.phase,0)
  }
  assert.deepEqual(rhythmFactors.slice(0,4),[.25,.5,1,2])
  Object.assign(s,{fxDepth:50,fxMask:1,rhythm:1})
  assert.equal(intensity(s,0,.5,1),.8)
  assert.equal(intensity(s,0,.5,2),1)
  s.fxDepth=0
  assert.equal(intensity(s,0,.5,1),1)
})
test('Legacy v3 rehearsal upgrades without changing stored levels. Angles persist to 0.1°',()=>{
  const old=JSON.parse(readFileSync(new URL('../examples/Tide-rehearsal.json',import.meta.url)))
  const show=readShow(old)
  for(const [index,look] of show.bank.entries())if(look){
    assert.deepEqual(look,{still:null,...motionDefaults,...old.bank[index]})
  }
  const l=show.bank[0]
  assert(adjust(l,[101],'pan',-13.7))
  assert(adjust(l,[101],'zoom',3.4))
  assert(!adjust(l,[101],'tilt',1.03))
  assert.deepEqual(readShow(JSON.parse(JSON.stringify(show))),show)
  l.fxMask=65536
  assert.throws(()=>readShow(show))
})

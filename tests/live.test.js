import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LiveRig,beatAt,tapTempo,padDefs} from '../live.js'
import {analyze,arrange} from '../analysis.js'
import {punk,punkLook} from '../punk.js'
import {defaults,validLook,readShow,insertCue,colors,colorNames} from '../show.js'

test('Punk libraries, palette IDs and cues round-trip without losing VJ or user fixture trims',()=>{
  const s=defaults(),initial=structuredClone(s.bank)
  const look={...s.bank[1],mods:{101:{pan:-1.2}},screenL:9,textR:'海'}
  assert.equal(colors.length,36);assert.equal(colors.length,colorNames.length)
  assert.equal(punk.length,18)
  for(const [i] of punk.entries()){
    const l=punkLook(i,look)
    assert(validLook(l));assert.equal(l.screenL,9);assert.equal(l.textR,'海')
    assert.deepEqual(l.mods,look.mods)
    insertCue(s,i+60,0,l,punk[i].name)
  }
  assert.deepEqual(readShow(s).bank,initial)
  assert.deepEqual(readShow(s).cues,s.cues)
})
test('Momentary holds layer over changing cues, separately from locks and loop gates',()=>{
  const r=new LiveRig(),s=defaults(),before=structuredClone(s)
  const send=(owner,id,mode,period=4)=>r.command(owner,'pad',id,{mode,period},1000)
  for(const owner of [1,2])r.command(owner,'live',1,null,1000,120)
  send(1,0,'latch');send(1,2,'latch');send(2,1,'hold');send(1,15,'loop')
  assert.equal(r.entries.length,3)
  assert.equal(r.mix(s.bank[0],0).palette,12)
  assert.equal(r.mix(s.bank[0],0).laser,100)
  assert.equal(r.mix(s.bank[0],1).laser,0)
  assert.equal(r.mix(s.bank[0],4).laser,100)
  r.command(2,'live',0)
  assert.equal(r.mix(s.bank[1],1).palette,17)
  send(1,2,'latch');send(1,15,'loop')
  assert.equal(r.mix(s.bank[1],1),s.bank[1])
  for(const [i] of padDefs.entries()){
    send(1,i,'hold');assert(validLook(r.mix(s.bank[0],0)));send(1,i,'up')
  }
  assert.deepEqual(s,before)
  assert(!send(1,0,'loop',3));assert(!send(1,16,'hold'));assert(!send(2,0,'hold'))
})
test('Tempo taps use input timestamps and downbeat resets loop phase independently',()=>{
  const times=[]
  assert.equal(tapTempo(times,0),null)
  assert.equal(tapTempo(times,375),160)
  assert.equal(tapTempo(times,425),undefined)
  assert.equal(tapTempo(times,750),160)
  assert.equal(tapTempo(times,2600),null)
  const r=new LiveRig()
  r.command(0,'live',1,null,0,120)
  r.command(0,'tempo',160,'tap',502)
  assert.equal(beatAt(r.clock,877),2)
  r.command(0,'downbeat',null,null,905)
  assert.equal(beatAt(r.clock,1280),1)
})
test('Local onset analysis recovers a fixed test impulse rate, phase and energy change',()=>{
  assert.throws(()=>analyze(new Float32Array(60000),11025))
  for(const tempo of [80,90,100,120,128,150,160,172,180,200]){
    const samples=new Float32Array(11025*32)
    for(let i=.2;i<32;i+=60/tempo)for(let j=0;j<150;j++)
      samples[Math.floor(i*11025)+j]=Math.sin(j*.1)*Math.exp(-j/45)*(i<16?.15:1)
    const r=analyze(samples,11025),rows=arrange(r)
    assert(Math.abs(r.bpm-tempo)<.25,tempo+' estimated as '+r.bpm)
    assert(Math.abs(r.offset-.2)<.025)
    assert(rows[0].level<rows.at(-1).level)
    assert(rows.every((row,i)=>punk[row.preset]&&row.at<32&&(!i||row.at>rows[i-1].at)))
  }
})

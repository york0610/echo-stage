import {test} from 'node:test'
import assert from 'node:assert/strict'
import {changeLayer,layersAt,layerEnd,peakEnvelope,snapTime} from '../layers.js'
import {readShow,defaults,validLook,layerCSV} from '../show.js'

function fixture(){
  const show=defaults()
  const change=(op,data)=>show.layers=changeLayer(show,op,data,{name:'車庫',look:show.bank[2]},validLook)
  const id='1234567890000000',next='abcdeabcde111111'
  change('add',{id,track:'all',at:3.4,end:10})
  return {show,id,next,change}
}
test('Independent light tracks retain captured looks across save, edit, split and undo snapshots',()=>{
  const {show,id,next,change}=fixture()
  const base=structuredClone(show.cues)
  show.bank[2].palette=12
  change('add',{id:next,track:'laser',at:4,end:6})
  const mix=layersAt(show,4.5)
  assert.equal(mix.all.look.palette,7)
  assert.equal(mix.laser.look.palette,12)
  assert.equal(layersAt(show,5,9).laser.look.palette,9)
  assert.equal(layersAt(show,6).laser,undefined)
  assert.equal(layersAt(show,10),null)
  assert.equal(layerEnd(show),10)
  change('edit',{id:next,power:61,fadeIn:5,fadeOut:5,tone:23})
  assert.equal(layersAt(show,4.25).laser.weight,.5)
  assert.equal(layersAt(show,5.75).laser.weight,.5)
  assert.equal(layersAt(show,5.75).laser.look.laser,61)
  const before=layersAt(show,8.5).all
  change('split',{id,at:7,next:'1234123412341234'})
  assert(Math.abs(layersAt(show,8.5).all.clock.phase-before.clock.phase)<1e-8)
  assert.equal(layerCSV(show).split('\r\n').length,4)
  assert.deepEqual(readShow(JSON.parse(JSON.stringify(show))),show)
  assert.deepEqual(show.cues,base)
  const old={...show};delete old.layers
  assert.deepEqual(readShow(old).layers,[])
})
test('Reject timing collisions and invalid snapshot data without changing neighbouring cuts',()=>{
  const {show,id,next,change}=fixture()
  const original=structuredClone(show.layers)
  for(const op of [
    ()=>change('add',{id:next,at:3,end:3.5,track:'all'}),
    ()=>change('edit',{id,at:10}),()=>change('edit',{id,power:110}),
    ()=>change('edit',{id,track:'constructor'}),()=>change('edit',{id,at:NaN}),
    ()=>change('split',{id,at:7,next:id}),()=>change('split',{id,at:3.42,next}),
    ()=>change('add',{id:next,at:10,end:11,track:['beam']})
  ])assert.throws(op)
  assert.deepEqual(show.layers,original)
  change('copy',{id,next,at:10})
  assert.equal(layerEnd(show),16.6)
  change('delete',{id})
  assert.equal(show.layers[0].id,next)
  show.layers[0].look.palette=100
  assert.throws(()=>readShow(show))
})
test('Beat snap honours variable grids, fixed timing, and unrestricted centiseconds',()=>{
  assert.equal(snapTime(2.249,'free',120),2.25)
  assert.equal(snapTime(2.249,'beat',120),2)
  assert.equal(snapTime(1.258,'beat',120,{bpm:120,offset:.2,beats:[.2,.71,1.18,1.6]}),1.18)
  assert.equal(snapTime(1.258,'beat',120,{bpm:120,offset:.2}),1.2)
  const samples=new Float32Array(11025)
  samples[4]=-.8;samples[11024]=1
  const peaks=peakEnvelope(samples,11025)
  assert.equal(peaks.length,60);assert.equal(peaks[0],204);assert.equal(peaks[59],255)
})

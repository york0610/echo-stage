import {test} from 'node:test'
import assert from 'node:assert/strict'
import {adjust,rig} from '../rig.js'
import {changeLevels,fixedLevel,Overrides} from '../fixture-levels.js'
import {defaults,validLook,readShow,insertCue} from '../show.js'
import {changeLayer,layersAt} from '../layers.js'

test('Independent tenths across moving and fixed fixtures, release preserves trims',()=>{
  const look=defaults().bank[0]
  for(const f of rig){
    look[f.group]=0
    adjust(look,[f.id],'dim',25)
    assert(adjust(look,[f.id],'level',48.7))
    assert.equal(Math.round(fixedLevel(look.mods[f.id],2)*1000),487)
    assert(changeLevels(look,[f.id],'follow'))
    assert.deepEqual(look.mods[f.id],{dim:25})
  }
  for(const v of [101,.12,NaN,Infinity,-1,'40',null])assert(!adjust(look,[101],'level',v))
  assert(!changeLevels(look,[101],'sequence',[0,0,90]))
  assert(!changeLevels(look,[101],'sequence',[5,4,90]))
  assert(validLook(look))
})
test('Isolation and ordered effects round-trip through a cue and lighting clip',()=>{
  const show=defaults(),look=show.bank[0],ids=[103,101,701,804]
  adjust(look,[102],'level',80)
  adjust(look,[102],'color','#efeccc')
  changeLevels(look,ids,'isolate')
  assert.equal(look.mods[102].level,undefined)
  assert.equal(look.mods[102].color,'#efeccc')
  assert.equal(look.beam,0)
  changeLevels(look,ids,'sequence',[0,4,100])
  for(const [i,id] of ids.entries()){
    assert.equal(fixedLevel(look.mods[id],i),1)
    assert.equal(fixedLevel(look.mods[id],i+2),0)
    assert.equal(fixedLevel(look.mods[id],i+2,true),1)
  }
  insertCue(show,1,0,look,'Test')
  show.layers=changeLayer(show,'add',{id:'1111111122222222',track:'all',at:1,end:9},{look,name:'Chase'},validLook)
  const restored=readShow(JSON.parse(JSON.stringify(show)))
  assert.deepEqual(restored,show)
  const layer=layersAt(restored,2).all
  assert.equal(layer.musicalBeat,2)
  assert.equal(fixedLevel(layer.look.mods[701],layer.musicalBeat),1)
  changeLevels(look,ids,'steady')
  assert.equal(look.mods[701].level,100)
  assert.equal(look.mods[701].seq,undefined)
  assert.equal(show.cues[1].look.mods[701].seq[1],4)
  restored.cues[1].look.mods[701].seq=[1,0,0,100]
  assert.throws(()=>readShow(restored))
})
test('Only latest controller owns a live dimmer; release and disconnect are scoped',()=>{
  const desk=new Overrides()
  assert(!desk.set(1,[102,10000],1))
  assert(!desk.set(1,[102],-1))
  desk.set(1,[101,102,103],50)
  desk.set(2,[102],0)
  desk.release(1)
  assert.deepEqual(desk.values,{102:0})
  desk.set(2,[102],null)
  assert.deepEqual(desk.values,{})
  desk.set(0,[101],79.7)
  desk.release()
  assert.deepEqual(desk.values,{})
})

import {tr} from './i18n.js'
import {groups} from './rig.js'
import {advance,newClock,rhythmFactors} from './motion.js'
import {fadeProgress,sceneOutput} from './scenes.js'

export const lanes={all:tr('全場燈光'),...groups}
export const roundTime=t=>Math.round(t*100)/100
const validTime=t=>Number.isFinite(t)&&t>=0&&t<=86400&&roundTime(t)===t
const bounded=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
export const layerEnd=show=>(show.layers??[]).reduce((end,c)=>Math.max(end,c.end),0)
export function validateLayers(list,validLook){
  if(!Array.isArray(list)||list.length>300)throw Error(tr('最多可排 300 個燈光片段'))
  const ids=new Set(),ends=new Map()
  for(const c of list){
    if(!c||!Object.hasOwn(lanes,c.track)||typeof c.track!=='string'||typeof c.id!=='string'||!/^[0-9a-f]{16}$/.test(c.id)||ids.has(c.id)||
      typeof c.name!=='string'||!c.name.trim()||c.name.length>48||/[\x00-\x1f]/.test(c.name)||
      !validTime(c.at)||!validTime(c.end)||roundTime(c.end-c.at)<.1||
      !validTime(c.offset)||!bounded(c.fadeIn,100)||!bounded(c.fadeOut,100)||!bounded(c.power,100)||!validLook(c.look))throw Error(tr('片段資料有誤，長度至少 0.1 秒'))
    if(ends.get(c.track)>c.at)throw Error(tr('同一燈軌的片段不可重疊，請移到空白處或換軌'))
    ids.add(c.id);ends.set(c.track,c.end)
  }
  return list
}
export function changeLayer(show,op,data,source,validLook){
  const list=show.layers||[]
  if(!data||typeof data!=='object')throw Error(tr('無效的片段操作'))
  const old=list.find(c=>c.id===data.id)
  if(op!=='add'&&!old)throw Error(tr('這個片段已移除'))
  const next=op==='add'?[...list]:list.filter(c=>c!==old)
  switch(op){
    case 'add':{
      if(!source)throw Error(tr('請先選擇可用的預設'))
      const {id,track,at,end}=data
      const {name,look}=source
      const power=track==='all'?100:look[track]||100
      next.push({id,track,at,end,name,look:structuredClone(look),offset:0,power,fadeIn:look.fade,fadeOut:look.fade})
      break
    }
    case 'edit':{
      const c={...old}
      for(const key of ['track','at','end','name','power','fadeIn','fadeOut'])if(Object.hasOwn(data,key))c[key]=data[key]
      if(data.tone!==undefined)c.look={...old.look,palette:data.tone,laserColor:data.tone,ink:data.tone}
      next.push(c)
      break
    }
    case 'copy':
      next.push(old,{...old,id:data.next,look:structuredClone(old.look),at:data.at,end:roundTime(data.at+(old.end-old.at))})
      break
    case 'split':
      if(!(data.at>old.at&&data.at<old.end))throw Error(tr('請把播放頭移到片段中間'))
      next.push({...old,end:data.at,fadeOut:0},{...old,look:structuredClone(old.look),id:data.next,at:data.at,fadeIn:0,offset:roundTime(old.offset+data.at-old.at)})
      break
    case 'delete':break
    default:throw Error(tr('無效的片段操作'))
  }
  return validateLayers(next.sort((a,b)=>a.at-b.at),validLook)
}

// Clip time is derived from the music transport. Scrubbing back to the same
// instant must reproduce the same movement even after replaying a different cue.
export function layersAt(show,t,tone=-1,plan=null){
  if(!show.layers?.length)return null
  let mix=null
  for(const c of show.layers){
    if(c.at>t)break
    if(c.end<=t)continue
    const span=c.end-c.at,scale=Math.min(1,span*10/Math.max(1,c.fadeIn+c.fadeOut))
    const weight=Math.min(fadeProgress(t,c.at,c.fadeIn*.1*scale),fadeProgress(c.end-t,0,c.fadeOut*.1*scale))
    if(weight<=0)continue
    let look=sceneOutput(c.look,tone,-1)
    if(c.track!=='all')look={...look,[c.track]:c.power}
    const elapsed=t-c.at+c.offset
    const beat=plan?plan(t)-plan(c.at-c.offset):elapsed*show.bpm/60
    const clock=newClock()
    advance(clock,look,elapsed,beat)
    mix??={}
    mix[c.track]={look,clock,beat:beat*rhythmFactors[look.fxRate],musicalBeat:beat,weight,scale:c.track==='all'?c.power*.01:1}
  }
  return mix
}
export function snapTime(t,mode,bpm,plan){
  if(mode==='free')return roundTime(t)
  if(mode==='second')return Math.round(t)
  const grid=plan?.beats
  if(grid?.length&&t>=grid[0]&&t<=grid.at(-1)){
    let l=0,r=grid.length-1
    while(l<r){
      const i=(l+r)>>1
      if(grid[i]<t)l=i+1
      else r=i
    }
    return roundTime(l&&t-grid[l-1]<grid[l]-t?grid[l-1]:grid[l])
  }
  const step=60/(plan?.bpm??bpm),origin=plan?.offset??0
  return roundTime(Math.max(0,origin+Math.round((t-origin)/step)*step))
}
export function peakEnvelope(samples,rate){
  const count=Math.min(24000,Math.ceil(samples.length*60/rate)),peaks=new Uint8Array(count)
  for(let i=0;i<count;i++){
    const end=Math.floor((i+1)*samples.length/count)
    let max=0
    for(let j=Math.floor(i*samples.length/count);j<end;j++)max=Math.max(max,Math.abs(samples[j]))
    peaks[i]=Math.round(Math.min(1,max)*255)
  }
  return Array.from(peaks)
}

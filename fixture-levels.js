import {tr} from './i18n.js'
import {byID,rig,validIDList,validParam,groups} from './rig.js'
import {zone} from './formations.js'

export const order=new Map(rig.map((f,i)=>[f.id,i]))
export const effects=[tr('依序追逐'),tr('反向追逐'),tr('奇偶交替'),tr('中心展開'),tr('同步呼吸')]
export function fixedLevel(mod,beat,still){
  const top=mod.level*.01
  if(!mod.seq||still)return top
  const [kind,beats,phase,depth]=mod.seq
  const wave=.5+.5*Math.cos(2*Math.PI*(beat/beats-phase))
  const factor=kind===4||kind===2?wave:wave**5
  return top*(1-depth*.01*(1-factor))
}
export function nominal(look,id){
  const f=byID.get(id),m=look.mods[id]
  return m?.level??Math.round(look[f.group]*(m?.dim??100)*.1*zone(f).weights[look.formation??0])/10
}
export function changeLevels(look,ids,k,v){
  if(!validIDList(ids))return false
  if(k==='sequence'&&(!Array.isArray(v)||v.length!==3||!validParam('seq',[v[0],v[1],0,v[2]])))return false
  if(!['sequence','steady','follow','isolate'].includes(k))return false
  if(k==='isolate'){
    const active=new Set(ids)
    for(const k of Object.keys(groups))look[k]=0
    for(const [id,m] of Object.entries(look.mods))if(!active.has(+id)){
      delete m.level;delete m.seq
      if(!Object.keys(m).length)delete look.mods[id]
    }
    for(const id of ids)(look.mods[id]??={}).level=100
    return true
  }
  ids.forEach((id,i)=>{
    const m=look.mods[id]??={}
    if(k==='sequence'){
      const [kind,beats,depth]=v,n=ids.length
      const phase=[i/n,(n-1-i)/n,(i%2)*.5,Math.floor(Math.abs(i-(n-1)/2))/Math.ceil(n/2),0][kind]
      m.level??=100
      m.seq=[kind,beats,phase,depth]
    }else{
      delete m.seq
      if(k==='follow')delete m.level
      if(!Object.keys(m).length)delete look.mods[id]
    }
  })
  return true
}

// Live trims never enter the show or undo history. Ownership belongs to the
// most recent desk touching each channel. Losing a desk releases only its trims.
export class Overrides{
  owners=new Map()
  values={}
  set(owner,ids,level){
    if(!validIDList(ids)||level!==null&&!validParam('level',level))return false
    for(const id of ids){
      if(level===null){this.owners.delete(id);delete this.values[id]}
      else{this.owners.set(id,owner);this.values[id]=level}
    }
    return true
  }
  release(owner){
    for(const [id,user] of this.owners)if(user===owner||owner==null){
      this.owners.delete(id);delete this.values[id]
    }
  }
}

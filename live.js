import {tr} from './i18n.js'
import {limit} from './show.js'
import {groupMask} from './formations.js'

// Only the host mixes pads. Neither the show nor its undo history owns any of this state.
export const periods=[1,2,4,8,16]
const hue=palette=>({palette,laserColor:palette})
const move=(pattern,formation,lights)=>({pattern,formation,beam:91,speed:43,width:22,spanX:100,spanZ:100,lag:0,phaseShift:0,still:null,...lights})
const pulse=(rhythm,formation,groups,lights)=>({rhythm,formation,fxDepth:88,fxMask:groupMask(...groups),fxPhase:0,fxLag:0,fxRate:2,still:null,...lights})
export const padDefs=[
  [tr('琥珀'),'#ffb345',hue(13)],[tr('緋紅'),'#ff596e',hue(12)],[tr('電紫'),'#bc89ff',hue(17)],[tr('冰藍'),'#4cdcff',hue(15)],
  [tr('開扇'),'#62e5c6',move(6,5,{apron:76,sky:61,roof:54,width:32})],
  [tr('交叉'),'#62e5c6',move(1,3,{side:65,wing:66,width:17})],
  [tr('波浪'),'#62e5c6',move(7,8,{strip:76,pixel:58,back:78,speed:35})],
  [tr('花冠'),'#62e5c6',move(17,4,{roof:60,wing:71,speed:29,width:19})],
  [tr('脈衝'),'#b199ff',pulse(1,5,['beam','apron','back','pixel'],{beam:87,apron:70,back:88,pixel:78})],
  [tr('交替'),'#b199ff',pulse(12,4,['wing','strip','side','panel','beam'],{wing:83,strip:87,side:75,panel:60,fxRate:3})],
  [tr('追逐'),'#b199ff',pulse(8,5,['beam','apron','pixel','roof'],{beam:94,apron:74,pixel:78,roof:78})],
  [tr('流星'),'#b199ff',pulse(14,8,['beam','side','strip','wing','pixel'],{beam:82,side:72,strip:95,wing:80,pixel:56})],
  [tr('白閃'),'#f5f6ff',{palette:5,formation:7,beam:91,back:96,roof:98,apron:88,crowd:72,rhythm:0,vj:24}],
  [tr('觀眾燈'),'#ffba7b',{crowd:100,foot:58,apron:56}],
  [tr('煙霧'),'#9ec3e7',{smoke:67,haze:81,wind:42}],
  [tr('雷射'),'#ff86b9',{laser:100,laserMode:1,laserSpan:57,laserSpeed:31}]
]
export const padKeys='1234QWERASDFZXCV'

export function tapTempo(times,stamp){
  if(stamp-times.at(-1)>1600)times.length=0
  if(stamp-times.at(-1)<220)return
  times.push(stamp)
  if(times.length>6)times.shift()
  return times.length===1?null:limit(Math.round(60000*(times.length-1)/(stamp-times[0])),40,240)
}

export const beatAt=(clock,now)=>clock.beat+(now-clock.at)*clock.bpm/60000
export const loopOn=(entry,beat)=>entry.mode!=='loop'||((beat-entry.start)%entry.period+entry.period)%entry.period<.5

export class LiveRig {
  users=new Set()
  entries=[]
  clock={at:0,bpm:120,beat:0}
  output={}
  get enabled(){return this.users.size>0}
  snapshot(now){
    return {enabled:this.enabled,beat:beatAt(this.clock,now),bpm:this.clock.bpm,manual:this.manual,following:!!this.following,
      entries:this.entries.map(({id,mode,period,start})=>({id,mode,period,start}))}
  }
  reset(bpm,now){
    this.entries=[]
    this.manual=false;this.following=false
    this.clock={bpm,beat:0,at:now}
  }
  command(owner,op,id,value,now,bpm){
    if(op==='live'){
      if(id===1){
        if(!this.enabled)this.reset(bpm,now)
        this.users.add(owner)
      }else if(id===0){
        if(!this.users.delete(owner))return false
        this.entries=this.entries.filter(e=>e.owner!==owner)
      }else return false
      return true
    }
    if(op==='clearPads'){this.entries=[];return true}
    if(!this.users.has(owner))return false
    const beat=beatAt(this.clock,now)
    switch(op){
      case 'tempo':{
        if(!Number.isFinite(id)||id<40||id>240)return false
        this.manual=true;this.following=false
        this.clock={at:now,beat:value==='tap'?Math.round(beat):beat,bpm:id}
        break
      }
      case 'downbeat':
        this.manual=true;this.following=false
        this.clock={at:now,beat:0,bpm:this.clock.bpm}
        for(const e of this.entries)e.start=0
        break
      case 'release':
        this.entries=this.entries.filter(e=>e.owner!==owner||e.mode!=='hold')
        break
      case 'pad':{
        if(!Number.isInteger(id)||!padDefs[id])return false
        const mode=value?.mode
        const mine=e=>e.owner===owner&&e.id===id&&e.mode==='hold'
        if(mode==='up'){
          this.entries=this.entries.filter(e=>!mine(e))
          break
        }
        if(!['hold','latch','loop'].includes(mode))return false
        if(mode==='loop'&&!periods.includes(value.period))return false
        if(mode==='hold'){
          if(this.entries.some(mine))return false
        }else{
          const old=this.entries.find(e=>e.id===id&&e.mode!=='hold')
          // One latched colour, movement and rhythm each. The last four accents stack.
          this.entries=this.entries.filter(e=>e.mode==='hold'||(e.id!==id&&(id>=12||(e.id>>2)!==(id>>2))))
          if(old?.mode===mode&&(mode!=='loop'||old.period===value.period))break
        }
        this.entries.push({id,mode,owner,period:mode==='loop'?value.period:0,start:beat})
        break
      }
      default:return false
    }
    return true
  }
  mix(base,beat){
    let result=base,shape
    for(const e of this.entries){
      if(!loopOn(e,beat))continue
      if(result===base)result=Object.assign(this.output,base)
      const effect=padDefs[e.id][2]
      Object.assign(result,effect)
      // Movement owns beam geometry when a rhythm pad is stacked with it.
      if(e.id>=4&&e.id<8||e.id===12)shape=effect.formation
    }
    if(shape!==undefined)result.formation=shape
    return result
  }
}

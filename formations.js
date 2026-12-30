import {tr} from './i18n.js'
import {rig,groups,microphones} from './rig.js'

// Geometry, not address order, determines neighbours. In particular the two
// wing ladders run vertically, while the two rows of heads run horizontally.
export const formations=[tr('原始排列'),tr('外框逆光'),tr('主唱留白'),tr('雙排交錯'),tr('左右對答'),tr('中央放射'),tr('吉他定點'),tr('高空扇面'),tr('垂直光牆')]
const rows=new Map(),plans=new Map()
const bits=Object.fromEntries(Object.keys(groups).map((name,i)=>[name,1<<i]))
export const groupMask=(...names)=>names.reduce((mask,k)=>{
  if(!Object.hasOwn(bits,k))throw new Error(tr('未知燈組 ')+k)
  return mask|bits[k]
},0)
export const counts=Object.fromEntries(Object.keys(groups).map(k=>[k,0]))
for(const f of rig){
  counts[f.group]++
  const vertical=['wing','strip','side'].includes(f.group)||f.group==='pixel'&&f.y>1||f.group==='crowd'&&f.y<16
  const key=f.group+'-'+f.name+(vertical?Math.sign(f.x):'')
  if(!rows.has(key))rows.set(key,{vertical,fixtures:[]})
  rows.get(key).fixtures.push(f)
}
function weight(layout,f,r,rank,rear){
  const k=f.group
  const focus=k==='profile'?f.i%3:0
  switch(layout){
    case 1: // keep the centre of the rig open
      if(['beam','sky','roof','apron','back'].includes(k))return r>.53?1:r>.29?.18:0
      if(k==='wash')return .22+.78*r
      if(k==='wing'||k==='side')return rank%2?.25:1
      break
    case 2:
    case 6:{
      const solo=layout===6
      if(k==='profile')return focus===(solo?0:1)?1:.06
      if(k==='beam')return rear&&r>.45&&r<.9?.86:0
      if(k==='front'||k==='wash'||k==='foot'||k==='back'){
        const d=Math.abs(f.x-microphones[solo?0:1][0])
        const fill=k==='front'?(solo?.26:.46):.12
        return fill+(1-fill)*Math.exp(-d*d/(solo?22:30))
      }
      break
    }
    case 3:
      if(k==='beam')return (rank%2===Number(rear))?1:.09
      if(['wing','apron','side','strip','roof','back'].includes(k))return rank%2?1:.26
      break
    case 4:
      if(k==='beam')return rear?.42:1
      if(k==='side'||k==='wing')return rank%3===1?.25:1
      break
    case 5:
      if(k==='beam')return rear?.38:1
      if(k==='wing'||k==='side')return rank%2?.38:1
      break
    case 7:
      if(k==='beam')return !rear&&r>.36?.88:.12
      if(k==='sky'||k==='roof')return rank%2?.58:1
      if(k==='wing')return rank%2?.09:1
      break
    case 8:
      if(k==='beam')return rear?1:.07
      if(k==='strip'||k==='wing'||k==='side')return rank%2?.08:1
      break
  }
  return 1
}
for(const {vertical,fixtures} of rows.values()){
  const n=fixtures.length
  fixtures.sort((a,b)=>vertical?a.y-b.y:a.x-b.x)
  fixtures.forEach((f,j)=>{
    const rear=f.group==='beam'&&f.z<2
    const rank=vertical?j:Math.floor(Math.abs(j-(n-1)/2))
    const radius=n===1?0:vertical?j/(n-1):Math.abs(2*j/(n-1)-1)
    const sign=Math.sign(f.x)||1
    plans.set(f.id,{rank,radius,sign,rear,n,j,vertical,
      line:vertical?(sign<0?1:0):Number(rear),
      weights:formations.map((_,layout)=>weight(layout,f,radius,rank,rear))})
  })
}
export const zone=f=>plans.get(f.id)
export const beamZones=rig.filter(f=>f.group==='beam').map(zone)
export function tintIndex(layout,z,i){
  if(!layout)return i%2
  if(layout===4)return Number(z.sign>0)
  if(layout===3)return (z.rank+z.line)%2
  if(layout===1||layout===5||layout===7)return Number(z.radius>.56)
  return Number(z.rear||z.rank%3===2)
}
// Map each row onto a shared 12-step musical phrase. Even the eight-head
// side towers start and end a chase on the same beats as the roof and apron.
export function phaseIndex(layout,z,rhythm){
  if(rhythm===12)return z.sign<0?0:6
  if(rhythm===3)return (z.rank+Number(z.rear))%2
  if(rhythm===5||rhythm===8)return Math.round(5.5+z.radius*5.5)
  if(layout===4)return z.sign<0?0:6
  if(layout===5||layout===7)return z.radius*11
  return (z.j*12/z.n+(z.rear?6:0))%12
}

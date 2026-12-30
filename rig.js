import {tr} from './i18n.js'
// Origin at deck centre. X positive audience right, Y up, Z downstage. Units in metres.
export const groups={beam:tr('搖頭光束'),wash:tr('染色燈'),front:tr('樂手面光'),foot:tr('台口腳燈'),sky:tr('天空光束'),crowd:tr('觀眾燈'),pixel:tr('像素燈條'),side:tr('側塔光束'),profile:tr('切割燈'),back:tr('逆光燈'),panel:tr('矩陣面板'),roof:tr('屋頂光束'),wing:tr('翼塔搖頭'),apron:tr('地排扇燈'),strip:tr('翼幕燈條'),laser:tr('雷射')}
export const types={beam:'Beam',wash:'Zoom wash',front:'Key light',foot:'Footlight',sky:'Sky beam',crowd:'Blinder',pixel:'Pixel bar',side:'Side beam',profile:'Profile',back:'Backlight',panel:'Hybrid panel',roof:'Roof beam',wing:'Wing spot',apron:'Floor fan',strip:'Wing LED bar',laser:'Virtual laser'}
// The structural grid is shared by the deck, rig, screen centres and CSV coordinates.
export const scale={x:1.32,y:1.27,z:1.32}
// Downstage microphone positions in audience order. Shared with focus palettes.
export const microphones=[[-5.75,1.44,3.1],[.31,1.52,4.48],[5.75,1.44,3.1]]
export const screens=[
  {side:'L',width:7.56,height:13.44,x:-25.66,y:8.02,z:4.65,px:540,py:960},
  {side:'C',width:24.32,height:13.68,x:0,y:7.09,z:-7.44,px:1280,py:720},
  {side:'R',width:7.56,height:13.44,x:25.66,y:8.02,z:4.65,px:540,py:960}
]
export const rig=[]
const rounded=x=>Number(x.toFixed(2))
const xs=(n,length)=>Array.from({length:n},(_,i)=>length*(i/(n-1)-.5))
function row(group,name,points){
  const start=rig.filter(f=>f.group===group).length
  points.forEach(([x,y,z],n)=>{
    const i=n+start,id=100*(1+Object.keys(groups).indexOf(group))+i+1
    rig.push({id,i,group,name,x:rounded(x*scale.x),y:rounded(y*scale.y),z:rounded(z*scale.z),moving:!['pixel','panel','crowd','foot','strip','laser'].includes(group)})
  })
}
const rail=(n,len,y,z)=>xs(n,len).map(x=>[x,y,z])
const wings=(n,left,right,y,z)=>[-1,1].flatMap(s=>xs(n,right-left).map(x=>[s*(left+right)/2+x,y,z]))
row('beam',tr('LX1 前桁架'),rail(12,21,12.83,5))
row('beam',tr('LX2 中桁架'),rail(12,20,12.15,.25))
row('wash',tr('LX3 後桁架'),rail(16,21,11.46,-3.6))
row('front',tr('FOH 面光架'),rail(8,19,12.35,6.35))
row('foot',tr('DS 台口'),rail(12,21,.23,5.88))
row('sky',tr('翼塔頂'),wings(6,14.7,24.5,14.12,3.65))
row('crowd',tr('台口上緣'),rail(8,20,13.53,5.55))
row('crowd',tr('左右側塔'),[-1,1].flatMap(s=>[2.1,4.8,7.5,10.2].map(y=>[s*11.53,y,4.86])))
row('pixel',tr('台唇'),rail(16,21.75,-.19,6.16))
row('pixel',tr('翼塔線條'),[-1,1].flatMap(s=>[2.05,4.85,7.65,10.45].map(y=>[s*24.63,y,3.81])))
for(const side of [-1,1])row('side',side<0?tr('觀眾左塔'):tr('觀眾右塔'),Array.from({length:8},(_,i)=>[side*10.86,1.28+i*1.38,4.18]))
row('profile',tr('LX2 定點'),rail(12,21.75,13.24,.3))
row('back',tr('US 後台地排'),rail(12,20,.42,-3.82))
row('panel',tr('翼塔矩陣'),wings(4,15.5,23.6,12.3,3.68))
row('roof',tr('中央屋頂'),rail(12,24,17.22,5.7))
row('wing',tr('雙翼外排'),[-1,1].flatMap(s=>Array.from({length:8},(_,i)=>[s*23.68,1.77+i*1.31,4.02])))
row('apron',tr('台口內排'),rail(12,19.2,.35,4.14))
row('strip',tr('雙翼內排'),[-1,1].flatMap(s=>Array.from({length:8},(_,i)=>[s*15.46,1.77+i*1.31,3.88])))
row('laser',tr('前桁架與翼塔'),[-21.7,-15,-8.4,-3,3,8.4,15,21.7].map(x=>[x,Math.abs(x)>12?12.9:11.7,5.87]))
export const byID=new Map(rig.map(f=>[f.id,f]))
export const bounds={dim:[0,100],pan:[-60,60],tilt:[-45,45],zoom:[1,55]}
export const isInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
export const validIDList=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=rig.length&&new Set(ids).size===ids.length&&ids.every(i=>byID.has(i))
export const validParam=(k,v)=>k==='color'?typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v):
  k==='level'?Number.isFinite(v)&&v>=0&&v<=100&&Number.isInteger(v*10):
  k==='seq'?Array.isArray(v)&&v.length===4&&isInt(v[0],0,4)&&[1,2,4,8,16,32].includes(v[1])&&Number.isFinite(v[2])&&v[2]>=0&&v[2]<1&&isInt(v[3],0,100):
  Object.hasOwn(bounds,k)&&Number.isFinite(v)&&v>=bounds[k][0]&&v<=bounds[k][1]&&Number.isInteger(v*(k==='dim'?1:10))
export function adjust(look,ids,k,value){
  if(!validIDList(ids)||k==='seq'||(k!=='reset'&&!validParam(k,value)))return false
  for(const id of ids){
    if(k==='reset')delete look.mods[id]
    else if(byID.get(id).moving||['dim','color','level'].includes(k)){
      const spec=look.mods[id]??={}
      spec[k]=value
    }
  }
  return true
}
export const csvCell=x=>{
  const s=String(x).replaceAll('"','""')
  return '"'+(/^\s*[=+@-]/.test(s)&&typeof x!=='number'?"'":'')+s+'"'
}
export const csv=rows=>'\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')
export const plotCSV=()=>csv([['Fixture ID',tr('燈組'),tr('類型'),tr('位置'),tr('X m (觀眾右+)'),tr('Y m (高度)'),tr('Z m (台口+)'),tr('可調角度')],...rig.map(f=>[f.id,groups[f.group],types[f.group],f.name,f.x,f.y,f.z,f.moving?tr('是'):tr('否')])])

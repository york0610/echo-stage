import {tr} from './i18n.js'
import {groups,byID,isInt,validIDList,validParam,csv,rig} from './rig.js'
import {validateLayers,lanes} from './layers.js'
import {formations,groupMask} from './formations.js'
export {groups}
export const colors=[['#83dafc','#466aff'],['#ffab62','#ff4231'],['#a795ff','#fc4f92'],['#4dffd3','#198acb'],['#fff4de','#ffac66'],['#f7fbff','#b9d9ff'],
  ['#ff265b','#6b24ff'],['#2c78ff','#ff9b35'],['#04e8ff','#ff4ec5'],['#d8ff27','#15cc91'],['#ff636c','#ffcc9e'],['#8756ff','#19ffd0'],
  ['#ff2727','#ff2727'],['#ffbf41','#ffbf41'],['#11e899','#11e899'],['#12d5ff','#12d5ff'],['#1764ff','#1764ff'],['#bd58ff','#bd58ff']]
export const colorNames=['冰藍','夕陽','莓紫','翡翠','暖白','冷白','紫紅','橙藍','霓虹','萊姆','珊瑚','極光','純紅','琥珀','純綠','水藍','純藍','純紫'].map(tr)
for(const [name,a,b] of [
  [tr('紅白警戒'),'#ff193d','#fff6df'],[tr('酸綠毒紫'),'#b6ff00','#9626ff'],[tr('破音橙藍'),'#ff4e00','#244cff'],
  [tr('鋼鐵冰白'),'#aaccff','#f7fcff'],[tr('桃紅電綠'),'#ff188c','#37ff67'],[tr('深紅靛藍'),'#e60029','#3723cc'],
  [tr('硫磺黑金'),'#ffcf12','#ac4504'],[tr('血橙桃紅'),'#ff3f09','#ff0080'],[tr('青白電弧'),'#01ffdf','#edfaff'],
  [tr('純洋紅'),'#ff0c96'],[tr('鈉燈橙'),'#ff5c0a'],[tr('螢光黃'),'#eeff00'],[tr('毒液綠'),'#86ff00'],
  [tr('翡翠青'),'#00ffd9'],[tr('深海藍'),'#003bff'],[tr('紫外光'),'#751aff'],[tr('胭脂紅'),'#cb0038'],[tr('鎢絲暖橘'),'#ff9452']
]){
  colorNames.push(tr(name));colors.push([a,b??a])
}
export const titles=['開場','主歌','副歌','間奏','獨奏','謝幕']
export const motion=['扇形','交叉','搖擺','定點','圓周','八字','開合','波浪','平掃','雙螺旋','聚合','剪刀','鏡像弧','蝶翼','鐘擺','蛇行','光簾','花冠'].map(tr)
export const rhythm=['恆亮','脈動','追逐','奇偶交替','呼吸','雙向追逐','隨機星光','分區輪轉','中心擴散','階梯波','慢起快落','雙峰','左右對答','柔波','流星'].map(tr)
export const clips=['日輪','山海','光隧','流線','影片 A','影片 B','關閉','星環','字卡','圖片 A','圖片 B','圖片 C','圖片 D'].map(tr)
export const gobos=['開放','星芒','蜂巢','百葉','漩渦','光環','花瓣','方格'].map(tr)
export const prisms=['直通','三稜鏡','六稜鏡','八稜鏡'].map(tr)
export const laserModes=['扇面','交叉網','隧道','波浪','平行掃描'].map(tr)
export const targets=['搖頭＋切割','搖頭光束','切割燈'].map(tr)
// Preserve the four original rhythm indices in previously exported shows.
export const fxRates=['¼×','½×','1×','2×','¹⁄₁₆×','⅛×','4×']
export const moveRates=['¹⁄₁₆×','⅛×','¼×','½×','1×','2×','4×','8×']
export const originalMask=Object.keys(groups).reduce((mask,k,i)=>['beam','foot','side','wing','roof','apron','strip'].includes(k)?mask|1<<i:mask,0)
export const motionDefaults={formation:0,moveRate:4,reverse:0,spanX:100,spanZ:100,offsetX:0,offsetZ:0,phaseShift:0,lag:0,
  fxDepth:100,fxPhase:0,fxLag:0,fxMask:originalMask}
const extras={...motionDefaults,roof:0,wing:0,apron:0,strip:0,laser:0,laserMode:0,laserSpeed:34,laserSpan:52,laserColor:3,
  smoke:0,wind:32,gobo:0,spin:0,opticTarget:0,prism:0,spread:40,orbit:22,bladeL:0,bladeR:0,bladeT:0,bladeB:0,bladeAngle:0,
  fitL:0,fitC:0,fitR:0,fxRate:2}
export const fxDefaults={gobo:0,spin:0,prism:0,orbit:22,spread:40,bladeL:0,bladeR:0,bladeT:0,bladeB:0,bladeAngle:0,laser:0,smoke:0}
export const options={formation:formations,pattern:motion,rhythm,gobo:gobos,prism:prisms,laserMode:laserModes,opticTarget:targets,fxRate:fxRates,moveRate:moveRates}
const range=l=>[0,l.length-1]
export const keys={...Object.fromEntries(Object.keys(extras).map(k=>[k,[0,100]])),
  ...Object.fromEntries(Object.entries(options).map(([k,list])=>[k,range(list)])),
  palette:range(colors),ink:range(colors),laserColor:range(colors),fade:[0,100],
  ...Object.fromEntries(Object.keys(groups).map(k=>[k,[0,100]])),
  reverse:[0,1],spanX:[0,160],spanZ:[0,160],offsetX:[-120,120],offsetZ:[-80,80],phaseShift:[-180,180],lag:[-90,90],
  fxPhase:[-180,180],fxLag:[-90,90],fxMask:[0,(1<<Object.keys(groups).length)-1],
  speed:[0,100],width:[0,100],haze:[0,100],screenL:range(clips),screenC:range(clips),screenR:range(clips),
  vj:[0,100],rate:[0,100],spin:[-100,100],orbit:[-100,100],bladeAngle:[-90,90],fitL:[0,1],fitC:[0,1],fitR:[0,1]}
export const limit=(x,min,max)=>Math.min(max,Math.max(min,x))
export const clean=(s,n=24)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f]/g,'').slice(0,n):''
export const copy=o=>structuredClone(o)
const extra=()=>({...extras,still:null,side:55,profile:50,back:65,panel:48,haze:56,screenC:7,mods:{},textL:'浪潮',textC:'ECHO',textR:'共鳴'})
// Every look specifies the complete rig. No inherited audience lights, colour
// or prism from another song. Groups not listed here are intentionally dark.
export function concertLook(palette,formation,lights,activity,fx={}){
  const dark=Object.fromEntries(Object.keys(groups).map(k=>[k,0]))
  return {...extra(),...dark,formation,palette,ink:palette,laserColor:palette,pattern:0,rhythm:0,
    speed:24,width:24,fade:8,smoke:15,haze:50,fxDepth:66,fxMask:groupMask(...activity.split(' ')),
    screenL:8,screenR:8,vj:64,rate:22,...lights,...fx}
}
export function bandLooks(){
  return [
    concertLook(4,1,{front:66,back:77,beam:60,roof:74,wing:62,side:40,strip:46,wash:28,foot:18,pixel:25},'roof wing strip',
      {speed:15,width:23,rhythm:4,fxDepth:38,fade:15,haze:58,vj:72}),
    concertLook(3,2,{front:83,profile:52,beam:55,wash:46,back:70,strip:28,pixel:25,foot:21},'beam back pixel',
      {pattern:12,rhythm:13,speed:13,width:36,fade:18,screenL:1,screenR:1,screenC:3,vj:48,smoke:12}),
    concertLook(7,5,{front:75,back:86,beam:94,wash:52,roof:82,wing:77,sky:63,apron:82,strip:54,pixel:62,panel:44,crowd:12},'beam apron roof pixel wing strip',
      {pattern:6,speed:51,width:30,rhythm:8,fxDepth:65,fade:3,screenL:2,screenR:2,screenC:2,smoke:24,haze:63}),
    concertLook(2,4,{front:55,side:82,beam:76,wing:64,strip:52,wash:33,back:55,panel:39,pixel:51},'side beam wing strip panel pixel',
      {pattern:13,rhythm:12,speed:31,width:19,fade:8,screenL:3,screenR:3,screenC:7,smoke:25,haze:57}),
    concertLook(24,6,{front:75,profile:94,wash:21,beam:56,back:81,foot:24,strip:19},'beam back',
      {pattern:3,speed:8,width:18,rhythm:4,fxDepth:30,fade:12,screenL:0,screenR:0,screenC:6,vj:36,smoke:16}),
    concertLook(21,7,{front:89,back:87,wash:58,profile:36,beam:77,sky:91,roof:94,wing:78,apron:70,pixel:60,strip:61,foot:38,crowd:32},'beam sky roof apron wing',
      {pattern:0,speed:21,width:39,rhythm:4,fxDepth:32,fade:20,screenC:8,vj:80,haze:60,smoke:24})
  ]
}
export function defaults(){
  const bank=bandLooks()
  const cues=[0,8,20,32,40,52].map((at,i)=>({at,slot:i,name:titles[i],look:copy(bank[i])}))
  return {version:3,media:[null,null,null,null],bank:[...bank,...Array(18).fill(null)],names:[...titles,...Array(18).fill('')],cues,layers:[],bpm:120,sets:[],title:'ECHO FESTIVAL'}
}
const record=o=>o&&typeof o==='object'&&!Array.isArray(o)
const label=(x,n=24)=>typeof x==='string'&&x.length<=n&&x===clean(x,n)
export function validLook(o){
  if(!record(o)||Object.keys(o).length!==Object.keys(keys).length+5||!Object.entries(keys).every(([k,range])=>isInt(o[k],...range)))return false
  if(o.still!==null&&(!record(o.still)||Object.keys(o.still).length!==6||!['phase','spin','orbit','drift','scan','mist'].every(k=>Number.isFinite(o.still[k])&&Math.abs(o.still[k])<1e9)))return false
  if(!['textL','textC','textR'].every(k=>label(o[k],20))||!record(o.mods))return false
  return Object.entries(o.mods).every(([id,m])=>String(+id)===id&&byID.has(+id)&&record(m)&&(!m.seq||m.level!=null)&&Object.entries(m).every(([k,v])=>validParam(k,v)))
}
export function readShow(data){
  const fail=()=>{throw Error(tr('演出檔格式不正確'))}
  if(!data||!isInt(data.bpm,40,240)||!Array.isArray(data.bank)||!Array.isArray(data.cues)||data.cues.length>300)fail()
  const old=data.version===undefined&&data.bank.length===6
  const upgrade=l=>l===null?null:old?{...extra(),...l}:{still:null,...(data.version===2?extras:motionDefaults),...l}
  const base=defaults()
  if(!old&&![2,3].includes(data.version))fail()
  const media=data.version===3?data.media:base.media
  if(!Array.isArray(media)||media.length!==4||!media.every(v=>v===null||typeof v==='string'&&/^[a-f0-9]{32}$/.test(v)))fail()
  const bank=old?[...data.bank.map(upgrade),...Array(18).fill(null)]:data.bank.map(upgrade)
  const {names,sets,title}=old?base:data
  if(bank.length!==24||!bank.every((l,i)=>i>=6&&l===null||validLook(l))||!Array.isArray(names)||names.length!==24||!names.every((n,i)=>label(n)&&(!bank[i]||n))||!label(title)||!title)fail()
  if(!Array.isArray(sets)||sets.length>24||!sets.every(s=>s&&label(s.name)&&s.name&&validIDList(s.ids)))fail()
  const cues=data.cues.map((c,i)=>{
    if(!c||!Number.isFinite(c.at)||c.at<0||c.at>86400||(i&&c.at<=data.cues[i-1].at)||!isInt(c.slot,0,23))fail()
    const name=old?names[c.slot]:c.name,l=upgrade(c.look)
    if(!label(name,48)||!name||!validLook(l))fail()
    return {at:c.at,slot:c.slot,name,look:l}
  })
  if(data.layers!==undefined&&!Array.isArray(data.layers))fail()
  const layers=validateLayers((data.layers??[]).map(c=>({...c,look:upgrade(c?.look)})),validLook)
  return {version:3,media,bank,names,cues,layers,bpm:data.bpm,sets:sets.map(({name,ids})=>({name,ids})),title}
}
export const layerCSV=show=>csv([[tr('燈軌'),tr('片段'),tr('起點秒'),tr('終點秒'),tr('淡入秒'),tr('淡出秒'),tr('亮度 %'),tr('配色')],
  ...show.layers.map(c=>[lanes[c.track],c.name,c.at,c.end,c.fadeIn/10,c.fadeOut/10,c.power,colorNames[c.look.palette]])])
export const cueAt=(show,t)=>show.cues.findLast(c=>c.at<=t)
export function insertCue(show,t,slot,look,name){
  const at=Math.round(t*100)/100
  const cues=show.cues.filter(c=>c.at!==at)
  if(cues.length>=300||!Number.isFinite(at)||at<0||at>86400)return false
  cues.push({at,slot,name:clean(name,48)||show.names[slot]||'新場景',look:copy(look)})
  show.cues=cues.sort((a,b)=>a.at-b.at)
  return true
}
export function retime(show,from,{at,name,fade}){
  const c=show.cues.find(q=>q.at===from)
  if(!c||!clean(name,48)||!Number.isFinite(at)||at<0||at>86400||!isInt(fade,0,100))return false
  at=Math.round(at*100)/100
  if(show.cues.some(q=>q!==c&&q.at===at))return false
  c.name=clean(name,48);c.at=at;c.look.fade=fade
  show.cues.sort((a,b)=>a.at-b.at);return true
}
export const cueCSV=show=>csv([['Cue',tr('秒'),tr('名稱'),tr('淡入秒數'),tr('左幕'),tr('中幕'),tr('右幕'),tr('燈光配色'),tr('動作'),tr('節奏'),tr('光學燈組'),'Gobo',tr('稜鏡'),tr('煙霧 %'),tr('雷射效果'),...Object.values(groups),tr('個別設定燈數'),tr('恆亮不動'),tr('速度 %'),tr('移動倍率'),tr('方向'),tr('節奏倍率'),tr('深度 %'),tr('節奏燈組'),tr('水平幅度 %'),tr('縱深幅度 %'),tr('左右 m'),tr('前後 m'),tr('動作相位°'),tr('逐燈延遲°'),tr('明暗相位°'),tr('逐燈明暗差°')],
  ...show.cues.map(({at,name,look:l},i)=>[i+1,at,name,l.fade/10,...['L','C','R'].map(s=>l['screen'+s]===8?l['text'+s]:clips[l['screen'+s]]),colors[l.palette].join('/'),motion[l.pattern],rhythm[l.rhythm],targets[l.opticTarget],gobos[l.gobo],prisms[l.prism],l.smoke,laserModes[l.laserMode],...Object.keys(groups).map(k=>l[k]),Object.keys(l.mods).length,l.still?tr('是'):tr('否'),l.speed,moveRates[l.moveRate],l.reverse?tr('反向'):tr('正向'),fxRates[l.fxRate],l.fxDepth,Object.values(groups).filter((_,i)=>l.fxMask&(1<<i)).join('/'),l.spanX,l.spanZ,l.offsetX/10,l.offsetZ/10,l.phaseShift,l.lag,l.fxPhase,l.fxLag])])
export const detailCSV=look=>csv([['ID',tr('燈組'),tr('燈組 %'),tr('單燈比例 %'),tr('顏色'),tr('水平偏移°'),tr('垂直偏移°'),tr('光束角°'),tr('獨立亮度 %'),tr('效果'),tr('拍數'),tr('相位 °'),tr('深度 %')],...rig.map(f=>{
  const m=look.mods[f.id]??{}
  return [f.id,groups[f.group],look[f.group],m.dim??100,m.color??tr('跟隨燈組'),m.pan??0,m.tilt??0,m.zoom??tr('預設'),m.level??tr('跟隨'),...(m.seq?[effects[m.seq[0]],m.seq[1],m.seq[2]*360,m.seq[3]]:['','','',''])]
})])
import {effects} from './fixture-levels.js'

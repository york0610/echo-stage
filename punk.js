import {tr} from './i18n.js'
import {copy,bandLooks,concertLook,titles} from './show.js'

// All three banks start from a dark rig. Keep the old IDs for audio suggestions,
// tablet commands and the order of the one-pass rehearsal.
function preset(name,palette,formation,lights,activity,settings){
  return {name,look:concertLook(palette,formation,lights,activity,settings)}
}
export const punk=[
  preset('地下暖場',35,1,
    {front:53,wash:21,beam:40,back:68,strip:32,side:24,foot:16},
    'back strip',{pattern:3,rhythm:4,fxDepth:42,speed:9,width:31,smoke:22,fade:14}),
  preset('車庫破音',20,3,
    {front:62,beam:87,side:66,foot:52,back:76,pixel:45,wing:43,strip:48},
    'beam side foot strip',{pattern:1,rhythm:3,fxDepth:72,speed:38,width:22,haze:61,fade:3}),
  preset('紅白衝撞',18,4,
    {front:75,beam:91,side:70,back:84,roof:68,wing:88,strip:76,apron:62,pixel:70,crowd:12},
    'side wing strip pixel apron',{pattern:11,rhythm:12,fxRate:3,fxDepth:87,width:20,speed:45,haze:62,fade:0}),
  preset('人浪開扇',26,5,
    {front:72,beam:94,back:72,wash:39,wing:61,sky:73,apron:78,panel:42,pixel:71,crowd:22},
    'beam apron sky pixel panel',{pattern:6,rhythm:8,fxDepth:72,width:38,speed:44,haze:59,fade:4}),
  preset('吉他獨白',23,6,
    {front:68,profile:100,wash:29,beam:64,back:88,foot:32,strip:14},
    'back beam',{pattern:3,rhythm:4,fxDepth:33,width:25,speed:12,smoke:17,haze:44,fade:8}),
  preset('尾奏全開',21,7,
    {front:78,wash:43,beam:83,sky:96,roof:94,wing:85,back:81,apron:82,pixel:67,panel:53,strip:64,crowd:28},
    'sky roof apron strip',{pattern:0,rhythm:1,width:35,speed:36,fxDepth:74,haze:68,smoke:24,fade:1}),
  preset('髒綠地下室',30,8,
    {front:51,back:88,wash:17,beam:56,foot:32,strip:44,side:36},
    'beam strip foot',{pattern:16,rhythm:13,fxDepth:65,speed:17,width:17,smoke:43,haze:69,fade:10}),
  preset('毒紫反拍',19,4,
    {front:60,beam:67,side:71,wing:78,strip:60,back:69,panel:52},
    'side wing strip panel',{pattern:12,rhythm:12,fxRate:3,fxPhase:180,speed:34,width:21,fxDepth:86,fade:2}),
  preset('雙踩暴走',23,3,
    {front:68,beam:90,back:81,foot:57,roof:75,wing:62,apron:89,pixel:68},
    'beam foot apron pixel',{pattern:9,rhythm:5,fxRate:3,fxDepth:88,speed:54,width:16,smoke:21,haze:60,fade:0}),
  preset('硬核斷拍',34,8,
    {front:55,beam:82,back:64,side:82,foot:48,strip:72,panel:53},
    'beam side foot strip panel',{pattern:16,rhythm:10,fxDepth:98,width:14,speed:22,smoke:30,haze:65,fade:0}),
  preset('圍圈衝撞',22,5,
    {front:62,beam:79,wash:24,back:62,wing:60,strip:48,roof:51,laser:31},
    'wing roof strip',{pattern:4,rhythm:7,fxDepth:73,speed:43,width:17,laserMode:2,laserSpeed:21,laserSpan:35,haze:53,fade:4}),
  preset('鐵幕落下',21,8,
    {front:41,back:74,beam:72,strip:45,foot:11,wing:38},
    'beam strip',{pattern:16,rhythm:0,speed:7,width:12,haze:72,smoke:37,fade:9}),
  preset('藍夜序曲',32,2,
    {front:68,wash:38,profile:56,back:69,beam:60,strip:28,pixel:29},
    'back strip pixel',{pattern:14,rhythm:13,fxDepth:52,speed:12,width:36,haze:54,smoke:21,fade:16}),
  preset('滑板疾走',24,4,
    {front:66,beam:81,foot:47,wing:69,side:56,back:63,pixel:73,strip:44},
    'wing side foot pixel strip',{pattern:8,rhythm:12,fxDepth:82,speed:55,reverse:1,width:23,fade:3}),
  preset('霓虹吶喊',25,3,
    {front:69,beam:81,back:75,apron:67,strip:81,panel:65,pixel:57,laser:36},
    'panel strip pixel apron',{pattern:13,rhythm:11,width:19,speed:41,laserMode:3,laserSpan:42,laserSpeed:24,haze:55,fade:3}),
  preset('全場合唱',22,5,
    {front:85,beam:88,wash:57,back:74,sky:65,wing:57,roof:73,apron:47,strip:68,pixel:57,crowd:37},
    'beam sky roof strip',{pattern:0,rhythm:4,fxDepth:34,width:45,speed:22,haze:54,fade:7}),
  preset('青光返場',26,1,
    {front:70,beam:84,back:75,sky:67,wing:81,roof:88,strip:54,pixel:61},
    'beam wing roof pixel',{pattern:15,rhythm:14,fxDepth:76,width:17,speed:35,prism:1,opticTarget:1,spread:29,orbit:15,haze:62,fade:4}),
  preset('最後一擊',18,7,
    {front:84,beam:91,back:84,roof:100,sky:96,wing:91,apron:86,foot:53,strip:64,pixel:68,crowd:44},
    'roof sky',{pattern:0,rhythm:0,speed:0,width:33,haze:63,smoke:26,fade:0})
]
export const builtins=[...punk,...bandLooks().map((look,i)=>({look,name:titles[i]}))]
export function punkLook(id,current){
  const look=copy(builtins[id].look)
  for(const k of ['mods','screenL','screenC','screenR','fitL','fitC','fitR','textL','textC','textR','vj','ink','rate'])look[k]=copy(current[k])
  return look
}

// Localize built-in names for display only. Cue, preset and clip files retain the original name.
const presetLabels=new Set(builtins.map(p=>p.name))
export const displayName=name=>presetLabels.has(name)?tr(name):name

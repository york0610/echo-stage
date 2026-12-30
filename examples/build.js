import {defaults,insertCue,copy,readShow,cueCSV,detailCSV} from '../show.js'
import {adjust,plotCSV,rig} from '../rig.js'
import {writeFileSync} from 'node:fs'
import {deepStrictEqual} from 'node:assert'
const save=(file,data)=>writeFileSync(new URL(file,import.meta.url),data)
const show=defaults()
const select=predicate=>rig.filter(predicate).map(f=>f.id)
const groups={
  '左翼天空':select(f=>f.group==='sky'&&f.x<0),
  '右翼天空':select(f=>f.group==='sky'&&f.x>0),
  '兩側塔架':select(f=>f.group==='side'),
  '主唱定點':select(f=>f.group==='profile'&&f.i%3===1),
  '吉他定點':select(f=>f.group==='profile'&&f.i%3!==1),
  '前排奇數':select(f=>f.group==='beam'&&f.i<12&&f.id%2===1),
  '前排偶數':select(f=>f.group==='beam'&&f.i<12&&f.id%2===0),
  '後排光束':select(f=>f.group==='beam'&&f.i>=12),
  '台口輪廓':select(f=>f.group==='foot'||f.group==='pixel'&&f.i<16)
}
show.sets=Object.entries(groups).map(([name,ids])=>({name,ids}))
function preset(i,base,name,values){
  show.names[i]=name
  const l=show.bank[i]=Object.assign(copy(show.bank[base]),values)
  return (g,k,v)=>adjust(l,groups[g],k,v)
}
const intro=preset(6,0,'暖場字卡',{textL:'潮聲',textC:'TIDE',textR:'現場',screenC:8,beam:20,side:8,crowd:0,panel:10,sky:0,fade:25})
intro('台口輪廓','color','#f5a367')
const solo=preset(7,4,'主唱暖區',{profile:97,front:40,wash:24,beam:0,side:3,screenC:7,vj:30,fade:18})
solo('主唱定點','zoom',11);solo('主唱定點','color','#ffd4a6');solo('吉他定點','dim',0)
const sea=preset(8,1,'海岸逆光',{palette:0,side:72,back:88,sky:42,pattern:0,speed:16,fade:20,screenC:1})
sea('兩側塔架','color','#587aff');sea('後排光束','color','#eeb978')
const hook=preset(9,2,'副歌雙色',{palette:7,screenC:7,screenL:3,screenR:3,pattern:11,fade:3,sky:90,laser:25,laserSpan:68,laserMode:0,laserColor:15,spread:28,smoke:33,roof:90})
hook('左翼天空','color','#ff7f50');hook('右翼天空','color','#43b3ff')
hook('前排奇數','color','#43b3ff');hook('前排偶數','color','#ff7f50')
const guitar=preset(10,4,'吉他段落',{profile:90,side:14,pixel:68,back:35,fade:9,screenC:3})
guitar('主唱定點','dim',0);guitar('吉他定點','color','#ffe3ad');guitar('吉他定點','zoom',14)
preset(11,5,'謝幕留字',{palette:4,screenC:8,textC:'TIDE',screenL:8,textL:'謝謝',screenR:8,textR:'再見',crowd:80,sky:69,fade:31})
const floor={wash:7,profile:92,beam:0,foot:0,sky:0,side:0,apron:0,back:0,front:0,vj:12,smoke:0,haze:12,opticTarget:2,bladeL:0,bladeR:0}
preset(12,4,'星芒投影',{...floor,gobo:1,spin:20,palette:8})
for(const f of rig.filter(f=>f.group==='profile')){
  adjust(show.bank[12],[f.id],'zoom',10)
  if(![0,4,8].includes(f.i))adjust(show.bank[12],[f.id],'dim',0)
}
preset(13,4,'切扉斜窗',{...floor,gobo:0,spin:0,bladeL:56,bladeR:56,bladeAngle:32,bladeT:19,bladeB:19,palette:11})
for(const f of rig.filter(f=>f.group==='profile')){
  adjust(show.bank[13],[f.id],'zoom',9)
  if(![0,3,8,11].includes(f.i))adjust(show.bank[13],[f.id],'dim',0)
}
preset(14,1,'六稜鏡',{beam:92,prism:2,spread:47,orbit:30,pattern:6,speed:37,width:10,haze:83,smoke:19,screenC:7,palette:8})
preset(15,3,'煙霧逆光',{smoke:91,wind:61,gobo:0,profile:0,beam:25,foot:54,back:98,apron:91,haze:65,palette:11})
preset(16,1,'雷射隧道',{laser:80,laserMode:2,laserColor:14,laserSpan:53,laserSpeed:25,beam:0,side:10,haze:87,smoke:30,screenC:2,vj:32})
preset(17,1,'交叉光網',{laser:62,laserMode:1,laserColor:8,laserSpan:74,laserSpeed:40,roof:60,wing:61,strip:74,pattern:9,beam:48,palette:8})
show.title='TIDE FESTIVAL';show.bpm=112;show.cues=[]
for(const [at,slot,name] of [[0,6,'暖場字卡'],[8,0,'鼓點進場'],[16,7,'主唱第一句'],[41,8,'預副歌逆光'],[57,9,'副歌雙色'],[82,3,'間奏'],[98,7,'第二段主歌'],[123,8,'預副歌逆光'],[139,9,'副歌雙色'],[165,10,'吉他獨奏'],[187,9,'最後副歌'],[214,11,'謝幕留字']])insertCue(show,at,slot,show.bank[slot],name)
deepStrictEqual(readShow(JSON.parse(JSON.stringify(show))),show)
save('Tide-rehearsal.json',JSON.stringify(show,null,2))
save('Tide-cues.csv',cueCSV(show))
save('Tide-chorus.csv',detailCSV(show.bank[9]))
save('Fixture-list.csv',plotCSV())

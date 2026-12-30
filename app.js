import {tr,setupLanguage,peerText} from './i18n.js'
import {prepare,library,saveAsset,assemble,restore} from './images.js'
import {colors,options,colorNames,fxDefaults,groups,keys,clips,titles,limit,defaults,readShow,cueAt,insertCue,copy,clean,retime,cueCSV,detailCSV} from './show.js'
import {paint} from './visuals.js'
import {motionDefaults} from './show.js'
import {newClock,advance,rhythmFactors} from './motion.js'
import {adjust,validIDList,plotCSV} from './rig.js'
import {editForm,download,programmer,precise,dynamics} from './desk.js'
import {beatAt,LiveRig,loopOn} from './live.js'
import {performanceDeck} from './pads.js'
import {punk,builtins,punkLook,displayName} from './punk.js'
import {setupMonitor} from './monitor.js'
import {musicGuide} from './assist.js'
import {songBeat} from './analysis.js'
import {fadeTimes,lengths,sceneChanged,sceneOutput,stepDuration} from './scenes.js'
import {layerCSV,validLook} from './show.js'
import {changeLayer,layersAt,layerEnd} from './layers.js'
import {cutEditor} from './editor.js'
import {sceneGraph,meters} from './pad-art.js'
import {deskLink} from './connection.js'
import {changeLevels,Overrides} from './fixture-levels.js'
setupLanguage()
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)]
const remote=location.pathname==='/pad'
document.body.classList.toggle('remote',remote)
if(remote)$('stage').remove()
const button=(parent,label,fn)=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b
}
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
let toastTimer
function toast(msg){
  $('toast').hidden=false;$('toast').textContent=msg;clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').hidden=true,3200)
}
function modal(title){
  $('title').textContent=title;$('content').replaceChildren();$('modal').showModal()
  return $('content')
}
const storeKey='echo-fest-03'
let show=defaults()
if(!remote)try{
  const old=localStorage.getItem(storeKey)??localStorage.getItem('echo-fest-02')??localStorage.getItem('echo-fest-01')
  if(old)show=readShow(JSON.parse(old))
}catch{toast(tr('無法讀取先前進度，已使用範例。'))}
const music=new Audio(),movies=[document.createElement('video'),document.createElement('video')]
const monitor=remote?setupMonitor(music,$('monitorAudio'),toast):null
let trackFile,trackId=0
for(const v of movies){v.muted=true;v.loop=true;v.playsInline=true}
let state={show,t:0,duration:60,playing:false,slot:0,look:copy(show.bank[0]),auto:true,black:false,master:100,video:[false,false],edited:false,canUndo:false}
Object.assign(state,{track:null,assist:0,analysisStatus:'',fadeTime:10,tone:-1,run:null,stepBeats:8})
let toneKey='',resume,stepEnd=0,pendingFade
if(!remote)try{
  const stored=Number(localStorage.getItem('echo-fade')??10)
  if(fadeTimes.includes(stored))state.fadeTime=stored
}catch{}
const outputLook=(look=state.look)=>sceneOutput(look,state.tone,state.fadeTime)
function setTone(id){
  state.tone=id;dirty=true
  if(toneKey)try{localStorage.setItem(toneKey,String(id))}catch{}
}
function setFade(id){
  // A second control can arrive before the next frame. Keep the duration that
  // belonged to the previous selection, unless a new scene is selected too.
  const current=outputLook()
  if(sceneChanged(pendingFade,state.look,current)){
    pendingFade={base:state.look,palette:current.palette,ink:current.ink,laserColor:current.laserColor,fade:current.fade}
  }
  state.fadeTime=id;dirty=true
  try{localStorage.setItem('echo-fade',String(id))}catch{}
}
let ws, paired={links:[],count:0,sharing:false},lastCue,side='both',tab='lights',dirty=true,rev=0
const history=[]
const lightClock=newClock()
const live=new LiveRig()
const overrides=new Overrides(),watching=new Set()
state.overrides=overrides.values
let fxBeat=0
const photos=library(()=>{if(!remote){sentRev=-1;broadcast()}update()},toast)
const destinations=side=>side==='both'?'LCR':side==='wings'?'LR':side
async function importImage(k,v){
  if(!Number.isInteger(k)||k<0||k>3||!['both','wings','L','R','C'].includes(v?.side))return
  try{
    const id=await saveAsset(v.asset)
    checkpoint();show.media[k]=id;persist()
    await photos.load(show.media)
    execute(['clip',9+k,v.side])
    toast(tr('圖片 ')+('ABCD'[k])+tr(' 已載入'))
  }catch{toast(tr('圖片無法儲存，請檢查圖片或瀏覽器儲存空間。'))}
}
let batch='',lastChange=0
function checkpoint(key='',lookOnly=false){
  const stamp=performance.now()
  if(!key||key!==batch||stamp-lastChange>500){
    history.push({...(lookOnly?{}:{show:copy(show)}),look:copy(state.look),slot:state.slot,edited:state.edited,punk:state.punk,auto:key==='layers'&&state.auto})
    if(history.length>16)history.shift()
  }
  batch=key;lastChange=stamp;state.canUndo=true
}
let loaded=false,base=0,started=0,editing=false
const rehearsalLength=()=>Math.max(60,(show.cues.at(-1)?.at??0)+5,layerEnd(show))
function persist(){
  if(!show.layers.some(c=>c.id===state.loopCut))state.loopCut=null
  if(!loaded)state.duration=Math.max(rehearsalLength(),state.t)
  try{localStorage.setItem(storeKey,JSON.stringify(show))}catch{toast(tr('無法自動儲存，請匯出演出檔。'))}
  rev++;dirty=true
}
function syncAuto(force=false){
  if(!state.auto)return
  const c=cueAt(show,state.t)
  if(force||c!==lastCue){
    state.slot=c?.slot??0;state.punk=null
    state.look=copy(c?.look??show.bank[0])
    fxBeat=state.t*show.bpm/60*rhythmFactors[state.look.fxRate]
    state.edited=false;lastCue=c
  }
}
function stopRun(restore=true){
  if(!state.run)return
  if(restore){
    Object.assign(state,resume)
    syncAuto(true)
  }
  resume=null;state.run=null
}
function previewStep(index,now){
  const planned=state.run.kind==='song'
  const id=planned?guide.plan.rows[index].preset:index
  state.run.index=index
  state.punk=id
  state.look=punkLook(id,resume.look)
  state.edited=false
  const bpm=live.enabled?live.clock.bpm:guide.plan?.bpm??show.bpm
  stepEnd=now+stepDuration(state.stepBeats,bpm,outputLook().fade)
}
function startRun(kind){
  const planned=kind==='song'
  if(planned&&(!loaded||!guide.plan))return
  stopRun()
  state.loopCut=null
  resume={look:state.look,punk:state.punk,slot:state.slot,edited:state.edited,auto:state.auto}
  state.auto=false
  state.run={kind,index:0,count:planned?guide.plan.rows.length:punk.length}
  if(planned){
    live.manual=false;state.assist=state.assist||55
    seek(0)
    if(!state.playing)togglePlay()
  }
  previewStep(0,performance.now())
}
function advanceRun(now){
  const r=state.run
  if(r.kind==='song'){
    if(state.t>=state.duration)stopRun()
    else{
      const index=Math.max(0,guide.plan.rows.findLastIndex(row=>row.at<=state.t))
      if(index===r.index)return
      previewStep(index,now)
    }
  }else{
    if(now<stepEnd)return
    if(r.index+1>=r.count)stopRun()
    else previewStep(r.index+1,now)
  }
  update();broadcast()
}
function seek(t){
  state.t=limit(t,0,state.duration)
  if(loaded)music.currentTime=state.t
  base=state.t;started=performance.now()
  alignClock(started)
  syncAuto(true)
}
function alignClock(now){
  const plan=guide.plan
  const following=!!(plan&&state.assist&&(!live.enabled||!live.manual))
  if(following){
    live.clock={bpm:plan.bpm,at:now,beat:songBeat(state.t,plan)}
  }
  if(live.following!==following||following&&deck.enabled) {
    live.following=following
    deck.render(live.snapshot(now))
  }
}
function stop(){
  music.pause();state.playing=false
}
async function togglePlay(){
  if(state.playing){stop();return}
  if(state.t>=state.duration)seek(0)
  if(loaded){
    try{await music.play()}catch{toast(tr('請在電腦按一次播放，允許瀏覽器播放音樂。'));return}
  }
  started=performance.now();base=state.t;state.playing=true;alignClock(started)
  update();broadcast()
}
function execute([op,k,v],source=0){
  const num=Number.isFinite(k)
  if(state.run){
    if(['loadCue','undo','slot','punk','clear','alignMusic','layer'].includes(op))stopRun()
    else if((op==='set'&&k!=='master'&&!(k==='palette'&&state.tone>=0))||['auto','levels','fixture','fxClear','clip','card','fit','still','resetMotion','fxToggle','save'].includes(op))stopRun(false)
  }
  switch(op){
    case 'loopCut':{
      const clip=show.layers.find(c=>c.id===k)
      state.loopCut=clip&&clip.end<=state.duration+.005?clip.id:null
      if(state.loopCut){
        stopRun();state.auto=true;seek(clip.at)
        if(!state.playing)togglePlay()
      }
      break
    }
    case 'layer':{
      try{
        if(v?.rev!==rev)throw Error(tr('編排已更新，請再操作一次'))
        let item
        if(k==='add'){
          const id=v.source
          if(id===-1)item={look:outputLook(),name:lookName()}
          else if(Number.isInteger(id)&&id>=0&&id<24&&show.bank[id])item={look:outputLook(show.bank[id]),name:show.names[id]}
          else if(Number.isInteger(id)&&builtins[id-24])item={look:outputLook(punkLook(id-24,state.look)),name:builtins[id-24].name}
        }
        const next=changeLayer(show,k,v,item,validLook)
        if(loaded&&next.some(c=>c.end>state.duration+.005&&!show.layers.includes(c)&&k!=='delete'))throw Error(tr('片段超出歌曲長度'))
        batch='';checkpoint('layers');show.layers=next
        if(!state.auto){state.auto=true;syncAuto(true)}
        persist()
      }catch(error){
        toast(error.message)
        if(source&&ws?.readyState===1)ws.send(JSON.stringify({state:{cutNotice:error.message}}))
      }
      break
    }
    case 'sceneFade':
      if(!fadeTimes.includes(k))return
      setFade(k);break
    case 'tone':
      if(!Number.isInteger(k)||k< -1||k>=colors.length)return
      setTone(k);break
    case 'stepBeats':
      if(!lengths.includes(k))return
      state.stepBeats=k;break
    case 'preview':
      if(k==='stop')stopRun()
      else if(k==='all'||k==='song')startRun(k)
      else return
      break
    case 'assist':
      if(!Number.isInteger(k)||k<0||k>100)return
      state.assist=k;alignClock(performance.now());break
    case 'alignMusic':
      if(!guide.realign(k,v,k==='restore'))return
      live.manual=false;alignClock(performance.now());break
    case 'followMusic':
      if(!guide.plan)return
      live.manual=false;alignClock(performance.now());break
    case 'punk':
      if(!Number.isInteger(k)||!builtins[k])return
      checkpoint('punk',true);state.look=punkLook(k,state.look);state.auto=false;state.punk=k;state.edited=false;break
    case 'slot':
      if(!Number.isInteger(k)||!show.bank[k])return
      checkpoint('',true)
      state.slot=k;state.punk=null;state.look=copy(show.bank[k]);state.auto=false;state.edited=false;break
    case 'set':
      if(k==='master'&&Number.isFinite(v)){state.master=limit(Math.round(v),0,100);break}
      if(!Object.hasOwn(keys,k)||!Number.isFinite(v))return
      if(k==='palette'&&state.tone>=0){setTone(limit(Math.round(v),...keys.palette));break}
      if((k==='ink'||k==='laserColor')&&state.tone>=0){
        state.look=outputLook()
        setTone(-1)
      }
      if(k==='fade')setFade(-1)
      checkpoint(k,true);state.look[k]=limit(Math.round(v),...keys[k])
      state.auto=false;state.edited=true;break
    case 'image':importImage(k,v);return
    case 'imageClear':
      if(!Number.isInteger(k)||k<0||k>3)return
      checkpoint();show.media[k]=null;persist();photos.load(show.media);break
    case 'fit':
      if(![0,1].includes(k)||!['both','wings','L','C','R'].includes(v))return
      checkpoint()
      for(const dest of destinations(v))state.look['fit'+dest]=k
      state.auto=false;state.edited=true;break
    case 'fxClear':
      checkpoint();Object.assign(state.look,fxDefaults);state.auto=false;state.edited=true;break
    case 'still':
      checkpoint()
      state.look.still=state.look.still?null:copy(lightClock)
      state.auto=false;state.edited=true;break
    case 'resetMotion':
      checkpoint();Object.assign(state.look,motionDefaults,{fxRate:2})
      state.auto=false;state.edited=true;break
    case 'fxToggle':
      if(!Number.isInteger(k)||k<0||k>=Object.keys(groups).length)return
      checkpoint();state.look.fxMask^=1<<k;state.auto=false;state.edited=true;break
    case 'clip':
    case 'card':{
      if(!['both','wings','L','C','R'].includes(v))return
      if(op==='clip'?(!num||!Number.isInteger(k)||!clips[k]):!clean(k,20))return
      checkpoint()
      for(const s of ['L','C','R'])if(v==='both'||v===s||v==='wings'&&s!=='C'){
        state.look['screen'+s]=op==='card'?8:k
        if(op==='card')state.look['text'+s]=clean(k,20)
      }
      state.auto=false;state.edited=true;break
    }
    case 'save':
      if(!Number.isInteger(k)||k<0||k>=24||!clean(v))return
      checkpoint();show.names[k]=clean(v);show.bank[k]=copy(outputLook());state.slot=k;state.punk=null;state.auto=false;state.edited=false;persist();break
    case 'record':{
      const at=num?k:state.t
      if(at<0||at>86400)return
      checkpoint()
      if(!insertCue(show,at,state.slot,outputLook(),v)){toast(tr('最多支援 300 個 Cue'));return}
      persist();syncAuto(true);break
    }
    case 'delete':
      if(!num)return
      checkpoint();show.cues=show.cues.filter(c=>c.at!==k);persist();syncAuto(true);break
    case 'clear':checkpoint();show.cues=[];state.auto=false;persist();break
    case 'watch':
      if(source&&k===1)watching.add(source)
      else watching.delete(source)
      return
    case 'override':
      if(!(source===0&&k==='clear')&&!live.users.has(source))return
      if(k==='clear')overrides.release()
      else if(!overrides.set(source,k,v))return
      break
    case 'levels':
      if(!v||!validIDList(k))return
      checkpoint('',true)
      if(!changeLevels(state.look,k,v.k,v.v))return
      state.auto=false;state.edited=true;break
    case 'fixture':
      if(!v||!validIDList(k))return
      checkpoint('mod-'+v.k+'-'+k.join(','),true)
      if(!adjust(state.look,k,v.k,v.v))return
      state.auto=false;state.edited=true;break
    case 'locate':
      if(validIDList(k))draw?.locate(k)
      return
    case 'group':{
      if(!clean(k)||!validIDList(v))return
      const match=show.sets.find(s=>s.name===clean(k))
      if(!match&&show.sets.length>=24)return
      checkpoint()
      if(match)match.ids=v
      else show.sets.push({name:clean(k),ids:v})
      persist();break
    }
    case 'removeGroup':
      checkpoint();show.sets=show.sets.filter(s=>s.name!==k);persist();break
    case 'title':
      if(!clean(k))return
      checkpoint();show.title=clean(k);persist();break
    case 'editCue':
      if(!num||!v)return
      checkpoint()
      const oldFade=show.cues.find(c=>c.at===k)?.look.fade
      if(!retime(show,k,v))return
      if(oldFade!==v.fade)setFade(-1)
      persist();syncAuto(true);break
    case 'loadCue':
      if(!num||k<0||k>state.duration)return
      if(!v)stop()
      state.auto=true;seek(k);break
    case 'undo':{
      const saved=history.pop()
      if(!saved)return
      batch='';if(saved.show)show=saved.show
      Object.assign(state,saved,{canUndo:history.length>0});if(saved.show)photos.load(show.media)
      if(state.auto)syncAuto(true)
      if(saved.show)persist()
      break
    }
    case 'auto':state.auto=!state.auto;syncAuto(true);break
    case 'black':state.black=!state.black;break
    case 'bpm':
      if(!num)return
      checkpoint("bpm");show.bpm=limit(Math.round(k),40,240);persist();break
    case 'play':togglePlay();break
    case 'seek':if(num)seek(k);break
    default:
      if(op==='live'&&k===0){
        if(v==='disconnect')watching.delete(source)
        const before=overrides.owners.size
        overrides.release(source)
        if(before!==overrides.owners.size)scheduleDesk()
      }
      if(live.command(source,op,k,v,performance.now(),show.bpm)){
        if(op==='live'&&k===1&&live.users.size===1)alignClock(performance.now())
        const snapshot=live.snapshot(performance.now())
        deck.render(snapshot)
        if(paired.count&&ws?.readyState===1)ws.send(JSON.stringify({state:{pads:snapshot}}))
      }
      return
  }
  if(op==='set'||op==='fixture'||op==='seek'||op==='override')scheduleDesk(op==='fixture'||op==='override')
  else{update();broadcast()}
}
let queued=false,fixturesOnly=true
function scheduleDesk(narrow=false){
  fixturesOnly=fixturesOnly&&narrow
  if(queued)return
  queued=true
  requestAnimationFrame(()=>{
    const quick=fixturesOnly
    queued=false;fixturesOnly=true
    if(quick)refreshFixtures()
    else update()
    broadcast(quick)
  })
}
function refreshFixtures(){
  if(!heldOpen()&&tab!=='patch'&&!deck.enabled)return update()
  displayOverrides()
  renderProgram()
  $('undo').disabled=!state.canUndo
  const text=state.auto?tr('Cue 自動中'):tr('接回 Cue')
  if($('auto').textContent!==text){$('auto').textContent=text;$('auto').classList.toggle('active',state.auto)}
  if(!state.auto&&state.edited&&!$('now').textContent.endsWith(' *'))$('now').textContent=tr('手動   ')+displayName(lookName())+' *'
}
function cmd(...args){
  if(!remote)return execute(args)
  if(ws?.readyState!==1||!state.received)return toast(tr('等候同步，操作未送出'))
  // Let a tap immediately following a scrub use the new playhead, even before
  // the host finishes drawing the next stage frame.
  if(args[0]==='seek'&&Number.isFinite(args[1])){
    state.t=limit(args[1],0,state.duration)
    updateTransport()
  }
  ws.control(args)
}
let sentRev=-1
function broadcast(quick=false){
  if(!paired.count||ws?.readyState!==1||ws.bufferedAmount>120000)return
  if(quick&&sentRev===rev){
    ws.send(JSON.stringify({state:{fixtureUpdate:true,mods:state.look.mods,overrides:state.overrides,edited:state.edited,canUndo:state.canUndo,auto:state.auto}}))
    return
  }
  const snapshot={...state,rev,phase:lightClock.phase,fxBeat,live:live.snapshot(performance.now())}
  if(sentRev!==rev)snapshot.musicPlan=guide.plan
  if(sentRev<0)snapshot.peaks=guide.peaks
  if(sentRev===rev)delete snapshot.show
  else snapshot.show={...show,previews:photos.thumbs,bank:show.bank.map(l=>l?Object.fromEntries(['palette','pattern',...meters].map(k=>[k,l[k]])):null),
    layers:show.layers.map(c=>({...c,look:{palette:c.look.palette}})),
    cues:show.cues.map(c=>({...c,look:{palette:c.look.palette,fade:c.look.fade,screenC:c.look.screenC,still:!!c.look.still}}))}
  ws.send(JSON.stringify({state:snapshot}))
  sentRev=rev
}
function connect(){
  if(remote&&!location.hash){$('link').textContent=tr('請掃描電腦上的配對碼');return}
  ws=deskLink({remote,label:$('link'),ready(){deck.rejoin();syncWatch(true)},lost(final){
    if(remote){state.received=false;deck.disconnected();if(final)monitor.stop();else monitor.suspend()}
    else{
      watching.clear()
      for(const id of live.users)if(id!==0){live.command(id,'live',0);overrides.release(id)}
      deck.render(live.snapshot(performance.now()))
      displayOverrides()
    }
  },receive(msg){
    if(remote&&msg.state?.fixtureUpdate){
      const {mods,overrides,edited,canUndo,auto}=msg.state
      state.look.mods=mods;Object.assign(state,{overrides,edited,canUndo,auto})
      refreshFixtures()
    }else if(remote&&msg.state?.levels){
      if(subscribed)renderProgram.meter(msg.state.levels)
    }else if(remote&&msg.state?.cutNotice){
      toast(peerText(msg.state.cutNotice))
    }else if(remote&&msg.state?.pads){
      deck.render(msg.state.pads)
    }else if(remote&&msg.state?.tick){
      if(state.received){state.t=msg.state.t;lightClock.phase=msg.state.phase;fxBeat=msg.state.fxBeat;monitor.receive(state);updateTransport()}
    }else if(remote&&msg.state){
      if(msg.state.rev!==rev||!state.received||state.duration!==msg.state.duration||msg.state.tone!==state.tone||msg.state.fadeTime!==state.fadeTime)dirty=true
      state=msg.state;state.received=true;rev=state.rev;show=state.show??show
      lightClock.phase=state.phase;fxBeat=state.fxBeat
      deck.render(state.live)
      if('musicPlan' in state)guide.receive(state.musicPlan,'peaks' in state?state.peaks:guide.peaks)
      monitor.receive(state)
      if(state.show)photos.load(show.media,show.previews)
      update()
    }else if(!remote){
      if(msg.stream&&/^[a-f0-9]{32}$/.test(msg.stream))fetch('/monitor/'+msg.stream,{method:'POST',body:trackFile??null}).catch(()=>{})
      if(msg.cmd)execute(msg.cmd,msg.source)
      if(msg.error)toast(msg.error.endsWith(' 無法開啟連線')?msg.error.split(' ')[0]+tr(' 無法開啟連線'):tr(msg.error))
      if(msg.links){
        paired=msg;sentRev=-1;$('link').textContent=msg.count?'● '+msg.count+tr(' 台控台已連線'):msg.sharing?tr('● 等待平板'):tr('● 本機模式')
        if($('modal').open&&$('title').textContent===tr('平板配對'))pairUI()
        broadcast()
      }
    }
  }})
}
function pairUI(){
  const el=modal(tr('平板配對'))
  const p=document.createElement('p')
  p.textContent=paired.sharing?tr('Android 平板連上同一個 Wi-Fi，掃描 QR 碼，用 Chrome 開啟。請勿分享此連結。'):tr('只在信任的私人網路開啟。配對後，持有連結的人可以控制本次演出。')
  el.append(p)
  for(const {img,url} of paired.links){
    const pic=new Image();pic.src=img;pic.alt=tr('控台配對 QR 碼')
    const code=document.createElement('code');code.textContent=url;el.append(pic,code)
  }
  button(el,paired.sharing?tr('停止配對並斷線'):tr('開啟區網配對'),()=>{
    if(ws.readyState===1)ws.send(JSON.stringify({share:!paired.sharing}))
    else toast(tr('請先啟動本機伺服器'))
  })
}
$('pair').onclick=pairUI
$('files').onclick=()=>{
  const el=modal(tr('演出檔'))
  const p=document.createElement('p');p.textContent=tr('自動儲存於本機瀏覽器。演出檔含場景、圖片、BPM 與 Cue，音樂及影片請在電腦重新選取。');el.append(p)
  button(el,tr('舞台名稱'),()=>editForm(api,tr('舞台名稱'),[[tr('上方招牌'),show.title]],name=>{
    if(!name)return tr('請輸入名稱')
    cmd('title',name)
  }))
  button(el,tr('燈位 CSV'),()=>download('fixture-list.csv',plotCSV()))
  button(el,tr('當前燈光 CSV'),()=>download('scene-levels.csv',detailCSV(outputLook())))
  button(el,tr('Cue 表 CSV'),()=>download('cue-list.csv',cueCSV(show)))
  button(el,tr('燈光片段 CSV'),()=>download('light-clips.csv',layerCSV(show)))
  button(el,tr('匯出 JSON'),async()=>{
    try{download('echo-fest.json',JSON.stringify(await assemble(show)),'application/json')}
    catch(e){p.textContent=e.message}
  })
  button(el,tr('匯入演出檔'),()=>$('import').click())
  button(el,tr('復原範例'),()=>replaceShow(defaults()))
  if(loaded)button(el,tr('移除音樂'),()=>{removeMusic();$('modal').close()})
}
async function replaceShow(next,assets){
  if(!confirm(tr('取代現有場景和時間軸？需要保留時請先匯出。')))return
  await restore(next,assets)
  stopRun();overrides.release();live.reset(next.bpm,performance.now());deck.render(live.snapshot(performance.now()))
  stop();checkpoint();show=next;photos.load(show.media);state.show=show;state.auto=true;seek(0);persist();update();broadcast();$('modal').close()
}
$('import').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  e.target.value=''
  try{
    if(f.size>24000000)throw Error()
    const data=JSON.parse(await f.text());await replaceShow(readShow(data),data.assets)
  }catch{alert(tr('無法匯入，請確認演出檔格式、圖片與儲存空間。'))}
}
function removeMusic(){
  state.loopCut=null;stopRun();stop();loaded=false
  if(toneKey){toneKey='';state.tone=-1}
  trackFile=null;state.track=null;state.trackName='';state.assist=0;guide.reset();sentRev=-1;live.manual=false
  if(music.src)URL.revokeObjectURL(music.src)
  music.removeAttribute('src');music.load()
  state.duration=rehearsalLength();$('song').textContent=tr('無音樂排練');seek(0);dirty=true
  update();broadcast()
}
$('audioPick').onclick=()=>$('music').click()
$('music').onchange=e=>{
  const f=e.target.files[0];if(!f)return
  e.target.value='';removeMusic()
  trackFile=f
  music.onloadedmetadata=()=>{
    if(trackFile!==f)return
    if(!Number.isFinite(music.duration)||music.duration>86400){removeMusic();toast(tr('請選擇一天以內的音樂檔'));return}
    state.duration=music.duration;loaded=true;state.track=++trackId;state.trackName=f.name;seek(0);dirty=true
    toneKey='echo-tone:'+JSON.stringify([f.name,f.size,f.lastModified])
    let tone=state.tone>=0?state.tone:state.look.palette
    try{
      const saved=Number(localStorage.getItem(toneKey)??tone)
      if(Number.isInteger(saved)&&saved>=-1&&saved<colors.length)tone=saved
    }catch{}
    setTone(tone)
    guide.analyze(f,music.duration)
    update();broadcast()
    $('song').textContent=f.name;toast(tr('已載入音樂。時間軸仍保留，編新歌前可清空。'))
  }
  music.onerror=()=>{if(music.getAttribute('src')){removeMusic();toast(tr('無法播放此音樂格式'))}}
  music.src=URL.createObjectURL(f)
}
let movieSlot=0
for(const i of [0,1])$('vid'+i).onclick=()=>{movieSlot=i;$('movie').click()}
$('movie').onchange=e=>{
  const f=e.target.files[0];if(!f)return
  const i=movieSlot,v=movies[i];e.target.value=''
  if(v.src)URL.revokeObjectURL(v.src)
  state.video[i]=false;v.src=URL.createObjectURL(f)
  v.play().then(()=>{state.video[i]=true;cmd('clip',4+i,side);toast(tr('影片已載入，靜音循環播放'))}).catch(()=>{update();broadcast();toast(tr('影片無法播放，請換一個格式'))})
}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>toast(tr('此瀏覽器不支援全螢幕')))
$('focus').onclick=()=>{
  $('focus').blur()
  const focused=document.body.classList.toggle('focus')
  $('focus').textContent=focused?tr('返回控台'):tr('⛶　只看舞台')
}
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('focus'))$('focus').click()
  if($('modal').open||e.target.matches('input[type=text], input[type=number],select')||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  if(editor.keydown(e)||deck.keydown(e))return
  if(/^[1-6]$/.test(e.key))recall(+e.key-1)
  if(e.key==='ArrowRight'&&!e.target.matches('input'))$('go').click()
  if(e.key==='ArrowLeft'&&!e.target.matches('input'))$('back').click()
  if(e.key.toLowerCase()==='b')cmd('black')
  if(e.key.toLowerCase()==='a')cmd('auto')
  if(e.key.toLowerCase()==='h')cmd('still')
})
$('play').onclick=()=>cmd('play')
$('black').onclick=()=>cmd('black')
$('auto').onclick=()=>cmd('auto')
$('zero').onclick=()=>cmd('seek',0)
$('seek').oninput=e=>cmd('seek',+e.target.value)
const api={cmd,button,modal,toast,getShow:()=>show,getState:()=>state}
const deck=performanceDeck({...api,remote,hasPlan:()=>!!guide.plan,refresh:()=>{deck.render();update()}})
const guide=musicGuide({...api,remote,notify:()=>{sentRev=-1;alignClock(performance.now());update();broadcast()},commit:(rows,bpm)=>{
  stopRun()
  checkpoint()
  show.cues=rows.map(({at,preset})=>({at,name:punk[preset].name,slot:state.slot,look:outputLook(punkLook(preset,state.look))}))
  show.bpm=limit(Math.round(bpm),40,240);state.auto=true
  syncAuto(true);persist();update();broadcast()
}})
const renderProgram=programmer(api)
$('releaseLive').onclick=()=>cmd('override','clear')
function displayOverrides(){
  if(remote)return
  const count=overrides.owners.size,button=$('releaseLive')
  if(button.hidden!==!count)button.hidden=!count
  if(count)showText(button,tr('解除接管 · ')+count+tr(' 盞'))
}
const heldOpen=()=>document.body.classList.contains('takeover')
let subscribed=false
function syncWatch(force=false){
  const want=heldOpen()||(!deck.enabled&&tab==='patch'&&!document.body.classList.contains('cutting'))
  if(remote&&state.received&&(force||want!==subscribed))cmd('watch',+want)
  subscribed=want
}
$('livePatch').onclick=()=>{
  if(!deck.enabled)return
  document.body.classList.toggle('takeover')
  update()
}
$('programShortcut').onclick=()=>document.querySelector('[data-tab=patch]').click()
const tools=all('[data-tool]')
for(const b of tools)b.onclick=()=>{
  $('lights').dataset.current=b.dataset.tool
  for(const item of tools)item.setAttribute('aria-pressed',String(item===b))
}
tools[0].click()
const design=dynamics(api)
const editor=cutEditor({...api,remote,guide,getRevision:()=>rev,editCue,refresh:()=>update()})
let page=0,lastSlot=-1,firstLive=true
const two=n=>String(n).padStart(2,'0')
const timecode=t=>clock(Math.round(t*100)/100)+'.'+two(Math.round(t*100)%100)
const visibleCues=()=>show.cues.filter(c=>c.at<=state.duration)
const nextCue=()=>visibleCues().find(c=>c.at>state.t+.0001)
const previousCue=()=>visibleCues().findLast(c=>c.at<state.t-.0001)
$('undo').onclick=()=>cmd('undo')
$('go').onclick=()=>{const n=nextCue();if(n)cmd('loadCue',n.at,true)}
$('back').onclick=()=>{const p=previousCue();if(p)cmd('loadCue',p.at,true)}
$('applyCard').onclick=()=>{
  if(!$('card').value.trim())return toast(tr('請先輸入字卡'))
  cmd('card',$('card').value,side)
}
function writeCue(t,name,live=false){
  const old=show.cues.find(c=>c.at===Math.round(t*100)/100)
  if(show.cues.length>=300&&!old)return tr('最多 300 個 Cue')
  if(old&&!confirm(tr('覆寫 ')+timecode(old.at)+tr('「')+old.name+tr('」？')))return tr('已取消覆寫')
  cmd('record',live&&!old?null:t,name||old?.name||lookName())
  if(!remote||ws.readyState===1)toast(tr('寫入 Cue　')+timecode(t))
}
$('record').onclick=()=>{const err=writeCue(state.t,'',true);if(err)toast(err)}
$('clear').onclick=()=>{if(confirm(tr('清空底層 Cue？預設、群組和剪輯台片段會保留。')))cmd('clear')}
$('addCue').onclick=()=>editForm(api,tr('將目前設定寫入 Cue'),[[tr('名稱'),lookName(),48],[tr('秒數'),state.t.toFixed(2),86400,0,.01]],(name,t)=>{
  if(!name)return tr('請輸入名稱')
  return writeCue(t,name)
})
function editCue(c){
  editForm(api,tr('編輯 Cue'),[[tr('名稱'),c.name,48],[tr('秒數'),c.at,86400,0,.01],[tr('漸變秒數'),c.look.fade/10,10,0,.1]],(name,at,fade)=>{
    if(!name)return tr('請輸入名稱')
    if(show.cues.some(q=>q.at!==c.at&&q.at===at))return tr('該時間已有 Cue，請選另一個時間。')
    cmd('editCue',c.at,{name,at,fade:Math.round(fade*10)})
  })
}
function saveSlot(i){
  editForm(api,(show.bank[i]?tr('覆寫'):tr('新增'))+tr('預設　')+two(i+1),[[tr('預設名稱'),show.names[i]||'']],name=>{
    if(!name)return tr('請輸入名稱')
    cmd('save',i,name)
  },show.bank[i]?tr('確認覆寫'):tr('儲存'))
}
$('save').onclick=()=>{
  const el=modal(tr('選擇預設位置'))
  const grid=document.createElement('div');grid.className='slotGrid';el.append(grid)
  show.names.forEach((t,i)=>button(grid,two(i+1)+'　'+(displayName(t)||tr('＋ 空白')),()=>saveSlot(i)))
}
function recall(i){
  const index=page*6+i
  if(index>=24)return cmd('punk',index-24)
  if(!show.bank[index])return saveSlot(index)
  cmd('slot',index)
}
const lookName=()=>builtins[state.punk]?.name||show.names[state.slot]||tr('自訂')
const banks=['A','B','C','D',tr('龐克 1'),tr('龐克 2'),tr('龐克 3'),tr('樂團')].map((name,i)=>button($('banks'),name,()=>{page=i;update()}))
const pads=titles.map((_,i)=>{
  const b=button($('scenes'),'',()=>recall(i))
  const n=document.createElement('b'),name=document.createElement('span')
  const graph=document.createElement('i');graph.className='sceneGraph'
  b.append(n,graph,name);return b
})
const choices=Object.entries({patterns:'pattern',rhythms:'rhythm',gobos:'gobo',prisms:'prism',targets:'opticTarget',lasers:'laserMode'})
  .map(([id,k])=>[options[k].map((m,i)=>button($(id),m,()=>cmd('set',k,i))),k])
$('resetFx').onclick=()=>cmd('fxClear')
const swatches=(id,k)=>colors.map(([a,b],i)=>{
  const btn=button($(id),'',()=>cmd('set',k,i))
  btn.className='swatch';btn.style.background='linear-gradient(115deg,'+a+' 49%,'+b+' 51%)'
  btn.title=colorNames[i];btn.setAttribute('aria-label',btn.title);return btn
})
const palettes=swatches('palettes','palette'),inks=swatches('inks','ink'),laserColors=swatches('laserPalette','laserColor')
for(const n of fadeTimes)$('sceneFade').add(new Option(n<0?tr('依場景'):n===0?tr('直接切 CUT'):(n/10).toFixed(1)+tr(' 秒'),n))
for(const n of lengths)$('punkLength').add(new Option(tr('每組 ')+n+tr(' 拍'),n))
$('sceneFade').onchange=e=>{cmd('sceneFade',+e.target.value);e.target.blur()}
$('punkLength').onchange=e=>{cmd('stepBeats',+e.target.value);e.target.blur()}
$('punkRun').onclick=()=>cmd('preview',state.run?'stop':'all')
$('tone').onclick=()=>choosePalette(true)
$('quickColor').onclick=()=>choosePalette(false)
function choosePalette(lock){
  const returnToPlan=$('modal').open&&!!$('energyMap')
  const finish=()=>{
    $('modal').close()
    if(returnToPlan)$('analysisBtn').click()
  }
  const box=document.createElement('div');box.className='quickColors'
  const el=modal(lock?tr('歌曲主色調'):tr('即時換色'))
  if(lock||state.tone>=0){
    const p=document.createElement('p')
    p.textContent=tr('選好後，龐克預設、Cue、雷射與內建 VJ 都會沿用這組配色。打擊墊仍可暫時換色。')
    el.append(p)
    button(el,tr('依場景配色'),()=>{cmd('tone',-1);finish()})
    button(el,tr('鎖定目前色調'),()=>{cmd('tone',outputLook().palette);finish()})
  }
  el.append(box)
  colors.forEach((_,i)=>{
    const key=button(box,colorNames[i],()=>{
      if(lock||state.tone>=0)cmd('tone',i)
      else cmd('set','palette',i)
      finish()
    })
    key.setAttribute('aria-pressed',String(i===(lock?state.tone:outputLook().palette)))
    const chip=document.createElement('i')
    chip.style.background=palettes[i].style.background
    key.prepend(chip)
  })
}
const sliders={}
const tenth=k=>['fade','offsetX','offsetZ'].includes(k)
const levelText=(k,value)=>tenth(k)?(Number(value)/10).toFixed(1)+(k==='fade'?tr(' 秒'):' m'):value+(['bladeAngle','phaseShift','lag','fxLag','fxPhase'].includes(k)?'°':'%')
function slider(id,k,name){
  const el=document.createElement('label'),out=document.createElement('b'),input=document.createElement('input')
  input.type='range';input.min=keys[k]?.[0]??0;input.max=keys[k]?.[1]??100;input.setAttribute('aria-label',name)
  input.oninput=()=>{
    input.style.setProperty('--pos',input.value+'%')
    out.textContent=levelText(k,input.value)
    cmd('set',k,+input.value)
  }
  precise(api,out,input,name,v=>cmd('set',k,v),tenth(k)?10:1)
  el.append(name,out,input);$(id).append(el)
  sliders[k]??=[];sliders[k].push({out,input})
}
Object.entries({master:tr('總亮度'),...groups,speed:tr('移動速度'),width:tr('光束寬度'),haze:tr('空氣霧度')}).forEach(([k,n])=>slider('sliders',k,n))
slider('vsliders','vj',tr('螢幕亮度'));slider('vsliders','rate',tr('圖案速度'))
slider('fadeBox','fade',tr('場景漸變'))
for(const [id,list] of Object.entries({
  moveFaders:{speed:tr('移動速度'),width:tr('光束寬度'),spanX:tr('水平幅度'),spanZ:tr('縱深幅度'),offsetX:tr('左右偏移'),offsetZ:tr('前後偏移'),phaseShift:tr('動作相位'),lag:tr('逐燈相差')},
  pulseFaders:{fxDepth:tr('明暗深度'),fxPhase:tr('明暗相位'),fxLag:tr('逐燈明暗差'),fade:tr('場景漸變')},
  goboFader:{spin:tr('圖案旋轉')},prismFaders:{spread:tr('分光幅度'),orbit:tr('稜鏡旋轉')},
  blades:{bladeL:tr('左切'),bladeR:tr('右切'),bladeT:tr('上切'),bladeB:tr('下切')},bladeTurn:{bladeAngle:tr('切扉角度')},
  fog:{smoke:tr('煙霧濃度'),wind:tr('流動速度')},laserFaders:{laser:tr('雷射亮度'),laserSpan:tr('展開幅度'),laserSpeed:tr('掃描速度')}
}))for(const [k,n] of Object.entries(list))slider(id,k,n)
document.addEventListener('pointerdown',e=>{if(e.target.type==='range')editing=e.target})
for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,()=>editing=false)
$('minus').onclick=()=>cmd('bpm',show.bpm-1)
$('plus').onclick=()=>cmd('bpm',show.bpm+1)
let taps=[]
$('tap').onclick=()=>{
  const now=performance.now();if(now-taps.at(-1)>1500)taps=[]
  taps.push(now);taps=taps.slice(-6)
  if(taps.length>1)cmd('bpm',60000*(taps.length-1)/(now-taps[0]))
  else toast(tr('跟著節拍連按 TAP'))
}
let imageIndex=0
const imageBtns=clips.slice(9).map((name,i)=>{
  const wrap=document.createElement('div');$('pictures').append(wrap)
  const pick=()=>{imageIndex=i;$('imageFile').click()}
  const b=button(wrap,name,()=>photos.images[i]?cmd('clip',i+9,side):pick())
  const canvas=document.createElement('canvas')
  canvas.width=168;canvas.height=100;b.prepend(canvas)
  const change=button(wrap,tr('匯入'),pick)
  const clear=button(wrap,'×',()=>{if(confirm(tr('從演出中清除 ')+name+tr('？引用此槽的 Cue 將顯示黑幕。')))cmd('imageClear',i)})
  clear.title=tr('清除')+name
  return {b,canvas,change,clear,previous:undefined}
})
$('imageFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  const i=imageIndex,dest=side;e.target.value=''
  if(show.media[i]&&!confirm(tr('取代圖片 ')+('ABCD'[i])+tr('？所有引用此槽的 Cue 也會改用新圖。')))return
  try{
    const asset=await prepare(file)
    cmd('image',i,{asset,side:dest})
    toast(remote?tr('已傳送至主機，等待圖片預覽'):tr('正在載入圖片…'))
  }catch(err){toast(tr('請選擇可讀取的 PNG、JPG 或 WebP 圖片。'))}
}
all('[data-fit]').forEach(b=>b.onclick=()=>cmd('fit',+b.dataset.fit,side))
const clipBtns=clips.slice(0,9).map((name,i)=>{
  const b=button($('clips'),name,()=>{
    if((i===4||i===5)&&!state.video[i-4])return toast(tr('請先在電腦載入影片 ')+(i===4?'A':'B'))
    cmd('clip',i,side)
  })
  const c=document.createElement('canvas');c.width=384;c.height=480;b.prepend(c)
  return {b,ctx:c.getContext('2d')}
})
all('[data-side]').forEach(b=>b.onclick=()=>{
  side=b.dataset.side
  all('[data-side]').forEach(o=>o.classList.toggle('active',o===b));update()
})
all('[data-tab]').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab
  document.body.dataset.tab=tab
  all('[data-tab]').forEach(o=>{o.classList.toggle('active',o===b);$(o.dataset.tab).hidden=o!==b})
  update()
})
const marker=document.createElement('em')
const showText=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const pressed=(el,value)=>{if(el.getAttribute('aria-pressed')!==String(value))el.setAttribute('aria-pressed',String(value))}
let cueButtons=[]
function timeline(){
  $('list').replaceChildren();$('track').replaceChildren()
  $('cueCount').textContent=show.cues.length+' / 300 Cue'
  cueButtons=show.cues.map((c,i)=>{
    const div=document.createElement('div'),color=colors[outputLook(c.look).palette][0]
    const b=button(div,two(i+1)+'　'+timecode(c.at)+'　'+displayName(c.name),()=>cmd('loadCue',c.at,false))
    b.style.setProperty('--c',color);b.disabled=c.at>state.duration
    const info=document.createElement('span')
    info.textContent=(b.disabled?tr('超出時長　'):'')+(c.look.still?tr('恆亮不動　'):'')+tr('中幕 ')+clips[c.look.screenC]+tr('　過渡 ')+(outputLook(c.look).fade/10).toFixed(1)+' s'
    div.append(info)
    button(div,tr('編輯'),()=>editCue(c))
    button(div,'×',()=>{if(confirm(tr('刪除 ')+c.name+'？'))cmd('delete',c.at)}).title=tr('刪除 Cue')
    $('list').append(div)
    if(c.at<=state.duration){
      const strip=document.createElement('i')
      strip.style.left=c.at/state.duration*100+'%'
      strip.style.width=((show.cues[i+1]?.at??state.duration)-c.at)/state.duration*100+'%'
      strip.style.background=color;$('track').append(strip)
    }
    return b
  })
  $('track').append(marker);dirty=false
}
$('track').onclick=e=>cmd('seek',e.offsetX/$('track').clientWidth*state.duration)
function updateTransport(){
  guide.status()
  editor.tick()
  const active=cueAt(show,state.t),next=nextCue()
  showText($('now'),(state.auto?active?'Q '+two(show.cues.indexOf(active)+1)+'   '+displayName(active.name):tr('等待 Cue'):(state.run?tr('試跑   '):tr('手動   '))+displayName(lookName()))+(state.edited?' *':''))
  if(deck.enabled){
    const label=state.trackName||show.title
    if($('onAir').textContent!==label)$('onAir').textContent=label
    $('onAir').classList.toggle('playing',state.playing)
  }
  showText($('next'),next?'NEXT　'+timecode(next.at)+'　'+displayName(next.name):deck.enabled?'':'END')
  if($('go').disabled===!!next)$('go').disabled=!next
  if($('back').disabled===!!previousCue())$('back').disabled=!previousCue()
  showText($('time'),clock(state.t))
  if(editing!==$('seek'))$('seek').value=state.t
  if(tab==='timeline'&&!deck.enabled){
    if(dirty)timeline()
    marker.style.left=state.t/state.duration*100+'%'
    cueButtons.forEach((b,i)=>b.classList.toggle('current',show.cues[i]===active))
  }
}
function update(){
  const l=outputLook()
  displayOverrides()
  if(!deck.enabled)document.body.classList.remove('takeover')
  $('patch').hidden=deck.enabled?!heldOpen():tab!=='patch'
  const fader=$('liveMaster').parentElement,container=heldOpen()?$('takeoverOnly'):document.querySelector('.beatControls')
  if(fader.parentElement!==container)container.append(fader)
  pressed($('livePatch'),heldOpen())
  syncWatch()
  editor.update()
  $('sceneFade').value=state.fadeTime
  $('sceneFade').classList.toggle('cut',state.fadeTime===0)
  $('punkLength').value=state.stepBeats
  $('punkLength').disabled=!!state.run
  $('tone').classList.toggle('locked',state.tone>=0)
  $('tone').firstElementChild.style.background=palettes[l.palette].style.background
  showText($('tone').lastElementChild,state.tone<0?tr('主色調 · 依場景'):tr('主色調 · ')+colorNames[l.palette])
  showText($('punkRun'),state.run?tr('■ 停止 ')+(state.run.index+1)+'/'+state.run.count:tr('▶ 龐克跑一輪'))
  $('punkRun').classList.toggle('running',!!state.run)
  $('quickColor').firstElementChild.style.background=palettes[l.palette].style.background
  $('quickColor').title=colorNames[l.palette]+tr(' · 點選更換燈光配色')
  const indexNow=state.punk==null?state.slot:24+state.punk
  if(lastSlot!==indexNow){if(page<4||state.punk!=null||lastSlot>=24)page=Math.floor(indexNow/6);lastSlot=indexNow}
  if(deck.enabled&&firstLive){
    if(page===0)page=7
    firstLive=false
  }
  banks.forEach((b,i)=>{b.classList.toggle('active',i===page);pressed(b,i===page)})
  if(deck.enabled||tab==='patch')renderProgram()
  if(!deck.enabled)design.refresh()
  $('undo').disabled=!state.canUndo
  showText($('play'),state.playing?tr('Ⅱ 暫停'):tr('▶ 播放'))
  showText($('auto'),state.auto?tr('Cue 自動中'):tr('接回 Cue'))
  $('auto').title=state.auto?tr('暫停自動換景，保留當前燈光'):tr('接回播放位置對應的場景')
  $('auto').classList.toggle('active',state.auto)
  showText($('black'),state.black?tr('解除全黑'):tr('全黑'))
  $('black').classList.toggle('active',state.black)
  $('view').classList.toggle('dark',state.black||state.master===0)
  showText($('end'),clock(state.duration))
  if(+$('seek').max!==state.duration)$('seek').max=state.duration
  updateTransport()
  showText($('tap'),show.bpm+' TAP')
  pads.forEach((b,i)=>{
    const index=page*6+i,extra=builtins[index-24],ls=extra?.look??show.bank[index]
    b.classList.toggle('selected',index===indexNow)
    pressed(b,index===indexNow)
    const graph=b.children[1]
    if(graph.look!==ls){graph.look=ls;graph.innerHTML=ls?sceneGraph(ls):''}
    showText(b.firstChild,page===7?'L'+two(i+1):extra?'P'+two(index-23):two(index+1))
    showText(b.lastChild,displayName(extra?.name||show.names[index])||tr('＋ 新增'))
    b.style.setProperty('--c',ls?colors[outputLook(ls).palette][0]:'#586070')
  })
  if(deck.enabled){deck.syncLevel();return}
  showText($('colorName'),colorNames[l.palette])
  for(const [arr,k] of [[palettes,'palette'],[inks,'ink'],[laserColors,'laserColor'],...choices])arr.forEach((b,i)=>b.classList.toggle('active',i===l[k]))
  for(const [k,items] of Object.entries(sliders))for(const {input,out} of items){
    if(input===editing)continue
    const value=k==='master'?state.master:l[k],caption=levelText(k,value)
    if(input.valueAsNumber!==value)input.value=value
    if(input.style.getPropertyValue('--pos')!==value+'%')input.style.setProperty('--pos',value+'%')
    if(out.textContent!==caption)out.textContent=caption
  }
  if(tab==='vj'){
    $('output').textContent=tr('左 ')+clips[l.screenL]+tr('　中 ')+clips[l.screenC]+tr('　右 ')+clips[l.screenR]
    const dest=destinations(side)
    all('[data-fit]').forEach(b=>b.classList.toggle('active',[...dest].every(s=>l['fit'+s]===+b.dataset.fit)))
    imageBtns.forEach((o,i)=>{
      o.b.classList.toggle('active',[...dest].every(s=>l['screen'+s]===i+9))
      const img=photos.images[i]
      if(o.previous===img)return
      o.previous=img
      o.b.title=photos.thumbs[i]?.name??tr('選擇圖片')
      o.change.textContent=img?tr('更換'):tr('匯入');o.clear.disabled=!show.media[i]
      const ctx=o.canvas.getContext('2d')
      paint(ctx,i+9,l.ink,0,0,movies,'',photos.images)
      if(!img){ctx.fillStyle='#a4afc2';ctx.font='26px Arial';ctx.textAlign='center';ctx.fillText('＋',84,61)}
    })
    clipBtns.forEach(({b},i)=>b.classList.toggle('active',[...dest].every(s=>l['screen'+s]===i)))
  }
}
let draw,prev=performance.now(),lastUpdate=0,beat=0,vtime=0,lastSync=0,lastLevels=0,lastPaint=0
function frame(now){
  requestAnimationFrame(frame)
  const dt=Math.max(0,(now-prev)*.001);prev=now
  if(!remote&&state.playing){
    const before=state.look
    state.t=loaded?music.currentTime:base+(now-started)*.001
    const loop=state.loopCut&&show.layers.find(c=>c.id===state.loopCut)
    if(loop&&state.t>=loop.end-.001){
      seek(loop.at)
      if(loaded&&music.paused)music.play().catch(stop)
    }else if(state.t>=state.duration||music.ended&&loaded){state.t=state.duration;stop()}
    syncAuto()
    if(!state.playing||before!==state.look){update();broadcast()}
  }
  if(!remote&&state.run)advanceRun(now)
  if(!remote&&state.playing)editor.position()
  if(remote&&(deck.enabled||tab!=='vj'&&tab!=='dynamics')){deck.pulse(now);return}
  const beats=dt*show.bpm/60
  const follow=guide.plan&&state.assist&&(!live.enabled||!live.manual)
  if(follow&&state.playing){
    const tempo=guide.tempo(),changed=live.clock.bpm!==tempo
    live.clock.bpm=tempo
    live.clock.at=now
    live.clock.beat=songBeat(state.t,guide.plan)
    if(!live.following)alignClock(now)
    else if(changed)deck.render(live.snapshot(now))
  }
  const grid=live.enabled?Math.max(0,beatAt(live.clock,now)):0
  let underlying=outputLook()
  if(pendingFade){
    if(!sceneChanged(pendingFade,state.look,underlying))underlying={...underlying,fade:pendingFade.fade}
    pendingFade=null
  }
  const liveLook=live.enabled?live.mix(underlying,grid):underlying
  if(state.playing)beat=state.t*show.bpm/60
  else beat+=beats
  advance(lightClock,liveLook,dt,live.enabled||follow?dt*live.clock.bpm/60:beats)
  if(!state.look.still)fxBeat+=beats*rhythmFactors[state.look.fxRate]
  vtime+=beats*state.look.rate*.012
  if(now-lastUpdate>85){
    lastUpdate=now
    if(!remote){
      if(state.playing)updateTransport()
      if(paired.count&&ws?.readyState===1){
        if(now-lastSync>2000){broadcast();lastSync=now}
        else if(state.playing&&ws.bufferedAmount<120000)ws.send(JSON.stringify({state:{tick:true,t:state.t,phase:lightClock.phase,fxBeat}}))
      }
    }
    if(!deck.enabled&&tab==='dynamics')design.plot(lightClock.phase,fxBeat)
    if(!deck.enabled&&tab==='vj')clipBtns.forEach(({ctx},i)=>{
      paint(ctx,i,underlying.ink,vtime,beat,movies)
      if(i>=4&&i<=6&&(remote||i===6||!state.video[i-4])){
        ctx.fillStyle='#b4bfd5';ctx.textAlign='center';ctx.font='bold 48px Arial'
        ctx.fillText(i===6?'OFF':state.video[i-4]?'READY':'＋',192,255)
      }
    })
  }
  deck.pulse(now)
  if(draw&&!state.black&&($('quality').value!=='desk'||now-lastPaint>=64)){
    lastPaint=now
    const pulse=live.enabled?grid:follow&&state.playing?live.clock.beat:beat
    const liveBeat=live.enabled||follow&&state.playing?pulse*rhythmFactors[liveLook.fxRate]:fxBeat
    const groove=!state.assist||state.look.still||live.entries.some(e=>e.id>=8&&e.id<=13&&loopOn(e,grid))?1:guide.level(pulse)
    const layers=state.auto?layersAt(show,state.t,state.tone,guide.plan?t=>songBeat(t,guide.plan):null):null
    draw(liveLook,pulse,lightClock,vtime,state.master*.01,now,show.title,liveBeat,underlying,groove,state.look,layers,overrides.values)
  }
  if(draw&&now-lastLevels>=125&&(subscribed||watching.size)){
    lastLevels=now
    if(state.black)draw.outputs.fill(0)
    if(subscribed)renderProgram.meter(draw.outputs)
    if(watching.size&&ws?.readyState===1&&ws.bufferedAmount<80000)ws.send(JSON.stringify({state:{levels:Array.from(draw.outputs)}}))
  }
}
state.duration=rehearsalLength()
syncAuto(true)
update();connect();requestAnimationFrame(frame)
if(!remote){
  photos.load(show.media)
  try{draw=(await import('./stage.js')).createStage($('stage'),movies,photos.images)}
  catch(err){console.error(err);$('song').textContent=tr('3D 啟動失敗，請用支援 WebGL 2 的 Chrome 或 Edge。')}
}

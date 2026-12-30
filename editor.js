import {tr,peerText} from './i18n.js'
import {colors,colorNames,limit} from './show.js'
import {builtins,displayName} from './punk.js'
import {lanes,snapTime,roundTime} from './layers.js'

const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
const stamp=t=>{
  const cs=Math.round(t*100)
  return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100)
}
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
const txt=(el,t)=>{if(el.textContent!==t)el.textContent=t}
const label=(type,title,container)=>{
  const e=document.createElement(type);e.textContent=title;container.append(e);return e
}
function tint(e,palette){
  const [a,b]=colors[palette]
  e.style.setProperty('--swatch',a)
  e.style.setProperty('--second',b)
}
// A small beam diagram makes neighbouring presets distinguishable even under
// a global colour lock. It is a static icon, never a second stage renderer.
function diagram(pattern){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 70 32')
  svg.setAttribute('aria-hidden','true')
  for(let i=0;i<6;i++){
    const ray=document.createElementNS(svg.namespaceURI,'path')
    const x=10+i*10,y=pattern%6
    const end=[(i-2.5)*13+35,70-x,x+12*Math.sin(1+i),x,35+(i%2?16:-16),35][y]
    ray.setAttribute('d','M'+x+' 29L'+(end-3)+' 3H'+(end+3)+'Z')
    ray.setAttribute('fill',i%2?'var(--second)':'var(--swatch)')
    svg.append(ray)
  }
  return svg
}
export function cutEditor({getState,getShow,getRevision,guide,cmd,button,toast,remote,editCue,refresh}){
  const scroll=$('cutScroll'),surface=$('cutTracks'),ruler=$('cutRuler'),wave=$('cutWave')
  const rails=new Map(),shelf=$('cutShelf'),form=$('cutForm'),ghost=$('cutGhost')
  const active=()=>document.body.classList.contains('cutting')
  let selected=null,lane='all',zoom=1,width=0,gutter=0,signature='',lastPlan,lastPeaks,lastRev=-1
  let gesture=null,blockClick=0,manualScroll=0,selectedCue=null
  const blocks=[]
  const clip=()=>getShow().layers.find(c=>c.id===selected)
  const duration=()=>Math.max(.01,getState().duration)
  const x=t=>t*width/duration()
  const snap=t=>limit(snapTime(t,$('cutSnap').value,getShow().bpm,guide.plan),0,roundTime(duration()))
  const timeAt=clientX=>limit((clientX-ruler.getBoundingClientRect().left)/width*duration(),0,duration())
  const choices=[tr('預設 A'),tr('預設 B'),tr('預設 C'),tr('預設 D'),tr('龐克 1'),tr('龐克 2'),tr('龐克 3'),tr('樂團')]
  choices.forEach((name,i)=>$('cutBank').add(new Option(name,i)))
  $('cutBank').value='4'
  $('cutBank').onchange=renderShelf
  colorNames.forEach((name,i)=>$('cutHue').add(new Option(name,i)))
  function mode(on){
    if(gesture)cancel()
    if(document.body.classList.contains('live'))$('liveMode').click()
    if(!on&&active()&&getState().loopCut)cmd('loopCut',null)
    document.body.classList.toggle('cutting',on)
    $('cutWorkspace').hidden=!on
    signature=''
    if(on)window.scrollTo(0,0)
    refresh()
    if(on)requestAnimationFrame(()=>{layout();position(true)})
  }
  $('designMode').onclick=()=>mode(false)
  $('editMode').onclick=()=>mode(true)
  $('liveMode').addEventListener('click',()=>{if(active())mode(false)},true)
  $('openTone').onclick=()=>$('tone').click()
  $('openAnalysis').onclick=()=>$('analysisBtn').click()
  $('waveLabel').onclick=()=>$(remote?'monitorAudio':'audioPick').click()
  $('cueLabel').onclick=()=>{mode(false);document.querySelector('[data-tab=timeline]').click();$('timeline').scrollIntoView({block:'nearest'})}
  for(const [key,name] of Object.entries(lanes)){
    for(const id of ['newLane','cutLane'])$(id).add(new Option(name,key))
    const row=label('div','',$('cutLanes'));row.className='cutRow'
    const b=button(row,name,()=>chooseLane(key))
    b.dataset.selectTrack=key
    const rail=label('div','',row);rail.className='cutRail';rail.dataset.lane=key
    rails.set(key,rail)
  }
  function chooseLane(key,scrollTo=false){
    lane=key;selected=null;selectedCue=null
    inspect()
    if(scrollTo)revealLane(key)
  }
  function revealLane(key){
    const rail=rails.get(key)
    const diff=rail.getBoundingClientRect().top-$('cutTop').getBoundingClientRect().bottom
    if(diff<0||rail.getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)scroll.scrollTop+=diff
  }
  $('newLane').onchange=e=>chooseLane(e.target.value,true)
  $('cutDeselect').onclick=()=>chooseLane(lane)
  function inspect(){
    const c=clip(),q=getShow().cues.find(o=>o.at===selectedCue)
    if(c)lane=c.track
    else selected=null
    for(const [key,el] of rails){
      pressed(el.previousElementSibling,lane===key)
      el.classList.toggle('armed',key===lane)
    }
    $('newLane').value=lane
    form.hidden=!c;$('cutEmpty').hidden=!!c
    $('cutDeselect').hidden=!c&&!q
    $('cutHeading').textContent=c?tr('片段設定'):q?'Cue · '+displayName(q.name):tr('放入片段')
    $('cutHeading').title=$('cutHeading').textContent
    $('cutNameLabel').title=c?.name||''
    $('cutCopy').disabled=!c
    $('cutDelete').disabled=!c
    $('cutLoop').disabled=!c&&!getState().loopCut
    $('cutSplit').disabled=!c
    $('editBase')?.remove()
    if(q){
      const edit=button($('cutEmpty'),tr('編輯這個 Cue'),()=>editCue(q));edit.id='editBase'
      $('cutEmpty').prepend(edit)
    }
    if(c){
      $('cutName').value=c.name;$('cutLane').value=c.track
      $('cutStart').value=c.at.toFixed(2);$('cutSpan').value=(c.end-c.at).toFixed(2)
      $('cutIn').value=(c.fadeIn/10).toFixed(1);$('cutOut').value=(c.fadeOut/10).toFixed(1)
      $('cutPower').value=c.power;$('cutHue').value=c.look.palette
      $('cutHue').disabled=getState().tone>=0
      $('cutHue').title=getState().tone>=0?tr('歌曲主色調已鎖定，取消選取後可改為依場景配色'):tr('設定這個片段的配色')
      if($('cutHue').disabled)$('cutHue').value=getState().tone
    }
    for(const e of surface.querySelectorAll('.cutBlock')){
      const chosen=e.dataset.id?e.dataset.id===selected:+e.dataset.cue===selectedCue
      pressed(e,chosen)
    }
    status()
  }
  function status(){
    const s=getState(),c=clip()
    const lock=s.tone>=0?tr(' · 主色調 ')+colorNames[s.tone]:''
    txt($('cutInfo'),!s.auto?tr('手動控制中，按「接回 Cue」播放燈軌'):c?lanes[c.track]+'  /  '+displayName(c.name)+'　'+stamp(c.at)+' – '+stamp(c.end)+lock:
      tr('放入 ')+lanes[lane]+tr(' · 點選素材或拖入燈軌')+lock)
    txt($('cutCount'),getShow().layers.length+tr(' 片段  /  ')+getShow().cues.length+' Cue')
  }
  function renderShelf(){
    const show=getShow(),s=getState(),bank=+$('cutBank').value
    shelf.replaceChildren()
    for(let i=0;i<6;i++){
      const id=bank*6+i,p=builtins[id-24],look=p?.look||show.bank[id]
      const name=displayName(p?.name||show.names[id])||tr('空白')
      const b=button(shelf,'',()=>{if(performance.now()>=blockClick)add(id,lane,getState().t)})
      b.className='cutAsset';b.dataset.source=id;b.disabled=!look
      b.title=look?tr('放入 ')+name:tr('請先在調燈頁儲存預設')
      if(look){
        tint(b,s.tone>=0?s.tone:look.palette)
        b.append(diagram(look.pattern))
      }
      label('span',name,b)
    }
  }
  function send(op,data,id=selected){
    const prev=selected
    selected=id;selectedCue=null
    const rev=getRevision()
    cmd('layer',op,{...data,rev})
    if(!remote&&rev===getRevision()){selected=prev;inspect()}
  }
  function proposal(track,t){
    const n=+$('cutLength').value,plan=guide.plan
    const at=snap(t),i=plan?.beats?.findIndex(v=>v>=at-.005)
    const target=i>=0&&Math.abs(plan.beats[i]-at)<.01?plan.beats[i+n]:null
    const end=roundTime(Math.min(duration(),target??at+60*n/(plan?.bpm??getShow().bpm)))
    return {at,end,track}
  }
  function add(source,track,time){
    const data=proposal(track,time),id=uuid()
    if(data.end-data.at<.099)return toast(tr('播放頭太靠近結尾，請先往前移'))
    lane=track
    send('add',{...data,source,id},id)
    revealLane(track)
  }
  $('addCurrent').onclick=()=>add(-1,lane,getState().t)
  form.onsubmit=e=>{
    e.preventDefault()
    const c=clip()
    if(!c)return
    const at=roundTime(+$('cutStart').value),end=roundTime(at+ +$('cutSpan').value)
    const data={id:c.id,track:$('cutLane').value,name:$('cutName').value.trim(),at,end,
      fadeIn:Math.round(+$('cutIn').value*10),fadeOut:Math.round(+$('cutOut').value*10),power:+$('cutPower').value}
    if(!$('cutHue').disabled&&c.look.palette!==+$('cutHue').value)data.tone=+$('cutHue').value
    send('edit',data)
    revealLane(data.track)
  }
  $('cutUndo').onclick=()=>cmd('undo')
  $('cutDelete').onclick=()=>{if(clip())send('delete',{id:selected},null)}
  $('cutSplit').onclick=()=>{
    if(!clip())return
    const next=uuid()
    send('split',{id:selected,at:snap(getState().t),next})
  }
  $('cutCopy').onclick=()=>{
    const c=clip()
    if(!c)return
    let at=c.end
    for(const o of getShow().layers)if(o.track===c.track&&o.end>at&&o.at<roundTime(at+c.end-c.at))at=o.end
    const next=uuid()
    send('copy',{id:c.id,at,next},next)
  }
  $('cutLoop').onclick=()=>cmd('loopCut',getState().loopCut?null:selected)
  function place(el,at,end){
    el.style.left=(100*at/duration())+'%'
    el.style.width=(100*(end-at)/duration())+'%'
  }
  function renderRails(){
    const show=getShow(),s=getState()
    blocks.length=0
    for(const el of [...rails.values(),$('cueLane')])el.replaceChildren()
    function block(c,parent,end,base){
      const el=button(parent,'',()=>{
        if(performance.now()<blockClick)return
        selected=base?null:c.id;selectedCue=base?c.at:null
        inspect()
        if(!getState().playing)cmd('seek',c.at)
      })
      el.className='cutBlock '+(base?'baseBlock':'layerBlock')
      blocks.push({el,at:c.at,end,id:c.id})
      el.title=displayName(c.name)+'　'+stamp(c.at)+' – '+stamp(end)
      el.setAttribute('aria-label',el.title)
      if(base)el.dataset.cue=c.at
      else el.dataset.id=c.id
      tint(el,s.tone>=0?s.tone:c.look.palette)
      place(el,c.at,Math.min(duration(),end))
      if(!base)label('i','',el).className='trimStart'
      label('span',displayName(c.name),el)
      if(!base){
        label('small',(end-c.at).toFixed(2)+'s',el)
        label('i','',el).className='trimEnd'
        const den=Math.max((end-c.at)*10,c.fadeIn+c.fadeOut)
        el.style.setProperty('--in',100*c.fadeIn/den+'%')
        el.style.setProperty('--out',100*c.fadeOut/den+'%')
      }
    }
    show.cues.forEach((c,i)=>{if(c.at<duration())block(c,$('cueLane'),show.cues[i+1]?.at??duration(),true)})
    for(const c of show.layers)if(c.at<duration())block(c,rails.get(c.track),c.end,false)
  }
  function drawWave(){
    const peaks=guide.peaks,canvas=wave.firstElementChild,s=getState()
    canvas.hidden=!peaks
    wave.lastElementChild.textContent=peaks?'':!s.track?remote?tr('在電腦載入音樂即可顯示波形'):tr('＋ 載入音樂，對齊拍點剪輯'):peerText(s.analysisStatus)||tr('音樂已載入')
    if(!peaks)return
    const w=canvas.width=Math.min(16384,Math.ceil(width)),h=canvas.height=64
    const ctx=canvas.getContext('2d')
    ctx.fillStyle=getComputedStyle(surface).getPropertyValue('--wave')
    for(let i=0;i<w;i+=2){
      let peak=0
      for(let j=Math.floor(i*peaks.length/w);j<Math.ceil((i+2)*peaks.length/w);j++)peak=Math.max(peak,peaks[j]||0)
      const dy=Math.max(1,Math.sqrt(peak/255)*30)
      ctx.fillRect(i,h/2-dy,1.6,dy*2)
    }
  }
  function layout(){
    if(!active()||!scroll.clientWidth)return
    gutter=$('rulerLabel').offsetWidth
    width=Math.max(1,Math.round((scroll.clientWidth-gutter)*zoom))
    surface.style.width=(gutter+width)+'px'
    ruler.replaceChildren()
    const step=[.1,.2,.5,1,2,5,10,15,30,60,120,300,600,1200,3600,7200,14400].find(n=>x(n)>72)??86400
    surface.style.setProperty('--measure',x(step)+'px')
    for(let i=0;i*step<duration();i++){
      const t=i*step
      const tick=label('span',stamp(t).slice(0,step<1?-1:-3),ruler)
      tick.style.left=x(t)+'px'
    }
    const beats=guide.plan?.beats
    if(beats?.length){
      const skip=Math.max(1,Math.ceil(beats.length/(width/8)))
      for(let j=0;j<beats.length;j+=skip){
        const line=label('i','',ruler)
        line.style.left=x(beats[j])+'px'
      }
    }
    drawWave()
    $('zoomFit').textContent=zoom===1?tr('全曲'):zoom+'×'
    $('zoomFit').title=tr('顯示全曲')
    $('zoomOut').disabled=zoom===1
    $('zoomIn').disabled=zoom>=64
    position()
  }
  new ResizeObserver(()=>layout()).observe(scroll)
  function zoomTo(n){
    zoom=limit(n,1,64)
    layout();position(true)
  }
  $('zoomOut').onclick=()=>zoomTo(zoom/2)
  $('zoomFit').onclick=()=>zoomTo(1)
  $('zoomIn').onclick=()=>zoomTo(zoom*2)
  scroll.addEventListener('wheel',()=>manualScroll=performance.now()+2500,{passive:true})
  scroll.addEventListener('pointerdown',()=>manualScroll=performance.now()+1500)
  function position(center=false){
    if(!active()||!width)return
    const s=getState(),head=x(s.t)
    $('cutNeedle').style.transform='translateX('+Math.min(gutter+head,gutter+width-2)+'px)'
    $('cutNeedle').hidden=head<scroll.scrollLeft-1
    txt($('cutTime'),stamp(s.t))
    const view=scroll.clientWidth-gutter
    if(center)scroll.scrollLeft=head-view*.4
    else if(s.playing&&!gesture&&performance.now()>manualScroll&&(head>scroll.scrollLeft+view-8||head<scroll.scrollLeft))scroll.scrollLeft=head-view*.15
  }
  function tick(){
    if(!active())return
    position()
    const s=getState()
    for(const {el,at,end,id} of blocks){
      el.classList.toggle('sounding',s.auto&&s.t>=at&&s.t<end)
      el.classList.toggle('looped',!!id&&id===s.loopCut)
    }
  }
  function update(){
    const s=getState(),on=active()
    pressed($('designMode'),!on&&!document.body.classList.contains('live'))
    pressed($('editMode'),on)
    if(!on)return
    const key=[getRevision(),s.tone,s.duration,s.track,s.analysisStatus].join('|')
    if(key!==signature||lastPlan!==guide.plan||lastPeaks!==guide.peaks){
      if(gesture&&lastRev!==getRevision())cancel()
      signature=key;lastPlan=guide.plan;lastPeaks=guide.peaks;lastRev=getRevision()
      renderShelf();renderRails();inspect();layout()
    }
    txt($('openTone'),tr('主色調 · ')+(s.tone>=0?colorNames[s.tone]:tr('依場景')))
    txt($('waveLabel'),s.trackName||tr('音樂'))
    $('waveLabel').title=s.trackName||(remote?tr('平板監聽'):tr('載入音樂'))
    $('waveLabel').disabled=remote&&!s.track
    txt($('rulerLabel'),(guide.plan?.bpm??getShow().bpm)+' BPM')
    $('cutUndo').disabled=!s.canUndo
    pressed($('cutLoop'),!!s.loopCut)
    $('cutLoop').disabled=!clip()&&!s.loopCut
    txt($('cutLoop'),s.loopCut?tr('停止循環'):tr('循環試聽'))
    status();tick()
  }
  function keydown(e){
    if(!active()||e.target.matches('input,select,textarea'))return false
    if(e.key==='Escape'){if(gesture)cancel();else chooseLane(lane)}
    else if(e.code==='Space')cmd('play')
    else if(e.key==='Delete')$('cutDelete').click()
    else if(e.code==='KeyS')$('cutSplit').click()
    else if(['ArrowLeft','ArrowRight'].includes(e.key))cmd('seek',getState().t+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.01:60/(guide.plan?.bpm??getShow().bpm)))
    else return true
    e.preventDefault();return true
  }
  scroll.addEventListener('scroll',()=>{$('cutNeedle').hidden=x(getState().t)<scroll.scrollLeft-1},{passive:true})
  window.addEventListener('keydown',e=>{
    if(active()&&!$('modal').open&&(e.ctrlKey||e.metaKey)&&e.code==='KeyZ'&&!e.target.matches('input,textarea')){
      e.preventDefault();$('cutUndo').click()
    }
  })
  function seek(e){
    if(!getState().track&&wave.contains(e.target)&&!remote&&e.target===wave.lastElementChild){$('audioPick').click();return}
    cmd('seek',roundTime(timeAt(e.clientX)))
  }
  for(const el of [wave,ruler]){
    el.onpointerdown=e=>{
      if(e.button!==0)return
      el.setPointerCapture(e.pointerId);seek(e)
    }
    el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))seek(e)}
  }
  surface.addEventListener('click',e=>{
    if(performance.now()<blockClick||!e.target.classList.contains('cutRail'))return
    if(e.target.dataset.lane)chooseLane(e.target.dataset.lane)
    cmd('seek',snap(timeAt(e.clientX)))
  })
  function cancel(){
    gesture=null;ghost.hidden=true
    surface.classList.remove('dragging')
    blockClick=performance.now()+260;status()
  }
  ghost.hidden=true
  function dragStart(e){
    const el=e.target,id=el.dataset.id,c=getShow().layers.find(c=>c.id===id)
    if(gesture||(!c&&!el.dataset.source))return
    gesture={el,c,edge:e.edges?.left?'left':e.edges?.right?'right':'',start:e.clientX0,source:+el.dataset.source}
    surface.classList.add('dragging')
    dragMove(e)
  }
  function dragMove(e){
    if(!gesture||gesture.el!==e.target)return
    const g=gesture,c=g.c,el=document.elementFromPoint(e.clientX,e.clientY)
    const track=g.edge?c.track:el?.closest('[data-lane]')?.dataset.lane
    g.data=null;ghost.hidden=true
    if(!track)return
    const rail=rails.get(track)
    const t=timeAt(e.clientX),delta=(e.clientX-g.start)*duration()/width
    let data
    if(!c)data=proposal(track,t)
    else if(g.edge==='left')data={track,at:Math.min(roundTime(c.end-.1),snap(t)),end:c.end}
    else if(g.edge==='right')data={track,at:c.at,end:Math.max(roundTime(c.at+.1),snap(t))}
    else{
      const span=roundTime(c.end-c.at)
      const at=Math.max(0,Math.min(roundTime(duration()-span),snap(c.at+delta)))
      data={track,at,end:roundTime(at+span)}
    }
    const overlap=getShow().layers.some(o=>o!==c&&o.track===track&&data.at<o.end&&data.end>o.at)
    if(!overlap)g.data=data
    ghost.hidden=false
    ghost.classList.toggle('conflict',overlap)
    ghost.style.left=(gutter+x(data.at))+'px'
    ghost.style.width=x(data.end-data.at)+'px'
    ghost.style.top=(rail.getBoundingClientRect().top-surface.getBoundingClientRect().top+3)+'px'
    txt($('cutInfo'),overlap?tr('同軌重疊，請移到空白處'):lanes[track]+'　'+stamp(data.at)+' – '+stamp(data.end))
  }
  function dragEnd(e){
    if(!gesture||gesture.el!==e.target)return
    const {data,source,c}=gesture
    cancel()
    if(!data||!active())return
    if(c)send('edit',{...data,id:c.id},c.id)
    else add(source,data.track,data.at)
  }
  const listeners={start:dragStart,move:dragMove,end:dragEnd}
  // Some touch browsers suppress the click on a resizable element. Treat a
  // stationary pointer release as one tap and ignore only its fallback click.
  let tap=null
  window.addEventListener('pointerdown',e=>{
    if(gesture||!e.isPrimary){tap=null;return}
    blockClick=0
    const el=e.target.closest('.cutAsset,.layerBlock')
    tap=el&&e.pointerType!=='mouse'?{el,x:e.clientX,y:e.clientY,id:e.pointerId}:null
  },true)
  window.addEventListener('pointercancel',()=>{tap=null},true)
  window.addEventListener('pointerup',e=>{
    const start=tap
    tap=null
    if(!start||gesture||start.id!==e.pointerId||!start.el.contains(e.target))return
    if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return
    start.el.click()
    blockClick=performance.now()+350
  },true)
  window.interact.pointerMoveTolerance(5)
  window.interact('.cutAsset:not(:disabled)').draggable({listeners})
  window.interact('.layerBlock').draggable({listeners,ignoreFrom:'i'}).resizable({edges:{left:'.trimStart',right:'.trimEnd'},listeners})
  window.addEventListener('blur',()=>{if(gesture)cancel()})
  for(const event of ['touchcancel','pointercancel'])window.addEventListener(event,()=>{if(gesture)cancel()},true)
  return {update,tick,position,keydown}
}

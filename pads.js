import {tr} from './i18n.js'
import {beatAt,loopOn,padDefs,padKeys,periods,tapTempo} from './live.js'
import {padArt} from './pad-art.js'

const $=id=>document.getElementById(id)
const pressed=(el,on)=>{
  if(el.getAttribute('aria-pressed')!==String(on))el.setAttribute('aria-pressed',String(on))
}

export function performanceDeck({cmd,button,getState,toast,remote,refresh,hasPlan}){
  const panel=$('livePanel'),modeButtons=[...panel.querySelectorAll('[data-mode]')]
  const meter=[...$('meter').children],taps=[],contacts=new Map(),pending=new Map()
  let mode='hold',period=4,enabled=false,lastStep=-1,adjusting=false
  let info={enabled:false,entries:[],beat:0,at:0,bpm:120}
  const pads=padDefs.map(([name,color],id)=>{
    const b=button($('padGrid'),'',null)
    b.className='hitPad'
    b.style.setProperty('--gel',color)
    b.setAttribute('aria-label',name)
    b.setAttribute('aria-keyshortcuts',padKeys[id])
    b.innerHTML='<kbd>'+padKeys[id]+'</kbd>'+padArt(id)+'<span>'+name+'</span><small></small>'
    b.addEventListener('contextmenu',e=>e.preventDefault())
    b.onpointerdown=e=>{
      if(e.button!==0)return
      b.setPointerCapture(e.pointerId)
      begin(e.pointerId,id)
    }
    b.onpointerup=e=>end(e.pointerId)
    b.onpointercancel=b.onlostpointercapture=e=>end(e.pointerId,true)
    b.onkeydown=e=>{
      if(e.key===' '||e.key==='Enter'){
        e.preventDefault()
        if(!e.repeat)begin(e.code,id)
      }
    }
    b.onclick=e=>{
      if(e.detail===0&&!e.pointerType){
        begin('assist',id)
        end('assist')
      }
    }
    return b
  })
  function begin(key,id){
    if(!enabled||contacts.has(key))return
    const held=[...contacts.values()].find(c=>c.id===id)
    const kind=held?.kind??mode
    contacts.set(key,{id,kind,time:performance.now()})
    pads[id].classList.add('contact')
    if(held)return
    if(pending.has(id)){
      clearTimeout(pending.get(id));pending.delete(id)
      if(kind!=='hold')cmd('pad',id,{mode:'up'})
    }
    cmd('pad',id,{mode:kind,period})
  }
  function end(key,cancel=false){
    const c=contacts.get(key)
    if(!c)return
    contacts.delete(key)
    const {id,kind,time}=c
    if([...contacts.values()].some(item=>item.id===id))return
    pads[id].classList.remove('contact')
    if(kind!=='hold')return
    // Preserve a quick finger tap across a slow render frame.
    const delay=90-(performance.now()-time)
    const release=()=>{pending.delete(id);cmd('pad',id,{mode:'up'})}
    if(cancel||delay<=0)release()
    else pending.set(id,setTimeout(release,delay))
  }
  function releaseAll(){
    contacts.clear()
    for(const timer of pending.values())clearTimeout(timer)
    pending.clear()
    for(const b of pads)b.classList.remove('contact')
    adjusting=false
  }
  function blur(){
    if(!enabled||(!contacts.size&&!pending.size))return
    releaseAll();cmd('release')
  }
  window.addEventListener('blur',blur)
  window.addEventListener('pagehide',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})

  function setMode(next){
    mode=next
    for(const b of modeButtons)pressed(b,b.dataset.mode===mode)
    for(const b of divisions)pressed(b,+b.value===period)
    $('loopInfo').textContent=tr('每 ')+period+tr(' 拍')
  }
  const divisions=periods.map(n=>{
    const b=button($('periods'),n,()=>{period=n;setMode('loop')})
    b.value=n;b.setAttribute('aria-label',n+tr(' 拍循環'))
    return b
  })
  for(const b of modeButtons)b.onclick=()=>setMode(b.dataset.mode)
  setMode('hold')
  $('clearPads').onclick=$('clearRemote').onclick=()=>{releaseAll();cmd('clearPads')}
  $('liveMode').onclick=()=>{
    if(remote&&!getState().received)return toast(tr('請先連上主機'))
    enabled=!enabled
    releaseAll();taps.length=0
    document.body.classList.toggle('live',enabled)
    panel.hidden=!enabled
    $('liveMode').title=enabled?tr('返回調燈'):tr('現場打燈')
    pressed($('liveMode'),enabled)
    cmd('live',+enabled)
    refresh()
    window.scrollTo(0,0)
  }
  const master=$('liveMaster')
  $('beatSource').onclick=()=>{
    if(!hasPlan())return toast(tr('請先在電腦載入音樂，或使用 TAP 手動對拍。'))
    if(info.following)cmd('tempo',Math.min(240,Math.max(40,info.bpm)))
    else{cmd('followMusic');cmd('assist',getState().assist||55)}
  }
  const stack=$('liveStack')
  let activeKey=''
  master.oninput=()=>{
    $('levelRead').textContent=master.value+'%'
    cmd('set','master',+master.value)
  }
  master.onpointerdown=()=>adjusting=true
  master.onpointerup=master.onpointercancel=master.onlostpointercapture=()=>adjusting=false
  function syncLevel(){
    if(!adjusting){
      master.value=getState().master
      $('levelRead').textContent=master.value+'%'
    }
  }
  function render(snapshot){
    if(snapshot)info={...snapshot,at:performance.now()}
    const count=info.entries.length
    $('clearRemote').hidden=enabled||!info.enabled
    $('clearRemote').textContent=count?tr('清除打擊墊 · ')+count:tr('現場 ')+info.bpm+' BPM'
    $('clearRemote').disabled=!count
    if(!enabled)return
    $('beatSource').textContent=info.following?tr('跟隨音檔'):tr('手動對拍')
    pressed($('beatSource'),!!info.following)
    $('liveStatus').textContent=!info.enabled?tr('等待連線'):count?count+tr(' 組效果中'):tr('等待觸發')
    const key=info.entries.map(e=>[e.id,e.mode,e.period].join('-')).join(',')
    if(activeKey!==key){
      activeKey=key;stack.replaceChildren()
      for(const e of info.entries){
        const [name,color]=padDefs[e.id],tag=document.createElement('span')
        tag.style.setProperty('--gel',color)
        tag.textContent=name+(e.mode==='loop'?' '+e.period+tr('拍'):e.mode==='latch'?tr(' 鎖定'):'')
        stack.append(tag)
      }
    }
    $('bpmRead').textContent=info.bpm
    $('bpmRead').classList.toggle('decimal',!Number.isInteger(info.bpm))
    $('djMinus').disabled=info.bpm<=40
    $('djPlus').disabled=info.bpm>=240
    pads.forEach((b,id)=>{
      const e=info.entries.findLast(o=>o.id===id)
      pressed(b,!!e)
      b.classList.toggle('cycling',e?.mode==='loop')
      const text=e?.mode==='loop'?e.period+tr('拍'):e?.mode==='latch'?tr('鎖定'):e?tr('按住'):''
      if(b.lastChild.textContent!==text)b.lastChild.textContent=text
    })
    pulse(performance.now())
  }
  function pulse(now){
    if(!enabled||!info.enabled)return
    const beat=Math.max(0,beatAt(info,now)),step=Math.floor(beat)%4
    if(step!==lastStep){
      lastStep=step
      meter.forEach((b,i)=>b.classList.toggle('beat',i===step))
    }
    for(const e of info.entries)if(e.mode==='loop')pads[e.id].classList.toggle('lit',loopOn(e,beat))
  }
  function tap(stamp){
    const bpm=tapTempo(taps,stamp)
    if(bpm===undefined)return
    if(bpm===null)cmd('downbeat')
    else cmd('tempo',bpm,'tap')
    $('djTap').querySelector('small').textContent=tr('已打 ')+taps.length+tr(' 下')
    clearTimeout(tap.timer)
    tap.timer=setTimeout(()=>$('djTap').querySelector('small').textContent=tr('連按測速'),1600)
  }
  function align(){taps.length=0;cmd('downbeat')}
  for(const [id,handler] of [['djTap',tap],['downbeat',align]]){
    $(id).onpointerdown=e=>{if(e.button===0)handler(e.timeStamp)}
    $(id).onclick=e=>{if(e.detail===0&&!e.pointerType)handler(e.timeStamp)}
  }
  for(const [id,delta] of [['djMinus',-1],['djPlus',1]]){
    $(id).onclick=()=>{taps.length=0;cmd('tempo',Math.max(40,Math.min(240,Math.round(info.bpm)+delta)))}
  }
  function keydown(e){
    if(!enabled||e.target.matches('select,input[type=text],input[type=number]'))return false
    const key=e.code.replace(/^(Key|Digit)/,'')
    const id=key.length===1?padKeys.indexOf(key):-1
    if(id>=0)begin(e.code,id)
    else if(key==='T')tap(e.timeStamp)
    else if(key==='G')align()
    else return false
    e.preventDefault()
    return true
  }
  window.addEventListener('keyup',e=>end(e.code))
  return {get enabled(){return enabled},render,syncLevel,pulse,keydown,
    disconnected(){releaseAll();render({enabled:false,entries:[],bpm:info.bpm,beat:0})},
    rejoin(){if(enabled)cmd('live',1)}}
}

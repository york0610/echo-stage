import {tr} from './i18n.js'
import ReconnectingWebSocket from './reconnecting.js'
import rafSchd from './raf-schd.js'

// Never replay live commands after a disconnect. A retried controller starts
// from the host's snapshot, even after a long background suspension.
export function deskLink({remote,label,lost,receive,ready}){
  let desk='',id=''
  if(remote){
    id=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
  }else try{
    desk=sessionStorage.getItem('echo-desk')||crypto.randomUUID()
    sessionStorage.setItem('echo-desk',desk)
  }catch{}
  const path=remote?'/pad/'+location.hash.slice(1)+'?id='+id:'/host'+(desk?'?desk='+desk:'')
  const ws=new ReconnectingWebSocket('ws://'+location.host+path,[],{
    maxEnqueuedMessages:0,minReconnectionDelay:450,maxReconnectionDelay:4500,
    reconnectionDelayGrowFactor:1.6,connectionTimeout:6000,minUptime:4000
  })
  const rtt=document.getElementById('rtt')
  let stopped=false,waiting=false,last=performance.now(),probeTimer,watch
  const pending=new Map()
  function flush(){
    if(ws.readyState===1&&!waiting)for(const args of pending.values())ws.send(JSON.stringify(args))
    pending.clear()
  }
  const scheduled=rafSchd(flush)
  ws.control=args=>{
    const [op,k,v]=args
    if(op==='seek'||op==='set'||op==='fixture'||op==='override'){
      pending.set(op+'|'+k+'|'+(v?.k??''),args)
      scheduled()
    }else{
      flush()
      ws.send(JSON.stringify(args))
    }
  }
  function reset(text,final=false){
    waiting=true
    scheduled.cancel();pending.clear()
    label.textContent=text
    label.classList.add('offline');rtt.textContent=''
    if(final){stopped=true;ws.close();clearInterval(probeTimer);clearTimeout(watch)}
    lost(final)
  }
  function probe(){
    if(stopped||ws.readyState!==1)return
    ws.send(JSON.stringify(['probe',performance.now()]))
  }
  function check(){
    if(stopped||document.hidden)return
    if(ws.readyState===1){
      probe()
      clearTimeout(watch)
      const start=performance.now()
      watch=setTimeout(()=>{if(!stopped&&last<start&&!document.hidden)ws.reconnect()},2800)
    }else if(ws.readyState===3)ws.reconnect()
  }
  ws.onopen=()=>{
    last=performance.now()
    label.textContent=remote?tr('正在同步控台'):tr('● 主機已就緒')
    label.classList.remove('offline')
    if(remote){waiting=true;probe()}
    else waiting=false
  }
  ws.onclose=e=>{
    if(stopped)return
    clearTimeout(watch)
    if(e.code===4002)return reset(tr('已有主機，請關閉重複頁面'),true)
    if(e.code===4001)return reset(tr('配對已停止，請重新掃碼'),true)
    reset(remote?tr('連線中斷 · 自動重連中'):tr('伺服器離線 · 重連中'))
  }
  ws.onmessage=({data})=>{
    last=performance.now()
    const msg=JSON.parse(data)
    if(remote){
      if(msg.waiting||msg.resync){
        if(!waiting||msg.resync)reset(tr('等候主機同步'))
        else label.textContent=tr('等候主機同步')
        return
      }
      if(msg.pong!=null){
        if(!waiting){
          const ms=Math.max(0,Math.round(last-msg.pong))
          rtt.textContent=ms+' ms'
          rtt.classList.toggle('slow',ms>160)
        }
        return
      }
      if(waiting){
        if(!msg.state?.show)return
        waiting=false
        label.textContent=tr('● 控台已連線')
        label.classList.remove('offline')
        receive(msg);ready()
        return
      }
    }
    receive(msg)
  }
  if(remote){
    probeTimer=setInterval(()=>{
      if(document.hidden||stopped||ws.readyState!==1)return
      if(performance.now()-last>9500)check()
      else probe()
    },3000)
    for(const event of ['online','pageshow'])window.addEventListener(event,check)
    document.addEventListener('visibilitychange',check)
    label.onclick=check
  }
  return ws
}

import {tr} from './i18n.js'
export function setupMonitor(audio,button,toast){
  let id,request,url,enabled=false,pending=false,playhead=0,time=0,running=false
  function off(){
    enabled=false
    request?.abort();request=null
    audio.pause()
    if(url){
      audio.removeAttribute('src');audio.load()
      URL.revokeObjectURL(url);url=null
    }
    button.textContent=tr('平板監聽')
    button.setAttribute('aria-pressed','false')
  }
  function sync(){
    if(!enabled||!url||audio.readyState<1)return
    const target=playhead+(running?(performance.now()-time)/1000:0)
    const diff=target-audio.currentTime
    if(Math.abs(diff)>(running?.24:.045)&&!audio.seeking)audio.currentTime=Math.min(audio.duration,target)
    if(!running){audio.pause();return}
    if(audio.paused&&!pending&&target<audio.duration){
      pending=true
      audio.play().catch(err=>{
        if(enabled&&err.name!=='AbortError'){
          enabled=false
          button.textContent=tr('點此開始監聽')
          button.setAttribute('aria-pressed','false')
        }
      }).finally(()=>pending=false)
    }
  }
  audio.onloadedmetadata=sync
  audio.onerror=()=>{if(url){off();toast(tr('平板無法解碼此音檔'))}}
  button.onclick=async()=>{
    if(enabled)return off()
    if(!id)return
    enabled=true
    button.setAttribute('aria-pressed','true')
    try{
      if(!url){
        button.textContent=tr('取消載入')
        const job=request=new AbortController()
        const response=await fetch('/monitor',{headers:{Authorization:'Bearer '+location.hash.slice(1)},signal:job.signal,cache:'no-store'})
        if(!response.ok)throw Error()
        const data=await response.blob()
        if(request!==job)return
        url=URL.createObjectURL(data)
        audio.src=url
      }
      button.textContent=tr('關閉監聽')
      sync()
    }catch(e){if(e.name!=='AbortError'){off();toast(tr('監聽載入失敗，請確認主機音樂與連線。'))}}
  }
  return {
    suspend(){
      running=false;audio.pause();button.disabled=true
      if(request&&!url)off()
    },
    stop(){id=null;off();button.disabled=true},
    receive(state){
      if(id!==state.track){off();id=state.track}
      if(button.disabled===!!id)button.disabled=!id
      running=state.playing;time=performance.now();playhead=state.t
      sync()
    }
  }
}

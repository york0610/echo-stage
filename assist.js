import {tr,peerText} from './i18n.js'
import {arrange} from './analysis.js'
import {punk} from './punk.js'
import {colors,colorNames,limit} from './show.js'
const $=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const stamp=s=>Math.floor(Math.round(s*100)/6000)+':'+(Math.round(s*100)%6000/100).toFixed(2).padStart(5,'0')

export function musicGuide({cmd,remote,modal,button,getState,notify,commit}){
  let plan=null,source=null,worker,revision=0,current,depth=55,selected=-1,peaks=null
  const toggle=$('assistToggle'),suggestion=$('suggestion'),dialog=$('modal')
  const strip=$('musicStrip'),scrubber=strip.parentElement
  let drawn=null
  function transportWave(t,duration){
    if(drawn!==peaks){
      drawn=peaks
      scrubber.classList.toggle('hasWave',!!peaks?.length)
      const ctx=strip.getContext('2d'),w=strip.width,h=strip.height
      ctx.clearRect(0,0,w,h)
      if(peaks?.length){
        ctx.fillStyle='#8dbcb6'
        for(let i=0;i<w;i+=4){
          let peak=0
          for(let j=Math.floor(i*peaks.length/w);j<Math.ceil((i+4)*peaks.length/w);j++)peak=Math.max(peak,peaks[j]||0)
          const height=Math.max(2,Math.sqrt(peak/255)*h*.94)
          ctx.fillRect(i,(h-height)/2,3,height)
        }
      }
    }
    if(peaks)scrubber.style.setProperty('--played',Math.min(100,t/Math.max(.01,duration)*100)+'%')
  }
  function status(){
    const {t,assist,analysisStatus,track}=getState()
    transportWave(t,getState().duration)
    if(assist)depth=assist
    current=plan?.rows.findLast(row=>row.at<=t)??plan?.rows[0]
    if(toggle.getAttribute('aria-pressed')!==String(!!assist))toggle.setAttribute('aria-pressed',String(!!assist))
    const live=document.body.classList.contains('live')
    text(toggle,assist?(live?tr('節拍輔助 '):tr('跟拍中 '))+assist+'%':tr('跟拍輔助'))
    text($('musicInfo'),plan?(live?tr('音檔'):'')+(plan.beats?tr('估計 '):tr('校正 '))+plan.bpm+' BPM · '+(tr(current?.kind)??'')+' '+(current?.level??0)+'%':peerText(analysisStatus)||(track?tr('音檔已載入'):tr('可手動對拍')))
    if(suggestion.hidden===!!current)suggestion.hidden=!current
    if(current)text(suggestion,tr('套用推薦 · ')+tr(punk[current.preset].name))
    if(dialog.open&&plan&&$('energyMap')){
      const map=$('energyMap'),tone=getState().tone
      map.style.setProperty('--head',Math.min(100,t/plan.duration*100)+'%')
      if(map.dataset.tone!==String(tone)){
        map.dataset.tone=tone
        text($('planTone'),tone<0?tr('依場景'):colorNames[tone])
        plan.rows.forEach((r,i)=>{
          const color=colors[tone>=0?tone:punk[r.preset].look.palette][0]
          map.children[i].style.setProperty('--hue',color)
          $('row'+i).style.setProperty('--hue',color)
        })
      }
      const index=plan.rows.indexOf(current)
      if(selected!==index){
        $('row'+selected)?.classList.remove('sounding')
        $('row'+index)?.classList.add('sounding');selected=index
      }
    }
  }
  toggle.onclick=()=>cmd('assist',getState().assist?0:depth)
  suggestion.onclick=()=>{if(current)cmd('punk',current.preset)}
  function refresh(){
    if(dialog.open&&$('title').textContent===tr('音樂分析與編排'))inspect()
  }
  function reset(){
    worker?.terminate();worker=null;revision++;plan=source=null;current=null;peaks=null
    getState().analysisStatus=''
  }
  function realign(bpm,offset,adaptive=false){
    if(adaptive&&source){bpm=source.bpm;offset=source.offset}
    if(!source||!Number.isFinite(bpm)||bpm<40||bpm>240||!Number.isFinite(offset)||offset<0||offset>source.duration)return false
    const rows=arrange(source,bpm,offset,adaptive)
    if(!rows.length)return false
    const {quality,slow,fast,support,duration}=source
    plan={bpm,offset,rows,original:source.bpm,quality,slow,fast,support,duration,
      beats:adaptive?source.beats:null}
    notify();refresh()
    return true
  }
  async function analyze(file,duration){
    const job=revision
    const fail=msg=>{
      if(job!==revision)return
      worker?.terminate();worker=null
      getState().analysisStatus=msg;notify();refresh()
    }
    if(duration>1200||file.size>180000000)return fail(tr('長音檔請用手動對拍'))
    getState().analysisStatus='正在分析節拍…'
    try{
      const ctx=new OfflineAudioContext(1,1,11025)
      const decoded=await ctx.decodeAudioData(await file.arrayBuffer())
      if(job!==revision)return
      const samples=decoded.getChannelData(0).slice()
      if(decoded.numberOfChannels>1){
        const right=decoded.getChannelData(1)
        for(let i=0;i<samples.length;i++)samples[i]=(samples[i]+right[i])*.5
      }
      worker=new Worker('./analyze-worker.js',{type:'module'})
      worker.onmessage=({data})=>{
        if(job!==revision)return
        if(data.peaks){peaks=data.peaks;notify();return}
        if(data.error)return fail(data.error)
        worker.terminate();worker=null;source=data.result
        getState().analysisStatus=''
        if(!realign(source.bpm,source.offset,true))fail(tr('未找到清楚的段落'))
      }
      worker.onerror=()=>fail(tr('分析失敗，請用手動對拍'))
      worker.postMessage({samples,rate:decoded.sampleRate},[samples.buffer])
    }catch{fail(tr('無法分析此格式，請用手動對拍'))}
  }
  function inspect(){
    const s=getState(),el=modal(tr('音樂分析與編排'))
    const paragraph=msg=>{const p=document.createElement('p');p.textContent=msg;el.append(p)}
    const label=document.createElement('label'),out=document.createElement('b'),input=document.createElement('input')
    input.type='range';input.min=0;input.max=100;input.value=s.assist
    out.textContent=s.assist+'%'
    input.oninput=()=>out.textContent=input.value+'%'
    input.onchange=()=>cmd('assist',+input.value)
    label.append(tr('跟拍輔助強度'),out,input);el.append(label)
    paragraph(tr('開啟後，燈組亮度會隨拍點起伏。你仍能調色、換場景與打燈。滑至 0% 關閉。'))
    if(!plan){
      paragraph(peerText(s.analysisStatus)||tr('在電腦選「＋ 音樂」載入歌曲，就會在本機估計拍點與編排。沒有音檔也能用現場打燈的 TAP。'))
      if(!remote)button(el,tr('選擇音樂'),()=>{dialog.close();$('music').click()})
      return
    }
    const {bpm,offset,rows,original,quality,slow,fast,support,beats,duration}=plan
    const tone=s.tone
    const summary=document.createElement('div');summary.className='planFacts'
    const tempo=slow===fast?slow:slow+'–'+fast
    for(const [label,value] of [
      [beats?tr('分段速度'):tr('手動速度'),(beats?tempo:bpm)+' BPM'],
      [tr('拍點基準'),stamp(offset)],[tr('主色調'),tone<0?tr('依場景'):colorNames[tone]],[tr('燈光建議'),rows.length+tr(' 段')]
    ]){
      const cell=document.createElement('span'),b=document.createElement('b')
      if(label===tr('主色調'))b.id='planTone'
      b.textContent=value;cell.append(label,b);summary.append(cell)
    }
    el.append(summary)
    const map=document.createElement('div');map.id='energyMap'
    if(rows.length>100)map.style.gap='0'
    rows.forEach((r,i)=>{
      const bar=button(map,'',()=>cmd('seek',r.at))
      bar.title=stamp(r.at)+' '+tr(r.kind)+' '+r.level+'%'
      bar.setAttribute('aria-label',tr('跳至 ')+bar.title)
      bar.style.setProperty('--power',Math.max(6,r.level)+'%')
      bar.style.flexGrow=(rows[i+1]?.at??duration)-r.at
      if(!i)bar.style.marginLeft=r.at/duration*100+'%'
    })
    el.append(map)
    paragraph(tr('全曲估計 ')+original+tr(' BPM · 節拍規律性')+tr(quality)+' · '+support+tr('% 拍點附近有明顯起音。')+(beats?tr('逐拍追蹤中，依強弱變化每 8 或 16 拍建議一次。'):tr('已使用固定拍距，復原分析可接回逐拍追蹤。')))
    const speed=document.createElement('input')
    speed.type='number';speed.min=40;speed.max=240;speed.step=.01;speed.value=bpm
    speed.setAttribute('aria-label',tr('校正 BPM'))
    speed.style.width='90px';el.append(speed)
    const set=(n,at=offset)=>cmd('alignMusic',limit(Math.round(n*100)/100,40,240),at)
    button(el,tr('校正 BPM'),()=>{if(speed.reportValidity()&&speed.value)set(+speed.value)})
    button(el,tr('½ 倍'),()=>set(bpm/2)).disabled=bpm<80
    button(el,tr('2 倍'),()=>set(bpm*2)).disabled=bpm>120
    button(el,tr('此刻為第一拍'),()=>set(bpm,getState().t))
    button(el,tr('復原分析'),()=>cmd('alignMusic','restore'))
    button(el,tr('跟隨音樂'),()=>{cmd('followMusic');cmd('assist',getState().assist||depth);dialog.close()})
    button(el,tr('選主色調'),()=>$('tone').click())
    const preview=button(el,tr('從頭試跑編排'),()=>{cmd('preview','song');dialog.close()})
    preview.className='previewSong'
    preview.title=tr('從頭播放音樂，依各段建議切燈，不改寫 Cue 表')
    if(!remote){
      button(el,tr('建立 ')+rows.length+tr(' 段 Cue'),()=>{
        if(!confirm(tr('用這份編排取代目前 Cue 表和 BPM？預設不會改動。需要保留原排練時請先匯出。')))return
        commit(rows,bpm);dialog.close()
      }).disabled=rows.length>300
      if(rows.length>300)paragraph(tr('超過 300 段，僅提供預覽與單段套用。'))
    }
    const list=document.createElement('div');list.className='planRows';el.append(list)
    const header=document.createElement('div');header.className='planHeader'
    for(const title of [tr('跳至'),tr('強度'),'BPM',tr('低頻'),tr('打擊'),tr('套用燈光')]){
      const b=document.createElement('b');b.textContent=title;header.append(b)
    }
    list.append(header)
    for(const [i,r] of rows.entries()){
      const row=document.createElement('div');row.id='row'+i;list.append(row)
      const item=punk[r.preset]
      button(row,stamp(r.at),()=>{cmd('seek',r.at);dialog.close()}).title=tr('跳到此段')
      const bar=document.createElement('span');bar.textContent=tr(r.kind)+' '+r.level+'%'
      bar.style.setProperty('--amount',r.level+'%');row.append(bar)
      for(const val of [r.tempo,r.bass+'%',r.attack+'%']){
        const stat=document.createElement('small');stat.textContent=val;row.append(stat)
      }
      button(row,tr(item.name),()=>{cmd('punk',r.preset);dialog.close()}).title=tr('套用這組燈光')
    }
    selected=-1;status()
  }
  $('analysisBtn').onclick=inspect
  return {reset,analyze,realign,status,get plan(){return plan},get peaks(){return peaks},tempo:()=>plan?.beats?current?.tempo??plan.bpm:plan?.bpm,
    receive(next,envelope){
      peaks=envelope
      const changed=plan?.bpm!==next?.bpm||plan?.offset!==next?.offset||!!plan?.beats!==!!next?.beats||!!plan!==!!next
      plan=next
      if(changed)refresh()
    },
    level(beat){
      const depth=getState().assist*.01*(current?.level==null?1:.45+.55*current.level*.01)
      return 1-depth*.82*(1-Math.exp(-6*(beat-Math.floor(beat))))
    }
  }
}

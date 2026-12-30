import {tr} from './i18n.js'
import {rig,groups,byID,bounds,types} from './rig.js'
import {options,moveRates,originalMask} from './show.js'
import {aim,intensity,radiansPerBeat,rhythmFactors} from './motion.js'
import {beamZones} from './formations.js'
import {nominal,effects,order} from './fixture-levels.js'
const $=id=>document.getElementById(id)
const field=(title,val,max=24)=>{
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='text';input.value=val;input.maxLength=max;input.setAttribute('aria-label',title)
  label.append(title,input);return {label,input}
}
export function download(filename,text,type='text/csv;charset=utf-8'){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function editForm({modal,button},title,fields,submit,caption=tr('確認')){
  const el=modal(title),form=document.createElement('form')
  const inputs=fields.map(([name,val,max,min,step])=>{
    const {label,input}=field(name,val,max)
    if(min!==undefined){input.type='number';input.min=min;input.max=max;input.step=step??1}
    input.required=true;form.append(label);return input
  })
  const error=document.createElement('p')
  form.append(error);el.append(form)
  const b=button(form,caption,()=>{});b.type='submit';b.className='primary'
  form.onsubmit=e=>{
    e.preventDefault()
    const message=submit(...inputs.map(i=>i.type==='number'?i.valueAsNumber:i.value.trim()))
    if(message){error.textContent=message;return}
    $('modal').close()
  }
  inputs[0].focus();inputs[0].select()
}
// Reuse the desk's numeric editor for touch faders as well as fixture focus.
export function precise(api,out,input,name,apply,scale=1){
  out.tabIndex=0;out.setAttribute('role','button')
  out.setAttribute('aria-label',tr('精確輸入')+name)
  out.title=tr('點選輸入數值')
  out.onclick=e=>{
    e.preventDefault()
    if(input.disabled)return
    const min=+input.min/scale,max=+input.max/scale,step=(Number(input.step)||1)/scale
    editForm(api,name,[[name+'　'+min+tr(' 至 ')+max,input.valueAsNumber/scale,max,min,step]],v=>{apply(Math.round(v*scale*10)/10)},tr('套用'))
    const field=$('content').querySelector('input'),bar=document.createElement('div')
    field.insertAdjacentElement('afterend',bar);bar.className='precision'
    for(const n of [-10,-1,1,10]){
      api.button(bar,(n>0?'＋':'−')+Number(Math.abs(n*step).toFixed(1)),()=>{
        field.stepUp(n)
      }).type='button'
    }
  }
  out.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();out.click()}}
}
export function dynamics({cmd,button,getState,getShow}){
  const masks=Object.values(groups).map((name,i)=>button($('fxGroups'),name,()=>cmd('fxToggle',i)))
  const rates=[]
  for(const [id,k,order] of [['moveRates','moveRate',[0,1,2,3,4,5,6,7]],['pulseRates','fxRate',[4,5,0,1,2,3,6]],['multipliers','fxRate',[4,5,0,1,2,3,6]]]){
    for(const i of order)rates.push([button($(id),options[k][i],()=>cmd('set',k,i)),k,i])
  }
  for(const [id,k] of [['moveSelect','pattern'],['rhythmSelect','rhythm'],['formationSelect','formation']]){
    options[k].forEach((name,i)=>$(id).add(new Option(name,i)))
    $(id).onchange=()=>cmd('set',k,+$(id).value)
  }
  $('still').onclick=()=>cmd('still')
  $('reverse').onclick=()=>cmd('set','reverse',1-getState().look.reverse)
  $('goMotion').onclick=()=>document.querySelector('[data-tab=dynamics]').click()
  $('resetMotion').onclick=()=>cmd('resetMotion')
  $('allFx').onclick=()=>cmd('set','fxMask',(1<<masks.length)-1)
  $('noFx').onclick=()=>cmd('set','fxMask',0)
  $('defaultFx').onclick=()=>cmd('set','fxMask',originalMask)
  const map=$('aimMap').getContext('2d'),bars=$('pulseMap').getContext('2d')
  const heads=rig.filter(f=>f.group==='beam')
  function plot(phase,beat){
    const s=getState().look
    map.clearRect(0,0,880,156);bars.clearRect(0,0,880,156)
    map.strokeStyle='#26313c';map.lineWidth=1
    map.beginPath()
    for(let i=0;i<=16;i++){map.moveTo(55*i,0);map.lineTo(55*i,156)}
    for(let i=0;i<=4;i++){map.moveTo(0,39*i);map.lineTo(880,39*i)}
    map.stroke()
    map.strokeStyle='#646d79';map.strokeRect(184,15,512,126)
    for(const {x,i} of heads){
      const [a,,z]=aim(s,x,i,s.still?.phase??phase)
      const h=intensity(s,i,beat,1,beamZones[i])*136
      map.globalAlpha=.11+.89*h/136
      map.fillStyle=beamZones[i].rear?'#93e1de':'#ffb775'
      map.beginPath();map.arc(Math.max(5,Math.min(875,440+a*16)),Math.min(151,Math.max(5,78+z*7.8)),5,0,Math.PI*2);map.fill()
      map.globalAlpha=1
      bars.fillStyle='#202a34';bars.fillRect(8+i*36,10,29,136)
      bars.fillStyle=i%2?'#93e1de':'#ffb775';bars.fillRect(8+i*36,146-h,29,h)
    }
  }
  let lastMotion
  function refresh(){
    const s=getState().look,bpm=getShow().bpm
    const still=!!s.still
    const key=[bpm,still,s.pattern,s.rhythm,s.formation,s.reverse,s.speed,s.moveRate,s.fxMask,s.fxDepth,s.fxRate].join(',')
    if(lastMotion===key)return
    lastMotion=key
    $('still').classList.toggle('active',still)
    $('still').setAttribute('aria-pressed',String(still))
    $('still').textContent=still?tr('解除恆亮'):tr('恆亮不動')
    $('designStatus').textContent=still?tr('恆亮不動中　可調整位置與亮度，解除後恢復動態。'):tr('即時預覽　點數值精調，按 H 固定燈光')
    $('designStatus').classList.toggle('held',still)
    $('moveSelect').value=s.pattern;$('rhythmSelect').value=s.rhythm
    $('formationSelect').value=s.formation
    $('reverse').classList.toggle('active',!!s.reverse)
    $('goMotion').textContent=tr('移動 ')+moveRates[s.moveRate]+tr('　微調 ↗')
    for(const [b,k,i] of rates)b.classList.toggle('active',s[k]===i)
    masks.forEach((b,i)=>b.classList.toggle('active',!!(s.fxMask&1<<i)))
    const v=Math.abs(radiansPerBeat(s))*bpm/60
    $('moveRead').textContent=still||!v||s.pattern===3?tr('固定'):(s.reverse?tr('反向 '):'')+(Math.PI*2/v).toFixed(2)+tr(' 秒 / 基準圈')
    $('rateRead').textContent=still||!s.rhythm||!s.fxMask||!s.fxDepth?tr('恆亮'):Number((bpm*rhythmFactors[s.fxRate]).toFixed(2))+' BPM'
    $('depthRead').textContent=masks.filter(b=>b.classList.contains('active')).length+tr(' 組 · 深度 ')+s.fxDepth+'%'
  }
  return {refresh,plot}
}
function plot(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const rows=Map.groupBy(rig,f=>f.group+' · '+f.name)
  const height=155+rows.size*48
  svg.setAttribute('viewBox','0 0 1500 '+height);svg.setAttribute('width','1500');svg.setAttribute('height',height)
  const element=(name,attrs,text)=>{
    const el=document.createElementNS(svg.namespaceURI,name)
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
    if(text)el.textContent=text
    svg.append(el);return el
  }
  const text=(x,y,t,size=14,fill='#1a2335',anchor='start')=>element('text',{x,y,fill,'font-size':size,'text-anchor':anchor,'font-family':'Arial,Microsoft JhengHei,sans-serif','font-weight':600},t)
  const rect=(x,y,width,height,fill)=>element('rect',{x,y,width,height,fill,rx:3})
  rect(0,0,1500,height,'white')
  text(32,48,tr('ECHO   /   LX     •     燈位索引圖'),25)
  text(1464,47,rig.length+tr('  FIXTURES     /     觀眾視角，依吊掛位置展開，非等比例'),18,'#47556d','end')
  const inks=['#126276','#394875','#70501f','#683b6f','#48596a']
  let j=0
  for(const fixtures of rows.values()){
    const first=fixtures[0],y=86+j*48
    const color=inks[Object.keys(groups).indexOf(first.group)%inks.length]
    rect(24,y-21,1452,44,j%2?'#f2f5fa':'#f8fafc')
    text(40,y+5,groups[first.group],16,color);text(151,y+5,first.name,15)
    fixtures.forEach((f,i)=>{
      const x=352+(i+.5)*(1100/fixtures.length)
      const node=rect(x-25,y-15,50,31,color)
      node.dataset.id=f.id
      const t=text(x,y+5,String(f.id),15,'white','middle');t.dataset.id=f.id
    })
    j++
  }
  text(32,height-40,tr('ID 由觀眾左至右、側塔由低至高排列。精確位置見燈位 CSV。'),16)
  text(1464,height-40,tr('PREVISUALIZATION   /   非吊掛施工圖'),15,'#8b441d','end')
  return svg
}
export function programmer(api){
  const {cmd,button,modal,toast,getShow,getState}=api
  let group='beam',selected=new Set(),signature='',finger=null,seenSets='',multi=false,latest
  const live=()=>document.body.classList.contains('takeover')
  const toggle=value=>{
    multi=value
    $('single').setAttribute('aria-pressed',String(!value))
    $('multi').setAttribute('aria-pressed',String(value))
  }
  $('multi').onclick=()=>toggle(true)
  $('single').onclick=()=>{toggle(false);choose([...selected].slice(-1))}
  const idButtons=new Map(),groupButtons=new Map()
  const current=()=>rig.filter(f=>f.group===group)
  function refresh(){
    for(const [k,b] of groupButtons)b.classList.toggle('active',k===group)
    $('ids').replaceChildren();idButtons.clear()
    const row=current()
    $('fixtureName').textContent=groups[group]
    $('ids').style.setProperty('--cols',row.length===24||row.length===12?6:4)
    $('ids').style.setProperty('--rows',Math.ceil(row.length/(row.length===24||row.length===12?6:4)))
    for(const f of row){
      const b=button($('ids'),'',e=>{
        if(!multi&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey)selected.clear()
        else toggle(true)
        if(selected.has(f.id))selected.delete(f.id);else selected.add(f.id)
        render()
      })
      b.innerHTML='<b>'+f.id+'</b><small>—</small><i></i>'
      b.setAttribute('aria-label',tr('燈號 ')+f.id)
      b.title=f.name+' / '+types[group];idButtons.set(f.id,b)
    }
    signature='';render()
  }
  for(const [k,name] of Object.entries(groups)){
    groupButtons.set(k,button($('groups'),name,()=>{group=k;if(!multi)selected.clear();refresh()}))
  }
  function choose(ids){
    selected=new Set(ids)
    if(ids.length>1)toggle(true)
    if(selected.size)group=byID.get([...selected][0]).group
    refresh()
  }
  $('selectGroup').onclick=()=>choose(current().map(f=>f.id))
  $('odd').onclick=()=>choose(current().filter(f=>f.id%2).map(f=>f.id))
  $('even').onclick=()=>choose(current().filter(f=>!(f.id%2)).map(f=>f.id))
  $('deselect').onclick=()=>choose([])
  for(const [name,step] of [['prevLamp',-1],['nextLamp',1]])$(name).onclick=()=>{
    const row=current(),at=row.findIndex(f=>f.id===[...selected].at(-1))
    toggle(false)
    choose([row[at<0?(step>0?0:row.length-1):(at+step+row.length)%row.length].id])
  }
  $('locate').onclick=()=>selected.size?cmd('locate',[...selected]):toast(tr('請先選燈，再定位。'))
  $('groupSave').onclick=()=>{
    if(!selected.size)return toast(tr('先點選燈號，可跨類別累加。'))
    editForm(api,tr('儲存選燈群組'),[[tr('群組名稱'),'']],name=>{
      if(!name)return tr('請輸入名稱')
      const existing=getShow().sets.find(s=>s.name===name)
      if(existing&&!confirm(tr('以目前選燈取代「')+name+tr('」？')))return tr('請換一個名稱')
      if(!existing&&getShow().sets.length>=24)return tr('最多可存 24 組')
      cmd('group',name,[...selected])
    })
  }
  $('mapBtn').onclick=()=>{
    const el=modal(tr('燈位索引圖')),svg=plot()
    const p=document.createElement('p');p.textContent=tr('點選編號可加入或取消選取。');el.append(p)
    const area=document.createElement('div');area.className='diagram'
    area.append(svg);el.append(area)
    const mark=()=>svg.querySelectorAll('rect[data-id]').forEach(r=>r.style.stroke=selected.has(+r.dataset.id)?'#ff9427':'none')
    mark()
    svg.onclick=e=>{
      const id=Number(e.target.dataset.id)
      if(!id)return
      if(selected.has(id))selected.delete(id);else selected.add(id)
      toggle(true);group=byID.get(id).group;mark();refresh()
    }
    button(el,tr('匯出 SVG'),()=>download('echo-plot.svg',new XMLSerializer().serializeToString(plot()),'image/svg+xml'))
  }
  const params={}
  const captions={dim:tr('單燈比例'),pan:tr('水平偏移'),tilt:tr('垂直偏移'),zoom:tr('光束角')}
  const send=(k,v)=>selected.size?cmd('fixture',[...selected],{k,v}):toast(tr('請先選燈'))
  for(const [k,[min,max]] of Object.entries(bounds)){
    const label=document.createElement('label'),out=document.createElement('b'),input=document.createElement('input')
    input.type='range';input.min=min;input.max=max;input.setAttribute('aria-label',captions[k])
    input.step=k==='dim'?1:.1
    precise(api,out,input,captions[k],v=>send(k,v))
    input.onpointerdown=()=>finger=k
    input.onlostpointercapture=input.onpointerup=input.onpointercancel=()=>finger=null
    input.oninput=()=>{out.textContent=input.value+(k==='dim'?'%':'°');send(k,+input.value)}
    label.append(captions[k],out,input);$('params').append(label);params[k]={out,input}
  }
  $('applyGel').onclick=()=>send('color',$('gel').value)
  $('resetFixtures').onclick=()=>send('reset',0)
  const unit=$('unitLevel'),read=$('unitRead')
  const action=(k,v)=>selected.size?cmd('levels',[...selected],{k,v}):toast(tr('請先選燈'))
  function setLevel(n){
    if(!selected.size)return toast(tr('請先選燈'))
    const v=Math.round(Math.max(0,Math.min(100,n))*10)/10
    unit.value=v;read.textContent=v.toFixed(1)+'%'
    if(live())cmd('override',[...selected],v)
    else send('level',v)
  }
  precise(api,read,unit,tr('單燈亮度'),setLevel)
  unit.oninput=()=>setLevel(unit.valueAsNumber)
  unit.onpointerdown=()=>finger='level'
  unit.onpointerup=unit.onlostpointercapture=unit.onpointercancel=()=>finger=null
  $('unitLess').onclick=()=>setLevel(unit.valueAsNumber-.1)
  $('unitMore').onclick=()=>setLevel(unit.valueAsNumber+.1)
  for(const b of document.querySelectorAll('[data-level]'))b.onclick=()=>setLevel(+b.dataset.level)
  $('followGroup').onclick=()=>live()?cmd('override',[...selected],null):action('follow')
  $('clearLevels').onclick=()=>cmd('override','clear')
  $('isolate').onclick=()=>action('isolate')
  $('stopSeq').onclick=()=>action('steady')
  $('seqBtn').onclick=()=>{
    if(!selected.size)return toast(tr('請先選燈'))
    const panel=modal(tr('編排選燈效果')),hint=document.createElement('p')
    hint.textContent=tr('依點選次序編排 ')+selected.size+tr(' 盞。已設定的獨立亮度會作為上限，其餘以 100% 開始。')
    panel.append(hint)
    const previous=getState().look.mods[[...selected][0]]?.seq
    function menu(caption,items,value){
      const label=document.createElement('label'),select=document.createElement('select')
      for(const [n,title] of items)select.add(new Option(title,n))
      select.value=String(value);label.append(caption,select);panel.append(label)
      return select
    }
    const kind=menu(tr('效果'),effects.entries(),previous?.[0]??(selected.size===1?4:0))
    const beats=menu(tr('一輪長度'),[1,2,4,8,16,32].map(n=>[n,n+tr(' 拍')]),previous?.[1]??4)
    const depth=menu(tr('明暗深度'),[15,25,50,75,100].map(n=>[n,n+'%']),previous?.[3]??100)
    const apply=button(panel,tr('套用到選燈'),()=>{
      action('sequence',[+kind.value,+beats.value,+depth.value])
      $('modal').close()
    })
    apply.className='primary'
  }
  function meter(values){
    latest=values
    for(const [id,b] of idButtons){
      const v=values?.[order.get(id)]
      if(v==null||b.lastValue===v)continue
      b.lastValue=v
      b.children[1].textContent=v%10?(v/10).toFixed(1)+'%':v/10+'%'
      b.lastChild.style.transform='scaleX('+v/1000+')'
    }
  }
  function render(){
    const {look,overrides={}}=getState(),sets=getShow().sets,ids=[...selected],on=live()
    const count=Object.keys(overrides).length
    const caption=(on?tr('返回打擊墊'):tr('單燈接管'))+(count?' · '+count:'')
    if($('livePatch').textContent!==caption)$('livePatch').textContent=caption
    $('livePatch').classList.toggle('engaged',!!count)
    if($('patch').hidden)return
    if(JSON.stringify(sets)!==seenSets){
      seenSets=JSON.stringify(sets);$('sets').replaceChildren()
      for(const {name,ids} of sets){
        const span=document.createElement('span')
        button(span,name+' · '+ids.length,()=>choose(ids))
        button(span,'×',()=>{if(confirm(tr('刪除群組「')+name+tr('」？已存的預設不會改變。')))cmd('removeGroup',name)}).title=tr('刪除群組')
        $('sets').append(span)
      }
    }
    const next=JSON.stringify([on,ids,overrides,look.formation,look[group],look.mods])
    if(signature===next)return
    signature=next
    $('selectedCount').textContent=tr('選取 ')+ids.length
    for(const [id,b] of idButtons){
      b.classList.toggle('active',selected.has(id));b.classList.toggle('modified',look.mods[id]?.level!=null||overrides[id]!=null)
      b.classList.toggle('sequenced',!!look.mods[id]?.seq)
      const active=String(selected.has(id))
      if(b.getAttribute('aria-pressed')!==active)b.setAttribute('aria-pressed',active)
      b.style.setProperty('--gel',look.mods[id]?.color??'#6fdedb')
    }
    meter(latest)
    $('picked').title=ids.join(' · ')
    $('picked').textContent=ids.length?ids.slice(0,5).join(' · ')+(ids.length>5?' …':''):tr('請點選燈號')
    $('levelName').textContent=on?tr('現場接管'):tr('獨立亮度')
    $('followGroup').textContent=on?tr('解除接管'):tr('跟隨燈組')
    const m=look.mods[ids[0]],values=ids.map(id=>on?overrides[id]:look.mods[id]?.level)
    const mixed=new Set(values).size>1
    $('levelMode').textContent=!ids.length?tr('未選取'):mixed?tr('混合'):values[0]==null?(on?tr('跟隨演出'):tr('跟隨燈組')):on?tr('已接管'):m?.seq?effects[m.seq[0]]:tr('已獨立')
    unit.disabled=!ids.length
    for(const b of document.querySelectorAll('.unitStrip button,.unitActions button,#resetFixtures,#applyGel,#seqBtn,#isolate,#stopSeq'))b.disabled=!ids.length
    if(finger!=='level'){
      unit.value=ids.length?values[0]??nominal(look,ids[0]):0
      read.textContent=!ids.length?'—':mixed?tr('混合'):unit.valueAsNumber.toFixed(1)+'%'
    }
    if(on){
      $('overridden').textContent=Object.entries(overrides).map(([id,v])=>id+' · '+v+'%').join('　')||tr('尚未接管')
      $('clearLevels').disabled=!count
    }
    const movable=ids.filter(id=>byID.get(id).moving)
    for(const [k,{input,out}] of Object.entries(params)){
      const list=k==='dim'?ids:movable
      input.disabled=!list.length||k==='dim'&&list.some(id=>look.mods[id]?.level!=null)
      if(k===finger)continue
      const values=list.map(id=>look.mods[id]?.[k]??(k==='dim'?100:k==='zoom'?null:0))
      input.value=values[0]??(k==='zoom'?10:0)
      out.textContent=!list.length?'—':input.disabled?tr('獨立中'):new Set(values).size>1?tr('混合'):values[0]===null?tr('預設'):values[0]+(k==='dim'?'%':'°')
    }
    const first=byID.get(ids[0])
    $('info').textContent=ids.length===1?[first.name,types[first.group],look.mods[first.id]?.color??tr('跟隨配色'),tr('實際輸出見燈號')].join('  ·  '):tr('燈號下方為輸出值。多選可跨組依序選燈。')
  }
  refresh()
  render.meter=meter
  return render
}

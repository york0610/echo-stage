import * as T from './three.module.min.js'
import {colors} from './show.js'
import {rig,groups,screens as walls,scale,microphones} from './rig.js'
import {makeEffects} from './effects.js'
import {paint} from './visuals.js'
import {buildVenue} from './venue.js'
import {cameraPass,lightMeshes} from './optics.js'
import {fadeProgress,sceneChanged} from './scenes.js'
const vec=(...a)=>new T.Vector3(...a)
const clamp=T.MathUtils.clamp, rad=Math.PI/180
const up=vec(0,1,0),flat=new T.Quaternion().setFromAxisAngle(vec(1,0,0),-Math.PI/2)
const warm=new T.Color('#ffb569'),white=new T.Color('#fff4e6')
const neutral=new T.Color('#fff7eb')
import {aim,intensity} from './motion.js'
import {zone,tintIndex} from './formations.js'
import {fixedLevel} from './fixture-levels.js'
const mix=T.MathUtils.lerp
const palette=colors.map(pair=>pair.map(hex=>new T.Color(hex)))
const empty={}
function resolve(f,s,time,beat,musicalBeat){
  const {i,group:k,x,y,z}=f,m=s.mods[f.id]??empty
  let level=s[k]*.01*(m.dim??100)*.01,degree=2+s.width*.115,scatter=1
  const tint=tintIndex(s.formation,f.zone,i)
  const c=f.color.copy(palette[s.palette][tint])
  const offset=s.formation?f.zone.rank:i
  let end
  if(k==='crowd'||k==='front')c.copy(k==='crowd'?warm:neutral)
  level*=intensity(s,i,beat,f.mask,f.zone)
  switch(k){
    case 'roof':end=vec(x*(s.formation===7?2.1:1.68)+3*(s.formation?f.zone.sign:1)*Math.sin(time+offset*.75),44,3);degree=1.8+s.width*.065;scatter=.79;break
    case 'wing':end=vec(x*1.3+Math.sign(x)*3*Math.sin(time+offset),y+10+6*Math.sin(time*.6+offset*.37),18);degree=3+s.width*.05;scatter=.57;break
    case 'apron':end=vec(x*(1.32+.4*Math.sin(time)),14.6,1.8+2*Math.sin(time+offset));degree=2+s.width*.07;scatter=.61;break
    case 'strip':if(!s.still&&!s.formation)level*=.66+.34*Math.cos(i*.83-time*2);break
    case 'laser':c.set(colors[s.laserColor][tint]);break
    case 'sky':end=vec(x+(x-Math.sign(x)*18)*1.7+(s.formation?f.zone.sign:1)*Math.sin(time*.54+offset)*2.4,36,-5);degree=2+s.width*.068;scatter=.51;break
    case 'beam':end=vec(...aim(s,x,i,time));break
    case 'wash':end=vec(x*.79,0,1.8);degree=16+s.width*.32;scatter=.29;break
    case 'profile':{
      const focus=s.formation===6||s.formation===2
      // Aim the four profiles for each mic at a small area around its stand.
      const target=microphones[i%3],offset=(i/3|0)-1.5
      end=focus?vec(target[0]+offset*.58,0,target[2]):vec((i%3-1)*5.7+offset*1.54,0,i%3===1?4.6:2.95)
      degree=focus?8.5:13;scatter=focus?.61:.3
      if(focus)c.copy(palette[s.palette][0])
      break
    }
    case 'front':end=vec(x*.73,0,3.1);degree=s.formation===6?20:26;scatter=.12;break
    case 'side':end=vec(x*(s.formation===1?.56:.24),1+(i%8)*.88+1.6*Math.cos(time+offset*.43),2.2);scatter=.55;break
    case 'foot':end=vec(x,4.5,3.2);degree=11;scatter=.24;break
    case 'back':end=vec(x*1.35+(s.formation?f.zone.sign:1)*Math.cos(time+offset*.3)*1.9,10.8,2.3);degree=4+s.width*.16;scatter=.68;break
    case 'pixel':if(!s.still&&!s.formation)level*=.24+.76*Math.pow(.5+.5*Math.sin(i*.52-time*2),2);break
    case 'panel':if(!s.still&&!s.formation)level*=.78+.22*Math.sin(i+time*3);break
  }
  if(m.level!=null)level=fixedLevel(m,musicalBeat,s.still)
  if(m.color)c.set(m.color)
  if(end&&(m.pan||m.tilt)){
    const delta=end.sub(f.pos)
    delta.applyAxisAngle(up,(m.pan??0)*rad)
    const right=vec().crossVectors(delta,up).normalize()
    if(right.length()<.01)right.set(1,0,0)
    delta.applyAxisAngle(right,(m.tilt??0)*rad)
    end.add(f.pos)
  }
  return {end,c,level,degree:m.zoom??degree,scatter,fixed:m.level==null?0:1}
}
export function createStage(canvas,videos,images){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,2,.15,220),render=cameraPass(renderer)
  const house=new T.Scene(),venue=buildVenue(house),lights=lightMeshes(scene,rig.length*2),fx=makeEffects(scene)
  const outgoing=makeEffects(scene)
  // Additive meshes need stable compositing when a saved still is recalled.
  // Depth sorting by the first frame's instance bounds changes HDR rounding.
  scene.children.forEach((mesh,i)=>{if(mesh.material.transparent)mesh.renderOrder=i+1})
  const hemi=new T.HemisphereLight(0xb5c8ff,0x463043,1.2)
  const key=new T.DirectionalLight(0xffddbe,2);key.position.set(1,9,7)
  const edge=new T.DirectionalLight(0xdedfff,3);edge.position.set(-3,6,-8);house.add(hemi,key,edge)
  const screens=[]
  for(const {side,width,height,x,y,z,px,py} of walls){
    const texCanvas=document.createElement('canvas')
    texCanvas.width=px;texCanvas.height=py
    const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace
    tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
    const mat=new T.MeshBasicMaterial({map:tex})
    const panel=new T.Mesh(new T.PlaneGeometry(width,height),mat)
    panel.position.set(x,y,z)
    scene.add(panel);screens.push({side,mat,tex,px,py,ctx:texCanvas.getContext('2d')})
  }
  const fixtures=rig.map(f=>({...f,zone:zone(f),color:new T.Color(),mask:1<<Object.keys(groups).indexOf(f.group),pos:vec(f.x,f.y,f.z+.207)}))
  let lastPaint=-1e6,dist,angle=0,elev=0,zoom=1,drag,title=''
  const reset=()=>{angle=elev=0;zoom=1}
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,elev];canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{
    if(!drag)return
    angle=clamp(drag[2]-(e.clientX-drag[0])*.0035,-.91,.91)
    elev=clamp(drag[3]+(e.clientY-drag[1])*.076,-2,23)
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom+e.deltaY*.00055,.48,1.36)}
  canvas.ondblclick=reset
  document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>{
    reset()
    if(b.dataset.camera==='deck'){zoom=.63;elev=3}
    if(b.dataset.camera==='floor'){zoom=.48;elev=24}
    if(b.dataset.camera==='angle'){angle=.47;elev=9}
    if(b.dataset.camera==='high'){elev=31;zoom=.78}
  })
  const quality=document.getElementById('quality'),fps=document.getElementById('fps')
  let frames=0,sampleStart=0,tier=0,fastFrames=0,ratio=1
  try{quality.value=localStorage.getItem('echo-quality')||'auto'}catch{}
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    ratio=quality.value==='desk'?.45:quality.value==='fast'?.56:quality.value==='fine'?1:[1,.82,.65,.5][tier]
    const scale=Math.min(devicePixelRatio,1.4,1920/w)*ratio
    if(!(w*scale>=1&&h*scale>=1)){dist=0;return}
    renderer.setDrawingBufferSize(w,h,scale)
    cam.aspect=w/h;cam.updateProjectionMatrix()
    dist=Math.max(55,131/cam.aspect)+6
  }
  quality.onchange=()=>{
    try{localStorage.setItem('echo-quality',quality.value)}catch{}
    frames=sampleStart=tier=fastFrames=0;resize()
  }
  function sample(now){
    if(!sampleStart||document.hidden){sampleStart=now;frames=0;return}
    frames++
    if(now-sampleStart<1400)return
    const hz=frames*1000/(now-sampleStart)
    fps.textContent=Math.round(hz)+' FPS'
    frames=0;sampleStart=now
    if(quality.value!=='auto')return
    fastFrames=hz>54?fastFrames+1:0
    const next=hz<34?Math.min(3,tier+(hz<18?2:1)):fastFrames>=5?Math.max(0,tier-1):tier
    if(next!==tier){tier=next;resize();fastFrames=0}
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  const hits=fixtures.map(f=>({...f,color:new T.Color()}))
  const layerFixtures=fixtures.map(f=>({...f,color:new T.Color()}))
  const layerFx=new Map()
  const fields=['front','wash','back','crowd','vj','smoke','haze','laserSpan','width']
  let previous,from,lastLook,transition=0,duration=0,lastStill,houseFrom,houseNow,previousOptics
  const dir=vec(),rot=new T.Quaternion(),body=vec(),mixColor=new T.Color()
  const locator=document.getElementById('locator')
  let locateTimer,markers=[]
  draw.locate=ids=>{
    clearTimeout(locateTimer)
    locator.replaceChildren();locator.hidden=false
    markers=fixtures.filter(f=>ids.includes(f.id)).map(f=>{
      const label=document.createElement('span')
      label.textContent=f.id;locator.append(label)
      return {label,pos:f.pos}
    })
    locateTimer=setTimeout(()=>{locator.hidden=true;markers=[]},5500)
  }
  const outputs=draw.outputs=new Uint16Array(rig.length)
  function draw(look,beat,clock,vtime,master,now,showTitle,fxBeat,base=look,groove=1,source=base,layers=null,overrides=empty){
    if(!dist)return
    sample(now)
    if(showTitle!==title){title=showTitle;venue.brand(title)}
    // Track the base cue, independently of the transient mix used by the DJ pads.
    const hit=look!==base
    if(sceneChanged(lastLook,source,base)){
      duration=previous?base.fade*100:0
      from=duration?previous.map(p=>({...p,c:p.c.clone()})):null
      houseFrom=houseNow
      previousOptics=duration&&lastLook?{...lastLook.base,smoke:0}:null
      lastLook={base:source,palette:base.palette,laserColor:base.laserColor,ink:base.ink}
      transition=now
      for(const s of screens){
        const image=s.mat.map.image
        if(duration&&s.signature&&s.content!==contentKey(s,base)){
          s.frozen??=document.createElement('canvas')
          s.frozen.width=image.width;s.frozen.height=image.height
          s.frozen.getContext('2d').drawImage(image,0,0)
          s.dissolve=true
        }else s.dissolve=false
      }
    }else if(base.still!==lastStill)duration=0
    lastStill=base.still
    const fade=fadeProgress(now,transition,duration)
    if(fade===1)from=null
    const values=hit||layers?[]:null
    // Pad chases can change the truss pattern without moving the performers' specials.
    const keys=hit&&look.formation!==base.formation?{...look,formation:base.formation}:look
    previous=fixtures.map((f,i)=>{
      const v=resolve(f,base,clock.phase,fxBeat,beat),p=from?.[i]
      const overlay=hit?resolve(hits[i],f.group==='front'||f.group==='profile'?keys:look,clock.phase,fxBeat,beat):null
      const useBaseColor=overlay&&overlay.c.equals(v.c)
      const useBaseLevel=overlay&&overlay.level===v.level
      const useBaseEnd=overlay&&overlay.end?.equals(v.end)
      if(p&&fade<1){
        v.c.lerp(p.c,1-fade);v.level=mix(p.level,v.level,fade)
        v.degree=mix(p.degree,v.degree,fade);v.fixed=mix(p.fixed,v.fixed,fade)
        if(v.end)v.end.lerp(p.end,1-fade)
      }
      // Compose timeline clips over the unmodified cue. The base remains the
      // source of any subsequent crossfade, even midway through a short clip.
      let composed=v
      if(layers&&(layers.all||layers[f.group])){
        composed={...v,c:v.c.clone(),end:v.end?.clone()}
        for(const part of [layers.all,layers[f.group]]){
          if(!part)continue
          const target=resolve(layerFixtures[i],part.look,part.clock.phase,part.beat,part.musicalBeat)
          composed.fixed=mix(composed.fixed,target.fixed,part.weight)
          composed.c.lerp(target.c,part.weight)
          composed.level=mix(composed.level,target.level*part.scale,part.weight)
          composed.degree=mix(composed.degree,target.degree,part.weight)
          composed.end?.lerp(target.end,part.weight)
        }
      }
      if(overlay){
        if(useBaseColor)overlay.c=composed.c
        if(useBaseLevel){overlay.level=composed.level;overlay.fixed=composed.fixed}
        if(useBaseEnd)overlay.end=composed.end
        if(look.width===base.width)overlay.degree=composed.degree
        values.push(overlay)
      }else if(values)values.push(composed)
      return v
    })
    cam.position.set(Math.sin(angle)*dist*zoom,4.7+elev,Math.cos(angle)*dist*zoom)
    cam.lookAt(0,elev>=24?4.2:zoom<.7?7:9.4,1)
    houseNow={a:palette[base.palette][0].clone(),b:palette[base.palette][1].clone()}
    for(const k of fields)houseNow[k]=base[k]
    if(fade<1&&houseFrom){
      for(const k of fields)houseNow[k]=mix(houseFrom[k],base[k],fade)
      for(const k of ['a','b'])houseNow[k].lerp(houseFrom[k],1-fade)
    }
    if(fade<1){
      const current={...look}
      for(const k of fields)if(look[k]===base[k])current[k]=houseNow[k]
      look=current
    }
    let [a,b]=look.palette===base.palette?[houseNow.a,houseNow.b]:palette[look.palette]
    if(layers){
      look={...look}
      for(const k of ['front','wash','back','crowd','smoke','haze']){
        if(hit&&look[k]!==houseNow[k])continue
        for(const part of [layers.all,layers[k]])if(part)look[k]=mix(look[k],part.look[k]*(k==='haze'?1:part.scale),part.weight)
      }
      if(layers.all&&look.palette===base.palette){
        const target=palette[layers.all.look.palette]
        a=a.clone().lerp(target[0],layers.all.weight)
        b=b.clone().lerp(target[1],layers.all.weight)
      }
    }
    key.intensity=(.45+look.front*.024)*master
    hemi.color.copy(b).lerp(white,.38);hemi.intensity=(.55+look.wash*.017)*master
    edge.color.copy(a);edge.intensity=(.8+look.back*.082)*master
    venue.rim.color.copy(warm).multiplyScalar((.017+look.crowd*.002)*master)
    venue.audience.color.copy(b).multiplyScalar(.008+look.crowd*.000069)
    venue.plate.material.color.setScalar(.65*master)
    const repaint=now-lastPaint>=(ratio<.8?50:32)
    for(const screen of screens){
      const {side,mat,tex,ctx,px,py}=screen
      mat.color.setScalar(master*look.vj*.012)
      if(!look.vj||!master)continue
      const clip=look['screen'+side],card=look['text'+side],fit=look['fit'+side]
      screen.content=contentKey(screen,look)
      if(side==='R'&&!screen.dissolve&&!screens[0].dissolve&&clip===look.screenL&&(clip!==8||card===look.textL)&&(clip<9||fit===look.fitL)){
        mat.map=screens[0].tex;screen.signature='shared';continue
      }
      mat.map=tex
      const moving=clip<6||clip===7
      const full=quality.value==='fine'||!moving||ratio>=.8&&zoom<.75
      const divisor=full?1:ratio<.65&&clip===7?4:2
      const width=px/divisor
      const signature=[clip,look.ink,card,fit,width].join('|')
      if(!screen.dissolve&&screen.signature===signature&&screen.img===images[clip-9]&&(!moving||!repaint))continue
      if(ctx.canvas.width!==width){
        tex.dispose();ctx.canvas.width=width;ctx.canvas.height=py/divisor
      }
      paint(ctx,clip,look.ink,vtime,beat,videos,card,images,fit)
      if(screen.dissolve){
        if(fade<1){
          ctx.save();ctx.globalAlpha=1-fade
          ctx.drawImage(screen.frozen,0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore()
        }else screen.dissolve=false
      }
      screen.signature=signature;screen.img=images[clip-9]
      tex.needsUpdate=true
    }
    if(repaint)lastPaint=now
    const {put,glow,beam,pool,point,lenses}=lights
    lights.begin(clock.mist)
    fx.begin(look,clock,master,[a,b])
    const exchange=fade<1&&previousOptics
    if(exchange)outgoing.begin(previousOptics,clock,master,[a,b])
    // Keep separate shader uniforms for simultaneous gobo and laser tracks.
    for(const effect of layerFx.values())effect.hide()
    const optics={}
    if(layers)for(const k of ['beam','profile','laser']){
      if(k==='laser'&&hit&&look.laserMode!==base.laserMode)continue
      const parts=[]
      let remaining=1
      for(const name of [k,'all']){
        const part=layers[name]
        if(!part||!remaining)continue
        if(!layerFx.has(name)){
          const effect=makeEffects(scene)
          layerFx.set(name,effect)
          scene.children.forEach((m,i)=>{if(m.material.transparent)m.renderOrder=i+1})
        }
        const effect=layerFx.get(name)
        if(!part.fx){
          effect.begin({...part.look,smoke:0},part.clock,master,[a,b])
          part.fx=effect
        }
        parts.push([effect,remaining*part.weight])
        remaining*=1-part.weight
      }
      if(parts.length)optics[k]={parts,remaining}
    }
    for(let j=0;j<fixtures.length;j++){
      const f=fixtures[j],{pos,i,group:k}=f
      // Musical accents respect the operator's faders and keep faces and screens steady.
      const {end,c,degree,level,scatter,fixed}=(values??previous)[j]
      const gain=k==='front'||k==='profile'||k==='laser'||k==='crowd'?1:mix(groove,1,fixed)
      const v=master*(overrides[f.id]!=null?overrides[f.id]*.01:level*gain)
      outputs[j]=Math.round(v*1000)
      if(!v)continue
      if(k==='laser'){
        const baseLevel=v*(optics[k]?.remaining??1)
        if(optics[k])for(const [effect,w] of optics[k].parts)effect.rays(f,v*w,c)
        if(exchange&&base.laserMode===look.laserMode&&previousOptics.laserMode!==look.laserMode){
          outgoing.rays(f,baseLevel*(1-fade),c);fx.rays(f,baseLevel*fade,c)
        }else if(baseLevel)fx.rays(f,baseLevel,c)
      }
      if(k==='strip'){
        put(lenses,pos,null,.13,1.48,.053,c,v*2.3)
        continue
      }
      const row=k==='pixel'||k==='panel',blind=k==='crowd'
      const energy=v*(blind?7.8:row?2.1:k==='foot'?3:4.3)
      if(row){
        const vertical=k==='pixel'&&i>=16
        put(lenses,pos,null,vertical?.075:k==='panel'?2.16:1.31*scale.x,vertical?2.61*scale.y:k==='panel'?.25:.058,.05,c,energy)
      }else if(blind){
        for(const d of [-.208,.208])put(point,body.copy(pos).add(vec(d,0,.049)),null,.314,.314,.12,c,energy)
      }else{
        const size=k==='wash'?.33:k==='front'?.195:.24
        put(point,pos,null,size,size,.114,c,energy)
      }
      if(k!=='pixel'){
        const r=blind?4.45:k==='profile'?1.6:k==='panel'?3.4:2.7
        put(glow,body.copy(pos).add(vec(0,0,.09)),cam.quaternion,r,r,1,c,v*(blind?.82:.38))
      }
      if(!end)continue
      // Discrete optical patterns have no intermediate shape. Crossfade their
      // projections; any light without a mask uses the ordinary beam pass.
      let power=v*(optics[k]?.remaining??1)
      if(exchange&&(k==='beam'||k==='profile')){
        const old=outgoing.projection(f,end,c,power*(1-fade),degree,scatter)
        const next=fx.projection(f,end,c,power*fade,degree,scatter)
        power*=((old?0:1-fade)+(next?0:fade))
      }else if(power&&fx.projection(f,end,c,power,degree,scatter))power=0
      if(optics[k])for(const [effect,w] of optics[k].parts){
        if(!effect.projection(f,end,c,v*w,degree,scatter))power+=v*w
      }
      if(!power)continue
      dir.subVectors(end,pos)
      const len=dir.length(),radius=Math.tan(degree*rad/2)*len
      rot.setFromUnitVectors(up,dir.normalize())
      put(beam,pos,rot,radius,len,radius,c,power*scatter*look.haze*.0067)
      if(dir.y<-.01&&pos.y>0){
        const hit=pos.y/-dir.y
        if(hit<len*1.05){
          body.copy(pos).addScaledVector(dir,hit);body.y=.023
          if(Math.abs(body.x)<15.65&&Math.abs(body.z)<7.9){
            const w=radius*hit/len*3.2
            put(pool,body,flat,w,w*1.3,1,mixColor.copy(c),power*.42)
          }
        }
      }
    }
    if(exchange)outgoing.finish()
    else outgoing.hide()
    if(layers)for(const part of Object.values(layers))part.fx?.finish()
    fx.finish();lights.finish()
    const houseKey=[angle,elev,zoom,dist,master,look.palette,layers?.all?.look.palette,layers?.all?.weight,look.front,look.wash,look.back,look.crowd,title,fade<1?Math.floor(fade*16):16].join('|')
    render(scene,cam,house,houseKey,ratio===1?2:0)
    for(const {pos,label} of markers){
      const p=body.copy(pos).project(cam)
      label.style.left=(p.x+1)*50+'%';label.style.top=(1-p.y)*50+'%'
    }
  }
  return draw
}

function contentKey({side},s){
  return [s['screen'+side],s.ink,s['text'+side],s['fit'+side]].join('|')
}

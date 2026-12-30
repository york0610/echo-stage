import * as T from './three.module.min.js'
import {rig,scale,microphones} from './rig.js'
const vec=(...p)=>new T.Vector3(...p),up=vec(0,1,0)
const black=0x090a0e,steel=0x40434b,chrome=0xa3a4aa,cloth=0x111116
const tau=Math.PI*2

export function buildVenue(scene){
  let seed=29491
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const bg=document.createElement('canvas');bg.width=2048;bg.height=1024
  const ctx=bg.getContext('2d')
  const sky=ctx.createLinearGradient(0,0,0,920)
  sky.addColorStop(0,'#060814');sky.addColorStop(.42,'#171828');sky.addColorStop(.81,'#463447');sky.addColorStop(1,'#221e23')
  ctx.fillStyle=sky;ctx.fillRect(0,0,2048,1024)
  for(let i=0;i<600;i++){
    const x=random()*2048,y=random()*800
    ctx.fillStyle='rgba(255,220,168,'+Math.pow(random(),4)*.26+')'
    ctx.fillRect(x,y,1.1,1.1)
  }
  for(let i=0;i<155;i++){
    let x=random()*2048,h=12+random()**3*118,w=random()*48+9
    ctx.fillStyle='#161724';ctx.fillRect(x,845-h,w,h+210)
    for(let j=1;j<w/5;j++)for(let k=1;k<h/6;k++){
      if(random()<.7)continue
      ctx.fillStyle=['#db965a','#ada8a3','#586280','#ccb78c'][Math.floor(random()*4)]
      ctx.fillRect(x+j*5,845-h+6*k,2,1)
    }
  }
  const skyMap=new T.CanvasTexture(bg);skyMap.colorSpace=T.SRGBColorSpace;scene.background=skyMap
  const cube=new T.BoxGeometry(),ballGeo=new T.SphereGeometry(.5,6,4),cylGeo=new T.CylinderGeometry(.5,.5,1,7)
  const clothShell=new T.MeshLambertMaterial({color:black})
  let structural=true
  const grid=new T.Matrix4().makeScale(scale.x,scale.y,scale.z)
  const batches=new Map(),dummy=new T.Object3D(),materials=new Map()
  const lit=c=>new T.MeshBasicMaterial({color:c})
  function shape(geo,m,x,y,z,w,h,d,q){
    if(!m?.isMaterial){
      if(!materials.has(m))materials.set(m,new T.MeshStandardMaterial({color:m,roughness:.59,metalness:.37}))
      m=materials.get(m)
    }
    if(!batches.has(m))batches.set(m,new Map())
    const batch=batches.get(m)
    if(!batch.has(geo))batch.set(geo,[])
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,0)
    if(q)dummy.quaternion.copy(q)
    dummy.updateMatrix();if(structural)dummy.matrix.premultiply(grid);batch.get(geo).push(dummy.matrix.clone())
  }
  const box=(...a)=>shape(cube,...a),ball=(...a)=>shape(ballGeo,...a),cyl=(...a)=>shape(cylGeo,...a)
  const rot=(rx,ry=0,rz=0)=>new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
  function rod(a,b,r,c){
    const dir=vec(...b).sub(vec(...a)),p=vec(...a).addScaledVector(dir,.5)
    cyl(c,p.x,p.y,p.z,r,dir.length(),r,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  function truss(x,y,z,len,axis=0,size=.52){
    const p=(t,a,b)=>axis===0?[x+t,y+a,z+b]:axis===1?[x+a,y+t,z+b]:[x+a,y+b,z+t]
    const n=Math.ceil(len/size),r=size*.5
    for(const a of [-r,r])for(const b of [-r,r])rod(p(0,a,b),p(len,a,b),.076,steel)
    for(let j=0;j<n;j++){
      const i=j*len/n,k=(j+1)*len/n,d=j%2?r:-r
      rod(p(i,d,r),p(k,-d,r),.038,chrome)
      rod(p(i,d,-r),p(k,-d,-r),.038,steel)
      rod(p(i,r,d),p(k,r,-d),.035,steel)
      if(j%2===0)rod(p(i,r,r),p(i,-r,r),.042,steel)
    }
  }
  box(black,0,-1.22,-.08,50,2.4,12.4)
  box(new T.MeshLambertMaterial({color:0x161622}),0,-.055,0,49.6,.11,12.26)
  box(cloth,0,7,-6.23,25,14,.3)
  for(let i=-11;i<=11;i++)box(steel,i,.006,.15,.012,.01,11.8)
  box(black,0,16.62,0,26,.42,13.7)
  for(const x of [-12.42,12.42]){
    for(const z of [-5.5,5.12])truss(x,-.1,z,16.86,1,.88)
    truss(x,14.43,-5.5,11.3,2,.85)
  }
  for(const x of [-9,-6,-3,0,3,6,9])truss(x,14.42,-5.88,11.8,2,.61)
  for(const [y,z] of [[16.45,6.15],[14.16,6.15],[13.65,4.9],[13.82,.25],[12.17,-3.65],[13,6.29]])truss(-12.5,y,z,25,0,.6)
  for(const s of [-1,1]){
    const sx=s<0?-25.4:12.7
    box(black,19*s,6.3,2.9,12.33,12.8,.71)
    for(const x of [14.04,24.93])truss(x*s,0,3.1,13.91,1,.72)
    for(const y of [11.65,13.4])truss(sx,y,3.04,12.7,0,.73)
    for(let i=0;i<6;i++){
      const x=s*(14.68+1.77*i)
      rod([x,11.9,3.2],[x,13.48,3.2],.088,steel)
      rod([x,11.9,3.2],[x+s*1.8,13.48,3.2],.042,steel)
      rod([x,13.48,3.2],[x+s*1.8,11.9,3.2],.042,steel)
    }
    // Flown line arrays, split hangs and ground subs
    for(const side of [-1,1])rod([s*13.38+side*.58,13.6,4],[s*13.38+side*.48,11.98,4.58],.044,chrome)
    let z=4.66,y=11.87
    for(let i=0;i<16;i++){
      const a=Math.pow(i/16,3)*.73,angle=rot(a)
      box(clothShell,13.34*s,y,z,1.24,.422,1.1,angle)
      box(0x18191e,13.34*s,y-.57*Math.sin(a),z+.57*Math.cos(a),1.1,.36,.04,angle)
      box(chrome,13.34*s,y-.57*Math.sin(a),z+.60*Math.cos(a),.12,.036,.01)
      z-=.46*Math.sin(a);y-=.46*Math.cos(a)
    }
    for(let i=0;i<8;i++){
      const x=s*(14.66+i*1.3)
      box(black,x,.5,5.45,1.26,1,1.1)
      box(0x1a1c20,x,.47,6.02,1.12,.82,.035)
      box(steel,x,.12,6.047,.17,.052,.016)
    }
    for(const z of [-1.8,3.8]){
      truss(10.86*s,.08,z,12.64,1,.39)
      for(let i=0;i<4;i++)rod([10.8*s,i*3,z],[11.98*s,i*3+2.9,z],.055,steel)
    }
    for(let i=0;i<7;i++)box(steel,s*8,-2.06+i*.302,8.62-i*.38,2.1,.28,.4)
    for(let i=0;i<2;i++)rod([s*8-.97+i*1.94,-1.28,8.78],[s*8-.97+i*1.94,.95,6.02],.05,chrome)
  }
  for(const sign of [-1,1]){
    for(const col of [15.46,23.68])truss(col*sign,1.13,3.36,10.45,1,.42)
    for(const col of [16.48,22.4])box(steel,col*sign,6.32,3.44,.055,10.64,.08)
  }
  truss(-12.4,11.98,5.51,24.8,0,.35)
  // LED header board
  const sign=document.createElement('canvas');sign.width=2304;sign.height=180
  const g=sign.getContext('2d'),signMap=new T.CanvasTexture(sign)
  signMap.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(24.2,1.84),new T.MeshBasicMaterial({map:signMap}))
  plate.scale.set(scale.x,scale.y,1);plate.position.set(0,15.28*scale.y,6.35*scale.z);scene.add(plate)
  function brand(title){
    g.fillStyle='#22171a';g.fillRect(0,0,2304,180)
    g.fillStyle='#ffd6ad';g.font='1000 149px Arial Black, Arial';g.textAlign='center';g.textBaseline='middle'
    g.save();g.translate(1152,96);g.scale(Math.min(1.64,1780/g.measureText(title).width),1)
    g.fillText(title,0,0);g.restore()
    for(const x of [145,2159]){
      g.save();g.translate(x,90);g.fillStyle='#ff722f';g.rotate(.4)
      for(let i=0;i<5;i++){g.rotate(Math.PI/5);g.fillRect(-70,-10,140,20)}
      g.restore()
    }
    signMap.needsUpdate=true
  }
  structural=false
  // Band backline. The deck is ready for focus rehearsal before performers arrive.
  const drum=0x50231b,turn=rot(Math.PI/2)
  box(0x202024,0,.39,-1.47,5,.78,3.97)
  for(let i=-2;i<=2;i++)rod([i,0,.54],[i,.75,.54],.05,chrome)
  cyl(chrome,0,1.35,-.44,1.17,.75,1.17,turn);cyl(black,0,1.35,-.04,1.1,.065,1.1,turn)
  cyl(steel,0,1.36,0,.14,.02,.14,turn)
  const lamps=lit(0xff6326)
  function mic(x,y,z){
    cyl(chrome,x,y/2,z,.035,y,.035)
    rod([x-.3,y-.15,z],[x+.36,y+.23,z-.24],.032,chrome);box(black,x+.3,y+.2,z-.2,.23,.08,.09)
    for(let i=0;i<3;i++)rod([x,.24,z],[x+.36*Math.sin(i*tau/3),0,z+.36*Math.cos(i*tau/3)],.024,chrome)
  }
  for(const point of microphones)mic(...point)
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.41+j*.6),h=1.98-j*.19
      cyl(drum,x,h,-.94-j*.21,.64,.41,.64)
      for(const d of [-1,1])cyl(chrome,x,h+.203*d,-.94-j*.21,.66,.035,.66)
      const cy=2.53+.23*j,cx=s*(1.97-j*.49),cz=-1.91+j*.63
      cyl(chrome,cx,cy*.5,cz,.038,cy,.038)
      cyl(0xb19051,cx,cy,cz,.92,.038,.92,rot(.13,0,.25*s))
      ball(0xb19051,cx,cy+.03,cz,.25,.084,.25)
    }
    for(const x of [2.1,5.82,8.8])box(0x0e1013,x*s,.25,5.1,1.41,.49,.86,rot(-.37))
    for(const x of [5.23,6.55,8.95]){
      box(black,x*s,.66,-1.56,1.2,1.32,.8);box(0x29272a,x*s,.62,-1.15,1.08,1.06,.032)
      box(chrome,x*s,.96,-1.11,.28,.047,.015)
      box(black,x*s,1.46,-1.55,1.1,.28,.56)
      for(let i=0;i<8;i++)ball(i===0?lamps:chrome,x*s-.4+i*.098,1.46,-1.25,.034,.047,.034)
    }
  }
  box(black,-7.35,1.08,1.03,2.58,.22,.6);box(steel,-7.35,1.18,1.02,2.49,.04,.52)
  for(const s of [-1,1])rod([-7.35+s*.88,0,1.1],[-7.35-s*.88,1.03,1.1],.063,steel)
  for(const {x,y,z,group:k,i} of rig){
    if(k==='strip'){box(black,x,y,z-.08,.23,1.6,.17);continue}
    if(k==='laser'){box(black,x,y,z-.13,.77,.43,.59);continue}
    if(k==='pixel'||k==='panel'){box(black,x,y,z-.08,k==='panel'?1.97:.18,k==='panel'?.54:.14,.15);continue}
    if(k==='crowd'){box(black,x,y,z-.1,.9,.46,.35);continue}
    const dir=['back','sky','foot','roof','apron'].includes(k)?-1:1
    box(black,x,y+.33*dir,z-.18,.6,.17,.53)
    for(const s of [-1,1])box(steel,x+.249*s,y+.122*dir,z-.17,.059,.38,.2)
    cyl(black,x,y,z-.12,.43,.53,.43,turn)
    cyl(steel,x,y,z+.149,.41,.048,.41,turn)
  }
  // Distant audience, rim light, phones. Keep the stage floor visible from FOH.
  const audience=new T.MeshLambertMaterial({color:0x100d10}),rim=lit(0x231618),phones=lit(0x9c7957)
  const ground=lit(0x05050a)
  box(ground,0,-2.45,37,185,.14,68)
  box(ground,0,-1.72,33,105,1.24,46)
  for(let i=0;i<4900;i++){
    const x=random()*86-43,z=12+random()*45,y=-.8+random()*.46
    const w=.155+random()*.097
    ball(audience,x,y,z,w,.277,w);ball(audience,x,y-.45,z,w*2.35,.792,.34)
    if(random()<.63)ball(rim,x,y+.025,z-.025,w*1.03,.25,w)
    if(random()<.115){
      const s=random()<.5?1:-1,h=.14+random()*.37
      rod([x,y-.32,z],[x+s*.34,y+.11,z],.099,audience)
      rod([x+s*.34,y+.11,z],[x+s*.39,y+h,z],.081,audience)
      ball(audience,x+s*.39,y+h,z,.098,.157,.089)
      if(random()<.42)box(phones,x+s*.38,y+h+.061,z+.02,.083,.13,.02)
    }
  }
  for(const [m,geos] of batches)for(const [geo,matrices] of geos){
    const mesh=new T.InstancedMesh(geo,m,matrices.length)
    matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat));scene.add(mesh)
  }
  return {brand,rim,audience,plate}
}

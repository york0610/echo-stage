import * as T from './three.module.min.js'

const axis=new T.Vector3(0,1,0),tau=Math.PI*2
const mask=`
uniform float gobo,rotation,bladeAngle;
uniform vec4 cuts;
mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float aperture(vec2 p){
  vec2 q=turn(bladeAngle)*p;
  vec4 edges=vec4(1.+q.x,1.-q.x,1.-q.y,1.+q.y)-cuts;
  float blade=smoothstep(0.,.03,min(min(edges.x,edges.y),min(edges.z,edges.w)));
  if(gobo<.5)return blade;
  q=turn(rotation)*p;
  float a=atan(q.y,q.x+.00001),r=length(q),v;
  if(gobo<1.5)v=cos(8.*a)-.12;
  else if(gobo<2.5){
    vec2 cell=q*2.8;
    cell.x+=mod(floor(cell.y),2.)*.5;
    v=(.365-length(fract(cell)-.5))*8.;
  }
  else if(gobo<3.5)v=sin(q.y*20.);
  else if(gobo<4.5)v=sin(5.*a+14.*r);
  else if(gobo<5.5)v=cos(r*24.)-.15;
  else if(gobo<6.5)v=(.57+.3*cos(6.*a)-r)*7.;
  else v=min(cos(q.x*14.),cos(q.y*14.))+.25;
  return blade*smoothstep(-.16,.16,v);
}`
const volumeVS=`
varying vec3 tint;varying vec2 local,across;varying float h;
void main(){
  h=position.y;tint=instanceColor;
  vec4 world=instanceMatrix*vec4(position,1.);
  vec3 view=cameraPosition-instanceMatrix[3].xyz;
  vec2 ray=vec2(dot(view,instanceMatrix[0].xyz),dot(view,instanceMatrix[2].xyz));
  across=normalize(ray+vec2(.00001));local=position.xz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
const volumeFS=mask+`
varying vec3 tint;varying vec2 local,across;varying float h;
void main(){
  vec2 p=local/(.04+.96*h);
  vec2 offset=p-across*dot(p,across);
  float chord=sqrt(max(0.,1.-dot(offset,offset)));
  float total=0.;
  for(int i=0;i<7;i++){
    total+=aperture(offset+across*chord*(float(i)-3.)*.31);
  }
  float f=chord*.142857*total*(1.-smoothstep(.04,1.,h))/(.56+2.2*h);
  gl_FragColor=vec4(tint*f,1.);
}`
const floorVS=`
varying vec3 tint,worldPos;varying vec2 p;
void main(){
  p=position.xy;tint=instanceColor;
  vec4 world=instanceMatrix*vec4(position,1.);worldPos=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
const floorFS=mask+`
varying vec3 tint,worldPos;varying vec2 p;
void main(){
  if(abs(worldPos.x)>16.2||abs(worldPos.z)>8.05)discard;
  float strength=aperture(p)*(1.-smoothstep(.9,1.,length(p)));
  gl_FragColor=vec4(tint*strength,1.);
}`
const mistFS=`
uniform float drift;varying vec2 p;varying vec3 tint;
float hash(vec2 v){
  vec3 q=fract(vec3(v.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 id=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(id),hash(id+vec2(1.,0.)),u.x),mix(hash(id+vec2(0.,1.)),hash(id+1.),u.x),u.y);
}
float cloud(vec2 q){
  return .52*noise(q)+.26*noise(2.13*q+drift*.24)+.14*noise(4.6*q)+.08*noise(q*9.);
}
void main(){
  vec2 q=p*vec2(2.9,1.8)-vec2(drift,drift*.67);
  float field=cloud(q+cloud(q*.8+vec2(0.,drift)) * 2.);
  float amount=smoothstep(.16,.84,field)*(1.-smoothstep(.05,1.,dot(p,p)))*smoothstep(-.98,-.35,p.y);
  gl_FragColor=vec4(tint*amount,.87);
}`
const laserVS=`
varying vec3 tint;varying float h;
void main(){
  h=position.y;tint=instanceColor;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const laserFS=`
varying vec3 tint;varying float h;
void main(){gl_FragColor=vec4(tint*(1.-smoothstep(.36,1.,h)),1.);}
`
export function makeEffects(scene){
  const u={gobo:{value:0},rotation:{value:0},bladeAngle:{value:0},cuts:{value:new T.Vector4()},drift:{value:0}}
  const meshes=[]
  const create=(geometry,count,vertexShader,fragmentShader,flat=false)=>{
    const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,side:flat?T.DoubleSide:T.FrontSide,forceSinglePass:true})
    const m=new T.InstancedMesh(geometry,mat,count)
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0
    m.setColorAt(0,new T.Color());scene.add(m);meshes.push(m);return m
  }
  const shaft=create(new T.CylinderGeometry(1,.04,1,20,1,true).translate(0,.5,0),36*8,volumeVS,volumeFS)
  const foot=create(new T.PlaneGeometry(2,2),36*8,floorVS,floorFS,true)
  const mist=create(new T.PlaneGeometry(2,2),9,floorVS,mistFS,true)
  const laser=create(new T.CylinderGeometry(1,.58,1,6,1,true).translate(0,.5,0),8*30,laserVS,laserFS)
  const obj=new T.Object3D(),tint=new T.Color(),dir=new T.Vector3(),basis=new T.Quaternion()
  const cross=new T.Vector3(),xAxis=new T.Vector3(),zAxis=new T.Vector3(),up=new T.Vector3(0,1,0),spot=new T.Vector3()
  const matrix=new T.Matrix4()
  // Keep blade left/right anchored to stage right even when the beam crosses vertical.
  function align(q,forward){
    xAxis.set(1,0,0).addScaledVector(forward,-forward.x)
    if(xAxis.lengthSq()<.00001)xAxis.set(0,0,1)
    xAxis.normalize()
    zAxis.crossVectors(xAxis,forward).normalize()
    q.setFromRotationMatrix(matrix.makeBasis(xAxis,forward,zAxis))
  }
  let look,spin=0,orbit=0,drift=0,scan=0
  function put(m,mat,c,v){
    m.setMatrixAt(m.count,mat);m.setColorAt(m.count++,tint.copy(c).multiplyScalar(v))
  }
  function begin(s,clock,master,palette){
    look=s
    for(const mesh of meshes)mesh.count=0
    spin=clock.spin;orbit=clock.orbit;drift=clock.drift;scan=clock.scan
    u.gobo.value=s.gobo;u.rotation.value=spin;u.bladeAngle.value=s.bladeAngle*Math.PI/180
    u.cuts.value.set(s.bladeL,s.bladeR,s.bladeT,s.bladeB).multiplyScalar(.01)
    u.drift.value=drift
    if(s.smoke*master>0){
      const c=new T.Color()
      for(let i=0;i<9;i++){
        const level=s.smoke*.01
        c.copy(palette[i%2]).lerp(new T.Color(0xbac9ff),.35)
        obj.position.set((i%3-1)*10+1.8*Math.sin(drift*.49+i),1.1+level*(2+i%3)+Math.sin(i*3.2+drift)*.7,5.6-Math.floor(i/3)*4.49)
        obj.rotation.set(0,.15*Math.sin(i*2.),0)
        obj.scale.set(9.2,2.5+level*4.5,1)
        obj.updateMatrix()
        put(mist,obj.matrix,c,master*level*(.053+.25*level))
      }
    }
  }
  function projection(f,end,c,level,degree,scatter){
    if(!(look.gobo||look.prism||look.bladeL||look.bladeR||look.bladeT||look.bladeB))return false
    if(f.group==='beam'?look.opticTarget===2:f.group!=='profile'||look.opticTarget===1)return false
    const count=[1,3,6,8][look.prism]
    const ref=f.pos,centre=end.clone().sub(ref),length=centre.length()
    if(length<.001)return true
    const strength=level/Math.sqrt(count)
    align(basis,centre.normalize())
    for(let i=0;i<count;i++){
      const a=tau*i/count+orbit
      const offset=count===1?0:.015+look.spread*.0046
      cross.set(Math.cos(a)*offset,1,Math.sin(a)*offset).normalize().applyQuaternion(basis)
      const hit=cross.y<-.001?ref.y/-cross.y:Infinity
      const len=Math.min(hit,length*1.55)
      const radius=Math.tan(degree*Math.PI/360)*len*(count>1?.65:1)
      obj.position.copy(ref);align(obj.quaternion,cross)
      obj.scale.set(radius,len,radius);obj.updateMatrix()
      put(shaft,obj.matrix,c,strength*scatter*look.haze*.009)
      if(hit>len+.001)continue
      spot.copy(ref).addScaledVector(cross,len);spot.y=.038
      xAxis.set(radius,0,0).applyQuaternion(obj.quaternion)
      zAxis.set(0,0,radius).applyQuaternion(obj.quaternion)
      for(const v of [xAxis,zAxis])v.addScaledVector(cross,-v.y/cross.y)
      matrix.makeBasis(xAxis,zAxis,up);matrix.setPosition(spot)
      put(foot,matrix,c,strength*1.28)
    }
    return true
  }
  function rays(f,level,color){
    const {i,pos}=f,mode=look.laserMode,count=mode===2?30:13
    const spread=.12+look.laserSpan*.009
    for(let j=0;j<count;j++){
      const n=2*j/(count-1)-1,a=tau*j/count+scan
      switch(mode){
        case 0:dir.set(n*spread,.15+.28*Math.sin(scan+i*.53),1);break
        case 1:dir.set(-Math.sign(pos.x)*.79+n*spread*.63,n*spread*.42+.13*Math.cos(scan),1);break
        case 2:dir.set(Math.cos(a)*spread*.61,Math.sin(a)*spread*.61+.14*Math.sin(scan),1);break
        case 3:dir.set(n*spread,.44*Math.sin(n*3.5+scan*2+i*.67),1);break
        case 4:dir.set(.66*Math.sin(scan),n*spread*.65+.16,1);break
      }
      dir.normalize()
      obj.position.copy(pos);obj.quaternion.setFromUnitVectors(axis,dir)
      obj.scale.set(.022,38,.022);obj.updateMatrix()
      put(laser,obj.matrix,color,level*(.9+.65*look.haze*.01))
    }
  }
  function finish(){
    for(const mesh of meshes){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
  function hide(){for(const mesh of meshes)mesh.visible=false}
  return {begin,projection,rays,finish,hide}
}

import * as T from './three.module.min.js'

// Low-resolution light scatter and a photographic shoulder preserve detail around bright emitters.
export function cameraPass(renderer){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const opts={type:hdr?T.HalfFloatType:T.UnsignedByteType}
  // The audience, trusses and instruments only need rasterizing after a
  // camera or house-light change. Preserve depth so beams still go behind them.
  const backdrop=new T.WebGLRenderTarget(1,1,{...opts,depthTexture:new T.DepthTexture(1,1)})
  const sceneRT=new T.WebGLRenderTarget(1,1,opts)
  const glow=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{...opts,depthBuffer:false}))
  const quad=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const restore=new T.ShaderMaterial({
    vertexShader,depthFunc:T.AlwaysDepth,
    uniforms:{base:{value:backdrop.texture},z:{value:backdrop.depthTexture}},
    fragmentShader:`varying vec2 v;uniform sampler2D base;uniform highp sampler2D z;
      void main(){gl_FragColor=texture2D(base,v);gl_FragDepth=texture2D(z,v).r;}`
  })
  const downs=new T.ShaderMaterial({vertexShader,uniforms:{src:{value:null},offset:{value:new T.Vector2()},cut:{value:0}},fragmentShader:`
    uniform sampler2D src; uniform vec2 offset; uniform float cut; varying vec2 v;
    vec3 tap(vec2 p){vec3 c=texture2D(src,p).rgb;return c*smoothstep(cut,cut+.35,max(max(c.r,c.g),c.b)+step(cut,0.));}
    void main(){
      vec2 d=offset;
      vec3 c=tap(v)*4.+tap(v+d)+tap(v-d)+tap(v+vec2(d.x,-d.y))+tap(v+vec2(-d.x,d.y));
      c+=(tap(v+vec2(d.x,0.))+tap(v-vec2(d.x,0.))+tap(v+vec2(0.,d.y))+tap(v-vec2(0.,d.y)))*2.;
      gl_FragColor=vec4(c/16.,1.);
    }`})
  const final=new T.ShaderMaterial({vertexShader,uniforms:{src:{value:sceneRT.texture},a:{value:glow[0].texture},b:{value:glow[1].texture},c:{value:glow[2].texture},d:{value:glow[3].texture}},fragmentShader:`
    varying vec2 v;uniform sampler2D src,a,b,c,d;
    vec3 blur(sampler2D tex){
      vec2 p=.78/vec2(textureSize(tex,0));
      return .25*(texture2D(tex,v+p).rgb+texture2D(tex,v-p).rgb+texture2D(tex,v+vec2(-p.x,p.y)).rgb+texture2D(tex,v+vec2(p.x,-p.y)).rgb);
    }
    void main(){
      vec3 light=texture2D(src,v).rgb;
      vec3 bloom=texture2D(a,v).rgb*.17+blur(b)*.21+blur(c)*.31+blur(d)*.44;
      vec3 x=(light+bloom)*(1.-dot(v-.5,v-.5)*.69);
      vec3 col=pow(clamp((x*(2.51*x+.075))/(x*(2.43*x+.59)+.175),0.,1.),vec3(1./2.25));
      vec3 h=fract(gl_FragCoord.xyx*.1031);h+=dot(h,h.yzx+33.33);
      float noise=fract((h.x+h.y)*h.z)-.5;
      gl_FragColor=vec4(col+vec3(.008,.009,.012)+noise*.021,1.);
    }`})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),downs);quad.add(mesh)
  const size=new T.Vector2()
  let cached=null
  return (scene,camera,venue,key,samples)=>{
    renderer.getDrawingBufferSize(size)
    if(!(size.x>0&&size.y>0))return
    if(sceneRT.width!==size.x||sceneRT.height!==size.y||samples!==backdrop.samples){
      if(samples!==backdrop.samples){backdrop.dispose();backdrop.samples=samples}
      backdrop.setSize(size.x,size.y);cached=null
      sceneRT.setSize(size.x,size.y)
      glow.forEach((rt,i)=>rt.setSize(Math.max(1,size.x>>(i+1)),Math.max(1,size.y>>(i+1))))
    }
    if(key!==cached){
      renderer.setRenderTarget(backdrop);renderer.render(venue,camera);cached=key
    }
    mesh.material=restore
    renderer.setRenderTarget(sceneRT);renderer.render(quad,cam)
    renderer.autoClear=false
    renderer.render(scene,camera)
    renderer.autoClear=true
    mesh.material=downs
    glow.forEach((target,i)=>{
      const input=i?glow[i-1]:sceneRT
      downs.uniforms.src.value=input.texture;downs.uniforms.cut.value=i?0:.53
      downs.uniforms.offset.value.set(1/input.width,1/input.height)
      renderer.setRenderTarget(target);renderer.render(quad,cam)
    })
    mesh.material=final;renderer.setRenderTarget(null);renderer.render(quad,cam)
  }
}

export function lightMeshes(scene,n){
  const inst=(geo,material)=>{
    const m=new T.InstancedMesh(geo,material,n)
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m);return m
  }
  const blend={transparent:true,blending:T.AdditiveBlending,depthWrite:false}
  const beam=inst(new T.CylinderGeometry(1,.055,1,20,1,true).translate(0,.5,0),new T.ShaderMaterial({
    ...blend,uniforms:{time:{value:0}},
    vertexShader:`varying vec3 tint,eye,norm,world;varying float h;
      void main(){
        tint=instanceColor; h=position.y; world=(instanceMatrix*vec4(position,1.)).xyz;
        mat3 m=mat3(instanceMatrix);
        vec3 nn=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        norm=normalMatrix*m*nn;
        vec4 p=modelViewMatrix*vec4(world,1.); eye=-p.xyz;gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 tint,eye,norm,world;varying float h;uniform float time;
      void main(){
        float d=clamp(dot(normalize(norm),normalize(eye)),0.,1.);
        float f=(1.-smoothstep(.04,1.,h))*(.18+1./(.65+4.*h))*pow(d,.66);
        float mist=.9+.06*sin(world.y*3.+sin(world.x*2.+time)+time)+.05*sin(world.x*4.+world.z*2.-time);
        gl_FragColor=vec4(tint*f*mist,1.);
      }`
  }))
  const soft=new T.ShaderMaterial({...blend,side:T.DoubleSide,vertexShader:`
    varying vec2 p;varying vec3 tint;
    void main(){p=uv*2.-1.;tint=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;varying vec3 tint;
    void main(){float r=length(p);gl_FragColor=vec4(tint*(exp(-6.*r*r)-.0025)*step(r,1.),1.);}`})
  const glow=inst(new T.PlaneGeometry(),soft),pool=inst(new T.PlaneGeometry(),soft)
  pool.material.forceSinglePass=true
  const lenses=inst(new T.BoxGeometry(),new T.MeshBasicMaterial())
  const point=inst(new T.SphereGeometry(.5,12,8),new T.MeshBasicMaterial())
  const all=[beam,glow,pool,lenses,point]
  const dummy=new T.Object3D(),base=new T.Quaternion(),col=new T.Color()
  function put(obj,pos,q,w,h,d,color,level){
    if(level<=.00001)return
    dummy.position.copy(pos);dummy.quaternion.copy(q??base);dummy.scale.set(w,h,d);dummy.updateMatrix()
    obj.setMatrixAt(obj.count,dummy.matrix);obj.setColorAt(obj.count++,col.copy(color).multiplyScalar(level))
  }
  return {beam,glow,pool,lenses,point,put,
    begin(time){all.forEach(m=>m.count=0);beam.material.uniforms.time.value=time},
    finish(){all.forEach(m=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})}}
}

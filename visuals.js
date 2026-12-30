import {colors} from './show.js'
const tau=2*Math.PI
export function paint(ctx,clip,ink,t,beat,videos,text='ECHO',images=[],fit=0){
  const [a,b]=colors[ink],{width:w,height:h}=ctx.canvas
  ctx.fillStyle='#03040b';ctx.fillRect(0,0,w,h)
  if(clip===6)return
  if(clip>=9){
    const image=images[clip-9]
    if(!image?.width)return
    const scale=(fit?Math.max:Math.min)(w/image.width,h/image.height)
    const dw=image.width*scale,dh=image.height*scale
    ctx.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh)
    return
  }
  if(clip===8){
    ctx.save();ctx.translate(w/2,h/2)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=a
    ctx.font='1000 '+Math.floor(h*.33)+'px "Microsoft JhengHei", Arial'
    const scale=Math.min(1,.82*w/Math.max(1,ctx.measureText(text).width))
    ctx.scale(scale,scale);ctx.shadowColor=b;ctx.shadowBlur=14
    ctx.fillText(text,0,0);ctx.fillStyle='#fff3df';ctx.shadowBlur=0
    ctx.globalAlpha=.71;ctx.fillText(text,0,0);ctx.restore();return
  }
  if(clip===7){
    const scale=Math.min(h,w*1.09)/540
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale)
    const pulse=Math.cos(beat*tau)
    ctx.globalCompositeOperation='lighter'
    const ring=ctx.createRadialGradient(0,0,0,0,0,260)
    ring.addColorStop(0,'#00000000');ring.addColorStop(.55,b+'0c');ring.addColorStop(.65,b+'44');ring.addColorStop(1,b+'00')
    ctx.fillStyle=ring;ctx.fillRect(-310,-280,620,560)
    // Small VJ textures cannot resolve all of the full-size concentric strokes.
    const compact=h<=480, rings=compact?13:32, steps=compact?96:240
    for(let j=0;j<rings;j++){
      const f=j/rings
      ctx.strokeStyle=j%3?b:a
      ctx.globalAlpha=(compact?.59:.38)*Math.sin(f*Math.PI);ctx.lineWidth=compact?2.6:1.7
      ctx.beginPath()
      for(let i=0;i<=steps;i++){
        const u=i/steps*tau,rad=150+f*35+Math.sin(u*6+t+f*5)*22+Math.cos(u*3-t*1.2)*12+Math.sin(13*u-t+f*6)*6+pulse*2
        ctx.lineTo(Math.cos(u)*rad,Math.sin(u)*rad)
      }
      ctx.stroke()
    }
    ctx.fillStyle=a
    for(let i=0;i<(compact?230:580);i++){
      const u=i*2.399+t*.04,rad=119+Math.pow((i*.037+t*.05)%1,1.6)*430
      ctx.globalAlpha=.55+.4*Math.sin(i+t*1.6)
      ctx.fillRect(rad*Math.cos(u),rad*Math.sin(u),1.4,1.4)
    }
    ctx.restore();return
  }
  if(clip===4||clip===5){
    const v=videos[clip-4]
    if(v?.readyState>=2){
      const scale=Math.min(w/v.videoWidth,h/v.videoHeight)
      const x=v.videoWidth*scale,y=v.videoHeight*scale
      ctx.drawImage(v,(w-x)/2,(h-y)/2,x,y)
    }return
  }
  ctx.save();ctx.translate(w/2,h/2)
  const scale=clip===0?Math.min(h/480,w/362):h/480
  ctx.scale(scale,scale)
  if(clip!==0)ctx.scale(w/h*1.25,1)
  const grad=ctx.createLinearGradient(-80,-200,80,200)
  grad.addColorStop(0,a);grad.addColorStop(1,b)
  const pulse=.5+.5*Math.cos(beat*tau)
  ctx.strokeStyle=grad;ctx.fillStyle=grad
  if(clip===0){
    const r=123+4*pulse
    ctx.save()
    ctx.rotate(t*.06)
    for(let i=0;i<84;i++){
      ctx.rotate(tau/84);ctx.fillRect(r+13,-1,33+24*Math.sin(i*.45+t*2),2)
    }
    ctx.restore()
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.clip();ctx.fillRect(-150,-150,300,300)
    ctx.fillStyle='#10091f'
    for(let y=-34;y<142;y+=9){
      ctx.beginPath();ctx.moveTo(-150,y)
      for(let x=-150;x<=150;x+=4)ctx.lineTo(x,y+9*Math.sin(x*.03+t+y*.04)+4*Math.cos(.045*x-t))
      ctx.strokeStyle='#10091f';ctx.lineWidth=2+(y+34)/36;ctx.stroke()
    }
  }else if(clip===1){
    const r=68+3*pulse
    ctx.beginPath();ctx.ellipse(0,-90,r*h/(w*1.25),r,0,0,tau);ctx.fill()
    for(let i=0;i<28;i++){
      ctx.beginPath()
      for(let x=-200;x<=200;x+=4)ctx.lineTo(x, i*10-27+Math.sin(x*.021+i*.15+t)*27+Math.cos(x*.043-t*.6)*14)
      ctx.lineTo(200,280);ctx.lineTo(-200,280);ctx.closePath()
      ctx.fillStyle='#03040b';ctx.fill();ctx.lineWidth=2;ctx.stroke()
    }
  }else if(clip===2){
    for(let i=0;i<22;i++){
      const f=((i+t*2)%22)/22,r=9+f*f*360
      ctx.save();ctx.rotate(t*.38+f*2);ctx.lineWidth=1+7*f+2*pulse;ctx.globalAlpha=.25+f*.75
      ctx.strokeRect(-r,-r,2*r,2*r);ctx.restore()
    }
  }else{
    ctx.lineWidth=2.5
    for(let i=0;i<56;i++){
      ctx.beginPath()
      for(let x=-200;x<=200;x+=5)ctx.lineTo(x,(i-27)*6+Math.sin(x*.017+t+i*.09)*68+Math.cos(x*.011-t*.8+i*.14)*(25+pulse*6))
      ctx.stroke()
    }
  }
  ctx.restore()
}

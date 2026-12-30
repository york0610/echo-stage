import {beamZones,phaseIndex} from './formations.js'
import {microphones} from './rig.js'
const vec=(...p)=>p,tau=Math.PI*2
export const moveFactors=[1/16,1/8,.25,.5,1,2,4,8]
export const rhythmFactors=[.25,.5,1,2,1/16,1/8,4]
export const newClock=()=>({phase:0,spin:0,orbit:0,drift:0,scan:0,mist:0})
export const radiansPerBeat=s=>s.speed*.009*moveFactors[s.moveRate]*(s.reverse?-1:1)
export function advance(clock,s,dt,beats){
  if(s.still)return Object.assign(clock,s.still)
  clock.phase+=beats*radiansPerBeat(s)
  clock.spin+=dt*s.spin*.032
  clock.orbit+=dt*s.orbit*.027
  clock.drift+=dt*s.wind*.013
  clock.scan+=dt*s.laserSpeed*.032
  clock.mist+=dt*.63
  return clock
}
export function aim(s,x,i,phase){
  const z=beamZones[i],paired=z&&s.formation&&s.formation!==4
  const angle=phase+(s.phaseShift-(paired?z.rank:i%12)*s.lag)*tau/360
  const p=paired?beamTarget(s.pattern,Math.abs(x),z.rank+(z.rear?12:0),angle):beamTarget(s.pattern,x,i,angle)
  if(paired){
    p[0]*=z.sign
    if(s.pattern===3&&s.formation===6){p[0]=microphones[0][0]+x*.08;p[2]=microphones[0][2]}
    else if(s.formation===1||s.formation===7)p[0]=z.sign*Math.max(4.6,Math.abs(p[0]))
    if(s.formation===3)p[2]+=z.rear?-1.6:1.6
  }
  p[0]=x+(p[0]-x)*s.spanX*.01+s.offsetX*.1
  p[2]=3+(p[2]-3)*s.spanZ*.01+s.offsetZ*.1
  return p
}
export function intensity(s,i,beat,mask,z){
  const layout=z&&s.formation,weight=layout?z.weights[layout]:1
  if(!weight||s.still||!s.rhythm||!s.fxDepth||!(s.fxMask&mask))return weight
  const step=layout?phaseIndex(layout,z,s.rhythm):i
  const value=modulation(s.rhythm,step,beat+(s.fxPhase-step*s.fxLag)/360)
  return weight*(1-(1-value)*s.fxDepth*.01)
}
export function beamTarget(pattern,x,i,t){
  const sign=i%2?1:-1,row=i<12?1:-1,u=t+i*.49
  const y=0,z=4.14+1.8*Math.sin(t+i*.4)
  switch(pattern){
    case 0:return vec(x*(1.53+.14*Math.sin(t)),y,z)
    case 1:return vec(x+sign*(7.4+Math.sin(t)*2),y,z)
    case 2:return vec(x+8*Math.sin(t+i*.42),y,z)
    case 3:return vec(x*.23,y,4.1)
    case 4:return vec(x+5.6*Math.cos(u),y,1.1+5.4*Math.sin(u))
    case 5:return vec(x*.78+7*Math.sin(u),y,1.7+4.2*Math.sin(2*u))
    case 6:return vec(x*(.92+.89*Math.cos(t)),y,3.2+row*2.4)
    case 7:return vec(x+.96*Math.sin(u),3.3+3.22*Math.sin(u),7.8+4*Math.cos(u))
    case 8:return vec(x+9.8*Math.sin(t),y,2.5+row*1.55)
    case 9:return vec(x*.71+row*6*Math.cos(u*1.3),y,1+row*5.9*Math.sin(u*1.3))
    case 10:return vec(Math.sin(t)*5,1.3,2.2+Math.cos(t)*3.4)
    case 11:return vec(x*(-.1+.84*Math.cos(t))+sign*3.7,y,2+sign*2.35)
    case 12:return vec(Math.sign(x)*(Math.abs(x)*.55+5*Math.cos(t)),y,1+5*Math.sin(t))
    case 13:return vec(x*(.67+.52*Math.cos(t)),y,1+row*5*Math.sin(t*2))
    case 14:return vec(x*.72+7*Math.sin(t),y,5-5*Math.cos(t))
    case 15:return vec(x*.92+3*Math.sin(u),y,1+5.5*Math.cos(u*.84))
    case 16:return vec(x,4+3.8*Math.sin(t+i*.35),6.6+2*Math.cos(t))
    case 17:{
      const a=t+tau*(i%12)/12,r=4+1.7*Math.sin(a*5)
      return vec(row*r*Math.cos(a)*1.8,y,1+r*Math.sin(a))
    }
  }
}
export function modulation(mode,i,beat){
  const wave=Math.cos(beat*tau)
  switch(mode){
    case 1:return .8+.2*wave
    case 2:return .13+.87*Math.pow(.5+.5*Math.cos(i*.86-beat*Math.PI),3)
    case 3:return .6+.4*Math.cos((beat+i)*Math.PI)
    case 4:return .16+.84*(.5+.5*Math.cos(beat*tau/8))
    case 5:return .14+.86*Math.pow(.5+.5*Math.cos(Math.abs(i%12-5.5)*1.05-beat*Math.PI),4)
    case 6:return .11+.89*Math.pow(.5+.5*Math.cos(i*11.24+beat*(1.1+.8*Math.sin(i*7))),5)
    case 7:return .19+.81*Math.pow(.5+.5*Math.cos((Math.floor(i/3)-beat)*tau/4),2)
    case 8:return .13+.87*Math.pow(.5+.5*Math.cos(Math.abs(i%12-5.5)*.72-beat*tau/4),2)
    case 9:return .25+.75*Math.round(3*(.5+.5*Math.sin(i*.52-beat*Math.PI/2)))/3
    case 10:{const u=((beat/4%1)+1)%1;return .12+.88*Math.sin(Math.PI*.5*Math.min(u/.83,(1-u)/.17))**2}
    case 11:return .1+.9*(.5+.5*Math.cos(i*1.04-beat*Math.PI/2))**2
    case 12:return .56+.44*(i%12<6?1:-1)*Math.cos(beat*Math.PI/2)
    case 13:return .56+.44*Math.sin(i*.38-beat*Math.PI/4)
    case 14:{const u=((beat/4-i/12)%1+1)%1;return .08+.92*Math.min(1,u*15)*Math.exp(-5*u)}
    default:return 1
  }
}

// Time is in tenths of a second, matching the show format. -1 honours authored fades.
export const fadeTimes=[-1,0,3,5,10,15,20,30,40,50,80,100]
export const lengths=[4,8,16,32]
export function sceneOutput(look,tone,fade){
  if(tone<0&&fade<0)return look
  const result={...look}
  if(tone>=0){
    result.palette=tone
    result.laserColor=tone
    result.ink=tone
  }
  if(fade>=0)result.fade=fade
  return result
}
export function stepDuration(beats,bpm,fade){
  return Math.max(beats*60000/bpm,fade*100+300)
}
export function fadeProgress(now,start,duration){
  if(duration<=0)return 1
  const x=Math.min(1,Math.max(0,(now-start)/duration))
  return x*x*(3-2*x)
}
export function sceneChanged(last,base,look){
  return !last||last.base!==base||last.palette!==look.palette||last.laserColor!==look.laserColor||last.ink!==look.ink
}

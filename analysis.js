// Compact energy and onset envelopes at 100 Hz. Samples stay on the host.
const hz=100
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function analyze(samples,rate){
  const count=Math.floor(samples.length*hz/rate)
  if(count<400)throw Error('音檔不足 4 秒，請用手動對拍')
  const energy=new Float32Array(count),hits=new Float32Array(count),bottom=new Float32Array(count)
  let low=0,prevLow=0,prevHigh=0,floor=0,total=0,hitSum=0
  for(let i=0;i<count;i++){
    let bass=0,high=0
    const a=Math.floor(i*rate/hz),b=Math.floor((i+1)*rate/hz)
    for(let j=a;j<b;j++){
      const x=samples[j]
      low+=.09*(x-low)
      bass+=low*low;high+=(x-low)**2
    }
    energy[i]=Math.sqrt((bass+high)/(b-a))
    bottom[i]=Math.sqrt(bass/(b-a))
    const l=Math.log1p(120*Math.sqrt(bass/(b-a))),h=Math.log1p(80*Math.sqrt(high/(b-a)))
    const flux=Math.max(0,l-prevLow)+.7*Math.max(0,h-prevHigh)
    floor=floor*.93+flux*.07
    hits[i]=Math.max(0,flux-floor*1.4)
    total+=hits[i]**2
    hitSum+=hits[i]
    prevLow=l;prevHigh=h
  }
  if(total<.05)throw Error('無明顯拍點，請改用 TAP')
  const corr=new Float64Array(304)
  // Random, densely spaced attacks have a positive autocorrelation at *every*
  // lag. Remove that baseline before scoring the candidate pulse and harmonics.
  const baseline=(hitSum/count)**2
  for(let lag=26;lag<Math.min(count/2,corr.length);lag++){
    let sum=0
    for(let i=lag;i<count;i++)sum+=hits[i]*hits[i-lag]
    corr[lag]=(sum-baseline*(count-lag))/total
  }
  // A 160 BPM hit lands halfway between two 10 ms bins. Count both bins
  // instead of rewarding only the half-tempo period that lands in a single bin.
  const at=x=>{
    const i=Math.round(x)
    let sum=0
    for(let j=i-1;j<=i+1;j++)sum+=corr[j]*Math.max(0,1-Math.abs(j-x)*.43)
    return sum
  }
  // Score fractional periods with their 2nd and 3rd multiples.
  let bpm=120,best=0
  for(let n=650;n<=2200;n++){
    const lag=60000/n
    const score=(at(lag)+at(lag*2)*.56+at(lag*3)*.33)*(n<850?.88:1)
    if(score>best){bpm=n/10;best=score}
  }
  const minimum=Math.max(.055,5/Math.sqrt(count))
  if(best<minimum)throw Error('拍點不規則，請改用 TAP')
  if(bpm<=106&&at(3000/bpm)>.62*at(6000/bpm))bpm*=2
  // Refine using phase coherence. A constant-tempo estimate does not infer bar one.
  let strength=0,offset=0
  const rough=bpm
  for(let step=-60;step<=60;step++){
    const candidate=rough+step*.05
    const phase=new Float64Array(48)
    for(let i=0;i<count;i++){
      if(hits[i])phase[Math.round(i*candidate*48/6000)%48]+=hits[i]
    }
    for(let j=0;j<48;j++){
      const value=phase[j]+.65*(phase[(j+47)%48]+phase[(j+1)%48])+.3*(phase[(j+46)%48]+phase[(j+2)%48])
      if(value>strength){strength=value;bpm=candidate;offset=(j>46?0:j/48)*60/candidate}
    }
  }
  // Aggregate 100 ms bands so correcting a grid does not require decoding again.
  const bands=[],bass=[],attacks=[]
  for(let i=0;i<count;i+=10){
    let volume=0,density=0,lowBand=0
    for(let j=i;j<Math.min(i+10,count);j++){volume+=energy[j];density+=hits[j];lowBand+=bottom[j]}
    bands.push(volume);bass.push(lowBand);attacks.push(density)
  }
  const tracked=trackBeats(hits,bpm,offset)
  return {bpm:Math.round(bpm*100)/100,offset:tracked.beats[0]??offset,
    ...tracked,quality:best<Math.max(.16,minimum*1.4)||tracked.support<50?'偏低':best>=.32&&tracked.support>=80?'高':'中等',
    bands,bass,attacks,duration:samples.length/rate}
}

// Re-estimate pulse spacing in overlapping local windows. Favour plausible changes
// around the previous tempo so fills don't cause octave jumps.
function localPeriod(hits,center,expected){
  const first=Math.max(0,center-360),end=Math.min(hits.length,center+360)
  const corr=new Float64Array(240)
  let total=0,sumHits=0
  for(let t=first;t<end;t++){total+=hits[t]**2;sumHits+=hits[t]}
  if(!total)return expected
  const baseline=(sumHits/(end-first))**2
  for(let lag=24;lag<238;lag++){
    let sum=0
    for(let t=first+lag;t<end;t++)sum+=hits[t]*hits[t-lag]
    corr[lag]=Math.max(0,sum-baseline*(end-first-lag))
  }
  const peak=i=>corr[i]+.65*(corr[i-1]+corr[i+1])
  let period=expected,best=0
  for(let lag=Math.max(26,Math.round(.76*expected));lag<=Math.min(105,expected*1.3);lag++){
    const score=(peak(lag)+peak(lag*2)*.45)*Math.exp(-6*(lag/expected-1)**2)
    if(score>best){
      const weight=corr[lag-1]+corr[lag]+corr[lag+1]
      period=lag+(weight?(corr[lag+1]-corr[lag-1])/weight:0)
      best=score
    }
  }
  return best>total*.12?period:expected
}

function trackBeats(hits,bpm,offset){
  const times=[],curve=[]
  let period=6000/bpm,position=offset*hz,found=0,through=0
  const sorted=hits.filter(x=>x>0).sort()
  const threshold=(sorted[Math.floor(sorted.length*.9)]??0)*.14
  let first=hits.findIndex(x=>x>threshold)
  if(first<0)first=0
  period=localPeriod(hits,first,period)
  // Pick a phase supported over multiple beats, ignoring silent lead-in.
  let best=0
  for(let i=first;i<Math.min(first+period*2,hits.length);i++){
    if(hits[i]<threshold)continue
    let weight=0
    for(let k=0;k<10;k++){
      const j=Math.round(i+k*period)
      if(j+2>=hits.length)break
      weight+=Math.max(hits[j],hits[j+1],hits[j+2]*.7,hits[j-1]||0,(hits[j-2]||0)*.7)
    }
    if(weight>best){best=weight;position=i}
  }
  while(position-period>=first-2)position-=period
  let window=-1
  while(position<hits.length){
    const block=Math.floor(position/200)
    if(window!==block){
      window=block
      const next=localPeriod(hits,Math.max(0,Math.round(position)),period)
      period=Math.abs(next-period)>2?next:period*.7+next*.3
    }
    let peak=position,score=0
    const radius=period*.21
    for(let i=Math.max(0,Math.ceil(position-radius));i<=Math.min(hits.length-1,position+radius);i++){
      const strength=hits[i]*Math.exp(-1.6*((i-position)/radius)**2)
      if(strength>score){peak=i;score=strength}
    }
    if(score>threshold*.5){
      position=peak;found++;through=times.length+1
    }
    if(position>=0){
      times.push(Math.round(position)/hz)
      curve.push(Math.round(6000/period))
    }
    position+=period
  }
  // Interpolate over an internal rest only when an actual attack follows it.
  times.length=through
  if(times.length<3)throw Error('拍點不足，請改用 TAP')
  return {beats:times,support:Math.round(100*found/Math.max(1,times.length)),
    slow:Math.min(...curve),fast:Math.max(...curve)}
}

export function songBeat(t,plan){
  const grid=plan.beats
  if(!grid?.length)return 32+t*plan.bpm/60-(plan.offset*plan.bpm/60)%16
  let lo=0,hi=grid.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(grid[mid]<=t)lo=mid+1
    else hi=mid
  }
  const i=Math.max(0,lo-1)
  const span=i+1<grid.length?grid[i+1]-grid[i]:60/plan.bpm
  return 16*Math.ceil((grid[0]/(grid[1]-grid[0])+64)/16)+i+(t-grid[i])/span
}

export function arrange(data,bpm=data.bpm,offset=data.offset,follow=true){
  const length=16*60/bpm,rows=[],grid=follow?data.beats:null
  const first=offset%length
  const time=i=>grid?grid[i]??data.duration:first+i*60/bpm
  const mean=(bins,start,end)=>{
    const a=Math.round(start*10),b=Math.min(Math.round(end*10),bins.length)
    let v=0
    for(let i=a;i<b;i++)v+=bins[i]
    return v/Math.max(1,b-a)
  }
  // Keep a sixteen-beat phrase unless a material dynamic change divides it in two.
  for(let i=0;time(i)<data.duration;i+=16){
    const at=time(i),mid=time(i+8),end=Math.min(data.duration,time(i+16))
    if(i&&end-at<length*.29)break
    const left=mean(data.bands,at,mid),right=mean(data.bands,mid,end)
    const split=end-mid>length*.38&&Math.abs(left-right)>.52*Math.max(left,right,.02)
    const add=(start,stop,beats)=>{
      const volume=mean(data.bands,start,stop),density=mean(data.attacks,start,stop)
      const bass=mean(data.bass,start,stop)/Math.max(.00001,volume)
      const k=grid&&start===mid?i+8:i
      const span=grid?Math.min(beats,grid.length-1-k):0
      rows.push({at:Math.round(start*100)/100,volume,density,bass,
        tempo:span>0?Math.round(60*span/(grid[k+span]-grid[k])):Math.round(bpm)})
    }
    if(split){add(at,mid,8);add(mid,end,8)}
    else add(at,end,16)
  }
  const peak=Math.max(.00001,...rows.map(x=>x.volume)),strong=Math.max(.00001,...rows.map(x=>x.density))
  const choices=[[0,6,12,4],[1,7,13,16],[2,8,14,10],[3,15,5,17]]
  let previous=0,prior=-1
  return rows.map(({at,volume,density,bass,tempo},i)=>{
    const level=Math.round(100*(.76*volume/peak+.24*density/strong))
    const attack=Math.round(100*density/strong)
    const change=level-previous
    const group=level<32?0:level<63?1:level<86?2:3
    const kind=level<15?'留白':!i?'開場':change< -28?'回落':change>28?'爆發':level>80?'高能':attack>65?'推進':'鋪陳'
    const family=kind==='回落'?0:group
    const variant=attack>75?1:bass>.72?2:0
    let preset=choices[family][variant]
    if(prior===preset)preset=choices[family][(variant+1+i%3)%4]
    previous=level;prior=preset
    return {at,level,preset,kind,attack,bass:Math.round(100*bass),tempo}
  })
}

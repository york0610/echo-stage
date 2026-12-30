import {analyze} from './analysis.js'
import {peakEnvelope} from './layers.js'
self.onmessage=({data})=>{
  self.postMessage({peaks:peakEnvelope(data.samples,data.rate)})
  try{self.postMessage({result:analyze(data.samples,data.rate)})}
  catch(e){self.postMessage({error:e.message})}
}

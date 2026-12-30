// Repeatable, isolated measurement. Does not use the performer's active host.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_PORT:4196,STAGE_TEST:'1'},windowsHide:true})
let browser
try{
  await once(server.stdout,'data')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-proxy-server']})
  const page=await browser.newPage({locale:'zh-TW',viewport:{width:1360,height:888}})
  page.on('pageerror',e=>console.error(e))
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))console.error(m.text())})
  await page.goto('http://127.0.0.1:4196/')
  await page.waitForSelector('#stage[data-engine]')
  for(const preset of [1,3]){
    await page.keyboard.press(String(preset))
    await page.waitForTimeout(2600)
    console.log('scene',preset,await page.evaluate(async()=>{
      const samples=[],next=()=>new Promise(r=>requestAnimationFrame(r))
      let count=0,prev=await next(),start=prev
      const watcher=new MutationObserver(list=>count+=list.length)
      watcher.observe(document.querySelector('#panel'),{subtree:true,childList:true,attributes:true})
      do{
        const t=await next()
        samples.push(t-prev)
        prev=t
      }while(prev-start<4500)
      samples.sort((a,b)=>a-b)
      watcher.disconnect()
      const c=document.querySelector('#stage')
      const gl=c.getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info')
      return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),pixels:[c.width,c.height],fps:+(samples.length*1000/(prev-start)).toFixed(1),p50:Math.round(samples[Math.floor(samples.length*.5)]),p95:Math.round(samples[Math.floor(samples.length*.95)]),mutations:count}
    }))
  }
}finally{
  if(browser)await browser.close()
  server.kill()
}

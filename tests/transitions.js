import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_TEST:'1',STAGE_PORT:4199},windowsHide:true})
let browser
try{
  await once(server.stdout,'data')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-proxy-server']})
  const page=await browser.newPage({locale:'zh-TW',viewport:{width:1080,height:760}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.goto('http://127.0.0.1:4199/')
  await page.waitForSelector('#stage[data-engine]')
  assert.equal(await page.inputValue('#sceneFade'),'10')
  await page.selectOption('#quality','fast')
  await page.selectOption('#sceneFade','0')
  await page.click('[data-tab=vj]')
  await page.locator('#clips button').nth(6).click()
  await page.click('#still')
  await page.click('#liveMode')
  await page.click('#tone')
  await page.locator('.quickColors button').nth(12).click()
  assert.match(await page.textContent('#tone'),/純紅/)
  assert.equal(await page.inputValue('#sceneFade'),'0')
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  await page.selectOption('#sceneFade','30')
  // Read back actual WebGL output in the same animation frame as the render.
  const values=await page.evaluate(async()=>{
    const stage=document.getElementById('stage')
    const probe=document.createElement('canvas')
    probe.width=192;probe.height=96
    const ctx=probe.getContext('2d',{willReadFrequently:true})
    function sample(){
      ctx.drawImage(stage,0,0,probe.width,probe.height)
      const pixels=ctx.getImageData(0,0,probe.width,probe.height).data
      let balance=0
      for(let i=0;i<pixels.length;i+=4)balance+=pixels[i]-pixels[i+2]
      return Math.round(balance/(pixels.length/4)*100)/100
    }
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    function color(id){
      document.querySelector('#tone').click()
      document.querySelectorAll('.quickColors button')[id].click()
    }
    await next()
    const red=sample()
    const control=document.getElementById('sceneFade')
    color(16)
    const start=await next(),early=sample()
    while(await next()-start<650){}
    // The temporary smoke accent must not finish an ongoing colour transition.
    document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'c',code:'KeyC',bubbles:true}))
    await next()
    document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'c',code:'KeyC',bubbles:true}))
    while(await next()-start<1450){}
    const middle=sample()
    while(await next()-start<3200){}
    const blue=sample()
    control.value='0';control.dispatchEvent(new Event('change'))
    color(12)
    // A change for the next cue arrives before the previous CUT is drawn.
    control.value='30';control.dispatchEvent(new Event('change'))
    await next()
    const cut=sample()
    await next()
    const restored=sample()
    return {red,early,middle,blue,cut,restored}
  })
  console.log('Stage mean red minus blue',values)
  const {red,early,middle,blue,cut}=values
  assert(red-blue>5)
  assert(Math.abs(red-early)<(red-blue)*.1)
  assert(middle>blue+(red-blue)*.1&&middle<red-(red-blue)*.1)
  assert(Math.abs(red-cut)<(red-blue)*.1)
  assert.equal(values.restored,cut)
  assert.deepEqual(errors,[])
}finally{
  if(browser)await browser.close()
  server.kill()
}

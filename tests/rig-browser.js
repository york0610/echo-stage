import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='output/playwright/'
await mkdir(out,{recursive:true})
const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_TEST:'1',STAGE_PORT:4194},windowsHide:true})
let browser
try{
  await once(server.stdout,'data')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-proxy-server','--mute-audio']})
  const page=await browser.newPage({locale:'zh-TW',viewport:{width:1440,height:940}})
  const errors=[]
  page.setDefaultTimeout(16000)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  page.on('console',m=>{if(/GL_INVALID|GL_FRAMEBUFFER/.test(m.text()))errors.push(m.text())})
  await page.goto('http://127.0.0.1:4194/')
  await page.waitForSelector('#stage[data-engine]')
  await page.selectOption('#quality','fast')
  await page.selectOption('#sceneFade','0')
  const scene=i=>page.locator('#scenes button').nth(i)
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))))
  await page.click('#liveMode')
  assert.match(await page.textContent('#banks .active'),/樂團/)
  await scene(2).click()
  await page.click('#tone')
  await page.locator('.quickColors button').nth(34).click()
  await page.click('[data-mode=latch]')
  await page.click('#padGrid button:nth-child(5)')
  await page.click('#periods button:nth-child(3)')
  await page.click('#padGrid button:nth-child(10)')
  await page.waitForSelector('#liveStack span:nth-child(2)')
  await settle()
  await page.locator('#panel').screenshot({path:out+'live-band.png'})
  await page.click('#clearPads')
  await page.click('#tone')
  await page.getByRole('button',{name:/依場景/}).last().click()
  await page.click('#liveMode')
  await page.selectOption('#quality','fine')
  await page.setViewportSize({width:1280,height:680})
  async function shot(name,cam){
    await page.click('[data-camera='+cam+']')
    await page.click('#focus')
    await page.mouse.move(0,400)
    await settle()
    await page.locator('#stage').screenshot({path:out+name+'.jpg',quality:93})
  }
  for(const [i,name,cam] of [[1,'band-verse','front'],[4,'band-solo','front'],[4,'band-floor','floor'],[2,'band-chorus','front'],[0,'band-angle','angle'],[5,'band-finale','front']]){
    await scene(i).click()
    await shot(name,cam)
    await page.keyboard.press('Escape')
    console.log(name)
  }
  await page.click('#banks button:nth-child(5)')
  await scene(2).click()
  await shot('punk-cross','front')
  await page.keyboard.press('Escape')
  await page.click('#editMode')
  await page.selectOption('#cutBank','7')
  await page.locator('.cutAsset').nth(4).click()
  await page.waitForSelector('.layerBlock')
  const clip=await page.evaluate(()=>JSON.parse(localStorage.getItem('echo-fest-03')).layers[0])
  assert.equal(clip.name,'獨奏')
  assert.equal(clip.look.formation,6)
  assert.deepEqual(errors,[])
}finally{await browser?.close();server.kill()}

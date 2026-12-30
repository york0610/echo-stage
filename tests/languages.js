import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {defaults,validLook} from '../show.js'
import {changeLayer} from '../layers.js'
import {testAudio} from './audio-fixture.js'

const out='output/playwright/'
await mkdir(out,{recursive:true})
const show=defaults()
for(const [index,track,at,end,name] of [
  [0,'all',1,9,'House open'],[2,'beam',9,19,'First hit'],[1,'wash',3,12,'Warm wash'],
  [2,'all',20,30,'Full rig'],[3,'beam',32,39,'Break'],[4,'front',40,50,'Guitar'],
  [4,'wash',40,48,'Amber'],[5,'all',52,60,'Finale']
]){
  show.layers=changeLayer(show,'add',{id:(show.layers.length+1).toString().padStart(16,'0'),track,at,end},{look:show.bank[index],name},validLook)
}
const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_TEST:'1',STAGE_PORT:4189},windowsHide:true})
let browser
try{
  await once(server.stdout,'data')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-proxy-server','--mute-audio']})
  const host=await browser.newPage({locale:'en-US',viewport:{width:1440,height:940}})
  const pad=await browser.newPage({locale:'zh-TW',viewport:{width:1024,height:720},hasTouch:true,isMobile:true})
  const errors=[]
  for(const p of [host,pad]){
    p.setDefaultTimeout(14000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('dialog',d=>d.accept())
  }
  const screen=async(p,name)=>{
    await p.waitForTimeout(400)
    const layout=await p.evaluate(()=>({
      width:document.documentElement.scrollWidth,
      height:document.documentElement.scrollHeight,
      translated:[...document.querySelectorAll('button, label, option, h2, [aria-label]')].filter(e=>e.id!=='language'&&e.clientWidth&&/[\u4e00-\u9fff]/.test(e.textContent+(e.getAttribute('aria-label')||''))).map(e=>e.id||e.textContent.slice(0,20)),
      clipped:[...document.querySelectorAll('button, header, .program>div')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+3).map(e=>e.id||e.textContent.slice(0,20))
    }))
    console.log(name,layout)
    await p.screenshot({path:out+name+'.png'})
    assert(layout.width<=p.viewportSize().width+1)
    assert.deepEqual(layout.translated,[])
    assert.deepEqual(layout.clipped,[])
  }
  await host.addInitScript(show=>{
    if(!localStorage.getItem('echo-fest-03'))localStorage.setItem('echo-fest-03',JSON.stringify(show))
  },show)
  await host.goto('http://127.0.0.1:4189/')
  await host.waitForSelector('#stage[data-engine]')
  assert.equal(await host.getAttribute('html','lang'),'en')
  await host.selectOption('#quality','fine')
  await host.selectOption('#sceneFade','0')
  await host.click('#pair');await host.click('#content button')
  await pad.goto(await host.locator('#content code').textContent())
  await host.locator('dialog button').first().click()
  await pad.waitForSelector('#now:has-text("開場")')
  await pad.locator('#scenes button').nth(2).tap()
  await host.waitForSelector('#now:has-text("Chorus")')
  await screen(host,'design-en')
  await host.selectOption('#quality','fast')
  await pad.tap('#language')
  await pad.waitForSelector('html[lang=en] #now:has-text("Chorus")')
  assert.equal(await pad.locator('#stage').count(),0)
  await screen(pad,'tablet-en')
  await pad.tap('#programShortcut')
  await pad.tap('[aria-label="Fixture 104"]')
  await pad.fill('#unitLevel','35.5')
  await pad.waitForSelector('[aria-label="Fixture 104"] small:has-text("35.5%")')
  await screen(pad,'fixtures-en')
  await pad.tap('#liveMode')
  await pad.tap('[data-mode=latch]')
  await pad.tap('#padGrid button:nth-child(6)')
  await screen(pad,'live-en')
  await pad.setViewportSize({width:800,height:600})
  await screen(pad,'live-small-en')
  await pad.tap('#designMode')
  await screen(pad,'fixtures-small-en')
  await pad.tap('#editMode')
  await host.click('#editMode')
  await host.setInputFiles('#music',{name:'Rehearsal.wav',mimeType:'audio/wav',buffer:testAudio()})
  await pad.waitForSelector('#cutWave canvas:not([hidden])')
  if(!await host.locator('#auto').evaluate(e=>e.classList.contains('active')))await host.click('#auto')
  await host.selectOption('#quality','auto')
  await host.waitForSelector('.layerBlock')
  await host.locator('.layerBlock').filter({hasText:'Full rig'}).first().click()
  await host.fill('#seek','22')
  await host.waitForSelector('#toast',{state:'hidden'})
  await screen(host,'timeline-en')
  await screen(pad,'timeline-small-en')
  const custom='房間 A / Room A'
  await host.fill('#cutName',custom)
  await host.click('#saveCut')
  await host.waitForFunction(n=>JSON.parse(localStorage.getItem('echo-fest-03')).layers.some(c=>c.name===n),custom)
  const stored=await host.evaluate(()=>localStorage.getItem('echo-fest-03'))
  await host.click('#language')
  await host.waitForSelector('html[lang=zh-Hant] #stage[data-engine]')
  await pad.waitForSelector('#link:has-text("Connected")',{state:'attached'})
  assert.equal(await host.evaluate(()=>localStorage.getItem('echo-fest-03')),stored)
  assert.equal(await pad.getAttribute('html','lang'),'en')
  assert.deepEqual(errors,[])
  console.log('Independent languages, remote translation, fixture control and show preservation passed.')
}finally{await browser?.close();server.kill()}

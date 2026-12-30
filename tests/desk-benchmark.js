// Exercise the same controls before and after the desk changes, including a paired touch screen.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_PORT:4190,STAGE_TEST:'1'},windowsHide:true})
let browser
try{
  await once(server.stdout,'data')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-proxy-server']})
  const host=await browser.newPage({locale:'zh-TW',viewport:{width:1360,height:888}})
  const pad=await browser.newPage({locale:'zh-TW',viewport:{width:1024,height:720},hasTouch:true,isMobile:true})
  for(const p of [host,pad]){
    p.setDefaultTimeout(12000)
    await p.addInitScript(()=>{
      const send=WebSocket.prototype.send
      window.bytes=0;window.messages=0
      WebSocket.prototype.send=function(data){window.bytes+=new Blob([data]).size;window.messages++;send.call(this,data)}
      window.measure=()=>{
        window.changes=window.bytes=window.messages=0
        const observer=new MutationObserver(list=>window.changes+=list.length)
        observer.observe(document.getElementById('panel'),{childList:true,attributes:true,subtree:true})
      }
    })
  }
  await host.goto('http://127.0.0.1:4190/')
  await host.waitForSelector('#stage[data-engine]')
  await host.selectOption('#quality','fast')
  await host.click('#pair');await host.click('#content button')
  await pad.goto(await host.locator('#content code').textContent())
  await host.locator('dialog button').first().click()
  await pad.waitForSelector('#now:has-text("開場")')
  await host.click('[data-tab=patch]');await pad.tap('[data-tab=patch]')
  await pad.tap('#ids button:first-child');await host.click('#ids button:first-child')
  await pad.tap('#play')
  await host.waitForTimeout(500)
  for(const p of [host,pad])await p.evaluate(()=>window.measure())
  await pad.evaluate(async()=>{
    const f=document.querySelector('#params input')
    for(let i=0;i<50;i++){
      for(let j=0;j<6;j++){
        f.value=String((6*i+j)%100)
        f.dispatchEvent(new Event('input',{bubbles:true}))
      }
      await new Promise(done=>setTimeout(done,22))
    }
  })
  await host.waitForFunction(()=>document.querySelector('#params input').value==='99')
  await host.waitForTimeout(450)
  for(const p of [host,pad])console.log(p===host?'host':'tablet',await p.evaluate(()=>({messages,bytes,changes,level:document.querySelector('#params input').value})))
  assert.equal(await host.inputValue('#params input'),'99')
}finally{await browser?.close();server.kill()}

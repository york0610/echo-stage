// Simulate packet silence on loopback. No external interface or active show is used.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import WebSocket from 'ws'

const port=4192
const server=spawn(process.execPath,['server.js'],{env:{...process.env,STAGE_PORT:port,STAGE_TEST:'1'},windowsHide:true})
const sockets=[]
async function open(path,ip='127.0.0.1',autoPong=true){
  const origin='http://'+ip+':'+port
  const ws=new WebSocket('ws://'+ip+':'+port+path,{origin,autoPong})
  sockets.push(ws)
  ws.log=[]
  ws.on('message',raw=>ws.log.push(JSON.parse(raw)))
  await once(ws,'open')
  return ws
}
async function wait(ws,condition,timeout=3000){
  const start=Date.now()
  while(Date.now()-start<timeout){
    const m=ws.log.find(condition)
    if(m)return m
    await delay(35)
  }
  throw Error('Socket event timeout')
}
try{
  await once(server.stdout,'data')
  const host=await open('/host?desk=00000000-0000-4000-8000-000000000001')
  host.send(JSON.stringify({share:true}))
  const link=await wait(host,m=>m.links?.length)
  const path='/pad/'+new URL(link.links[0].url).hash.slice(1)
  const pad=await open(path,'127.0.0.2',false)
  const other=await open(path,'127.0.0.2')
  pad.send(JSON.stringify(['watch',1]))
  await wait(host,m=>m.cmd?.[0]==='watch')
  host.send(JSON.stringify({state:{levels:[125]}}))
  host.send(JSON.stringify({state:{tick:true}}))
  await wait(other,m=>m.state?.tick)
  await wait(pad,m=>m.state?.levels?.[0]===125)
  assert(!other.log.some(m=>m.state?.levels))
  console.log('Only the desk viewing fixtures receives output meters.')
  pad.send(JSON.stringify(['live',1]))
  const start=await wait(host,m=>m.cmd?.[0]==='live')
  await wait(host,m=>m.cmd?.[1]===0&&m.source===start.source,6200)
  await delay(1100)
  assert.equal(pad.readyState,1)
  assert.equal(other.readyState,1)
  pad.pong()
  await wait(pad,m=>m.resync)
  other.send(JSON.stringify(['probe',54]))
  await wait(other,m=>m.pong===54)
  console.log('Lost heartbeats release only the stale controller. Socket survives and resyncs.')
  host.close()
  await wait(pad,m=>m.waiting)
  const closed=once(pad,'close')
  const next=await open('/host?desk=00000000-0000-4000-8000-000000000002')
  const [code]=await closed
  assert.equal(code,4001)
  assert.equal((await wait(next,m=>m.count===0)).sharing,false)
  console.log('Unrelated host invalidates previous pairing.')
}finally{
  for(const ws of sockets)ws.terminate()
  server.kill()
}

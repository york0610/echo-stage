import http from 'node:http'
import { execFile } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { WebSocketServer } from 'ws'
import qr from 'qrcode-generator'

const port = Number(process.env.STAGE_PORT || 4177)
const assets = new Map(['index.html','app.js','style.css','stage.js','show.js','visuals.js','rig.js','venue.js','optics.js','desk.js','effects.js','images.js','motion.js','live.js','pads.js','live.css'].map(f=>['/'+f,f]))
for (const f of ['three.module.min.js','three.core.min.js']) assets.set('/'+f,'node_modules/three/build/'+f)
for (const f of ['punk.js','analysis.js','analyze-worker.js','assist.js','monitor.js','scenes.js'])assets.set('/'+f,f)
for (const f of ['layers.js','editor.js','editor.css','formations.js','performance.css','pad-art.js'])assets.set('/'+f,f)
assets.set('/interact.min.js','node_modules/interactjs/dist/interact.min.js')
assets.set('/raf-schd.js','node_modules/raf-schd/dist/raf-schd.esm.js')
assets.set('/reconnecting.js','node_modules/reconnecting-websocket/dist/reconnecting-websocket-mjs.js')
for(const f of ['connection.js','fixture-levels.js','console.css','i18n.js','english.js'])assets.set('/'+f,f)
const sockets = new WebSocketServer({ noServer:true, maxPayload:2359296 })
const remotes = new Set()
const streams=new Map()
let host, token, links=[], listeners=[]
let grace,session
let nextController=0
function send(ws,data){
  if(ws?.readyState!==1)return
  // Skip stale meter/clock samples. Never silently drop a release or a complete show.
  if(ws.bufferedAmount>524288&&(data.state?.tick||data.state?.levels))return
  if(ws.bufferedAmount>4194304){ws.terminate();return}
  ws.send(JSON.stringify(data))
}
const local = '127.0.0.1'
const stageURL = 'http://'+local+':'+port+'/'
const autoOpen = process.argv.includes('--open') && process.platform==='win32'
let idleTimer
function scheduleExit(){
  if (!process.argv.includes('--exit-on-idle')) return
  clearTimeout(idleTimer)
  idleTimer=setTimeout(()=>{if(!host)main.close()},120000)
}
function openStage(){
  console.log('ECHO STAGE   '+stageURL)
  // The URL is built from a fixed loopback address and a numeric port.
  execFile('cmd.exe',['/d','/c','start',stageURL],{windowsHide:true},err=>{
    if(err)console.error('Open this link in Chrome or Edge: '+stageURL)
  })
}
const privateIPs = ()=>Object.values(networkInterfaces()).flat().filter(n=>!n.internal && n.family==='IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)).map(n=>n.address)
function notify(){send(host,{links,count:remotes.size,sharing:!!token})}
function disable(){
  clearTimeout(grace)
  token=null
  for(const res of streams.values())res.destroy()
  streams.clear()
  for (const ws of remotes){
    send(host,{source:ws.source,cmd:['live',0,'disconnect']})
    ws.close(4001)
  }
  remotes.clear()
  for (const server of listeners) {server.close();server.closeAllConnections()}
  listeners=[];links=[];notify()
}
function enable(){
  if(token)return notify()
  token=randomBytes(16).toString('hex')
  const ips=process.env.STAGE_TEST==='1'?['127.0.0.2']:privateIPs()
  if(!ips.length){disable();return send(host,{error:'找不到區網 IP，請檢查 Wi-Fi 連線。'})}
  for(const ip of ips){
    const s=serve(ip)
    listeners.push(s)
    s.on('error',()=>send(host,{error:ip+' 無法開啟連線'}))
    s.listen(port,ip,()=>{
      if(!token)return s.close()
      const url='http://'+ip+':'+port+'/pad#'+token
      const code=qr(0,'M');code.addData(url);code.make()
      links.push({url,img:code.createDataURL(5,20)})
      notify()
    })
  }
}
function serve(ip){
  const origin='http://'+ip+':'+port
  const server=http.createServer(async(req,res)=>{
    if(req.headers.host!==ip+':'+port)return res.writeHead(404).end()
    // Forward on demand. No audio is kept on disk or in the control WebSocket.
    if(ip!==local&&req.method==='GET'&&req.url==='/monitor'&&token&&
       req.headers.authorization==='Bearer '+token&&host?.readyState===1&&streams.size<8){
      const stream=randomBytes(16).toString('hex')
      streams.set(stream,res)
      const timer=setTimeout(()=>res.destroy(),120000)
      res.on('close',()=>{streams.delete(stream);clearTimeout(timer)})
      send(host,{stream})
      return
    }
    if(ip===local&&req.method==='POST'&&req.headers.origin===origin&&req.url.startsWith('/monitor/')){
      const id=req.url.slice(9),target=streams.get(id)
      if(!target||target.headersSent)return res.writeHead(404).end()
      if(!Number(req.headers['content-length'])){
        target.writeHead(404).end();return res.writeHead(204).end()
      }
      target.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':req.headers['content-length'],'Cache-Control':'no-store'})
      req.on('error',()=>target.destroy())
      target.on('close',()=>{if(!req.complete)req.destroy()})
      req.pipe(target)
      req.on('end',()=>res.writeHead(204).end())
      return
    }
    const file=assets.get(['/', '/pad'].includes(req.url)?'/index.html':req.url)
    if(req.headers.host!==ip+':'+port|| !file || req.method!=='GET')return res.writeHead(404).end()
    if(ip===local && req.url==='/')res.setHeader('X-Echo-Stage',host?.readyState===1?'3-active':'3-ready')
    const mime={html:'text/html',css:'text/css',js:'text/javascript'}[file.split('.').pop()]
    try{
      const data=await readFile(new URL(file,import.meta.url))
      res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}).end(data)
    }catch{res.writeHead(404).end()}
  })
  server.on('upgrade',(req,socket,head)=>{
    const match=ip===local&&/^\/host(?:\?desk=([a-f0-9-]{36}))?$/.exec(req.url)
    const remote=ip!==local&&/^\/pad\/([a-f0-9]{32})(?:\?id=([a-f0-9]{24}))?$/.exec(req.url)
    if(req.headers.origin!==origin||req.headers.host!==ip+':'+port||(!match&&(!token||!remote||remote[1]!==token)))return socket.destroy()
    const old=remote?.[2]&&[...remotes].find(r=>r.identity===remote[2])
    if(remote&&!old&&remotes.size>=8)return socket.destroy()
    sockets.handleUpgrade(req,socket,head,ws=>{
      ws.on('error',()=>ws.terminate())
      if(match){
        if(host?.readyState===1){ws.close(4002);return}
        clearTimeout(idleTimer);clearTimeout(grace)
        if(token&&(!session||match[1]!==session))disable()
        session=match[1]
        host=ws; notify()
        ws.on('close',()=>{
          if(host!==ws)return
          host=null
          if(token&&session){
            for(const r of remotes)send(r,{waiting:true})
            grace=setTimeout(disable,30000)
          }else disable()
          scheduleExit()
        })
        ws.on('message',raw=>{
          if(host!==ws)return
          let msg;try{msg=JSON.parse(raw)}catch{return}
          if(msg?.share===true)enable()
          if(msg?.share===false)disable()
          if(msg?.state)for(const r of remotes){
            if(msg.state.levels&&!r.watching)continue
            send(r,{state:msg.state})
          }
        })
      }else{
        const source=ws.source=++nextController
        ws.identity=remote[2]
        if(old){
          remotes.delete(old);old.terminate()
          send(host,{source:old.source,cmd:['live',0,'disconnect']})
        }
        let last=Date.now(),suspended=false
        const heartbeat=setInterval(()=>{
          const age=Date.now()-last
          if(age>16000)return ws.terminate()
          if(age>3600&&!suspended){
            suspended=true
            ws.watching=false
            send(host,{source,cmd:['live',0,'disconnect']})
          }
          if(ws.readyState===1)ws.ping()
        },1200)
        const alive=()=>{
          last=Date.now()
          if(suspended){suspended=false;send(ws,{resync:true});notify()}
        }
        ws.on('pong',alive)
        remotes.add(ws);notify()
        if(!host)send(ws,{waiting:true})
        ws.on('close',()=>{
          clearInterval(heartbeat)
          if(!remotes.delete(ws))return
          send(host,{source,cmd:['live',0,'disconnect']})
          notify()
        })
        ws.on('message',raw=>{
          if(!remotes.has(ws))return
          let cmd;try{cmd=JSON.parse(raw)}catch{return}
          const stale=suspended
          alive()
          if(cmd?.[0]==='probe'){
            if(Number.isFinite(cmd[1]))send(ws,{pong:cmd[1],waiting:!host})
            return
          }
          if(stale||!host)return
          if(raw.length>4096&&cmd?.[0]!=='image')return
          if(cmd?.[0]==='watch')ws.watching=cmd[1]===1
          if(Array.isArray(cmd))send(host,{cmd,source})
        })
      }
    })
  })
  return server
}
const main=serve(local)
main.on('error',async err=>{
  if(autoOpen && err.code==='EADDRINUSE'){
    try{
      const response=await fetch(stageURL,{redirect:'error',signal:AbortSignal.timeout(2000)})
      const status=response.headers.get('X-Echo-Stage')
      await response.body?.cancel()
      if(response.ok && status==='3-ready')return openStage()
      if(response.ok && status==='3-active'){
        console.log('ECHO STAGE is already open. Switch to the ECHO / FEST tab. '+stageURL)
        process.exitCode=1
        return
      }
    }catch{}
    console.error('Port '+port+' is busy. If an older ECHO STAGE is running, stop it with Ctrl+C, then run Start.cmd again.')
  }else console.error(err.message)
  process.exitCode=1
})
main.listen(port,local,()=>{
  scheduleExit()
  if(autoOpen)openStage()
  else console.log('ECHO STAGE   '+stageURL)
  console.log('Ctrl+C to stop')
})

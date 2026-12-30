import {tr} from './i18n.js'
// Only the host stores full-resolution VJ plates. Linked panels receive small thumbnails.
const cache=new Map()
let database
function connect(){
  database??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('echo-vj',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('images')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  return database
}
async function fileData(id,asset){
  if(!asset&&cache.has(id))return cache.get(id)
  const db=await connect()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('images',asset?'readwrite':'readonly')
    const store=tx.objectStore('images')
    const r=asset?store.put(asset,id):store.get(id)
    tx.oncomplete=()=>resolve(asset??r.result)
    tx.onabort=()=>reject(tx.error)
  })
}
function encode(source,limit,quality){
  const scale=Math.min(1,limit/Math.max(source.width,source.height))
  const c=document.createElement('canvas')
  c.width=Math.max(1,Math.round(source.width*scale));c.height=Math.max(1,Math.round(source.height*scale))
  c.getContext('2d').drawImage(source,0,0,c.width,c.height)
  return c.toDataURL('image/webp',quality)
}
export async function prepare(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error(tr('請使用 JPG、PNG 或 WebP。'))
  const source=await createImageBitmap(file)
  try{
    let data=encode(source,1600,.91)
    if(data.length>2100000)data=encode(source,1152,.81)
    if(data.length>2100000)throw Error(tr('圖片太大，請先縮小圖片。'))
    return {name:file.name.slice(0,80),data}
  }finally{source.close()}
}
export async function decode(data){
  if(typeof data!=='string'||data.length>2100000||!/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(data))throw Error(tr('無效的圖片格式'))
  const image=new Image()
  image.src=data;await image.decode()
  if(!image.width||image.width>1600||image.height>1600)throw Error(tr('超出尺寸'))
  return image
}
export async function saveAsset(asset){
  const image=await decode(asset?.data)
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
  const data={data:asset.data,name:String(asset.name??tr('圖片')).slice(0,80),thumb:encode(image,100,.6)}
  await fileData(id,data)
  cache.set(id,data)
  return id
}
export async function assemble(show){
  const assets=await Promise.all(show.media.map(id=>id?fileData(id):null))
  if(show.media.some((id,i)=>id&&!assets[i]))throw Error(tr('找不到已連結的圖片，請先補載或清除圖片槽。'))
  return {...show,assets:assets.map(a=>a?{name:a.name,data:a.data}:null)}
}
export async function restore(show,assets){
  const refs=show.media.slice()
  for(const [i,id] of refs.entries()){
    if(!id)continue
    const asset=assets?.[i]
    if(asset)refs[i]=await saveAsset(asset)
    else if(!await fileData(id))throw Error(tr('缺少圖片'))
  }
  show.media=refs
}
export function library(refresh,toast){
  const images=Array(4).fill(null),thumbs=Array(4).fill(null)
  let last=Array(4).fill(null)
  async function load(refs,previews){
    await Promise.all(refs.map(async(id,i)=>{
      if(id===last[i])return
      last[i]=id
      images[i]=null;thumbs[i]=null
      try{
        if(!id)return
        const a=previews?previews[i]:await fileData(id)
        if(!a&&previews){last[i]=null;return}
        const image=await decode(previews?a.thumb:a.data)
        if(last[i]!==id)return
        images[i]=image
        thumbs[i]={thumb:a.thumb,name:a.name}
      }catch{
        toast(tr('圖片 ')+('ABCD'[i])+tr(' 讀取失敗，請重新載入。'))
      }
    }))
    refresh()
  }
  return {images,thumbs,load}
}

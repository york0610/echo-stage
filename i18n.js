import {english} from './english.js'

// The show file and the control protocol have no locale. Each browser chooses its
// own UI, and the worker and CLI keep canonical values for exchange and storage.
const key='echo-stage-language'
function preferredLanguage(){
  if(typeof document==='undefined')return 'zh-Hant'
  try{
    const saved=localStorage.getItem(key)
    if(saved==='en'||saved==='zh-Hant')return saved
  }catch{}
  return /^zh\b/i.test(navigator.language)?'zh-Hant':'en'
}
export const language=preferredLanguage()
export const tr=source=>language==='en'&&Object.hasOwn(english,source)?english[source]:source

// Use only for short system messages that a peer may already have translated.
const messages=new Map(Object.entries(english).filter(([zh,en])=>en.length>10).map(([zh,en])=>[en,zh]))
export const peerText=s=>language==='en'?tr(s):messages.get(s)??s

export function setupLanguage(){
  document.documentElement.lang=language
  if(language==='en'){
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()){
      const node=walker.currentNode
      const label=node.data.trim()
      if(label&&Object.hasOwn(english,label))node.data=node.data.replace(label,()=>tr(label))
    }
    for(const attr of ['title','aria-label','placeholder','alt']){
      for(const el of document.querySelectorAll('['+attr+']')){
        const value=el.getAttribute(attr)
        el.setAttribute(attr,tr(value))
      }
    }
  }
  const button=document.getElementById('language')
  const isEnglish=language==='en'
  button.lang=isEnglish?'zh-Hant':'en'
  button.textContent=isEnglish?'繁中':'EN'
  button.title=isEnglish?'切換到繁體中文':'Switch to English'
  button.setAttribute('aria-label',button.title)
  button.onclick=()=>{
    const prompt=isEnglish
      ?'Switch to Traditional Chinese and reload? Playback will stop. Save any edits first and reload audio or video afterward.'
      :'切換至英文並重新載入？播放將中斷。請先儲存編輯，切換後需重新載入音樂或影片。'
    if(!confirm(prompt))return
    try{localStorage.setItem(key,isEnglish?'zh-Hant':'en')}
    catch{return alert(isEnglish?'Allow local storage to switch language.':'請允許瀏覽器本機儲存以切換語言。')}
    location.reload()
  }
}

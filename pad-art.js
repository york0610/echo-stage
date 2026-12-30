// Each pad is readable with the stage out of sight. Static SVG only.
const path=(d,width=1.8)=>'<path d="'+d+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+width+'"/>'
const stroke=(x,y,u,v,w=1.8)=>path('M'+x+' '+y+'L'+u+' '+v,w)
const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rect=(x,y,w,h,r=2,alpha=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="currentColor" opacity="'+alpha+'"/>'
const light=(x,y,a,b,spread)=>'<path d="M'+(x-1)+' '+y+'L'+(a-spread)+' '+b+'H'+(a+spread)+'L'+(x+1)+' '+y+'Z" fill="url(#shaft)"/>'
const circle=(x,y,r,o)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="currentColor" opacity="'+o+'"/>'
const drawings=[
  ()=>sequence(5,i=>light(26+i*3,35,4+14*i,4,5)+stroke(26+i*3,35,4+14*i,4,1.2)),
  ()=>sequence(3,i=>light(9+10*i,35,34+10*i,4,4)+light(55-10*i,35,30-10*i,4,4)+stroke(9+10*i,35,34+10*i,4,1.4)+stroke(55-10*i,35,30-10*i,4,1.4)),
  ()=>sequence(9,i=>{const y=19-11*Math.sin(i*.78);return light(8+i*6,35,8+i*6,y,2.6)+circle(8+i*6,y,2.1,1)}),
  ()=>sequence(8,i=>'<ellipse cx="32" cy="12" rx="4.2" ry="9" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.5" transform="rotate('+i*45+' 32 20)"/>')+circle(32,20,3,1),
  ()=>path('M3 21H15L21 11L28 34L36 4L43 26L48 17L53 21H61',2.4),
  ()=>sequence(6,i=>rect(5+i*9,5,6,13,1.5,i%2?.24:1)+rect(5+i*9,22,6,13,1.5,i%2?1:.24)),
  ()=>sequence(4,i=>'<g opacity="'+(.2+i*.26)+'">'+path('M'+(7+i*13)+' 8l10 12-10 12',3.5)+'</g>'),
  ()=>sequence(4,i=>stroke(6+13*i,32,21+13*i,9,1.3)+circle(6+13*i,32,2.5,.95)+stroke(6+13*i,32,12+13*i,23,3)),
  ()=>'<path d="M36 2 17 24h13l-3 14L47 15H33Z" fill="currentColor"/>'+path('M9 12l6 4M48 24l6 4M12 28l5-1M47 10l5-3'),
  ()=>circle(32,32,11,.18)+path('M5 33h54M20 32a12 12 0 0 1 24 0M32 4v9M12 12l7 7M52 12l-7 7M5 23l8 3M59 23l-8 3',2.3),
  ()=>path('M5 18h28q10 0 10-7a6 6 0 0 0-12 0M5 24h46a7 7 0 1 0-3-13M9 30h23q7 0 6 6M13 12h10',2.3),
  ()=>sequence(5,i=>stroke(9,34,13+12*i,5,1.2)+stroke(55,34,51-12*i,5,1.2))+circle(9,34,2.4,1)+circle(55,34,2.4,1)
]
export function padArt(id){
  const defs=id>=4&&id<=6?'<defs><linearGradient id="shaft'+id+'" x1="0" y1="1" x2="0" y2="0"><stop stop-color="currentColor" stop-opacity=".95"/><stop offset="1" stop-color="currentColor" stop-opacity=".1"/></linearGradient></defs>':''
  const content=id<4?sequence(5,i=>rect(10+i*9,6,6,28,2,.22+.19*i)):drawings[id-4]().replaceAll('#shaft)','#shaft'+id+')')
  return '<svg viewBox="0 0 64 40" aria-hidden="true">'+defs+content+'</svg>'
}
// Tiny bar graphs are based on actual programmed group intensities. They remain
// distinct even when all six scene keys share a single song colour.
export const meters=['wing','roof','beam','wash','front','back','apron','crowd']
export function sceneGraph(look){
  const h=meters.map(k=>Math.round((look?.[k]||0)*.22))
  return '<svg viewBox="0 0 46 24" aria-hidden="true">'+h.map((v,i)=>rect(1+i*5.6,23-Math.max(2,v),3.6,Math.max(2,v),1,v?.92:.24)).join('')+'</svg>'
}

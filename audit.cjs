const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict')
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
const files=['BoardProof.eprj3','sch/Bridge/Link.esch2','pcb/Adapter.epcb2']
function hashes(root){
 return Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(path.join(root,f)))]))
}
// Folder sources are append logs. Resolve replacements and tombstones before use.
function parse(file){
 const docs=[]
 for(const line of fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/)){
   if(!line.trim())continue
   const k=line.indexOf('||')
   assert(k>0,'Broken record')
   const h=JSON.parse(line.slice(0,k)),b=JSON.parse(line.slice(k+2).replace(/\|$/,'')||'null')
   if(h.type==='DOCHEAD'){docs.push({head:b,items:new Map()});continue}
   const map=docs.at(-1).items,key=h.type+'|'+h.id
   if(b===null)map.delete(key)
   else map.set(key,{...b,_type:h.type,_id:h.id})
 }
 for(const d of docs){
   d.get=t=>[...d.items.values()].filter(x=>x._type===t)
   d.attr=(id,key)=>d.get('ATTR').find(a=>a.parentId===id&&a.key===key)?.value
 }
 return docs
}
function segments(board){
 const lines=board.get('LINE').map(t=>[t.netName,t.layerId,t.startX,t.startY,t.endX,t.endY,t.width])
 const vias=board.get('VIA').map(t=>[t.netName,'via',t.centerX,t.centerY,t.holeDiameter,t.viaDiameter,t.viaType,t.unusedInnerLayers])
 return [...lines,...vias].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'))
}
function diff(base,now,include){
 const a=base.filter(t=>include(t[0])),b=now.filter(t=>include(t[0]))
 const subtract=(x,y)=>{
   const bag=new Map()
   for(const t of y){const k=JSON.stringify(t);bag.set(k,(bag.get(k)||0)+1)}
   return x.filter(t=>{const k=JSON.stringify(t);if(!bag.get(k))return true;bag.set(k,bag.get(k)-1);return false})
 }
 return {removed:subtract(a,b),added:subtract(b,a)}
}
function inspect(root){
 const sch=parse(path.join(root,files[1])),pcb=parse(path.join(root,files[2]))
 const s=sch.at(-1),p=pcb.at(-1)
 assert(s.head.docType==='SCH_PAGE'&&p.head.docType==='PCB')
 const pins={},pads={},points={}
 for(const c of s.get('COMPONENT')){
   const ref=s.attr(c._id,'Designator'),sym=sch.find(d=>d.head.uuid===s.attr(c._id,'Symbol'))
   assert(sym&&!c.rotation&&!c.isMirror&&!pins[ref],'Unsupported symbol or transform')
   pins[ref]={}
   for(const t of sym.get('PIN')){
     const num=sym.attr(t._id,'Pin Number')
     const wires=s.get('LINE').filter(l=>['start','end'].some(k=>l[k+'X']===c.x+t.x&&l[k+'Y']===c.y+t.y))
     pins[ref][num]=wires.length===1?s.attr(wires[0].lineGroup,'NET')??null:null
   }
 }
 const mapping=new Map(p.get('PAD_NET').map(r=>[r._id,r.padNet]))
 for(const c of p.get('COMPONENT')){
   const ref=p.attr(c._id,'Designator'),fp=pcb.find(d=>d.head.uuid===p.attr(c._id,'Footprint'))
   assert(fp&&!c.angle&&c.layerId===1&&!pads[ref],'Unsupported footprint or transform')
   pads[ref]={};points[ref]={}
   for(const t of fp.get('PAD')){
     assert(t.plated&&t.layerId===12&&!t.padOffsetX&&!t.padOffsetY,'Only centered PTH')
     const net=mapping.get(JSON.stringify(['PAD_NET',c._id,t.num,t._id]))??null
     pads[ref][t.num]=net
     points[ref][t.num]=[c.x+t.centerX,c.y+t.centerY,t.defaultPad.padType]
   }
 }
 return {pins,pads,points,tracks:segments(p),hashes:hashes(root)}
}
// Conservative graph for the generated PTH fixture. No inferred junctions at line crossings.
function connected(tracks,net,start,end){
 const graph=new Map()
 function link(a,b){if(!graph.has(a))graph.set(a,new Set());graph.get(a).add(b)}
 for(const [n,l,x,y,u,v] of tracks){
   if(n!==net)continue
   const a=[l==='via'?1:l,x,y].join(),b=(l==='via'?[2,x,y]:[l,u,v]).join()
   link(a,b);link(b,a)
 }
 const seen=new Set([1,2].map(l=>[l,start[0],start[1]].join()))
 for(const a of seen)for(const b of graph.get(a)||[])seen.add(b)
 return [1,2].some(l=>seen.has([l,end[0],end[1]].join()))
}
function audit(c,base,actual,native){
 const issues=[],{pins,pads,points,tracks}=actual
 const compare=[['SCH',pins],['PCB',pads]]
 if(native)compare.push(['CLI-SCH',native.schematic],['CLI-PCB',native.pcb])
 for(const [side,table] of compare){
   if(Object.keys(table).sort().join()!=='J1,J2')issues.push({kind:'COMPONENT',side})
   for(const ref of ['J1','J2'])if(Object.keys(table[ref]||{}).length!==c.pins.length)issues.push({kind:'COUNT',ref,side})
 }
 for(const ref of ['J1','J2'])c.pins.forEach((expected,i)=>{
   const mismatches=Object.fromEntries(compare.filter(([,t])=>t[ref]?.[i+1]!==expected).map(([side,t])=>[side,t[ref]?.[i+1]??null]))
   if(Object.keys(mismatches).length)issues.push({kind:'PIN',at:ref+'.'+(i+1),expected,actual:mismatches})
   const pt=points[ref]?.[i+1]
   if(!pt||pt[0]!==200+(ref==='J2'?c.span:0)||pt[1]!==200+i*100||pt[2]!== (i?'ELLIPSE':'RECT'))issues.push({kind:'PAD',at:ref+'.'+(i+1)})
 })
 for(const n of c.pins){
   const at=ref=>Object.keys(pads[ref]||{}).find(k=>pads[ref][k]===n)
   const a=at('J1'),b=at('J2')
   if(!a||!b||!connected(tracks,n,points.J1[a],points.J2[b]))issues.push({kind:'OPEN',net:n})
 }
 const delta=diff(base.tracks,tracks,n=>!c.allow.includes(n))
 if(delta.removed.length||delta.added.length)issues.push({kind:'LOCK',...delta})
 if(native&&(native.schDRC.length||native.pcbDRC.state!=='passed'||native.pcbDRC.totalCount!==0||native.pcbDRC.failedItems!==0))issues.push({kind:'DRC'})
 return issues
}
module.exports={inspect,parse,segments,diff,hash,hashes,files,audit}

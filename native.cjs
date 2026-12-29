const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const exe=process.env.JLCEDA_CLI || 'C:/Program Files/lceda-pro/lceda-pro.exe'
function call(...args){
 const proc=spawnSync(exe,args,{encoding:'utf8',windowsHide:true,timeout:95000,maxBuffer:16*1024*1024})
 if(proc.error) throw proc.error
 const data=JSON.parse(proc.stdout.trim())
 if(proc.status!==0||!data.ok) throw Error(JSON.stringify(data.error||proc.stderr))
 return data.value
}
function read(root){
 const file=path.join(root,'BoardProof.eprj3')
 const index=JSON.parse(fs.readFileSync(file,'utf8'))
 const ids={sheet:index.default_sheet,pcb:Object.keys(index.profile.pcbs)[0]}
 const formats=['sch/Bridge/Link.esch2','pcb/Adapter.epcb2'].map(f=>{
   const r=call('format','validate','--file',path.join(root,f))
   if(r.ok!==true||r.summary.error!==0)throw Error(JSON.stringify(r.problems))
   return r.summary
 })
 const code=path.join(root,'probe.js')
 fs.writeFileSync(code,'const ids='+JSON.stringify(ids)+';\n'+fs.readFileSync(path.join(__dirname,'readback.js'),'utf8'),{flag:'wx'})
 const {sessionId}=call('open','--headless','--path',file)
 if(!sessionId)throw Error('No CLI session')
 try{
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,3500)
   const r=call('invoke','--session',sessionId,'--code-file',code,'--timeout','65000')
   if(!r?.pcb||!r.schematic||!Array.isArray(r.schDRC)||!r.pcbDRC?.state)throw Error('Incomplete readback')
   return {formats,...r}
 }finally{call('session','close','--session',sessionId)}
}
module.exports={read}

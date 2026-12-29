const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const {layout,evaluate,validate}=require('./plan.cjs'),{make}=require('./writer.cjs')
const {files,inspect,audit,hash,hashes}=require('./audit.cjs')
function save(file,obj){fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n',{flag:'wx'})}
function copyRail(src,dst,width){
 fs.mkdirSync(dst)
 for(const f of files){
   const to=path.join(dst,f)
   fs.mkdirSync(path.dirname(to),{recursive:true})
   const raw=fs.readFileSync(path.join(src,f),'utf8')
   let count=0
   const updated=f.endsWith('epcb2')?raw.split('\n').map(line=>{
     if(!line.includes('"LINE"'))return line
     const k=line.indexOf('||'),h=JSON.parse(line.slice(0,k))
     if(h.type!=='LINE')return line
     const body=JSON.parse(line.slice(k+2,-1))
     if(body.netName!=='VBUS')return line
     count++;body.width=width
     return line.slice(0,k+2)+JSON.stringify(body)+'|'
   }).join('\n'):raw
   if(f.endsWith('epcb2'))A.equal(count,1)
   fs.writeFileSync(to,updated,{flag:'wx'})
 }
}
function run(input,out,live){
 const raw=fs.readFileSync(input),c=validate(JSON.parse(raw))
 fs.mkdirSync(out)
 fs.writeFileSync(path.join(out,'intent.json'),raw,{flag:'wx'})
 const baseline=path.join(out,'normal')
 const record={started:new Date().toISOString(),node:process.version,card:c,sha256:hash(raw),live,manufacturing:'BLOCKED',cases:[]}
 const log=(...args)=>{console.log(...args);fs.appendFileSync(path.join(out,'run.log'),args.join(' ')+'\n')}
 log('BoardProof',c.source,live?'CLI + disk':'offline',record.sha256)
 let base
 for(const mode of ['normal','swap','repair','drift','open','load','tight']){
   const dir=path.join(out,mode)
   const power=evaluate(c,['load','tight'].includes(mode)?c.highMW:c.loadsMW,mode==='tight'?c.tightMV:c.budgetMV)
   const editing=['load','tight'].includes(mode)
   if(editing&&!power.chosen){
     const row={mode,power,issues:[{kind:'NO_SOLUTION'}],status:'REJECT'}
     log(mode,'REJECT','NO_SOLUTION',power.totalMA+'mA',power.budget+'mV')
     record.cases.push(row);continue
   }
   if(editing)copyRail(baseline,dir,power.chosen)
   else make(dir,layout(c,mode))
   const before=hashes(dir)
   let native
   if(live)native=require('./native.cjs').read(dir)
   const actual=inspect(dir)
   A.deepEqual(before,actual.hashes,'CLI changed source during probe')
   if(!base)base=actual
   const issues=audit(c,base,actual,native)
   const rail=actual.tracks.filter(t=>t[0]==='VBUS')
   const idx=c.pins.indexOf('VBUS'),y=200+100*idx
   const chosen=power.options.find(t=>t.mil===rail[0]?.[6])
   if(rail.length!==1||!chosen||rail[0].slice(1,6).join()!==[1,200,y,c.span+200,y].join())issues.push({kind:'POWER_GEOMETRY'})
   else if(!chosen.feasible)issues.push({kind:'DROP',maxMV:chosen.maxMV})
   const status=issues.length?'REJECT':live?'PASS':'OFFLINE'
   const row={mode,status,issues,power,actual,native}
   record.cases.push(row)
   save(path.join(dir,'result.json'),row)
   log(mode,status,native?'DRC '+native.schDRC.length+'/'+native.pcbDRC.totalCount:'DRC untested',issues.map(t=>t.kind+(t.at?'@'+t.at:'')).join(' '),'VBUS',rail[0]?.[6]+'mil',chosen?.maxMV.toFixed(3)+'mV')
   A.deepEqual(hashes(baseline),base.hashes)
 }
 A.equal(hash(fs.readFileSync(input)),record.sha256)
 A.equal(hash(fs.readFileSync(path.join(out,'intent.json'))),record.sha256)
 record.baselineIntact=true
 record.finished=new Date().toISOString()
 save(path.join(out,'evidence.json'),record)
 return record
}
if(require.main===module){
 const [input,out,flag]=process.argv.slice(2)
 A.ok(input&&out&&(!flag||flag==='--native'),'node run.cjs CARD NEW_DIR [--native]')
 run(path.resolve(input),path.resolve(out),flag==='--native')
}
module.exports={run}

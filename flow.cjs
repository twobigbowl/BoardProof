// Workflow entry point. The agent supplies data, never executable code.
const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process')
const {gate}=require('./gate.cjs'),{run}=require('./run.cjs')
const [spec,proposal,dest,flag]=process.argv.slice(2)
if(!dest||flag&&flag!=='--native')throw Error('node flow.cjs CARD PROPOSAL NEW_DIR [--native]')
const root=path.resolve(dest)
const result=gate(path.resolve(spec),path.resolve(proposal))
console.log(JSON.stringify(result,null,2))
if(result.conflicts.length)process.exitCode=2
else{
 const record=run(path.resolve(spec),root,flag==='--native')
 if(record.sha256!==result.referenceSHA)throw Error('Frozen input changed after gate')
 fs.writeFileSync(path.join(root,'gate.json'),JSON.stringify(result,null,2),{flag:'wx'})
 const report=spawnSync(process.execPath,[path.join(__dirname,'report.cjs'),path.join(root,'evidence.json'),path.join(root,'report.html')],{stdio:'inherit'})
 if(report.status!==0)throw Error('Report generation failed')
 console.log(path.join(root,'report.html'))
}

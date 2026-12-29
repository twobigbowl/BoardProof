const fs=require('node:fs'),path=require('node:path'),{isDeepStrictEqual:eq}=require('node:util')
const {validate}=require('./plan.cjs'),{hash}=require('./audit.cjs')
function gate(file,proposal){
 const frozen=fs.readFileSync(file),raw=fs.readFileSync(proposal)
 const spec=validate(JSON.parse(frozen)),plan=JSON.parse(raw)
 const keys=new Set([...Object.keys(spec),...Object.keys(plan)])
 const conflicts=[...keys].filter(k=>!eq(spec[k],plan[k])).map(k=>({field:k,reference:spec[k],proposed:plan[k]}))
 return {decision:conflicts.length?'STOP':'MATCH',referenceSHA:hash(frozen),proposalSHA:hash(raw),conflicts}
}
if(require.main===module){
 const [a,b]=process.argv.slice(2)
 const r=gate(path.resolve(a),path.resolve(b))
 console.log(JSON.stringify(r,null,2))
 if(r.conflicts.length)process.exitCode=2
}
module.exports={gate}

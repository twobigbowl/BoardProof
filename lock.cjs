const fs=require('node:fs'),{parse,segments,diff,hash}=require('./audit.cjs')
function lock(before,after,nets){
 if(!nets.length||nets.some(n=>!n.trim()))throw Error('List protected nets explicitly')
 const pick=n=>nets.includes(n)
 function load(file){
   const board=parse(file).at(-1)
   if(board.head.docType!=='PCB')throw Error('Expected PCB')
   const all=segments(board)
   const locked=all.filter(t=>pick(t[0]))
   const missing=nets.filter(n=>!locked.some(t=>t[0]===n))
   const unsupported=board.get('ARC').concat(board.get('POLY'),board.get('POUR'),board.get('FILL'),board.get('REGION')).filter(t=>pick(t.netName)).length
   const count=l=>l.filter(t=>t[1]==='via').length
   return {sha256:hash(fs.readFileSync(file)),allLines:all.length-count(all),allVias:count(all),lockedLines:locked.length-count(locked),lockedVias:count(locked),missing,unsupported,locked}
 }
 const a=load(before),b=load(after),delta=diff(a.locked,b.locked,pick)
 delete a.locked;delete b.locked
 const ok=!a.missing.length&&!b.missing.length&&!a.unsupported&&!b.unsupported&&!delta.added.length&&!delta.removed.length
 return {scope:'LINE + VIA only',ok,nets,before:a,after:b,delta}
}
if(require.main===module){
 const [a,b,...nets]=process.argv.slice(2)
 const result=lock(a,b,nets)
 console.log(JSON.stringify(result,null,2))
 if(!result.ok)process.exitCode=2
}
module.exports={lock}

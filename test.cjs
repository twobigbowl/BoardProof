const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {validate,layout,evaluate}=require('./plan.cjs'),{run}=require('./run.cjs'),{audit,inspect,hash,hashes,diff}=require('./audit.cjs'),{lock}=require('./lock.cjs')
const fixture=path.join(__dirname,'BP-06.json'),card=validate(require('./BP-06.json'))
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'boardproof-')),out=path.join(tmp,'lab')
function check(r){
 const [a,b,c,d,e,f,g]=r.cases
 A.deepEqual(r.cases.map(x=>x.mode),['normal','swap','repair','drift','open','load','tight'])
 A.equal(r.baselineIntact,true)
 A.deepEqual(r.cases.map(x=>x.status),['ok','REJECT','ok','REJECT','REJECT','ok','REJECT'].map(x=>x==='ok'?(r.live?'PASS':'OFFLINE'):x))
 A.deepEqual(b.issues.filter(t=>t.kind==='PIN').map(t=>t.at),['J2.2','J2.3'])
 A.equal(b.issues[0].actual.SCH,'LINK_N');A.equal(b.issues[0].actual.PCB,'LINK_N')
 A.deepEqual(c.actual.tracks,a.actual.tracks)
 A.deepEqual(d.issues.map(t=>t.kind),['LOCK']);A.equal(d.issues[0].added.length,5)
 A.ok(e.issues.some(t=>t.kind==='OPEN'&&t.net==='CTRL'))
 A.equal(f.power.totalMA,480);A.equal(f.power.chosen,30)
 A.equal(f.actual.tracks.find(t=>t[0]==='VBUS')[6],30)
 A.equal(f.power.options[2].maxMV.toFixed(3),'26.008')
 A.equal(g.power.chosen,null);A.equal(g.issues[0].kind,'NO_SOLUTION')
 if(r.live){
   for(const row of [a,b,c,d,e,f]){
     A.deepEqual(row.native.schematic,row.actual.pins)
     A.deepEqual(row.native.pcb,row.actual.pads)
     A.deepEqual(row.native.schDRC,[])
     A.equal(row.native.pcbDRC.totalCount,row===e?2:0)
     A.equal(row.native.pcbDRC.state,row===e?'failed':'passed')
     A.ok(row.native.formats.every(t=>!t.error))
   }
 }
}
if(require.main===module){
 const {gate}=require('./gate.cjs')
 A.equal(gate(fixture,path.join(__dirname,'proposal.json')).decision,'MATCH')
 const bad=path.join(tmp,'wrong.json')
 fs.writeFileSync(bad,JSON.stringify({...card,view:'mating'}))
 A.deepEqual(gate(fixture,bad).conflicts,[{field:'view',reference:'component',proposed:'mating'}])
 const record=run(fixture,out,false)
 check(record)
 A.throws(()=>run(fixture,out,false),/EEXIST/)
 for(const change of [{view:''},{pin1:'round'},{volts:0},{allow:['GND']},{widths:[0]},{pins:card.pins.concat('GND')}])A.throws(()=>validate({...card,...change}))
 const normal=inspect(path.join(out,'normal')),mut=structuredClone(normal)
 mut.pins.J2[4]='SYNC'
 A.equal(audit(card,normal,mut)[0].at,'J2.4')
 const track=['LINK_P','via',200,400,10,20,'NORMAL',[]]
 A.equal(diff([track,track],[track],()=>true).removed.length,1)
 const pcb=k=>path.join(out,k,'pcb/Adapter.epcb2')
 A.equal(lock(pcb('normal'),pcb('drift'),['LINK_P']).ok,false)
 A.equal(lock(pcb('normal'),pcb('load'),['LINK_P']).ok,true)
 A.equal(lock(pcb('normal'),pcb('load'),['MISSING']).ok,false)
 const variant={...card,pins:['GND','ALT_P','ALT_N','CLK','CTRL','SYNC','VBUS','EXTRA'],span:1800,source:'BP-08'}
 fs.writeFileSync(path.join(tmp,'eight.json'),JSON.stringify(variant))
 const eight=run(path.join(tmp,'eight.json'),path.join(tmp,'eight'),false)
 A.equal(eight.cases[1].issues[0].actual.PCB,'ALT_N')
 A.equal(eight.cases[0].issues.length,0)
 A.equal(eight.cases[5].power.chosen,20)
 if(process.argv[2]){
   const live=JSON.parse(fs.readFileSync(path.resolve(process.argv[2])))
   A.ok(live.live);check(live);A.deepEqual(live.card,card)
   for(const [i,row] of live.cases.entries()){
     A.deepEqual(row.power,record.cases[i].power)
     if(row.actual)A.deepEqual(row.actual.tracks,record.cases[i].actual.tracks)
   }
 }
 console.log('OK  BP-06 / BP-08 / policy / pin / lock / power'+(process.argv[2]?' / native evidence':''))
}
module.exports={check}

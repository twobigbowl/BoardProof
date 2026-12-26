async function open(uuid){
 const tab=await eda.dmt_EditorControl.openDocument(uuid)
 if(!tab||!(await eda.dmt_EditorControl.waitForDocumentReady(tab,20000)))throw Error('Open '+uuid)
 await eda.dmt_EditorControl.activateDocument(tab)
}
function parts(s){
 return Object.fromEntries(Object.values(JSON.parse(s).components).map(c=>[c.props.Designator,Object.fromEntries(Object.values(c.pinInfoMap).map(p=>[p.number,p.net]))]))
}
await open(ids.sheet)
const schematic=parts(await eda.sch_Netlist.getNetlist("JLCEDA"))
const schDRC=await eda.sch_Drc.check(true,false,true)
await open(ids.pcb)
const pcb=parts(await eda.pcb_Net.getNetlist())
const pcbDRC=await eda.pcb_Drc.checkDetailed()
return {schematic,pcb,schDRC,pcbDRC}

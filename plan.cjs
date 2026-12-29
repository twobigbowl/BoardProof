const A=require('node:assert/strict')
function validate(c){
 A.ok(c.source?.trim()&&c.view==='component'&&c.pin1==='square','Confirm source, component view and pin 1')
 A.ok(c.pins.length>=5&&c.pins.length<=8&&new Set(c.pins).size===c.pins.length&&c.pins.every(n=>/^[A-Z][A-Z0-9_]{0,12}$/.test(n)),'5..8 unique labels')
 A.ok(['VBUS','GND','CTRL'].every(x=>c.pins.includes(x)),'Missing VBUS, GND or CTRL')
 A.ok(c.pins[1].endsWith('_P')&&c.pins[2]===c.pins[1].slice(0,-1)+'N','Adjacent P/N at 2 and 3')
 A.deepEqual(c.allow,['VBUS'])
 A.ok(Number.isInteger(c.span)&&c.span>=1400&&c.span<=3500,'Span in mil')
 A.ok(c.loadsMW.length===2&&c.highMW.length===2&&c.branchesMM.length===2,'Two loads')
 A.ok(c.widths.length>0&&c.widths.every((w,i)=>Number.isInteger(w)&&w>=8&&w<=60&&(!i||w>c.widths[i-1])),'Increasing widths in 8..60 mil')
 A.ok([c.volts,c.budgetMV,c.tightMV,c.copperUM,c.branchWidthMM,...c.loadsMW,...c.highMW,...c.branchesMM].every(n=>Number.isFinite(n)&&n>0),'Missing or nonpositive power data')
 A.ok(Number.isFinite(c.tempC)&&c.tempC>=-40&&c.tempC<=125,'Temperature')
 return c
}
// One common PCB rail and two equivalent copper strips outside the board.
function evaluate(c,loads,budget){
 const ma=loads.map(p=>p/c.volts),totalMA=ma[0]+ma[1]
 const sheet=1.724e-8*(1+.00393*(c.tempC-20))/(c.copperUM*1e-6)
 const branchMV=c.branchesMM.map((len,i)=>ma[i]*sheet*len/c.branchWidthMM)
 const options=c.widths.map(mil=>{
   const commonMV=totalMA*sheet*c.span/mil
   const dropMV=branchMV.map(v=>v+commonMV),maxMV=Math.max(...dropMV)
   if(!Number.isFinite(maxMV))throw Error('Power overflow')
   return {mil,commonMV,dropMV,maxMV,feasible:maxMV<=budget}
 })
 return {ma,totalMA,branchMV,budget,options,chosen:options.find(x=>x.feasible)?.mil??null}
}
function layout(c,mode='normal',width=c.widths[0]){
 const {pins,span}=c,far=pins.slice(),tracks=[],end=200+span,mid=200+Math.floor(span/2)
 if(mode==='swap')[far[1],far[2]]=[far[2],far[1]]
 pins.forEach((n,i)=>{
   let y=200+i*100,ey=200+100*far.indexOf(n),layer=1,w=n==='VBUS'?width:10
   let pts=[[200,y],[end,ey]]
   if(ey!==y){
     layer=i===1?1:2
     pts.splice(1,0,[mid-50,y],[mid+50,ey])
   }
   if(mode==='drift'&&i===1)pts.splice(1,0,[mid-200,y],[mid-175,y-25],[mid+175,y-25],[mid+200,y])
   if(mode==='open'&&n==='CTRL')pts[1][0]-=150
   for(let j=1;j<pts.length;j++)tracks.push([n,layer,...pts[j-1],...pts[j],w])
 })
 return {pins,span,tracks,far}
}
module.exports={validate,evaluate,layout}

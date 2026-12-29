// Independent folder-format writer for BoardProof passive adapters, distances in mil.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const id=s=>crypto.createHash('sha256').update('bp1/'+s).digest('hex').slice(0,16)
const stringify=JSON.stringify
const str=(k,...rest)=>stringify([k,...rest])
const style={strokeColor:null,strokeWidth:null,strokeStyle:null,fillColor:null,fillStyle:null,yAxisDirection:'up'}
const font={rotation:0,version:'2.0',color:null,fillColor:null,fontFamily:null,fontSize:8,strikeout:false,underline:false,italic:false,fontWeight:false,align:'LEFT_BOTTOM',yAxisDirection:'up'}
const piece={partitionId:'',groupId:0,locked:false,zIndex:-1}
const silk={...piece,layerId:3,fontFamily:'default',fontSize:42,strokeWidth:6,bold:0,italic:0,origin:'CENTER_MIDDLE',angle:0,reverse:false,expansion:0,mirror:false,specialColor:null}
function layers(put){
 const names='TOP BOTTOM TOP_SILK BOT_SILK TOP_SOLDER_MASK BOT_SOLDER_MASK TOP_PASTE_MASK BOT_PASTE_MASK TOP_ASSEMBLY BOT_ASSEMBLY OUTLINE MULTI DOCUMENT MECHANICAL'.split(' ')
 names.forEach((layerType,i)=>{
   let layerId=i+1,col=['#e14340','#3375e1','#e8d78c','#518a96'][i]||'#9778b6'
   put('LAYER',{layerId,layerType,layerName:layerType.replaceAll('_',' ')+' Layer',use:true,show:true,locked:false,activeColor:col,activateTransparency:1,inactiveColor:col,inactiveTransparency:0.5},str('LAYER',layerId))
 })
}
function make(root,plan){
 const {pins,span,tracks,far}=plan, count=pins.length
 const tag='BP'+count,partId=tag+'.1',sym=id('symbol'+tag),fp=id('foot'+tag),dev=id('dev'+tag)
 const stamp=Date.now(),ver={updateTime:stamp,version:String(stamp)}
 const seed=stringify([pins,span,tracks,far]),project=k=>id(seed+k)
 const sheet=project('sheet'),pcb=project('pcb'),board=project('board'),sch=project('sch')
 const folder=path.join(root,'sch','Bridge'),pcbDir=path.join(root,'pcb')
 fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(pcbDir,{recursive:true})
 let ticket=0
 function doc(docType,uuid,meta,write){
   let z=0
   const lines=[]
   const push=(head,b)=>lines.push(stringify({...head,ticket:++ticket})+'||'+stringify(b)+'|')
   const put=(type,b,key)=>{const identity=key??id(uuid+'/'+type+'/'+z);z++;push({type,id:identity},b);return identity}
   push({type:'DOCHEAD'},{docType,client:project('client'),uuid,...ver,editVersion:'4.1.128',user:{}})
   put('META',meta,'META')
   write(put,()=>++z)
   return lines.join('\n')+'\n'
 }
 const lib={title:tag,description:'BoardProof original 2.54 mm inline header',tags:[],source:''}
 const device=doc('DEVICE',dev,{...lib,images:[],attributes:{Symbol:sym,Footprint:fp,Name:tag,Designator:'J?',Description:lib.description,'Add into BOM':'yes','Convert to PCB':'yes',SymbolName:stringify({name:tag,uuid:sym,source:''}),FootprintName:stringify({name:tag,uuid:fp,source:''})}},()=>{})
 const canvas={originX:0,originY:0,yAxisDirection:'up'}
 const body={partId,groupId:'',locked:false}
 const attr=(put,z,parentId,key,value,x=null,y=null,extra={})=>put('ATTR',{...font,partId:'',groupId:'',locked:false,zIndex:z(),parentId,key,value,x,y,keyVisible:false,valueVisible:x!==null,...extra})
 const symbol=doc('SYMBOL',sym,{...lib,docType:2},(put,z)=>{
   put('CANVAS',canvas,'CANVAS')
   let low=-(count-1)*20-10
   put('PART',{title:partId,BBOX:[-10,low,30,10]},partId)
   attr(put,z,'','Symbol',tag,null,null,{partId})
   attr(put,z,'','Designator','J?',null,null,{partId})
   put('RECT',{...style,...body,zIndex:z(),dotX1:-10,dotY1:low,dotX2:30,dotY2:10,radiusX:0,radiusY:0,rotation:0})
   for(let i=0;i<count;i++){
     let y=-20*i,n=String(i+1)
     let pin=put('PIN',{...body,zIndex:z(),display:true,x:-30,y,length:20,rotation:0,color:null,pinShape:'NONE',yAxisDirection:'up'},'pin'+n)
     attr(put,z,pin,'Pin Name','P'+n,-4,y-4,{partId})
     attr(put,z,pin,'Pin Number',n,-24,y+1,{partId})
     attr(put,z,pin,'Pin Type','Passive',null,null,{partId})
   }
 })
 const footprint=doc('FOOTPRINT',fp,lib,(put,z)=>{
   layers(put)
   put('CANVAS',{originX:0,originY:0,unit:'mil',gridXSize:5,gridYSize:5,snapXSize:5,snapYSize:5,altSnapXSize:1,altSnapYSize:1,gridType:'OUTLETS',multiGridType:'NONE',multiGridRatio:5,highlightValue:0.5,layerBrightness:'NORMAL'},'CANVAS')
   for(let i=0;i<count;i++)put('PAD',{groupId:0,netName:'',layerId:12,num:String(i+1),centerX:0,centerY:i*100,padAngle:0,hole:{holeType:'ROUND',width:40,height:40},defaultPad:{padType:i?'ELLIPSE':'RECT',width:64,height:64},specialPad:[],padOffsetX:0,padOffsetY:0,relativeAngle:0,plated:true,padType:'NORMAL',topSolderExpansion:null,bottomSolderExpansion:null,topPasteExpansion:null,bottomPasteExpansion:null,locked:false,zIndex:z(),connectMode:null,spokeSpace:null,spokeWidth:null,spokeAngle:null,padLen:0},'pad'+(i+1))
 })
 const symbolSrc=doc('SCH_PAGE',sheet,{title:'Link',schematic:sch,source:'',zIndex:1},(put,z)=>{
   put('CANVAS',canvas,'CANVAS')
   const text=(x,y,value,fontSize=10)=>put('TEXT',{...font,partId:'',groupId:'',locked:false,zIndex:z(),x,y,value,fontSize,color:'#195369',fontWeight:true})
   text(70,470,'BOARDPROOF    /    PASSIVE LINK',16)
   text(70,441,'01     SOURCE');text(330,441,'02     LOAD')
   for(let side=0;side<=1;side++){
     let x=200+260*side,y=380,k='J'+(side+1)
     let c=put('COMPONENT',{partId,x,y,rotation:0,isMirror:false,zIndex:z(),attrs:{Devices:'[]',Footprints:'[]',DeviceName:null,FootprintName:null,pinClass:{},differentialPairClass:{},Symbols:'[]'},yAxisDirection:'up'},id('sch'+k))
     for(let [key,v] of Object.entries({Symbol:sym,Device:dev,'Unique ID':id(k),Footprint:fp,Designator:k,Name:tag}))attr(put,z,c,key,v,key==='Designator'?x:key==='Name'?x+19:null,key==='Designator'||key==='Name'?y+17:null)
     ;(side?far:pins).forEach((net,i)=>{
       let yy=y-20*i,w=put('WIRE',{zIndex:z()})
       put('LINE',{startX:x-30,startY:yy,endX:x-130,endY:yy,lineGroup:w,...style})
       attr(put,z,w,'NET',net,x-129,yy+1)
     })
   }
 })
 const pcbSrc=doc('PCB',pcb,{title:'Adapter',parent:'',source:'',board,zIndex:null},(put,z)=>{
   layers(put)
   put('CANVAS',{originX:0,originY:0,unit:'mil',gridXSize:5,gridYSize:5,snapXSize:5,snapYSize:5,altSnapXSize:1,altSnapYSize:1,gridType:'OUTLETS',multiGridType:'NONE',multiGridRatio:5,highlightValue:0.5,layerBrightness:'NORMAL'},'CANVAS')
   put('ACTIVE_LAYER',{layerId:1},'ACTIVE_LAYER')
   const width=span+400,height=1100
   put('POLY',{...piece,netName:'',layerId:11,width:10,path:[0,0,'L',0,height,width,height,width,0,0,0],specialColor:null,polyType:'NORMAL'},id('outline'))
   for(let net of ['',...pins])put('NET',{netType:null,specialColor:null,retLine:true,differentialName:null,isPositiveNet:false,equalLengthGroupName:null},str('NET',net))
   for(let side=0;side<=1;side++){
     let x=200+span*side,y=200,k='J'+(side+1),c=id('pcb'+k)
     ;(side?far:pins).forEach((net,i)=>put('PAD_NET',{partitionId:'',padNet:net,padLen:null,propagationDelay:null,attrsMap:{}},str('PAD_NET',c,String(i+1),'pad'+(i+1))))
     put('COMPONENT',{...piece,layerId:1,x,y,angle:0,attrs:{'Reuse Block':'','Group ID':'','Channel ID':'$1I'+(side+1),'Unique ID':id(k),DeviceName:stringify({name:tag,source:'',uuid:dev})},specialColor:null,pinSwap:false,pinSwapInfo:{},footprintPrimitives:true},c)
     for(let [key,value] of Object.entries({Device:dev,Footprint:fp,Designator:k})){
       let visible=key==='Designator'
       put('ATTR',{...silk,groupID:0,parentId:c,x:visible?x:null,y:visible?95:null,key,value,keyVisible:false,valueVisible:visible},id(k+key))
     }
     ;(side?far:pins).forEach((net,i)=>put('STRING',{...silk,x:side?width-87:87,y:y+i*100,text:String(i+1),fontSize:32}))
   }
   put('STRING',{...silk,x:width/2,y:100,text:'BOARDPROOF   /   LINK '+count,fontSize:48})
   put('STRING',{...silk,x:width/2,y:1010,text:'01   IN      /      OUT   02',fontSize:38})
   for(let [n,layerId,startX,startY,endX,endY,width] of tracks)put('LINE',{...piece,netName:n,layerId,startX,startY,endX,endY,width},id('trace'+stringify([n,layerId,startX,startY,endX,endY])))
 })
 const row=(uuid,v)=>({[uuid]:{uuid,...v}})
 const profile={boards:row(board,{title:'BoardProof',zIndex:1}),schematics:row(sch,{name:'Bridge',board,source:'',...ver}),sheets:row(sheet,{title:'Link',schematic_uuid:sch,zIndex:1,source:'',...ver}),pcbs:row(pcb,{title:'Adapter',board,parent_uuid:'',source:'',...ver}),panels:{},blockSymbols:{},owner:{uuid:''},simSchematics:{},simulations:{}}
 let now=new Date(stamp).toISOString().slice(0,19).replace('T',' ')
 let manifest={name:'BoardProof',owner_uuid:'',creator_uuid:'',modifier_uuid:'',created_at:now,updated_at:now,content:'Passive link lab',archive:false,cbb_project:0,thumb:'',ticket:1,g_ticket:1,boards:[],block_symbol_attrs_groups:{},default_sheet:sheet,branch_uuid:'',pcb_count:0,format:'folder',profile,config:{defaultSheet:sheet,settings:{}}}
 fs.writeFileSync(path.join(folder,'Link.esch2'),symbol+footprint+device+symbolSrc)
 fs.writeFileSync(path.join(pcbDir,'Adapter.epcb2'),symbol+footprint+device+pcbSrc)
 fs.writeFileSync(path.join(root,'BoardProof.eprj3'),JSON.stringify(manifest,null,2))
}
module.exports={make}

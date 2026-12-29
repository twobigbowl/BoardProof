const fs=require('node:fs'),path=require('node:path')
const evidence=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]),'utf8'))
const data=JSON.stringify(evidence).replaceAll('<','\\u003c')
const html=String.raw`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BoardProof · 工程回读</title>
<style>
*{box-sizing:border-box}body{background:#eff3f4;color:#132837;font:15px/1.6 "Microsoft YaHei",sans-serif;margin:0}header{background:#112c3b;color:white;padding:20px max(4vw,20px)}main{max-width:1120px;padding:10px 22px 40px;margin:auto}h1,h2,p{margin:6px 0}header b{color:#77edd3;letter-spacing:2px;font:700 23px Consolas}header span{float:right;font:14px/2 Consolas}nav{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}button,select{background:white;color:inherit;border:1px solid #cad9dc;padding:9px 14px;border-radius:6px;cursor:pointer}button.active{background:#136459;color:white}article{background:white;border-radius:12px;margin:12px 0;padding:18px 24px;overflow:auto}small,footer{color:#4a6774}h2{font-size:20px}.row{display:grid;grid-template-columns:1.4fr 1fr;gap:14px}.row article{margin:0}.bad{color:#b03219;background:#fff1ec}.ok{color:#087060}.tag{font:bold 19px Consolas;float:right;padding:6px 10px}table{border-collapse:collapse;width:100%;font:15px/1.7 Consolas,"Microsoft YaHei"}th,td{text-align:left;border-bottom:1px solid #dae4e6;padding:5px 9px;white-space:nowrap}td:first-child{font-weight:bold}svg{background:#112c3b;border-radius:8px;margin:10px 0;width:100%}input{vertical-align:middle;accent-color:#136459}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}code{font:15px Consolas}summary{cursor:pointer}a{color:#116b5f}@media(max-width:760px){.row{display:block}.row article{margin-bottom:12px}header span{float:none;display:block}h1{font-size:22px}article{padding:14px}}
</style>
<header><b>BoardProof</b><span id="stamp"></span></header><main>
<nav id="nav"></nav><div id="main"></div>
<article><h2>预算实验 <small>　更改滑块只做离线试算</small></h2>
<label>两路等功率　<input type="range" id="mw" min="100" max="2400" step="50"> <b id="watts"></b></label>　　
<label>允许压降　<input type="range" id="mv" min="1" max="100"> <b id="limit"></b></label>
<p id="trial"></p><small>正向直流模型，仅计板上共用线及两条板外等效支路。未计回流、连接器、瞬态及温升反馈。</small></article>
<footer>制板 BLOCKED　·　输入 SHA-256 <code id="sha"></code><br>对照原始数据 <a id="raw">evidence.json</a>　·　核对坐标时以原生工程为准。</footer>
</main><script>
const E=__DATA__, C=E.card, $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const names=['正常生成','双图同错','修复复验','越界改线','断铜','负载翻倍','预算无解']
$('stamp').textContent=C.source+'  /  '+(E.live?'NATIVE + DISK':'DISK ONLY')+'  /  '+E.started.slice(0,10)
$('sha').textContent=E.sha256
$('raw').href=URL.createObjectURL(new Blob([JSON.stringify(E,null,2)],{type:'application/json'}));$('raw').download='evidence.json'
function table(head,rows){return '<table><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr>'+rows.map(([bad,...r])=>'<tr class="'+(bad?'bad':'')+'">'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table>'}
function draw(a){
 const W=C.span+400
 let s='<svg viewBox="0 0 '+W+' 1100" role="img" aria-label="从 PCB 读回的铜线"><g transform="translate(0 1100) scale(1 -1)">'
 for(const [n,l,x,y,u,v,w] of a.tracks){
  const color=l===2?'#62afff':n==='VBUS'?'#f8bf65':n===C.pins[1]?'#ff836f':'#6edaca'
  s+='<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+color+'" stroke-linecap="round" stroke-width="'+w+'"><title>'+esc(n)+' L'+l+' '+w+' mil</title></line>'
 }
 s+='</g>'
 for(const k of ['J1','J2'])for(const [j,[x,y]] of Object.entries(a.points[k])){
   const bad=a.pads[k][j]!==C.pins[j-1]
   s+='<circle cx="'+x+'" cy="'+(1100-y)+'" r="27" fill="#112c3b" stroke="'+(bad?'#ff7059':'#eee3c4')+'" stroke-width="15"/><text x="'+(x+(k==='J1'?-115:65))+'" y="'+(1122-y)+'" font-size="66" fill="white">'+j+'</text>'
 }
 return s+'</svg>'
}
function show(i){
 const r=E.cases[i],a=r.actual,p=r.power,n=r.native
 const explanations=['从元件面读引脚，按方焊盘定位 1 脚。','两张网表相符，输出端却违背直通要求。','根据冻结引脚表重新生成，再独立回读。','仅授权 VBUS。检查 LINK_P 的折点。','引脚名称仍正确，检查 CTRL 的铜线末端。','以通过压降预算的最窄线宽生成副本。','五档线宽均未满足预算时不输出工程。']
 let top='<article><span class="tag '+(r.issues.length?'bad':'ok')+'">'+esc(r.status)+'</span><h1>'+names[i]+'</h1>'+explanations[i]+'<p>原生 DRC　'+(n?'原理图 '+n.schDRC.length+'　 /　 PCB '+n.pcbDRC.totalCount:'未运行')+'　　 独立检查　'+(r.issues.map(t=>esc(t.kind+' '+(t.at||t.net||''))).join(' · ')||'范围内通过')+'</p></article>'
 let rows=[]
 if(a){
 for(let ref of ['J1','J2'])C.pins.forEach((v,j)=>{
   let x=(n?.schematic||a.pins)[ref][j+1],y=(n?.pcb||a.pads)[ref][j+1]
   rows.push([x!==v||y!==v,ref+'.'+(j+1),v,x,y])
 })
 top+='<div class="row"><article><h2>铜线回读　<small>元件面 · mil</small></h2>'+draw(a)+'<small>左 J1 · 右 J2　蓝色为底层　橙色为 VBUS</small><p>共用段 '+p.totalMA.toFixed(0)+' mA　 /　 预算 '+p.budget+' mV</p>'
 if(r.issues.length)top+='<details><summary>展开错误坐标及期望值</summary><pre>'+esc(JSON.stringify(r.issues,null,2))+'</pre></details>'
 top+='</article><article><h2>冻结要求与'+(n?'原生':'磁盘')+'网表</h2>'+table(['脚位','预期','SCH','PCB'],rows)+'</article></div>'
 }
 top+='<article><h2>候选线宽　<small>原始运行 · '+p.totalMA.toFixed(1)+' mA · '+p.budget+' mV</small></h2>'+table(['宽度 mil','共用 mV','支路 A 总计','支路 B 总计','结论'],p.options.map(o=>[!o.feasible,o.mil,o.commonMV.toFixed(2),...o.dropMV.map(v=>v.toFixed(2)),o.mil===p.chosen?'最窄合格':o.feasible?'合格':'超限']))+'</article>'
 $('main').innerHTML=top
 Array.from($('nav').children).forEach((b,k)=>b.classList.toggle('active',k===i))
 $('mw').value=p.ma[0]*C.volts;$('mv').value=p.budget;trial()
}
function trial(){
 const m=+$('mw').value,b=+$('mv').value,ma=m/C.volts
 $('watts').textContent=m+' mW / 路';$('limit').textContent=b+' mV'
 const v=E.cases[0].power.options.map(o=>[o.mil,o.commonMV*2*ma/E.cases[0].power.totalMA+Math.max(...E.cases[0].power.branchMV.map((d,j)=>d*ma/E.cases[0].power.ma[j]))]).find(t=>t[1]<=b)
 $('trial').textContent='共用段 '+(2*ma).toFixed(1)+' mA　→　'+(v?'最窄合格 '+v[0]+' mil　·　最坏 '+v[1].toFixed(2)+' mV':'无可行线宽')
}
names.forEach((n,i)=>{let b=document.createElement('button');b.textContent=(i+1)+'　'+n;b.onclick=()=>show(i);$('nav').appendChild(b)})
$('mw').oninput=$('mv').oninput=trial;show(1)
</script></html>`.replace('__DATA__',()=>data)
fs.writeFileSync(path.resolve(process.argv[3]),html,{flag:'wx'})

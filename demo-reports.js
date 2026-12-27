/* Studio YP: reportes y exportación XLSX sin dependencias ni servicios externos.
   Se ejecuta solo desde administración en la demostración local. */
const YR_TYPES=[["alumnas","Alumnas"],["asistencias","Asistencias"],["pagos","Pagos"]];
const YR_STATUS={attended:"Presente",absent:"Ausente",cancelled:"Cancelada",upcoming:"Próxima",unmarked:"Sin registrar"};
function yrState(){return {type:window.yrType||"alumnas",period:window.yrPeriod||ypPeriod(),uid:window.yrUid||"all"}}
function yrMonths(){
 const periods=[ypPeriod(),...data.sessions.map(s=>s.class_date?.slice(0,7)),...data.payments.map(p=>p.period)];
 return [...new Set(periods.filter(p=>ypValidPeriod(p||"")))].sort().reverse().map(p=>[p,ypPeriodLabel(p)]);
}
function yrDate(value){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?{type:"date",value}:null}
function yrMatch(uid,filter){return filter==="all"||filter===uid}
function yrStudentReport(uid){
 const profiles=data.profiles.filter(p=>yrMatch(p.id,uid)).slice().sort((a,b)=>a.full_name.localeCompare(b.full_name,"es"));
 const rows=profiles.map(p=>{
  const d=ymDebt(p.id),enroll=data.enrollments.filter(e=>e.user_id===p.id&&e.active);
  return [p.full_name,p.username||"",p.email||"",p.phone||"",p.active===false?"Inactiva":"Activa",yrDate(p.created_date),d.plan?.name||"",enroll.length,enroll.map(e=>slotLabel(slotOf(e.slot_id))).join("; "),d.label,d.state==="none"?null:Number(d.amount)];
 });
 return {name:"Alumnas",headers:["Alumna","Usuario","Correo","Celular","Estado de ficha","Fecha de alta","Plan actual","Turnos fijos","Horarios fijos","Abono del mes actual","Saldo estimado actual (ARS)"],rows,moneyCols:[10],widths:[29,18,32,20,20,17,24,15,55,25,26],
 metrics:[["Alumnas registradas",profiles.length],["Activas",profiles.filter(p=>p.active!==false).length],["Inactivas",profiles.filter(p=>p.active===false).length],["Abonos por regularizar",profiles.filter(p=>p.active!==false&&["pending","overdue","review"].includes(ymDebt(p.id).state)).length]],
 previewCols:[0,4,6,7,9,10],note:"Listado actual de fichas, turnos y abonos. El filtro de mes no modifica esta fotografía del estado actual."};
}
function yrAttendanceReport(period,uid){
 const bookings=data.bookings.filter(b=>yrMatch(b.user_id,uid)&&sessionOf(b.session_id)&&(period==="all"||sessionOf(b.session_id).class_date.slice(0,7)===period)).slice().sort((a,b)=>sessionOf(a.session_id).starts_at.localeCompare(sessionOf(b.session_id).starts_at)||who(a.user_id).localeCompare(who(b.user_id),"es"));
 const rows=bookings.map(b=>{const s=sessionOf(b.session_id),sl=slotOf(s.slot_id),start=s.starts_at?new Intl.DateTimeFormat("es-AR",{timeZone:TZ,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(s.starts_at)):time(sl?.start_time);return [yrDate(s.class_date),start,who(b.user_id),s.label||sl?.label||"Pilates",status(b.kind),YR_STATUS[yfBookingState(b)]||"Sin registrar",yfCancelReason(b)||""]});
 const count=k=>bookings.filter(b=>yfBookingState(b)===k).length;
 return {name:"Asistencias",headers:["Fecha","Hora","Alumna","Clase","Tipo de reserva","Estado","Motivo de cancelación"],rows,moneyCols:[],widths:[16,12,28,28,21,20,44],
 metrics:[["Presentes",count("attended")],["Ausentes",count("absent")],["Canceladas",count("cancelled")],["Sin registrar",count("unmarked")],["Próximas",count("upcoming")]],previewCols:[0,1,2,3,5,6],note:"Incluye reservas registradas, futuras y canceladas. Las próximas clases no se cuentan como asistencias."};
}
function yrPaymentReport(period,uid){
 const payments=data.payments.filter(p=>yrMatch(p.user_id,uid)&&(period==="all"||p.period===period)).slice().sort((a,b)=>b.period.localeCompare(a.period)||who(a.user_id).localeCompare(who(b.user_id),"es"));
 const rows=payments.map(p=>[p.period,who(p.user_id),byId(data.plans,p.plan_id)?.name||"Abono",p.base_amount===undefined?null:Number(p.base_amount),p.surcharge_percent===undefined?null:Number(p.surcharge_percent),Number(p.amount),({paid:"Pagado",pending:"En revisión",rejected:"Rechazado"}[p.status]||status(p.status)),p.submitted_at?yfStamp(p.submitted_at):"",p.paid_at?yfStamp(p.paid_at):"",p.receipt_name?"Sí":"No",p.rejection_reason||""]);
 const paid=payments.filter(p=>p.status==="paid"),pending=payments.filter(p=>p.status==="pending");
 return {name:"Pagos",headers:["Período","Alumna","Plan","Arancel base (ARS)","Recargo (%)","Importe registrado (ARS)","Estado","Fecha de registro","Fecha de aprobación","Comprobante adjunto","Motivo de rechazo"],rows,moneyCols:[3,5],widths:[14,28,26,22,16,24,20,24,24,22,44],
 metrics:[["Abonos aprobados",money(paid.reduce((n,p)=>n+Number(p.amount),0))],["Pagos aprobados",paid.length],["En revisión",pending.length],["Rechazados",payments.filter(p=>p.status==="rejected").length]],previewCols:[0,1,2,5,6,10],note:"Registros de pago por período de abono, no por fecha de cobro. Las sumas aprobadas excluyen comprobantes pendientes y rechazados."};
}
function yrReport(type,period,uid){
 if(type==="alumnas")return yrStudentReport(uid);
 if(type==="asistencias")return yrAttendanceReport(period,uid);
 if(type==="pagos")return yrPaymentReport(period,uid);
 throw Error("Reporte inválido.");
}
function yrPreviewValue(value,isMoney){
 if(value===null||value===undefined||value==="")return "—";
 if(typeof value==="object"&&value.type==="date")return yfStamp(value.value);
 return isMoney?money(value):String(value);
}
function yrView(){
 if(view!=="reportes")return null;
 if(role!=="admin")return "";
 const state=yrState(),report=yrReport(state.type,state.period,state.uid),limit=20;
 const controls='<form data-form="yr-filter" class="ym-inline yr-filters">'+select("Período","period",[["all","Todos los meses"],...yrMonths()],state.period)+select("Alumna","uid",[["all","Todas las alumnas"],...data.profiles.slice().sort((a,b)=>a.full_name.localeCompare(b.full_name,"es")).map(p=>[p.id,p.full_name])],state.uid)+'<button class="btn btn-outline" type="submit">Aplicar filtros</button></form>';
 const tabs='<div class="tabs yr-tabs" aria-label="Tipos de reporte">'+YR_TYPES.map(([id,label])=>'<button type="button" class="tab '+(id===state.type?"active":"")+'" data-action="yr-tab" data-id="'+id+'" aria-pressed="'+(id===state.type)+'">'+H(label)+'</button>').join("")+'</div>';
 const preview=table(report.previewCols.map(i=>report.headers[i]),report.rows.slice(0,limit).map(r=>report.previewCols.map(i=>H(yrPreviewValue(r[i],report.moneyCols.includes(i))))));
 return header("Reportes y exportaciones","Consultá y descargá los registros del estudio en Excel.",btn("Descargar todo (.xlsx)","yr-download-all","","dark"))+
 section("Filtros de reportes",controls+'<p class="subtle">El período se aplica a asistencias y pagos; el listado de alumnas muestra su situación actual.</p>')+
 '<div class="yr-spaced">'+tabs+'<div class="metrics ym-four yr-metrics">'+report.metrics.map(([k,v])=>metric(k,v)).join("")+'</div>'+
 section("Reporte de "+report.name.toLowerCase(),'<p class="subtle">'+H(report.note)+'</p>'+preview+'<p class="subtle yr-count">Mostrando '+Math.min(limit,report.rows.length)+' de '+report.rows.length+' registros. El Excel incluye todos los resultados filtrados y sus columnas completas.</p>',btn("Descargar Excel","yr-download","","dark"))+'</div>'+
 '<p class="subtle yr-footer">Demostración local: no se exportan contraseñas, archivos de comprobantes, fotos ni observaciones privadas. El Excel es un reporte, no una copia de seguridad completa.</p>';
}

/* XLSX: paquete Office Open XML con ZIP sin compresión, CRC32 y celdas tipadas.
   Las entradas de texto se escriben como inlineStr, nunca como fórmulas. */
function yrXml(value){return String(value??"").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]))}
function yrColumn(i){let s="";for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
function yrDateSerial(date){return Math.round((Date.parse(date+"T00:00:00Z")-Date.UTC(1899,11,30))/86400000)}
function yrCell(value,col,row,style=0){
 const ref=yrColumn(col)+row,attr=' r="'+ref+'"'+(style?' s="'+style+'"':"");
 if(value===null||value===undefined||value==="")return '<c'+attr+'/>';
 if(typeof value==="object"&&value.type==="date"){const n=yrDateSerial(value.value);if(Number.isFinite(n))return '<c r="'+ref+'" s="3"><v>'+n+'</v></c>'}
 if(typeof value==="number"&&Number.isFinite(value))return '<c'+attr+'><v>'+value+'</v></c>';
 return '<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+yrXml(String(value).slice(0,32767))+'</t></is></c>';
}
function yrSheetXml(sheet){
 const n=sheet.headers.length,last=yrColumn(n-1)+(sheet.rows.length+1);
 const columns='<cols>'+sheet.headers.map((_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(sheet.widths?.[i]||22)+'" customWidth="1"/>').join("")+'</cols>';
 const heading='<row r="1" ht="24" customHeight="1">'+sheet.headers.map((v,i)=>yrCell(v,i,1,1)).join("")+'</row>';
 const body=sheet.rows.map((r,j)=>'<row r="'+(j+2)+'">'+sheet.headers.map((_,i)=>yrCell(r[i],i,j+2,sheet.moneyCols?.includes(i)?2:0)).join("")+'</row>').join("");
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/>'+columns+'<sheetData>'+heading+body+'</sheetData><autoFilter ref="A1:'+last+'"/></worksheet>';
}
function yrStyles(){
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF422C36"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF781C43"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
function yrCRC32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
function yrZip(files){
 const enc=new TextEncoder(),local=[],central=[];let offset=0,centralsize=0;
 const u16=(v,o,x)=>v.setUint16(o,x,true),u32=(v,o,x)=>v.setUint32(o,x,true);
 for(const [name,contents] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(contents),crc=yrCRC32(b),h=new Uint8Array(30+n.length),hv=new DataView(h.buffer),c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);
  u32(hv,0,0x04034b50);u16(hv,4,20);u16(hv,6,0x800);u16(hv,12,33);u32(hv,14,crc);u32(hv,18,b.length);u32(hv,22,b.length);u16(hv,26,n.length);h.set(n,30);
  u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u16(cv,8,0x800);u16(cv,14,33);u32(cv,16,crc);u32(cv,20,b.length);u32(cv,24,b.length);u16(cv,28,n.length);u32(cv,42,offset);c.set(n,46);
  local.push(h,b);central.push(c);offset+=h.length+b.length;centralsize+=c.length;
 }
 const end=new Uint8Array(22),ev=new DataView(end.buffer);u32(ev,0,0x06054b50);u16(ev,8,central.length);u16(ev,10,central.length);u32(ev,12,centralsize);u32(ev,16,offset);
 const out=new Uint8Array(offset+centralsize+end.length);let pos=0;for(const b of [...local,...central,end]){out.set(b,pos);pos+=b.length}return out;
}
function yrXlsxBytes(sheets){
 const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',rel="http://schemas.openxmlformats.org/package/2006/relationships",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships",sheetns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
 const f={};
 f["[Content_Types].xml"]=head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>';
 f["_rels/.rels"]=head+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 f["xl/workbook.xml"]=head+'<workbook xmlns="'+sheetns+'" xmlns:r="'+office+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+yrXml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>';
 f["xl/_rels/workbook.xml.rels"]=head+'<Relationships xmlns="'+rel+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+office+'/styles" Target="styles.xml"/></Relationships>';
 f["xl/styles.xml"]=yrStyles();
 sheets.forEach((s,i)=>f["xl/worksheets/sheet"+(i+1)+".xml"]=yrSheetXml(s));
 return yrZip(f);
}
function yrSummary(period,uid,reports){
 return {name:"Resumen",headers:["Detalle","Valor"],widths:[35,72],rows:[["Estudio","Yuliana Protto Pilates Studio"],["Exportado",yfStamp(new Date().toISOString())],["Período de asistencia y pagos",period==="all"?"Todos los meses":ypPeriodLabel(period)],["Alumna",uid==="all"?"Todas las alumnas":who(uid)],["Datos de alumnas","Situación actual, no histórica"],...reports.map(r=>["Registros de "+r.name.toLowerCase(),r.rows.length]),["Origen","Demostración local · datos ficticios"],["Alcance","No incluye fotos, archivos de comprobantes ni observaciones privadas."]]};
}
function yrFilename(type,period,uid){return "StudioYP_"+type+"_"+(type==="alumnas"?localDate():period==="all"?"todos-los-meses":period)+(uid!=="all"?"_individual":"")+".xlsx"}
function yrExport(type,period,uid){
 if(!demo||role!=="admin")throw Error("Solo administración.");
 const reports=type==="completo"?YR_TYPES.map(([k])=>yrReport(k,period,uid)):[yrReport(type,period,uid)];
 const sheets=type==="completo"?[yrSummary(period,uid,reports),...reports]:reports;
 const bytes=yrXlsxBytes(sheets),blob=new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=yrFilename(type,period,uid);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Excel generado.");
}
async function yrAction(a,el){
 if(!["yr-tab","yr-download","yr-download-all","yr-export-student"].includes(a))return false;
 if(!demo||role!=="admin")throw Error("Solo administración.");
 if(a==="yr-export-student"){const uid=el?.dataset.id;if(view!=="ficha-alumna"||uid!==window.yfStudentId||!byId(data.profiles,uid))throw Error("Ficha inválida.");yrExport("completo","all",uid);return true}
 if(view!=="reportes")throw Error("Reporte no disponible.");
 if(a==="yr-tab"){if(!YR_TYPES.some(([k])=>k===el?.dataset.id))throw Error("Reporte inválido.");window.yrType=el.dataset.id;renderApp();return true}
 const s=yrState();yrExport(a==="yr-download-all"?"completo":s.type,s.period,s.uid);return true;
}
async function yrForm(f,v,n){
 if(n!=="yr-filter")return false;
 if(!demo||role!=="admin"||view!=="reportes")throw Error("Solo administración.");
 if(v.period!=="all"&&!ypValidPeriod(v.period)||v.uid!=="all"&&!byId(data.profiles,v.uid))throw Error("Filtro inválido.");
 window.yrPeriod=v.period;window.yrUid=v.uid;renderApp();return true;
}

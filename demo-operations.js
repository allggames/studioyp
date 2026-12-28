/* Studio YP — actividad, cierres mensuales y clases personalizadas (solo demo local). */
function yoInit(d){
 d.admin_activity??=[];d.monthly_closings??=[];d.personal_classes??=[];
 return d;
}
const YO_CATEGORIES=[["alumnas","Alumnas"],["turnos","Turnos y agenda"],["asistencia","Asistencias"],["pagos","Pagos"],["recuperaciones","Recuperaciones"],["continuidad","Continuidad"],["observaciones","Observaciones"],["configuracion","Configuración"],["personalizadas","Personalizadas"],["cierres","Cierres mensuales"]];
function yoCategory(title){
 if(/observaci/i.test(title))return "observaciones";
 if(/recuperaci/i.test(title))return "recuperaciones";
 if(/abono|pago|comprobante/i.test(title))return "pagos";
 if(/asistencia|ausencia/i.test(title))return "asistencia";
 if(/continuidad/i.test(title))return "continuidad";
 if(/turno|horario|reserva|clase|espera/i.test(title))return "turnos";
 return "alumnas";
}
function yoAudit(d,previous){
 yoInit(d);if(!previous||!Array.isArray(previous.profiles))return;
 const stamp=new Date().toISOString(),actor=role==="admin"?(d.admin_profile?.full_name||"Administración"):role==="student"?"Alumna":"Sistema";
 const add=(category,title,detail)=>d.admin_activity.push({id:uuid(),category,title,detail,actor,created_at:stamp});
 const changed=(a,b,fields)=>fields.filter(([k])=>JSON.stringify(a?.[k]??null)!==JSON.stringify(b?.[k]??null)).map(([,label])=>label);
 const compare=(key,cb)=>{const old=new Map((previous[key]||[]).map(x=>[x.id,x]));for(const item of d[key]||[]){const before=old.get(item.id);cb(item,before);old.delete(item.id)}for(const before of old.values())cb(null,before)};
 compare("slots",(s,old)=>{if(!s){add("turnos","Horario eliminado",slotLabel(old));return}if(!old)add("turnos","Horario creado",slotLabel(s));else{const fields=changed(s,old,[["weekday","día"],["start_time","hora"],["duration","duración"],["capacity","cupos"],["label","nombre"],["active","estado"]]);if(fields.length)add("turnos","Horario actualizado",slotLabel(s)+" · "+fields.join(", "))}});
 compare("plans",(p,old)=>{if(!p){add("configuracion","Plan eliminado",old.name);return}if(!old)add("configuracion","Plan creado",p.name+" · "+money(p.price));else{const fields=changed(p,old,[["name","nombre"],["description","descripción"],["weekly_classes","frecuencia"],["price","precio"],["active","visibilidad"]]);if(fields.length)add("configuracion","Plan actualizado",p.name+" · "+fields.join(", "))}});
 compare("closures",(c,old)=>{if(!c)add("turnos","Bloqueo de fechas retirado",old.start+" a "+old.end);else if(!old)add("turnos","Fechas bloqueadas",c.start+" a "+c.end);else if(JSON.stringify(c)!==JSON.stringify(old))add("turnos","Bloqueo actualizado",c.start+" a "+c.end)});
 const objects=[["settings","Reglas y contacto",[["cancel_hours","antelación"],["credit_days","vigencia"],["recovery_mode","modalidad de recuperación"],["recovery_days","días"],["due_day","vencimiento"],["whatsapp","WhatsApp"]]],["site","Página del estudio",[["description","descripción"],["hero_image","foto"],["video","video"],["instagram","Instagram"],["alias","alias"],["holder","titular"],["cbu","datos de transferencia"],["announcement","aviso general"]]],["admin_profile","Perfil administrativo",[["full_name","nombre"],["username","usuario"],["phone","celular"],["email","correo"],["avatar","foto"]]]];
 for(const [key,label,fields] of objects){if(!previous[key])continue;const names=changed(d[key],previous[key],fields);if(names.length)add("configuracion",label+" actualizado",names.join(", ")+".")}
 compare("personal_classes",(c,old)=>{if(!c)return;if(!old)add("personalizadas","Clase personalizada registrada",yoPersonalWhen(c));else{const fields=changed(c,old,[["date","fecha"],["start","hora"],["duration","duración"],["students","participantes"],["amount","importe"],["payment","pago"],["attendance","asistencia"],["state","estado"]]);if(fields.length)add("personalizadas",c.state==="cancelled"&&old.state!==c.state?"Clase personalizada cancelada":"Clase personalizada actualizada",yoPersonalWhen(c)+" · "+fields.join(", "))}});
 compare("monthly_closings",(c,old)=>{if(!c)return;if(!old)add("cierres","Cierre mensual guardado",ypPeriodLabel(c.period)+" · versión "+c.version)});
}
function yoAllEvents(){
 return [...data.admin_activity,...data.student_activity.map(e=>({...e,category:yoCategory(e.title),detail:who(e.user_id)+" · "+e.detail}))].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
}
function yoEventMonth(e){
 const date=new Date(e.created_at);if(Number.isNaN(date.getTime()))return "";
 const pts=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit"}).formatToParts(date);return pts.find(p=>p.type==="year").value+"-"+pts.find(p=>p.type==="month").value;
}
function yoActivity(){
 const f=window.yoActivityFilter||{period:"all",category:"all",q:""},events=yoAllEvents();
 const months=[...new Set([ypPeriod(),...events.map(yoEventMonth)].filter(ypValidPeriod))].sort().reverse();
 const filtered=events.filter(e=>(f.period==="all"||yoEventMonth(e)===f.period)&&(f.category==="all"||e.category===f.category)&&[e.title,e.detail,e.actor].some(x=>String(x||"").toLocaleLowerCase("es").includes(f.q.toLocaleLowerCase("es"))));
 const limit=window.yoActivityLimit||40;
 return header("Actividad administrativa","Historial de cambios registrados en esta demostración.")+
 '<div class="metrics">'+metric("Movimientos registrados",events.length)+metric("Este mes",events.filter(e=>yoEventMonth(e)===ypPeriod()).length)+metric("Resultados",filtered.length)+'</div>'+
 section("Historial de movimientos",'<form data-form="yo-activity-filter" class="ym-inline">'+select("Mes","period",[["all","Todos"],...months.map(m=>[m,ypPeriodLabel(m)])],f.period)+select("Categoría","category",[["all","Todas"],...YO_CATEGORIES],f.category)+field("Buscar","q","search",f.q,"placeholder='Pago, alumna, horario...' maxlength=100")+'<button class="btn btn-outline" type="submit">Filtrar</button></form>'+
 (filtered.length?'<div class="yf-timeline">'+filtered.slice(0,limit).map(e=>'<article><span class="yf-timeline-dot"></span><div><strong>'+H(e.title)+'</strong> '+pill(YO_CATEGORIES.find(([k])=>k===e.category)?.[1]||"Actividad")+'<p>'+H(e.detail)+'</p><small>'+H(yfStamp(e.created_at))+' · '+H(e.actor)+'</small></div></article>').join("")+'</div>':empty("No hay movimientos que coincidan."))+
 (filtered.length>limit?btn("Ver más","yo-activity-more","","outline"):"")+
 '<p class="subtle">Se muestran cambios de fichas desde la versión anterior y cambios generales desde esta versión. No se guardan contraseñas, valores de datos de contacto o transferencia, imágenes ni contenido de notas privadas. Registro local editable, no auditoría de seguridad.</p>');
}
function yoPersonalWhen(c){return fmtDate(c.date)+" · "+c.start+" · "+c.duration+" min"}
function yoPersonalStart(c){return new Date(c.date+"T"+c.start+":00-03:00").getTime()}
function yoPersonalEnd(c){return yoPersonalStart(c)+c.duration*60000}
function yoPersonalFuture(c){return c.state!=="cancelled"&&yoPersonalStart(c)>Date.now()}
function yoValidDate(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00:00Z"))&&new Date(d+"T12:00:00Z").toISOString().slice(0,10)===d}
function yoMinutes(t){const [h,m]=String(t).slice(0,5).split(":").map(Number);return h*60+m}
function yoOverlap(a,d,b,e){return a<b+e&&b<a+d}
function yoSlotConflict(day,start,duration){
 return data.personal_classes.find(c=>yoPersonalFuture(c)&&weekday(c.date)===day&&yoOverlap(yoMinutes(start),duration,yoMinutes(c.start),c.duration));
}
function yoAssertSlot(day,start,duration){const c=yoSlotConflict(day,start,duration);if(c)throw Error("Ese horario se superpone con una clase personalizada: "+yoPersonalWhen(c)+". Reprogramala antes.")}
function yoPersonalConflict(c){
 if(ymCloseAt(data,c.date))return "El estudio está cerrado en esa fecha.";
 const a=yoMinutes(c.start);
 if(data.slots.some(s=>s.active&&s.weekday===weekday(c.date)&&yoOverlap(a,c.duration,yoMinutes(s.start_time),Number(s.duration))))return "El horario coincide con una clase grupal semanal.";
 if(data.sessions.some(s=>s.status==="scheduled"&&s.class_date===c.date&&yoOverlap(a,c.duration,yoMinutes(s.starts_at.slice(11,16)),Number(s.duration||slotOf(s.slot_id)?.duration||50))))return "El horario coincide con una clase grupal programada.";
 if(data.personal_classes.some(x=>x.id!==c.id&&x.state!=="cancelled"&&x.date===c.date&&yoOverlap(a,c.duration,yoMinutes(x.start),x.duration)))return "Ya existe una clase personalizada en ese horario.";
 return "";
}
function yoPersonalNames(c){return c.students.map(who).join(" y ")}
function yoPersonalState(c){return c.state==="cancelled"?"Cancelada":yoPersonalFuture(c)?"Programada":c.students.every(uid=>["attended","absent"].includes(c.attendance?.[uid]))?"Asistencia registrada":"Sin registrar"}
function yoPersonalBadge(c){return pill(yoPersonalState(c),c.state==="cancelled"?"bad":yoPersonalFuture(c)?"good":yoPersonalState(c)==="Sin registrar"?"warn":"good")}
function yoPersonalPay(c){return pill(c.payment==="paid"?"Pagado":"Pendiente",c.payment==="paid"?"good":"warn")}
function yoPersonalForm(c){
 const opts=[["","Elegí una alumna"],...data.profiles.filter(p=>p.active!==false||c?.students.includes(p.id)).map(p=>[p.id,p.full_name])];
 formDialog(c?"Editar clase personalizada":"Nueva clase personalizada","yo-personal",hid("id",c?.id||"")+select("Primera alumna","first",opts,c?.students[0]||"")+select("Segunda alumna","second",opts,c?.students[1]||"")+field("Fecha","date","date",c?.date||localDate(),"required min="+localDate())+field("Hora","start","time",c?.start||"14:00","required")+field("Duración (minutos)","duration","number",c?.duration||60,"required min=15 max=180 step=5")+field("Importe total del turno (ARS)","amount","number",c?.amount??20000,"required min=0 step=0.01")+'<p class="subtle">Referencia: $20.000 por hora para dos personas. Ajustá el importe si cambia la duración o el acuerdo. Es independiente del abono mensual.</p>',"Guardar clase");
}
function yoPersonalList(){
 const period=window.yoPersonalPeriod||"all",state=window.yoPersonalState||"all";
 const all=data.personal_classes.filter(c=>period==="all"||c.date.startsWith(period)).sort((a,b)=>yoPersonalStart(a)-yoPersonalStart(b));
 const filtered=all.filter(c=>state==="all"||(state==="upcoming"?yoPersonalFuture(c):state==="cancelled"?c.state==="cancelled":!yoPersonalFuture(c)&&c.state!=="cancelled"));
 const moneyPaid=all.filter(c=>c.payment==="paid").reduce((n,c)=>n+c.amount,0);
 return header("Clases personalizadas","Turnos individuales del estudio para dos alumnas, a convenir con Yuli.",btn("Nueva clase","yo-personal-new","","dark"))+
 '<div class="metrics">'+metric("Próximas",all.filter(yoPersonalFuture).length)+metric("Importes pagados registrados",money(moneyPaid))+metric("Pendientes de pago",all.filter(c=>c.state!=="cancelled"&&c.payment!=="paid").length)+'</div>'+
 section("Agenda de personalizadas",'<form data-form="yo-personal-filter" class="ym-inline">'+select("Mes","period",[["all","Todos"],...yoMonths().map(m=>[m,ypPeriodLabel(m)])],period)+select("Estado","state",[["all","Todas"],["upcoming","Próximas"],["past","Pasadas"],["cancelled","Canceladas"]],state)+'<button type="submit" class="btn btn-outline">Filtrar</button></form>'+
 table(["Fecha y hora","Alumnas","Estado","Importe","Pago","Acciones"],filtered.map(c=>[H(yoPersonalWhen(c)),H(yoPersonalNames(c)),yoPersonalBadge(c),H(money(c.amount)),yoPersonalPay(c),btn("Ver clase","yo-personal-detail",yfAttrs(c.id),"outline")]))+
 '<p class="subtle">Las clases personalizadas no consumen clases del abono mensual ni generan créditos de recuperación. La aprobación de pagos es manual y no mueve dinero.</p>');
}
function yoPersonalDetail(c){
 const done=yoPersonalEnd(c)<=Date.now()&&c.state!=="cancelled";
 return '<div class="notice"><strong>'+H(yoPersonalWhen(c))+'</strong><p>'+H("Importe total: "+money(c.amount))+' · '+yoPersonalBadge(c)+' '+yoPersonalPay(c)+'</p></div>'+
 '<h4>Asistencia</h4>'+rows(c.students,uid=>row(who(uid),c.attendance?.[uid]?status(c.attendance[uid]):"Sin registrar",done?btn("Presente","yo-personal-attended",'data-id="'+H(c.id)+'" data-uid="'+H(uid)+'"',"outline")+btn("Ausente","yo-personal-absent",'data-id="'+H(c.id)+'" data-uid="'+H(uid)+'"',"outline"):""))+
 '<div class="actions yo-actions">'+(c.state!=="cancelled"&&c.payment!=="paid"?btn("Registrar pago","yo-personal-paid",yfAttrs(c.id),"dark"):"")+(c.payment==="paid"?btn("Corregir pago a pendiente","yo-personal-unpaid",yfAttrs(c.id),"outline"):"")+(yoPersonalFuture(c)?(c.payment==="paid"?"":btn("Editar","yo-personal-edit",yfAttrs(c.id),"outline"))+btn("Cancelar clase","yo-personal-cancel",yfAttrs(c.id),"danger"):"")+'</div>'+
 (c.state==="cancelled"&&c.payment==="paid"?'<p class="subtle">Se conserva el pago registrado. Si corresponde una devolución, gestionála fuera de la demo y corregí el estado manualmente.</p>':"");
}
function yoStudentPersonal(){
 const all=data.personal_classes.filter(c=>c.students.includes(user.id)).sort((a,b)=>yoPersonalStart(a)-yoPersonalStart(b));
 return section("Clases personalizadas",rows(all,c=>row(yoPersonalWhen(c),"Turno para dos personas · "+(c.attendance?.[user.id]?status(c.attendance[user.id]):yoPersonalState(c)),yoPersonalBadge(c)+" "+yoPersonalPay(c)),"Todavía no tenés clases personalizadas. Coordiná un horario con el estudio."))+'<p class="subtle">Las clases personalizadas se coordinan directamente con Yuli.</p>';
}
function yoPersonalCal(date){
 return data.personal_classes.filter(c=>c.students.includes(user.id)&&c.date===date).map(c=>{const a=c.attendance?.[user.id],st=c.state==="cancelled"?"cancelled":a==="attended"?"present":a==="absent"?"absent":yoPersonalFuture(c)?"upcoming":"unmarked";return '<button class="cal-class '+st+'" data-action="yo-student-detail" '+yfAttrs(c.id)+'>'+H(c.start)+'<span>Personalizada</span></button>'}).join("");
}
function yoAgenda(date){
 const classes=data.personal_classes.filter(c=>c.date===date).sort((a,b)=>yoPersonalStart(a)-yoPersonalStart(b));
 return '<div class="yf-gap">'+section("Clases personalizadas",rows(classes,c=>row(yoPersonalWhen(c),yoPersonalNames(c),yoPersonalBadge(c)+btn("Ver clase","yo-personal-detail",yfAttrs(c.id),"outline")),"No hay personalizadas para esta fecha."),btn("Gestionar","navigate",'data-view="personalizadas"',"outline"))+'</div>';
}
function yoMonths(){return [...new Set([ypPeriod(),plusDays(ypPeriod()+"-01",-1).slice(0,7),...yrMonths().map(([v])=>v),...data.personal_classes.map(c=>c.date.slice(0,7)),...data.monthly_closings.map(c=>c.period)])].filter(ypValidPeriod).sort().reverse()}
function yoMonthly(period){
 const payments=data.payments.filter(p=>p.period===period),paid=payments.filter(p=>p.status==="paid"),pending=payments.filter(p=>p.status==="pending"&&!paid.some(q=>q.user_id===p.user_id)),unpaid=pending.filter((p,i)=>pending.findIndex(q=>q.user_id===p.user_id)===i);
 const bookings=data.bookings.filter(b=>sessionOf(b.session_id)?.class_date.startsWith(period));
 const personals=data.personal_classes.filter(c=>c.date.startsWith(period)),activePersonal=personals.filter(c=>c.state!=="cancelled");
 const pcPaid=personals.filter(c=>c.payment==="paid"),pcPending=activePersonal.filter(c=>c.payment!=="paid");
 const attendance=(k)=>bookings.filter(b=>yfBookingState(b)===k).length;
 const personalAttendance=k=>activePersonal.reduce((n,c)=>n+c.students.filter(uid=>c.attendance?.[uid]===k).length,0);
 const active=data.profiles.filter(p=>p.active!==false),debt=period===ypPeriod()?active.map(p=>({p,d:ymDebt(p.id,period)})).filter(x=>["pending","overdue","review"].includes(x.d.state)):null;
 return {period,paid_amount:paid.reduce((n,p)=>n+Number(p.amount),0),paid_students:new Set(paid.map(p=>p.user_id)).size,review_amount:unpaid.reduce((n,p)=>n+Number(p.amount),0),review_count:unpaid.length,rejected:payments.filter(p=>p.status==="rejected").length,
 personal_paid:pcPaid.reduce((n,c)=>n+c.amount,0),personal_pending:pcPending.reduce((n,c)=>n+c.amount,0),personal_classes:activePersonal.length,personal_cancelled:personals.length-activePersonal.length,
 present:attendance("attended"),absent:attendance("absent"),cancelled:attendance("cancelled"),unmarked:attendance("unmarked"),upcoming:attendance("upcoming"),personal_present:personalAttendance("attended"),personal_absent:personalAttendance("absent"),personal_unmarked:activePersonal.filter(c=>yoPersonalEnd(c)<=Date.now()).reduce((n,c)=>n+c.students.filter(uid=>!c.attendance?.[uid]).length,0),continuity:data.continuity.filter(r=>r.period===period&&r.status==="pending").length,
 current_debt:debt?debt.reduce((n,x)=>n+Number(x.d.amount),0):null,current_debt_count:debt?debt.length:null};
}
function yoMonthlyRows(s){return [
 ["Abonos aprobados",s.paid_amount,"money"],["Alumnas con abono aprobado",s.paid_students],["Comprobantes por revisar (una por alumna sin pago aprobado)",s.review_count],["Importe en revisión",s.review_amount,"money"],["Comprobantes rechazados",s.rejected],
 ["Personalizadas pagadas",s.personal_paid,"money"],["Personalizadas pendientes",s.personal_pending,"money"],["Total aprobado/registrado",s.paid_amount+s.personal_paid,"money"],
 ["Clases personalizadas no canceladas",s.personal_classes],["Personalizadas canceladas",s.personal_cancelled],["Asistencias grupales presentes",s.present],["Asistencias grupales ausentes",s.absent],["Reservas grupales canceladas",s.cancelled],["Reservas grupales sin marcar",s.unmarked],["Reservas grupales próximas",s.upcoming],["Presentes personalizadas",s.personal_present],["Ausentes personalizadas",s.personal_absent],["Asistencias personalizadas sin marcar",s.personal_unmarked],["Avisos de continuidad pendientes",s.continuity],
 ["Saldo estimado del mes actual",s.current_debt,"money"],["Alumnas por regularizar (estado actual)",s.current_debt_count]
 ]}
function yoMonthlyTable(s){return table(["Concepto","Resultado"],yoMonthlyRows(s).map(([k,v,t])=>[H(k),v===null?"No disponible históricamente":H(t==="money"?money(v):String(v))]))}
function yoClosingView(){
 const period=window.yoClosingPeriod||ypPeriod(),s=yoMonthly(period),saved=data.monthly_closings.filter(c=>c.period===period).sort((a,b)=>b.version-a.version),latest=saved[0],done=period<ypPeriod(),stale=latest&&JSON.stringify(latest.summary)!==JSON.stringify(s);
 const canClose=done&&(!latest||stale);
 return header("Cierre mensual","Resumen de abonos, clases y pendientes por mes calendario.",btn("Descargar resumen","yo-closing-export","","outline"))+
 section("Elegí el período",'<form data-form="yo-closing-filter" class="ym-inline">'+select("Mes","period",yoMonths().map(m=>[m,ypPeriodLabel(m)]),period)+'<button class="btn btn-outline" type="submit">Consultar</button></form>'+
 '<div class="notice">'+(done?(latest?(stale?"Hay cambios posteriores al último cierre guardado. Podés registrar una nueva versión sin borrar la anterior.":"Existe un cierre guardado que coincide con los totales actuales."):"El mes finalizó. Podés guardar un cierre de los registros disponibles."):"Vista provisoria: se puede guardar el cierre cuando termine el mes.")+'</div>')+
 '<div class="metrics ym-four">'+metric("Abonos aprobados",money(s.paid_amount))+metric("Personalizadas pagadas",money(s.personal_paid))+metric("Total registrado",money(s.paid_amount+s.personal_paid))+metric("Comprobantes por revisar",s.review_count)+'</div>'+
 section("Resumen del período",yoMonthlyTable(s)+'<p class="subtle">Importes por mes de abono y fecha de clase personalizada, no por fecha de movimiento bancario. No son un balance contable ni reconstruyen deudas históricas; las cancelaciones pagadas se conservan hasta ajustar su pago. El cierre no bloquea la operatoria.</p>',canClose?btn(latest?"Guardar nueva versión":"Guardar cierre","yo-closing-save","","dark"):"")+
 '<div class="yf-gap">'+section("Cierres guardados",rows(saved,c=>row(ypPeriodLabel(c.period)+" · v"+c.version,"Guardado: "+yfStamp(c.created_at)+" · Total registrado: "+money(c.summary.paid_amount+c.summary.personal_paid),btn("Ver cierre","yo-closing-detail",yfAttrs(c.id),"outline")+btn("Excel","yo-closing-file",yfAttrs(c.id),"outline")),"Todavía no hay cierres guardados para este mes."))+'</div>';
}
function yoClosingExport(summary,version){
 const sheet={name:"Cierre mensual",headers:["Concepto","Resultado"],widths:[61,32],rows:[["Período",summary.period],["Versión",version?"Guardada v"+version:"Vista actual"],...yoMonthlyRows(summary).map(([k,v,t])=>[k+(t==="money"?" (ARS)":""),v===null?"No disponible históricamente":v]),["Origen","Demostración local · No es un balance contable"]]};
 const bytes=yrXlsxBytes([sheet]),url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");a.href=url;a.download="StudioYP_Cierre_"+summary.period+(version?"_v"+version:"_actual")+".xlsx";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Excel generado.");
}
function yoAdminView(){if(role!=="admin")return null;if(view==="actividad")return yoActivity();if(view==="cierres")return yoClosingView();if(view==="personalizadas")return yoPersonalList();return null}
async function yoAction(a,el){
 if(!a.startsWith("yo-"))return false;
 const id=el?.dataset.id;
 if(a==="yo-student-detail"){
  const c=byId(data.personal_classes,id);if(role!=="student"||!c?.students.includes(user.id))throw Error("Clase no disponible.");
  dlg("Clase personalizada",'<p>'+H(yoPersonalWhen(c))+'</p><p>'+yoPersonalBadge(c)+' '+yoPersonalPay(c)+'</p><p>'+H(c.attendance?.[user.id]?status(c.attendance[user.id]):"Coordiná cualquier cambio con Yuli.")+'</p>');return true;
 }
 if(role!=="admin")throw Error("Solo administración.");
 if(a==="yo-activity-more"){window.yoActivityLimit=(window.yoActivityLimit||40)+40;renderApp();return true}
 if(a==="yo-closing-export"){yoClosingExport(yoMonthly(window.yoClosingPeriod||ypPeriod()));return true}
 if(a==="yo-closing-save"){
  const period=window.yoClosingPeriod||ypPeriod();if(period>=ypPeriod())throw Error("El mes todavía no finalizó.");
  const summary=yoMonthly(period),prior=data.monthly_closings.filter(c=>c.period===period).sort((a,b)=>b.version-a.version)[0];if(prior&&JSON.stringify(prior.summary)===JSON.stringify(summary))throw Error("No hay cambios para un nuevo cierre.");
  dlg("Guardar cierre del mes",'<p>Se guardarán los totales actuales de '+H(ypPeriodLabel(period))+'. No se modificarán registros ni se bloqueará el mes.</p>'+btn("Confirmar cierre","yo-closing-confirm","","dark"));return true;
 }
 if(a==="yo-closing-confirm"){
  const period=window.yoClosingPeriod||ypPeriod();if(period>=ypPeriod())throw Error("El mes todavía no finalizó.");
  const summary=yoMonthly(period),prior=data.monthly_closings.filter(c=>c.period===period).sort((a,b)=>b.version-a.version)[0];if(prior&&JSON.stringify(prior.summary)===JSON.stringify(summary))throw Error("No hay cambios para un nuevo cierre.");
  data.monthly_closings.push({id:uuid(),period,version:(prior?.version||0)+1,summary,created_at:new Date().toISOString()});ypSave("Cierre guardado.");return true;
 }
 if(a==="yo-closing-detail"||a==="yo-closing-file"){const c=byId(data.monthly_closings,id);if(!c)throw Error("Cierre no disponible.");if(a==="yo-closing-file")yoClosingExport(c.summary,c.version);else dlg("Cierre "+ypPeriodLabel(c.period)+" · v"+c.version,yoMonthlyTable(c.summary));return true}
 if(a==="yo-personal-new"){yoPersonalForm();return true}
 const c=byId(data.personal_classes,id);if(!c)throw Error("Clase no disponible.");
 if(a==="yo-personal-detail"){dlg("Clase personalizada",yoPersonalDetail(c));return true}
 if(a==="yo-personal-edit"){if(!yoPersonalFuture(c)||c.payment==="paid")throw Error("No se puede editar la clase.");yoPersonalForm(c);return true}
 if(a==="yo-personal-cancel"){if(!yoPersonalFuture(c))throw Error("No se puede cancelar la clase.");dlg("Cancelar clase personalizada",'<p>Se conservará el historial y cualquier pago registrado. Avisá a las alumnas.</p>'+btn("Confirmar cancelación","yo-personal-cancel-confirm",yfAttrs(id),"danger"));return true}
 if(a==="yo-personal-cancel-confirm"){if(!yoPersonalFuture(c))throw Error("No se puede cancelar la clase.");c.state="cancelled";c.students.forEach(uid=>ymNotify(data,uid,"Clase personalizada cancelada",yoPersonalWhen(c)));ypSave("Clase cancelada.");return true}
 if(a==="yo-personal-paid"||a==="yo-personal-unpaid"){
  if(a==="yo-personal-paid"&&c.state==="cancelled")throw Error("Clase cancelada.");
  c.payment=a==="yo-personal-paid"?"paid":"pending";c.paid_at=c.payment==="paid"?new Date().toISOString():null;ypSave("Estado del pago actualizado.");dlg("Clase personalizada",yoPersonalDetail(c));return true;
 }
 if(a==="yo-personal-attended"||a==="yo-personal-absent"){
  const uid=el.dataset.uid;if(!c.students.includes(uid)||c.state==="cancelled"||yoPersonalEnd(c)>Date.now())throw Error("La clase todavía no finalizó o está cancelada.");
  c.attendance??={};c.attendance[uid]=a==="yo-personal-attended"?"attended":"absent";ypSave("Asistencia guardada.");dlg("Clase personalizada",yoPersonalDetail(c));return true;
 }
 return false;
}
async function yoForm(f,v,n){
 if(!n.startsWith("yo-"))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(n==="yo-activity-filter"){if(v.period!=="all"&&!ypValidPeriod(v.period)||v.category!=="all"&&!YO_CATEGORIES.some(([k])=>k===v.category))throw Error("Filtro inválido.");window.yoActivityFilter={period:v.period,category:v.category,q:v.q.trim().slice(0,100)};window.yoActivityLimit=40;renderApp();return true}
 if(n==="yo-closing-filter"){if(!ypValidPeriod(v.period))throw Error("Mes inválido.");window.yoClosingPeriod=v.period;renderApp();return true}
 if(n==="yo-personal-filter"){if(v.period!=="all"&&!ypValidPeriod(v.period)||!["all","upcoming","past","cancelled"].includes(v.state))throw Error("Filtro inválido.");window.yoPersonalPeriod=v.period;window.yoPersonalState=v.state;renderApp();return true}
 if(n==="yo-personal"){
  const old=byId(data.personal_classes,v.id);
  if(v.id&&(!old||!yoPersonalFuture(old)||old.payment==="paid"))throw Error("No se puede editar la clase.");
  const duration=Number(v.duration),amount=Number(v.amount),students=[v.first,v.second];
  if(students[0]===students[1]||students.some(uid=>!ymActive(data,uid)))throw Error("Elegí dos alumnas activas y distintas.");
  if(!yoValidDate(v.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.start)||!Number.isInteger(duration)||duration<15||duration>180||duration%5||yoMinutes(v.start)+duration>1440||!Number.isFinite(amount)||amount<0||amount>100000000)throw Error("Revisá fecha, hora, duración e importe.");
  const c={id:old?.id||uuid(),date:v.date,start:v.start,duration,students,amount:Math.round(amount*100)/100,state:"scheduled",payment:"pending",attendance:{},created_at:old?.created_at||new Date().toISOString()};
  if(!yoPersonalFuture(c))throw Error("Elegí un horario futuro.");
  const conflict=yoPersonalConflict(c);if(conflict)throw Error(conflict);
  if(old){old.students.filter(uid=>!students.includes(uid)).forEach(uid=>ymNotify(data,uid,"Clase personalizada actualizada","Ya no tenés asignado ese turno."));Object.assign(old,c)}else data.personal_classes.push(c);
  students.forEach(uid=>ymNotify(data,uid,old?"Clase personalizada actualizada":"Clase personalizada programada",yoPersonalWhen(c)));
  window.yoPersonalPeriod="all";window.yoPersonalState="all";view="personalizadas";ypSave("Clase personalizada guardada.");return true;
 }
 return false;
}

/* Studio YP — ficha administrativa individual y registro local de actividad.
   Solo demostración: no es una frontera de seguridad ni auditoría de producción. */
function yfInit(d){d.student_notes??=[];d.student_activity??=[];return d}
function yfStamp(value){
 if(!value)return "No registrada";
 const date=new Date(value.length===10?value+"T12:00:00-03:00":value);
 if(Number.isNaN(date.getTime()))return "No registrada";
 return new Intl.DateTimeFormat("es-AR",{timeZone:TZ,day:"2-digit",month:"2-digit",year:"numeric",...(value.length===10?{}:{hour:"2-digit",minute:"2-digit"})}).format(date);
}
function yfAudit(d,previous){
 yfInit(d);if(!previous||!Array.isArray(previous.profiles))return;
 const actor=role==="admin"?(d.admin_profile?.full_name||"Administración"):role==="student"?"Alumna":"Sistema";
 const stamp=new Date().toISOString();
 const event=(uid,title,detail)=>{if(uid&&d.profiles.some(p=>p.id===uid))d.student_activity.push({id:uuid(),user_id:uid,title,detail,actor,created_at:stamp})};
 const compare=(key,fn)=>{const prior=new Map((previous[key]||[]).map(x=>[x.id,x]));for(const x of d[key]||[])fn(x,prior.get(x.id));};
 compare("profiles",(p,old)=>{
  if(!old){event(p.id,"Alta de alumna","Ficha creada.");return}
  if((old.active!==false)!==(p.active!==false))event(p.id,p.active===false?"Baja de alumna":"Reactivación","Estado de la ficha actualizado.");
  const fields=[["full_name","nombre"],["phone","celular"],["email","correo"],["username","usuario"],["avatar","fotografía"],["plan_id","plan asignado"]];
  const changed=fields.filter(([k])=>(old[k]||"")!==(p[k]||"")).map(([,name])=>name);
  if(changed.length)event(p.id,"Datos actualizados",changed.join(", ")+".");
 });
 compare("enrollments",(e,old)=>{if((!old&&e.active)||(old&&old.active!==e.active))event(e.user_id,e.active?"Turno fijo asignado":"Turno fijo retirado",slotLabel(d.slots.find(s=>s.id===e.slot_id)));});
 compare("slots",(s,old)=>{if(!old)return;if(["weekday","start_time","duration","label","active"].some(k=>old[k]!==s[k]))for(const e of d.enrollments.filter(e=>e.active&&e.slot_id===s.id))event(e.user_id,"Horario actualizado",slotLabel(s)+(s.active?"":" · suspendido"));});
 compare("bookings",(b,old)=>{if(!old||old.status===b.status||b.cancel_reason==="removed")return;const s=d.sessions.find(s=>s.id===b.session_id);event(b.user_id,b.status==="attended"?"Asistencia registrada":b.status==="absent"?"Ausencia registrada":b.status==="cancelled"?"Clase cancelada":"Reserva actualizada",when(s)+" · "+status(b.status));});
 compare("payments",(p,old)=>{if(!old||old.status!==p.status)event(p.user_id,!old?"Pago registrado":p.status==="paid"?"Abono aprobado":p.status==="rejected"?"Comprobante rechazado":"Pago actualizado",p.period+" · "+money(p.amount)+" · "+status(p.status));});
 compare("recovery_requests",(r,old)=>{if(!old||old.status!==r.status)event(r.user_id,"Recuperación "+(r.status==="approved"?"aprobada":r.status==="rejected"?"rechazada":"solicitada"),when(d.sessions.find(s=>s.id===r.session_id)));});
 compare("requests",(r,old)=>{if(!old||old.status!==r.status)event(r.user_id,"Solicitud de turno",slotLabel(d.slots.find(s=>s.id===r.slot_id))+" · "+status(r.status));});
 compare("waitlist",(r,old)=>{if(!old||old.status!==r.status)event(r.user_id,"Lista de espera",slotLabel(d.slots.find(s=>s.id===r.slot_id))+" · "+({waiting:"En espera",assigned:"Asignado",removed:"Retirado"}[r.status]||r.status));});
 compare("continuity",(r,old)=>{if(!old||old.status!==r.status)event(r.user_id,"Aviso de continuidad",r.period+" · "+(r.status==="reviewed"?"Revisado":"Pendiente"));});
 compare("student_notes",(n,old)=>{if(!old||old.text!==n.text)event(n.user_id,old?"Observación modificada":"Observación agregada","Registro de uso interno.");});
 for(const n of previous.student_notes||[])if(!d.student_notes.some(x=>x.id===n.id))event(n.user_id,"Observación eliminada","Registro de uso interno.");
 // No registrar las reservas semanales creadas por el generador ni inventar fechas del pasado.
}
function yfAttrs(id){return 'data-id="'+H(id)+'"'}
function yfAvatar(p){
 const initials=(p.full_name||"Alumna").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
 return p.avatar&&/^data:image\/(png|jpeg|webp);base64,/.test(p.avatar)?'<img class="yf-avatar" src="'+H(p.avatar)+'" alt="Foto de '+H(p.full_name)+'">':'<div class="yf-avatar yf-avatar-initials" aria-hidden="true">'+H(initials)+'</div>';
}
function yfTabs(){return [["datos","Datos personales"],["turnos","Turnos"],["asistencias","Asistencias"],["pagos","Pagos"],["recuperaciones","Recuperaciones"],["observaciones","Observaciones privadas"],["historial","Historial"]]}
function yfOpen(id){
 if(role!=="admin"||!byId(data.profiles,id))throw Error("Ficha no disponible.");
 if(view!=="ficha-alumna")window.yfBackView=view==="deudas"?"deudas":"alumnas";
 window.yfStudentId=id;window.yfTab="datos";window.yfPeriod=ypPeriod();window.yfPayPeriod="all";window.yfStatus="all";view="ficha-alumna";renderApp();
}
function yfDataItem(label,value){return '<div class="yf-data-item"><span>'+H(label)+'</span><strong>'+H(value||"No registrado")+'</strong></div>'}
function yfBookings(uid){return data.bookings.filter(b=>b.user_id===uid&&sessionOf(b.session_id)).sort((a,b)=>sessionOf(b.session_id).starts_at.localeCompare(sessionOf(a.session_id).starts_at))}
function yfBookingState(b){
 const s=sessionOf(b.session_id);
 if(["attended","absent"].includes(b.status))return b.status;
 if(s?.status==="cancelled"||b.status==="cancelled")return "cancelled";
 return b.status==="booked"&&s&&ymFutureTime(s)?"upcoming":"unmarked";
}
function yfAttendanceBadge(b){
 const state=yfBookingState(b),label={attended:"Presente",absent:"Ausente",cancelled:"Cancelada",upcoming:"Próxima",unmarked:"Sin registrar"}[state];
 return pill(label,state==="attended"?"good":state==="absent"?"bad":state==="cancelled"?"":"warn");
}
function yfCanMark(b){const s=sessionOf(b.session_id);return !!(s&&s.status==="scheduled"&&!ymFutureTime(s)&&["booked","attended","absent"].includes(b.status))}
function yfCancelReason(b){
 const s=sessionOf(b.session_id);if(s?.closure_id)return data.closures.find(c=>c.id===s.closure_id)?.reason||"Cierre del estudio";
 if(s?.retired)return "Cambio de horario";
 return ({student:"Cancelada por alumna",admin:"Reprogramada",removed:"Turno retirado",schedule_change:"Cambio de horario"}[b.cancel_reason]||"");
}
function yfPeriods(items){return [...new Set([ypPeriod(),...items.filter(p=>ypValidPeriod(p||""))])].sort().reverse().map(p=>[p,ypPeriodLabel(p)])}
function yfAttendance(p){
 const all=yfBookings(p.id).filter(b=>yfBookingState(b)!=="upcoming"),period=window.yfPeriod||ypPeriod(),activeStatus=window.yfStatus||"all";
 const month=all.filter(b=>period==="all"||sessionOf(b.session_id).class_date.startsWith(period)),filtered=month.filter(b=>activeStatus==="all"||yfBookingState(b)===activeStatus);
 const metricCount=k=>month.filter(b=>yfBookingState(b)===k).length;
 const controls='<form data-form="yf-attendance-filter" class="ym-inline">'+select("Mes","period",[["all","Todos los meses"],...yfPeriods(all.map(b=>sessionOf(b.session_id).class_date.slice(0,7)))],period)+select("Estado","state",[["all","Todos"],["attended","Presentes"],["absent","Ausentes"],["cancelled","Canceladas"],["unmarked","Sin registrar"]],activeStatus)+'<button class="btn btn-outline" type="submit">Filtrar</button></form>';
 return '<div class="metrics ym-four">'+metric("Presentes",metricCount("attended"))+metric("Ausentes",metricCount("absent"))+metric("Canceladas",metricCount("cancelled"))+metric("Sin registrar",metricCount("unmarked"))+'</div>'+section("Registro de asistencias",controls+table(["Clase","Tipo","Estado","Acciones"],filtered.map(b=>{const s=sessionOf(b.session_id);return [H(when(s))+'<br><small>'+H(s.label||slotOf(s.slot_id)?.label||"Pilates")+'</small>',H(status(b.kind)),yfAttendanceBadge(b)+(yfCancelReason(b)?'<small class="yf-cell-note">'+H(yfCancelReason(b))+'</small>':""),yfCanMark(b)?btn("Presente","yf-attended",yfAttrs(b.id),b.status==="attended"?"dark":"outline")+btn("Ausente","yf-absent",yfAttrs(b.id),b.status==="absent"?"danger":"outline"):"—"]})));
}
function yfTurns(p){
 const active=data.enrollments.filter(e=>e.user_id===p.id&&e.active),bs=yfBookings(p.id).filter(b=>yfBookingState(b)==="upcoming").sort((a,b)=>sessionOf(a.session_id).starts_at.localeCompare(sessionOf(b.session_id).starts_at)),requests=data.requests.filter(r=>r.user_id===p.id),waiting=data.waitlist.filter(r=>r.user_id===p.id&&r.status==="waiting");
 return section("Turnos fijos semanales",rows(active,e=>row(slotLabel(slotOf(e.slot_id)),slotOf(e.slot_id)?.active?"Renovación mensual":"Horario suspendido",btn("Quitar","remove-enroll",yfAttrs(e.id),"outline")),"Sin turnos fijos."),p.active!==false?btn("Asignar turno","assign-form",yfAttrs(p.id),"dark"):"")+
 '<div class="yf-gap">'+section("Próximas clases",rows(bs.slice(0,20),b=>row(when(sessionOf(b.session_id)),status(b.kind),pill("Reservada","good")),"Sin clases próximas."),p.active!==false?btn("Reprogramar / recuperar","yp-manual-start",yfAttrs(p.id),"outline"):"")+'</div>'+
 '<div class="yf-gap">'+section("Solicitudes de turno",rows(requests,r=>row(slotLabel(slotOf(r.slot_id)),"Turno semanal",badgeStatus(r.status)+(r.status==="pending"?btn("Aprobar","approve",yfAttrs(r.id),"dark")+btn("Rechazar","reject",yfAttrs(r.id),"outline"):"")),"Sin solicitudes."))+section("Lista de espera",rows(waiting,r=>row(slotLabel(slotOf(r.slot_id)),"En espera",btn("Asignar","ym-wait-approve",yfAttrs(r.id),"dark")+btn("Quitar","ym-wait-remove",yfAttrs(r.id),"outline")),"Sin turnos en espera."))+'</div>';
}
function yfPayments(p){
 const all=data.payments.filter(x=>x.user_id===p.id).sort((a,b)=>b.period.localeCompare(a.period)||(b.submitted_at||"").localeCompare(a.submitted_at||"")),period=window.yfPayPeriod||"all",selected=period==="all"?all:all.filter(x=>x.period===period),d=ymDebt(p.id,period==="all"?ypPeriod():period);
 const controls='<form data-form="yf-pay-filter" class="ym-inline">'+select("Mes","period",[["all","Todos los meses"],...yfPeriods(all.map(p=>p.period))],period)+'<button type="submit" class="btn btn-outline">Filtrar</button></form>';
 const total=selected.filter(x=>x.status==="paid").reduce((n,p)=>n+Number(p.amount||0),0);
 return '<div class="metrics">'+metric("Estado del abono",d.label)+metric("Saldo estimado "+(period==="all"?"del mes":""),d.plan||d.state!=="none"?money(d.amount):"—")+metric(period==="all"?"Total registrado":"Pagado en el mes",money(total))+'</div>'+section("Historial de pagos",controls+table(["Período","Plan","Importe","Estado","Acciones"],selected.map(x=>[H(ypPeriodLabel(x.period)),H(byId(data.plans,x.plan_id)?.name||"Abono"),H(money(x.amount))+(x.surcharge_percent!==undefined?'<small class="yf-cell-note">'+H(x.surcharge_percent+"% recargo")+'</small>':""),badgeStatus(x.status)+(x.rejection_reason?'<small class="yf-cell-note">'+H(x.rejection_reason)+'</small>':""),(x.receipt_name?btn("Comprobante","yp-receipt",yfAttrs(x.id),"outline"):"")+(x.status==="pending"?btn("Aprobar","paid",yfAttrs(x.id),"dark")+btn("Rechazar","yp-payment-reject",yfAttrs(x.id),"outline"):"")||"—"])),btn("Registrar pago","yf-payment",yfAttrs(p.id),"dark"))+'<p class="subtle">El saldo es una estimación según el plan y los recargos del período seleccionado; no representa un cobro automático.</p>';
}
function yfCreditState(c){
 if(c.used_booking)return ["Utilizada","good"];
 if(data.recovery_requests.some(r=>r.credit_id===c.id&&r.status==="pending"))return ["Solicitada","warn"];
 return ypAvailableCredit(c)?["Disponible","good"]:["Vencida",""];
}
function yfRecoveries(p){
 const credits=data.credits.filter(c=>c.user_id===p.id),requests=data.recovery_requests.filter(r=>r.user_id===p.id).slice().reverse();
 return '<div class="metrics">'+metric("Disponibles",credits.filter(ypAvailableCredit).length)+metric("Pendientes",requests.filter(r=>r.status==="pending").length)+metric("Utilizadas",credits.filter(c=>c.used_booking).length)+'</div>'+section("Créditos de recuperación",rows(credits,c=>{const label=yfCreditState(c),original=sessionOf(byId(data.bookings,c.original_booking)?.session_id);return row("Clase original: "+when(original),"Vence "+yfStamp(c.expires_at),pill(label[0],label[1]))},"No tiene créditos de recuperación."),p.active!==false?btn("Asignar recuperación","yp-manual-start",yfAttrs(p.id),"dark"):"")+
 '<div class="yf-gap">'+section("Solicitudes y reprogramaciones",rows(requests,r=>row(when(sessionOf(r.session_id)),r.manual?"Reprogramación manual":"Solicitada por alumna",badgeStatus(r.status)+(r.status==="pending"?btn("Aprobar","yp-recovery-approve",yfAttrs(r.id),"dark")+btn("Rechazar","yp-recovery-reject",yfAttrs(r.id),"outline"):"")),"No hay solicitudes."))+'</div>';
}
function yfNotes(p){
 const notes=data.student_notes.filter(n=>n.user_id===p.id).slice().reverse();
 return section("Observaciones privadas",'<div class="notice"><strong>Solo para administración</strong><p>Estas anotaciones no aparecen en el portal de la alumna. En la demo se guardan localmente, sin protección de producción: usá únicamente datos ficticios.</p></div>'+ (notes.length?'<div class="yf-note-list">'+notes.map(n=>'<article class="yf-note"><div class="yf-note-head"><div><strong>'+H(n.author||"Administración")+'</strong><small>'+H(yfStamp(n.created_at))+(n.updated_at?" · Editada "+H(yfStamp(n.updated_at)):"")+'</small></div><div class="actions">'+btn("Editar","yf-note-edit",yfAttrs(n.id),"outline")+btn("Eliminar","yf-note-delete",yfAttrs(n.id),"outline")+'</div></div><p>'+H(n.text)+'</p></article>').join("")+'</div>':empty("Todavía no hay observaciones.")),btn("Nueva observación","yf-note-new",yfAttrs(p.id),"dark"));
}
function yfHistory(p){
 const events=data.student_activity.filter(x=>x.user_id===p.id).slice().reverse(),continuity=data.continuity.filter(r=>r.user_id===p.id);
 return section("Actividad de la alumna",'<p class="subtle">Los cambios se registran a partir de esta versión. Los registros anteriores conservan solo las fechas disponibles; no se reconstruyen acciones inexistentes.</p>'+(p.created_date?'<div class="yf-created">Fecha de alta: <strong>'+H(yfStamp(p.created_date))+'</strong></div>':'')+(events.length?'<div class="yf-timeline">'+events.map(e=>'<article><span class="yf-timeline-dot"></span><div><strong>'+H(e.title)+'</strong><p>'+H(e.detail)+'</p><small>'+H(yfStamp(e.created_at))+' · '+H(e.actor)+'</small></div></article>').join("")+'</div>':empty("Aún no hay actividad nueva registrada.")))+
 '<div class="yf-gap">'+section("Avisos de continuidad",rows(continuity,r=>row(ypPeriodLabel(r.period),ypContinuityDetail(r),pill(r.status==="reviewed"?"Revisado":"Pendiente",r.status==="reviewed"?"good":"warn")+(r.status==="pending"?btn("Marcar revisado","yp-continuity-review",yfAttrs(r.id),"outline"):"")),"Sin avisos de continuidad."))+'</div>';
}
function yfAdminView(){
 if(view!=="ficha-alumna")return null;
 if(role!=="admin")return "";
 const p=byId(data.profiles,window.yfStudentId);
 if(!p)return header("Ficha de alumna","La ficha no está disponible.",btn("Volver a alumnas","yf-back","","outline"));
 const tab=window.yfTab||"datos",d=ymDebt(p.id),turns=data.enrollments.filter(e=>e.user_id===p.id&&e.active).length;
 const heading='<div class="yf-back">'+btn(window.yfBackView==="deudas"?"← Control de abonos":"← Alumnas","yf-back","","outline")+'</div><section class="card yf-identity"><div class="yf-identity-main">'+yfAvatar(p)+'<div><div class="yf-name">'+H(p.full_name)+'</div><div class="yf-identity-meta">'+pill(p.active===false?"Inactiva":"Activa",p.active===false?"":"good")+ymDebtBadge(p.id)+'</div><p class="subtle">'+H(d.plan?.name||"Sin plan asignado")+" · "+turns+" "+(turns===1?"turno fijo":"turnos fijos")+'</p></div></div><div class="actions">'+btn("Editar datos","ym-student-form",yfAttrs(p.id),"outline")+btn("Ver portal de prueba","ym-preview",yfAttrs(p.id),"outline")+btn("Exportar ficha","yr-export-student",yfAttrs(p.id),"outline")+btn("WhatsApp","yx-message-student",yfAttrs(p.id),"outline")+'</div></section>';
 const tabs='<div class="tabs yf-tabs" aria-label="Secciones de la ficha">'+yfTabs().map(([id,label])=>'<button type="button" class="tab '+(id===tab?"active":"")+'" data-action="yf-tab" data-id="'+id+'" aria-pressed="'+(id===tab)+'">'+H(label)+'</button>').join("")+'</div>';
 const details=()=>section("Datos personales",'<div class="yf-data-grid">'+yfDataItem("Nombre y apellido",p.full_name)+yfDataItem("Nombre de usuario",p.username)+yfDataItem("Correo electrónico",p.email)+yfDataItem("Celular",p.phone)+yfDataItem("Fecha de alta",yfStamp(p.created_date))+yfDataItem("Plan asignado",d.plan?.name||"Sin plan")+'</div>')+
 '<div class="yf-gap">'+section("Estado de la cuenta",row(p.active===false?"Alumna inactiva":"Alumna activa",p.active===false?"Sin turnos fijos activos. Conservamos el historial.":"Gestioná la continuidad del abono y los turnos.",btn(p.active===false?"Reactivar alumna":"Dar de baja","ym-student-toggle",yfAttrs(p.id),"outline")))+'</div>';
 const body=({datos:details,turnos:()=>yfTurns(p),asistencias:()=>yfAttendance(p),pagos:()=>yfPayments(p),recuperaciones:()=>yfRecoveries(p),observaciones:()=>yfNotes(p),historial:()=>yfHistory(p)}[tab]||details)();
 return heading+tabs+body;
}
async function yfAction(a,el){
 const id=el?.dataset.id;
 if(a!=="ym-student-detail"&&!["yf-back","yf-tab","yf-attended","yf-absent","yf-payment","yf-note-new","yf-note-edit","yf-note-delete","yf-note-delete-confirm"].includes(a))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(a==="ym-student-detail"){yfOpen(id);return true}
 if(a==="yf-back"){view=window.yfBackView==="deudas"?"deudas":"alumnas";renderApp();return true}
 if(a==="yf-tab"){if(!yfTabs().some(([k])=>k===id))throw Error("Vista inválida.");window.yfTab=id;renderApp();return true}
 const p=byId(data.profiles,window.yfStudentId);
 if(view!=="ficha-alumna"||!p)throw Error("Ficha no disponible.");
 if(a==="yf-attended"||a==="yf-absent"){
  const b=byId(data.bookings,id);if(b?.user_id!==p.id||!yfCanMark(b))throw Error("La asistencia no se puede modificar.");
  b.status=a==="yf-attended"?"attended":"absent";ypSave("Asistencia guardada.");return true;
 }
 if(a==="yf-payment"){
  const plan=ymPlan(p.id),period=window.yfPayPeriod&&window.yfPayPeriod!=="all"?window.yfPayPeriod:ypPeriod(),q=plan?ypQuote(plan.price,period):null;
  formDialog("Registrar pago de "+p.full_name,"yp-admin-payment",hid("user",p.id)+select("Plan","plan",[["","Seleccioná un plan"],...data.plans.map(x=>[x.id,x.name])],plan?.id||"")+field("Mes","period","month",period,"required")+'<div class="price-quote" id="yp-admin-quote">'+(q?ypQuoteHtml(q):'<p>Seleccioná un plan para calcular el importe.</p>')+'</div>'+field("Importe (ARS)","amount","number",q?.amount||0,"required min=0.01 step=0.01")+select("Estado","status",[["paid","Pagado"],["pending","Pendiente"]],"paid"),"Registrar pago");return true;
 }
 if(a==="yf-note-new"){if(id!==p.id)throw Error("Ficha incorrecta.");formDialog("Nueva observación","yf-note",hid("student",p.id)+hid("id","")+ymText("Observación","text","",1200)+'<p class="subtle">Solo contenido de prueba. No escribas información privada real.</p>');return true}
 const note=byId(data.student_notes,id);if(!note||note.user_id!==p.id)throw Error("Observación no disponible.");
 if(a==="yf-note-edit"){formDialog("Editar observación","yf-note",hid("student",p.id)+hid("id",note.id)+ymText("Observación","text",note.text,1200));return true}
 if(a==="yf-note-delete"){dlg("Eliminar observación",'<p>Se eliminará esta observación de prueba. El historial conservará el registro de la eliminación, sin su contenido.</p>'+btn("Eliminar","yf-note-delete-confirm",yfAttrs(id),"danger"));return true}
 if(a==="yf-note-delete-confirm"){data.student_notes=data.student_notes.filter(n=>n.id!==note.id);ypSave("Observación eliminada.");return true}
 return false;
}
async function yfForm(f,v,n){
 if(!n.startsWith("yf-"))return false;
 if(role!=="admin"||view!=="ficha-alumna"||!byId(data.profiles,window.yfStudentId))throw Error("Solo administración.");
 if(n==="yf-attendance-filter"){if(v.period!=="all"&&!ypValidPeriod(v.period)||!["all","attended","absent","cancelled","unmarked"].includes(v.state))throw Error("Filtro inválido.");window.yfPeriod=v.period;window.yfStatus=v.state;renderApp();return true}
 if(n==="yf-pay-filter"){if(v.period!=="all"&&!ypValidPeriod(v.period))throw Error("Mes inválido.");window.yfPayPeriod=v.period;renderApp();return true}
 if(n==="yf-note"){
  if(v.student!==window.yfStudentId||!v.text.trim()||v.text.trim().length>1200)throw Error("Escribí una observación de hasta 1200 caracteres.");
  const note=byId(data.student_notes,v.id);
  if(v.id&&(!note||note.user_id!==v.student))throw Error("Observación inválida.");
  if(note){note.text=v.text.trim();note.updated_at=new Date().toISOString()}
  else data.student_notes.push({id:uuid(),user_id:v.student,text:v.text.trim(),author:data.admin_profile?.full_name||"Administración",created_at:new Date().toISOString()});
  ypSave("Observación guardada.");return true;
 }
 return false;
}

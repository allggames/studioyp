/* Studio YP: herramientas de gestión de la demostración local. */
function ymInit(d){
 yfInit(d);yoInit(d);
 d.closures??=[];d.waitlist??=[];d.notifications??=[];
 d.site??={};Object.assign(d.site,{description:d.site.description??"Un espacio pensado para que cada clase sea un momento para vos. Explorá el movimiento a tu ritmo, con atención y acompañamiento.",hero_image:d.site.hero_image||"",video:d.site.video||"",alias:d.site.alias||"",holder:d.site.holder||"",cbu:d.site.cbu||"",instagram:d.site.instagram||"",announcement:d.site.announcement||""});
 d.settings.recovery_mode??="week";d.settings.recovery_days??=7;
 d.profiles.forEach(p=>{p.active??=true;p.plan_id??="";});
 return d;
}
function ymNotify(d,uid,title,message,key=""){
 if(key&&d.notifications.some(n=>n.user_id===uid&&n.key===key))return;
 d.notifications.push({id:uuid(),user_id:uid,title,message,key,created_at:new Date().toISOString(),read:false});
}
function ymActive(d,uid){return d.profiles.some(p=>p.id===uid&&p.active!==false)}
function ymCloseAt(d,date){return d.closures.find(c=>c.start<=date&&date<=c.end)}
function ymFutureTime(s){return s&&new Date(s.starts_at)>new Date()}
function ymSyncClosures(d){
 for(const s of d.sessions){if(!ymFutureTime(s)||s.retired)continue;const c=ymCloseAt(d,s.class_date);
  if(c){if(s.status==="scheduled"){s.status="cancelled";s.closure_id=c.id;for(const b of d.bookings.filter(b=>b.session_id===s.id&&b.status==="booked"))ymNotify(d,b.user_id,"Clase cancelada",when(s)+" · "+c.reason+". Tu turno fijo se mantiene.","close:"+c.id+":"+s.id+":"+b.user_id)}}
  else if(s.closure_id){s.status="scheduled";delete s.closure_id;for(const b of d.bookings.filter(b=>b.session_id===s.id&&b.status==="booked"))ymNotify(d,b.user_id,"Clase habilitada nuevamente",when(s)+". Se mantiene tu reserva.");}
 }
}
function ymGenerate(d){
 ymInit(d);
 // Conserva los turnos de cada mes; no crea cobros ni marca pagos.
 for(let n=0;n<56;n++){
  const date=plusDays(localDate(),n);
  for(const sl of d.slots.filter(x=>x.active&&x.weekday===weekday(date))){
   let s=d.sessions.find(x=>x.slot_id===sl.id&&x.class_date===date&&!x.retired);
   if(!s){s={id:uuid(),slot_id:sl.id,class_date:date,starts_at:date+"T"+time(sl.start_time)+":00-03:00",capacity:sl.capacity,label:sl.label,duration:sl.duration,status:"scheduled"};d.sessions.push(s)}
   if(!future(s))continue;
   for(const e of d.enrollments.filter(x=>x.active&&x.slot_id===sl.id&&ymActive(d,x.user_id))){
    if(d.bookings.some(b=>b.user_id===e.user_id&&b.session_id===s.id&&b.cancel_reason!=="removed"))continue;
    if(d.bookings.filter(b=>b.session_id===s.id&&booked(b)).length>=s.capacity)continue;
    d.bookings.push({id:uuid(),user_id:e.user_id,session_id:s.id,kind:"fixed",status:"booked"});
   }
  }
 }
 ymSyncClosures(d);
 // Tras quitar un bloqueo, completar reservas de alumnas inscriptas durante el cierre.
 for(const s of d.sessions.filter(future)){const sl=d.slots.find(x=>x.id===s.slot_id&&x.active);if(!sl||ymCloseAt(d,s.class_date))continue;
  for(const e of d.enrollments.filter(e=>e.active&&e.slot_id===sl.id&&ymActive(d,e.user_id))){
   if(d.bookings.some(b=>b.user_id===e.user_id&&b.session_id===s.id&&b.cancel_reason!=="removed")||d.bookings.filter(b=>b.session_id===s.id&&booked(b)).length>=s.capacity)continue;
   d.bookings.push({id:uuid(),user_id:e.user_id,session_id:s.id,kind:"fixed",status:"booked"});
  }
 }
}
function ymPlan(uid,period=ypPeriod()){
 const p=byId(data.profiles,uid),since=p?.created_date?.slice(0,7);
 if(!p||p.active===false||(since&&since>period))return null;
 const paid=data.payments.filter(x=>x.user_id===uid&&x.period<=period&&x.status!=="rejected").sort((a,b)=>b.period.localeCompare(a.period))[0];
 const count=data.enrollments.filter(e=>e.user_id===uid&&e.active).length;
 return byId(data.plans,p.plan_id)||byId(data.plans,paid?.plan_id)||data.plans.find(p=>p.active&&p.weekly_classes===count)||null;
}
function ymDebt(uid,period=ypPeriod()){
 const plan=ymPlan(uid,period),payments=data.payments.filter(p=>p.user_id===uid&&p.period===period),paid=payments.find(p=>p.status==="paid"),pending=payments.find(p=>p.status==="pending");
 if(paid)return {state:"paid",label:"Al día",amount:0,plan};
 if(pending)return {state:"review",label:"En revisión",amount:pending.amount,plan};
 if(!plan)return {state:"none",label:"Sin abono asignado",amount:0,plan:null};
 const overdue=period<ypPeriod()||(period===ypPeriod()&&Number(localDate().slice(8))>data.settings.due_day);
 return {state:overdue?"overdue":"pending",label:overdue?"Vencido":"Pendiente",amount:ypQuote(plan.price,period).amount,plan};
}
function ymDebtBadge(uid,period=ypPeriod()){const d=ymDebt(uid,period);return pill(d.label,d.state==="paid"?"good":d.state==="overdue"?"bad":d.state==="none"?"":"warn")}
function ymReminders(){
 const uid=user.id,day=Number(localDate().slice(8)),d=ymDebt(uid);if(!["pending","overdue"].includes(d.state))return;
 const phase=day<=5?"normal":day<=10?"recargo":"vencido";
 ymNotify(data,uid,"Recordatorio de abono",phase==="normal"?"Recordá abonar hasta el día 5 para evitar recargos.":phase==="recargo"?"Tu abono tiene un recargo del 10%.":"Tu abono está vencido. Registrá el pago para habilitar nuevas reservas.","reminder:"+ypPeriod()+":"+phase);
}
function ymInbox(){
 if(role==="student")ymReminders();const ns=data.notifications.filter(n=>n.user_id===user.id).slice().reverse();
 return header("Notificaciones","Avisos del estudio y novedades de tu cuenta.",btn("Marcar todo como leído","ym-read-all","","outline"))+(role==="student"&&data.site.announcement?section("Aviso del estudio",'<p class="announcement">'+H(data.site.announcement)+'</p>')+"<br>":"")+section("Tus avisos",rows(ns,n=>row(n.title,n.message+" · "+fmtDate(n.created_at),n.read?pill("Leído"):btn("Marcar leído","ym-read",'data-id="'+H(n.id)+'"',"outline")),"Todavía no hay avisos."));
}
function ymOverview(){
 const today=localDate(),period=ypPeriod(),active=data.profiles.filter(p=>p.active!==false),debt=active.filter(p=>["pending","overdue","review"].includes(ymDebt(p.id).state)).length,income=data.payments.filter(p=>p.status==="paid"&&p.period===period).reduce((n,p)=>n+Number(p.amount),0);
 const ss=data.sessions.filter(s=>s.status==="scheduled"&&s.class_date.slice(0,7)===period),capacity=ss.reduce((n,s)=>n+s.capacity,0),reserved=ss.reduce((n,s)=>n+data.bookings.filter(b=>b.session_id===s.id&&booked(b)).length,0),occ=capacity?Math.round(reserved/capacity*100)+"%":"—";
 const pending=data.requests.filter(r=>r.status==="pending"),rec=data.recovery_requests.filter(r=>r.status==="pending"),waiting=data.waitlist.filter(r=>r.status==="waiting");
 return header("Resumen del estudio",ypPeriodLabel(period)+" · Datos de demostración",btn("Nueva alumna","ym-student-form","","dark"))+'<div class="metrics ym-four">'+metric("Alumnas activas",active.length)+metric("Abonos aprobados del mes",money(income))+metric("Ocupación de reservas",occ)+metric("Abonos por regularizar",debt)+'</div><div class="ym-quick">'+btn("Control de pagos","navigate",'data-view="deudas"',"outline")+btn("Gestionar horarios","navigate",'data-view="horarios"',"outline")+btn("Disponibilidad","navigate",'data-view="disponibilidad"',"outline")+btn("Bloquear fechas","ym-closure-form","","outline")+btn("Cierre mensual","navigate",'data-view="cierres"',"outline")+btn("Personalizadas","navigate",'data-view="personalizadas"',"outline")+'</div><div class="split">'+section("Clases de hoy",rows(ss.filter(s=>s.class_date===today),s=>row(when(s),slotOf(s.slot_id)?.label,btn("Ver clase","attendance",'data-id="'+H(s.id)+'"',"outline")),"No hay clases programadas hoy."))+section("Por revisar",row("Turnos solicitados",pending.length+" pendientes",btn("Ver","navigate",'data-view="solicitudes"',"outline"))+row("Recuperaciones",rec.length+" pendientes",btn("Ver","navigate",'data-view="recuperaciones"',"outline"))+row("Lista de espera",waiting.length+" solicitudes",btn("Ver","navigate",'data-view="espera"',"outline"))+row("Comprobantes",data.payments.filter(p=>p.status==="pending").length+" por revisar",btn("Ver","navigate",'data-view="pagos"',"outline")))+'</div>';
}
function ymAdminView(){
 if(view==="resumen")return ymOverview();
 if(view==="notificaciones")return ymInbox();
 if(view==="horarios")return header("Horarios semanales","Editá los días, horas, duración y cupos sin cambiar el historial.",btn("Nuevo horario","slot-form","","dark")+btn("Disponibilidad","navigate",'data-view="disponibilidad"',"outline")+btn("Bloquear fechas","ym-closure-form","","outline"))+section("Todos los horarios",table(["Día y hora","Clase","Cupos","Duración","Acciones"],[...data.slots].sort((a,b)=>a.weekday-b.weekday||a.start_time.localeCompare(b.start_time)).map(s=>[H(DAYS[s.weekday]+" · "+time(s.start_time)),H(s.label)+" "+(!s.active?pill("Inactivo"):""),(s.capacity-fixedRemaining(s))+" / "+s.capacity,H(s.duration)+" min",btn("Alumnas","yp-slot-students",'data-id="'+H(s.id)+'"',"outline")+btn("Editar","ym-slot-edit",'data-id="'+H(s.id)+'"',"outline") ])))+"<br>"+ymClosures();
 if(view==="feriados")return header("Feriados y vacaciones","Bloqueá fechas completas temporalmente. Los turnos semanales se conservan.",btn("Bloquear fechas","ym-closure-form","","dark"))+ymClosures();
 if(view==="alumnas"){const search=window.ymStudentSearch||"",profiles=data.profiles.filter(p=>[p.full_name,p.phone,p.username,p.email].some(x=>String(x||"").toLocaleLowerCase().includes(search.toLocaleLowerCase())));return header("Alumnas","Registrá alumnas y administrá sus turnos fijos.",btn("Nueva alumna","ym-student-form","","dark"))+section("Registro de alumnas",'<form data-form="ym-search" class="ym-inline">'+field("Buscar alumna","q","search",search,"placeholder='Nombre, usuario o celular'")+'<button class="btn btn-outline" type="submit">Buscar</button></form>'+table(["Nombre","Celular","Turnos fijos","Abono","Acciones"],profiles.map(p=>[H(p.full_name)+(p.active===false?" "+pill("Inactiva"):""),H(p.phone||"—"),String(data.enrollments.filter(e=>e.user_id===p.id&&e.active).length),ymDebtBadge(p.id),btn("Ver ficha","ym-student-detail",'data-id="'+H(p.id)+'"',"outline")+btn("Editar","ym-student-form",'data-id="'+H(p.id)+'"',"outline")])));}
 if(view==="deudas"){const period=window.ymDebtPeriod||ypPeriod(),filter=window.ymDebtFilter||"all",all=data.profiles.filter(p=>p.active!==false).map(p=>({p,d:ymDebt(p.id,period)}));return header("Control de abonos","Consultá el estado de cada alumna por mes.",btn("Registrar pago","payment-form","","dark"))+'<div class="metrics ym-four">'+metric("Al día",all.filter(x=>x.d.state==="paid").length)+metric("En revisión",all.filter(x=>x.d.state==="review").length)+metric("Pendientes",all.filter(x=>x.d.state==="pending").length)+metric("Vencidos",all.filter(x=>x.d.state==="overdue").length)+'</div>'+section("Estado de abonos",'<form data-form="ym-debt" class="ym-inline">'+field("Mes","period","month",period,"required")+select("Estado","filter",[["all","Todos"],["paid","Al día"],["review","En revisión"],["pending","Pendiente"],["overdue","Vencido"],["none","Sin abono"]],filter)+'<button type="submit" class="btn btn-outline">Filtrar</button></form>'+table(["Alumna","Plan","Estado","Saldo estimado","Acción"],all.filter(x=>filter==="all"||x.d.state===filter).map(({p,d})=>[H(p.full_name),H(d.plan?.name||"—"),ymDebtBadge(p.id,period),d.state==="none"?"—":money(d.amount),btn("Ver ficha","ym-student-detail",'data-id="'+H(p.id)+'"',"outline")+(["pending","overdue","review"].includes(d.state)?btn("WhatsApp","yx-message-student",'data-id="'+H(p.id)+'" data-period="'+H(period)+'"',"outline"):"")]))+'<p class="subtle">Los turnos se conservan automáticamente cada mes. Los comprobantes siguen requiriendo aprobación; los saldos estimados no son cobros automáticos.</p>');}
 if(view==="espera"){const waiting=data.waitlist.filter(r=>r.status==="waiting");return header("Lista de espera","Asigná turnos cuando se libere un cupo.",btn("Agregar alumna","ym-wait-form","","dark"))+section("En espera",rows(waiting,r=>row(who(r.user_id),slotLabel(slotOf(r.slot_id))+" · "+(fixedRemaining(slotOf(r.slot_id))||0)+" cupos fijos libres",btn("Asignar","ym-wait-approve",'data-id="'+H(r.id)+'"',"dark")+btn("Quitar","ym-wait-remove",'data-id="'+H(r.id)+'"',"outline")),"No hay alumnas en espera."))+"<br>"+section("Historial",rows(data.waitlist.filter(r=>r.status!=="waiting"),r=>row(who(r.user_id),slotLabel(slotOf(r.slot_id)),pill(r.status==="assigned"?"Asignado":"Retirado",r.status==="assigned"?"good":""))));}
 if(view==="personalizacion")return ymSiteForm();
 return null;
}
function ymClosures(){return section("Fechas bloqueadas",rows([...data.closures].sort((a,b)=>a.start.localeCompare(b.start)),c=>row(c.reason,fmtDate(c.start)+" – "+fmtDate(c.end),btn("Quitar bloqueo","ym-closure-remove",'data-id="'+H(c.id)+'"',"outline")),"No hay fechas bloqueadas."));}
function ymStudentView(){
 if(view==="notificaciones")return ymInbox();
 if(view==="turnos"&&ymActive(data,user.id)&&!ypBlocked(user.id)){
  const req=mine(data.requests),enroll=mine(data.enrollments).filter(e=>e.active),w=mine(data.waitlist);
  return header("Turnos fijos","Elegí un horario semanal. Renovamos tus reservas automáticamente cada mes.")+section("Horarios semanales",rows(data.slots.filter(s=>s.active),s=>{const exists=enroll.some(e=>e.slot_id===s.id),pending=req.some(r=>r.slot_id===s.id&&r.status==="pending"),waiting=w.find(r=>r.slot_id===s.id&&r.status==="waiting"),n=fixedRemaining(s);return row(slotLabel(s),n+" cupos disponibles",exists?pill("Tu turno","good"):pending?pill("Solicitado","warn"):waiting?pill("En espera","warn")+btn("Salir","ym-wait-remove",'data-id="'+H(waiting.id)+'"',"outline"):n?btn("Solicitar","request",'data-id="'+H(s.id)+'"',"dark"):btn("Lista de espera","ym-wait-join",'data-id="'+H(s.id)+'"',"outline"))}))+ "<br>"+section("Mis solicitudes",rows(req,r=>row(slotLabel(slotOf(r.slot_id)),"Turno fijo",badgeStatus(r.status))))+"<br>"+section("Lista de espera",rows(w,r=>row(slotLabel(slotOf(r.slot_id)),"Turno semanal",pill(r.status==="assigned"?"Asignado":r.status==="waiting"?"En espera":"Retirado",r.status==="assigned"?"good":"warn"))));
 }
 return null;
}
function ymText(label,name,value,limit=600){return '<div class="field"><label for="f-'+name+'">'+H(label)+'</label><textarea id="f-'+name+'" name="'+name+'" maxlength="'+limit+'" rows="4">'+H(value||"")+'</textarea></div>'}
function ymSiteForm(){const s=data.site;return header("Personalización","Editá la presentación, los contactos y los avisos del estudio.")+section("Página pública",'<form data-form="ym-site">'+ymText("Descripción del estudio","description",s.description,1200)+'<div class="field"><label for="ym-photo">Fotografía de portada (JPG, PNG o WebP, hasta 600 KB)</label><input id="ym-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"></div>'+((s.hero_image)?'<img class="ym-photo" src="'+H(s.hero_image)+'" alt="Portada actual">':"")+'<label class="ym-check"><input type="checkbox" name="reset_photo"> Restablecer fotografía original</label>'+field("Video del estudio (URL HTTPS de archivo MP4/WebM)","video","url",s.video?.startsWith("https://")?s.video:"","maxlength=1000")+'<div class="field"><label for="ym-video-file">O subí un video de prueba (MP4/WebM, hasta 1 MB)</label><input id="ym-video-file" name="video_file" type="file" accept="video/mp4,video/webm"></div><label class="ym-check"><input type="checkbox" name="reset_video"> Quitar video actual</label><p class="subtle">El video se muestra con controles. Para la demo usá archivos pequeños o un enlace propio o autorizado.</p><h3>Contacto y transferencias</h3>'+field("WhatsApp (país y área)","whatsapp","tel",data.settings.whatsapp||"","maxlength=22")+field("Instagram (nombre de usuario)","instagram","text",s.instagram,"maxlength=35")+field("Alias de transferencia","alias","text",s.alias,"maxlength=100")+field("Titular","holder","text",s.holder,"maxlength=100")+field("CBU/CVU","cbu","text",s.cbu,"maxlength=22 inputmode=numeric")+'<h3>Aviso para alumnas</h3>'+ymText("Aviso general","announcement",s.announcement,1200)+'<p class="subtle">Solo datos y archivos ficticios. La personalización se guarda en este navegador.</p><button class="btn btn-dark" type="submit">Guardar personalización</button></form>');}
function ymPublic(d){
 ymInit(d);const s=d.site;
 $("#studio-description").textContent=s.description;
 const photo=$("#studio-photo");photo.src=s.hero_image||"assets/studio.webp";$("#studio-caption").hidden=!!s.hero_image;
 const v=$("#studio-video");if(s.video){v.hidden=false;v.src=s.video}else{v.hidden=true;v.removeAttribute("src")}
 const links=[];if(/^\d{8,15}$/.test(d.settings.whatsapp))links.push('<a class="btn btn-outline" target="_blank" rel="noopener noreferrer" href="https://wa.me/'+d.settings.whatsapp+'">WhatsApp</a>');if(/^[a-zA-Z0-9._]+$/.test(s.instagram))links.push('<a class="btn btn-outline" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/'+H(s.instagram)+'/">Instagram</a>');
 $("#studio-contact").innerHTML=links.join("");$("#studio-contact").hidden=!links.length;$("#public-block-day").textContent=d.settings.due_day;$("#public-recovery-policy").textContent="Para recuperar, cancelá con al menos "+d.settings.cancel_hours+" horas de anticipación. "+(d.settings.recovery_mode==="days"?"Recuperación hasta "+d.settings.recovery_days+" días después de la clase original.":"Recuperación en la misma semana de la clase original.")+" Confirmación manual.";
}
function ymTransfer(){const s=data.site;return s.alias||s.cbu||s.holder?'<div class="notice"><strong>Datos de transferencia</strong>'+[["Alias",s.alias],["Titular",s.holder],["CBU/CVU",s.cbu]].filter(x=>x[1]).map(([k,v])=>'<div>'+k+': '+H(v)+'</div>').join("")+'</div>':'<p class="subtle">Consultá los datos de transferencia con Yuliana.</p>';}
function ymFormSlot(s){return formDialog("Editar horario","ym-slot-edit",hid("id",s.id)+select("Día","weekday",DAYS.slice(1).map((d,i)=>[i+1,d]),s.weekday)+field("Hora de inicio","start","time",time(s.start_time),"required")+field("Duración (minutos)","duration","number",s.duration,"required min=15 max=120")+field("Cupos","capacity","number",s.capacity,"required min=1 max=100")+field("Nombre de clase","label","text",s.label,"required maxlength=100")+select("Estado","active",[["true","Activo"],["false","Inactivo"]],String(s.active))+'<p class="subtle">Los cambios impactan en clases futuras. Al desactivar o cambiar el día se cancelan las sesiones anteriores futuras, pero se conserva el turno fijo.</p>');}
function ymEditSlot(v){
 const s=slotOf(v.id),day=+v.weekday,capacity=+v.capacity,duration=+v.duration,start=v.start,active=v.active==="true";
 if(!s||!Number.isInteger(day)||day<1||day>7||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!Number.isInteger(capacity)||capacity<1||capacity>100||!Number.isInteger(duration)||duration<15||duration>120||!v.label.trim())throw Error("Completá los datos del horario.");
 if(data.slots.some(x=>x.id!==s.id&&x.active&&active&&x.weekday===day&&time(x.start_time)===start))throw Error("Ya existe ese horario.");
 if(active)yoAssertSlot(day,start,duration);
 const es=data.enrollments.filter(e=>e.slot_id===s.id&&e.active);
 const futureSessions=data.sessions.filter(x=>x.slot_id===s.id&&ymFutureTime(x)&&!x.retired);
 if(capacity<es.length||futureSessions.some(x=>data.bookings.filter(b=>b.session_id===x.id&&booked(b)).length>capacity))throw Error("El cupo no puede ser menor que las reservas ya asignadas.");
 for(const x of data.sessions.filter(x=>x.slot_id===s.id)){x.label??=s.label;x.duration??=s.duration;}
 const changedDay=s.weekday!==day;const changedTime=time(s.start_time)!==start;
 if(changedDay||!active||changedTime)for(const e of es)ymNotify(data,e.user_id,"Cambio de horario fijo",s.label+": "+(active?DAYS[day]+" "+start:"horario suspendido")+". Revisá tu cronograma.");
 for(const x of futureSessions){
  if(changedDay||!active||(changedTime&&new Date(x.class_date+"T"+start+":00-03:00")<=new Date())){x.status="cancelled";x.retired=true;for(const b of data.bookings.filter(b=>b.session_id===x.id&&b.status==="booked")){if(b.kind==="makeup"){const c=data.credits.find(c=>c.used_booking===b.id);if(c)c.used_booking=null;b.status="cancelled";b.cancel_reason="schedule_change";}ymNotify(data,b.user_id,"Clase modificada",when(x)+" · Consultá tu cronograma.");}}
  else{x.capacity=capacity;x.label=v.label.trim();x.duration=duration;x.starts_at=x.class_date+"T"+start+":00-03:00"}
 }
 Object.assign(s,{weekday:day,capacity,duration,start_time:start,label:v.label.trim(),active});generateDemo(data);
}
function ymWait(uid,slot){const s=slotOf(slot);if(!s?.active||!ymActive(data,uid))throw Error("Alumna u horario no disponible.");if(data.waitlist.some(r=>r.user_id===uid&&r.slot_id===slot&&r.status==="waiting")||data.enrollments.some(e=>e.user_id===uid&&e.slot_id===slot&&e.active)||data.requests.some(r=>r.user_id===uid&&r.slot_id===slot&&r.status==="pending"))throw Error("Ya hay un turno o solicitud.");data.waitlist.push({id:uuid(),user_id:uid,slot_id:slot,status:"waiting",created_at:new Date().toISOString()});ymNotify(data,"demo-admin","Lista de espera",who(uid)+" solicitó "+slotLabel(s)+".");}
async function ymAction(a,el){
 const id=el?.dataset.id;
 if(a==="ym-read"||a==="ym-read-all"){data.notifications.filter(n=>n.user_id===user.id&&(a==="ym-read-all"||n.id===id)).forEach(n=>n.read=true);ypSave("Avisos actualizados.");return true}
 if(a==="ym-wait-join"){if(role!=="student")return true;ypStudentGate();if(fixedRemaining(slotOf(id))>0)throw Error("Ese horario tiene cupos. Solicitá el turno.");ymWait(user.id,id);ypSave("Te anotaste en la lista de espera.");return true}
 if(a==="ym-wait-remove"){const r=byId(data.waitlist,id);if(!r||r.status!=="waiting"||(role!=="admin"&&r.user_id!==user.id))return true;r.status="removed";ypSave("Solicitud retirada.");return true}
 if(!["ym-slot-edit","ym-closure-form","ym-closure-remove","ym-closure-confirm","ym-student-form","ym-student-detail","ym-student-toggle","ym-student-toggle-confirm","ym-preview","ym-wait-form","ym-wait-approve","yp-payment-reject","paid","approve","reject"].includes(a))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(a==="ym-slot-edit"){ymFormSlot(slotOf(id));return true}
 if(a==="ym-closure-form"){formDialog("Bloquear fechas","ym-closure",field("Desde","start","date",localDate(),"required min="+localDate())+field("Hasta (inclusive)","end","date",localDate(),"required min="+localDate())+field("Motivo","reason","text","","required maxlength=120")+'<p class="subtle">Se cancelan clases futuras dentro de las fechas. No se eliminan turnos fijos ni se generan créditos automáticamente.</p>',"Bloquear");return true}
 if(a==="ym-closure-remove"){dlg("Quitar bloqueo",'<p>Se volverán a habilitar las clases futuras de estas fechas si no hay otro bloqueo.</p>'+btn("Confirmar","ym-closure-confirm",'data-id="'+H(id)+'"',"dark"));return true}
 if(a==="ym-closure-confirm"){data.closures=data.closures.filter(c=>c.id!==id);generateDemo(data);ypSave("Bloqueo retirado.");return true}
 if(a==="ym-student-form"){const p=byId(data.profiles,id)||{};formDialog(id?"Editar alumna":"Nueva alumna","ym-student",hid("id",id||"")+field("Nombre y apellido","name","text",p.full_name||"","required minlength=2 maxlength=120")+field("Celular","phone","tel",p.phone||"","maxlength=50")+field("Usuario","username","text",p.username||"","maxlength=40")+field("Correo","email","email",p.email||"","maxlength=150")+select("Plan mensual","plan",[["","Asignar más adelante"],...data.plans.map(p=>[p.id,p.name])],p.plan_id||"").replace(" required","")+'<div class="field"><label for="ym-student-avatar">Foto de perfil (máx. 350 KB)</label><input id="ym-student-avatar" name="avatar" type="file" accept="image/png,image/jpeg,image/webp"></div>'+(p.avatar?'<label class="ym-check"><input type="checkbox" name="clear_avatar"> Quitar foto actual</label>':"")+'<p class="subtle">Registro local de prueba; no crea credenciales reales.</p>');return true}
 if(a==="ym-student-detail"){yfOpen(id);return true}
 if(a==="ym-student-toggle"){const p=byId(data.profiles,id);if(!p)return true;dlg(p.active===false?"Reactivar alumna":"Dar de baja alumna",'<p>'+H(p.active===false?"La alumna volverá a estar activa. Los turnos se asignan nuevamente desde su ficha.":"Se liberarán sus turnos fijos y reservas futuras. El historial de clases y pagos se conserva.")+'</p>'+btn("Confirmar","ym-student-toggle-confirm",'data-id="'+H(id)+'"',"dark"));return true}
 if(a==="ym-student-toggle-confirm"){const p=byId(data.profiles,id);if(!p)return true;if(p.active!==false&&data.personal_classes.some(c=>c.students.includes(p.id)&&yoPersonalFuture(c)))throw Error("Tiene una clase personalizada futura. Cancelala o reprogramala antes de darla de baja.");p.active=p.active===false;if(!p.active){data.enrollments.filter(e=>e.user_id===id).forEach(e=>e.active=false);data.bookings.filter(b=>b.user_id===id&&b.status==="booked"&&ymFutureTime(sessionOf(b.session_id))).forEach(b=>{b.status="cancelled";b.cancel_reason="removed"});data.requests.filter(r=>r.user_id===id&&r.status==="pending").forEach(r=>r.status="rejected");data.recovery_requests.filter(r=>r.user_id===id&&r.status==="pending").forEach(r=>r.status="rejected");data.waitlist.filter(r=>r.user_id===id&&r.status==="waiting").forEach(r=>r.status="removed");ymNotify(data,id,"Baja del estudio","Se liberaron tus turnos futuros. Contactá al estudio para volver.");}ypSave(p.active?"Alumna reactivada.":"Baja registrada.");return true}
 if(a==="ym-preview"){startDemo("student",id);return true}
 if(a==="ym-wait-form"){formDialog("Agregar a lista de espera","ym-wait",select("Alumna","uid",data.profiles.filter(p=>p.active!==false).map(p=>[p.id,p.full_name]))+select("Horario","slot",data.slots.filter(s=>s.active).map(s=>[s.id,slotLabel(s)])),"Agregar");return true}
 if(a==="ym-wait-approve"){const r=byId(data.waitlist,id);if(!r||r.status!=="waiting")throw Error("Solicitud no disponible.");if(ypBlocked(r.user_id))throw Error("El abono de la alumna está vencido.");demoAssign(r.user_id,r.slot_id);r.status="assigned";ymNotify(data,r.user_id,"Turno confirmado","Se liberó un cupo: "+slotLabel(slotOf(r.slot_id))+".");ypSave("Turno asignado.");return true}
 if(a==="yp-payment-reject"){const p=byId(data.payments,id);if(p?.status!=="pending")throw Error("Comprobante ya revisado.");formDialog("Rechazar comprobante","ym-reject",hid("id",id)+ymText("Motivo del rechazo (obligatorio)","reason","",400),"Rechazar comprobante");return true}
 if(a==="paid"){const p=byId(data.payments,id);if(!p||p.status!=="pending")throw Error("Comprobante ya revisado.");p.status="paid";p.paid_at=new Date().toISOString();ymNotify(data,p.user_id,"Comprobante aprobado","Tu abono de "+ypPeriodLabel(p.period)+" está aprobado.");ypSave("Pago aprobado.");return true}
 if(a==="approve"||a==="reject"){const r=byId(data.requests,id);if(!r||r.status!=="pending")throw Error("Solicitud ya revisada.");if(a==="approve"){if(ypBlocked(r.user_id))throw Error("La alumna tiene el abono vencido.");demoAssign(r.user_id,r.slot_id)}r.status=a==="approve"?"approved":"rejected";ymNotify(data,r.user_id,a==="approve"?"Turno confirmado":"Solicitud de turno rechazada",slotLabel(slotOf(r.slot_id)));ypSave("Solicitud revisada.");return true}
 return false;
}
async function ymForm(f,v,n){
 if(!n.startsWith("ym-"))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(n==="ym-search"){window.ymStudentSearch=v.q;renderApp();return true}
 if(n==="ym-debt"){if(!ypValidPeriod(v.period))throw Error("Mes inválido.");window.ymDebtPeriod=v.period;window.ymDebtFilter=v.filter;renderApp();return true}
 if(n==="ym-slot-edit"){ymEditSlot(v);ypSave("Horario actualizado.");return true}
 if(n==="ym-closure"){if(!/^\d{4}-\d{2}-\d{2}$/.test(v.start)||!/^\d{4}-\d{2}-\d{2}$/.test(v.end)||v.start<localDate()||v.end<v.start||!v.reason.trim())throw Error("Revisá las fechas y el motivo.");if(data.closures.some(c=>v.start<=c.end&&v.end>=c.start))throw Error("Ya existe un bloqueo que coincide con estas fechas.");if(data.personal_classes.some(c=>yoPersonalFuture(c)&&c.date>=v.start&&c.date<=v.end))throw Error("Hay personalizadas programadas en esas fechas. Cancelalas o reprogramalas antes.");data.closures.push({id:uuid(),start:v.start,end:v.end,reason:v.reason.trim()});generateDemo(data);ypSave("Fechas bloqueadas; turnos fijos conservados.");return true}
 if(n==="ym-student"){const p=byId(data.profiles,v.id),username=v.username.trim();if(v.name.trim().length<2||username&&data.profiles.some(x=>x.id!==v.id&&x.username?.toLowerCase()===username.toLowerCase())||v.plan&&!byId(data.plans,v.plan))throw Error("Revisá nombre, usuario y plan.");const avatar=await ypReadFile(v.avatar,350*1024,["image/png","image/jpeg","image/webp"]);const fields={full_name:v.name.trim(),phone:v.phone.trim(),username,email:v.email.trim(),plan_id:v.plan};if(p)Object.assign(p,fields,...(v.clear_avatar?[{avatar:""}]:avatar?[{avatar}]:[]));else data.profiles.push({id:uuid(),...fields,active:true,avatar:avatar||"",created_date:localDate()});ypSave("Alumna guardada.");return true}
 if(n==="ym-wait"){ymWait(v.uid,v.slot);ypSave("Solicitud registrada en la lista de espera.");return true}
 if(n==="ym-reject"){const p=byId(data.payments,v.id);if(!p||p.status!=="pending"||!v.reason.trim())throw Error("Indicá el motivo del rechazo.");p.status="rejected";p.rejection_reason=v.reason.trim();ymNotify(data,p.user_id,"Comprobante rechazado",ypPeriodLabel(p.period)+": "+p.rejection_reason+". Podés volver a enviarlo.");ypSave("Comprobante rechazado con motivo.");return true}
 if(n==="ym-site"){const phone=v.whatsapp.replace(/\D/g,""),ig=v.instagram.trim().replace(/^@/,""),video=v.video.trim(),cbu=v.cbu.trim();if(phone&&!/^\d{8,15}$/.test(phone)||ig&&!/^[a-zA-Z0-9._]{1,30}$/.test(ig)||cbu&&!/^\d{22}$/.test(cbu)||video&&!/^https:\/\/[^\s]+\.(mp4|webm)(\?[^\s]*)?$/i.test(video))throw Error("Revisá WhatsApp, Instagram, CBU/CVU o el enlace HTTPS del video.");
  const photo=await ypReadFile(v.photo,600*1024,["image/jpeg","image/png","image/webp"]),videoFile=await ypReadFile(v.video_file,1024*1024,["video/mp4","video/webm"]),old=data.site.announcement;
  Object.assign(data.site,{description:v.description.trim(),video:v.reset_video?"":videoFile||video||(data.site.video.startsWith("data:video/")?data.site.video:""),instagram:ig,alias:v.alias.trim(),holder:v.holder.trim(),cbu,announcement:v.announcement.trim(),hero_image:v.reset_photo?"":photo||data.site.hero_image});data.settings.whatsapp=phone;
  if(data.site.announcement&&data.site.announcement!==old)for(const p of data.profiles.filter(p=>p.active!==false))ymNotify(data,p.id,"Aviso general del estudio",data.site.announcement);
  ypSave("Personalización guardada.");return true}
 return false;
}

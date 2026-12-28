/* Studio YP — disponibilidad, WhatsApp manual y navegación de la demo. */
function yxFixed(s){const used=data.enrollments.filter(e=>e.slot_id===s.id&&e.active&&ymActive(data,e.user_id)).length;return {used,capacity:Number(s.capacity)||0,free:Math.max(0,(Number(s.capacity)||0)-used)}}
function yxSession(s){const capacity=Number(s.capacity)||0,used=data.bookings.filter(b=>b.session_id===s.id&&booked(b)).length;return {capacity,used,free:Math.max(0,capacity-used)}}
function yxMeter(count){const ratio=count.capacity?Math.min(100,Math.round(100*count.used/count.capacity)):0;return '<div class="yx-meter" role="progressbar" aria-label="Ocupación" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+ratio+'"><span style="width:'+ratio+'%"></span></div>'}
function yxOccupancy(count,closed=false){return closed?pill("No disponible","bad"):count.free?pill(count.free+" "+(count.free===1?"cupo libre":"cupos libres"),"good"):pill("Completo","bad")}
function yxWeekCard(s){
 const count=yxFixed(s),disabled=!s.active;
 return '<article class="yx-slot-card'+(disabled?' yx-disabled':'')+'"><div class="yx-slot-top"><strong>'+H(time(s.start_time))+'</strong>'+yxOccupancy(count,disabled)+'</div><p>'+H(s.label)+" · "+H(s.duration)+" min</p>"+yxMeter(count)+'<small>'+count.used+' de '+count.capacity+' lugares fijos asignados</small><div class="actions">'+btn("Ver alumnas","yp-slot-students",yfAttrs(s.id),"outline")+btn("Editar","ym-slot-edit",yfAttrs(s.id),"outline")+'</div></article>';
}
function yxAvailability(){
 const mode=window.yxAvailMode||"fixed",filter=window.yxAvailFilter||"all",day=window.yxAvailDay||"all",date=window.yxAvailDate||localDate();
 const filters=[["all","Todos"],["free","Con cupo"],["full","Completos"],["closed","No disponibles"]];
 const match=(count,closed)=>filter==="all"||(filter==="closed"?closed:!closed&&(filter==="free"?count.free>0:count.free===0));
 const tabs='<div class="tabs yx-tabs">'+[["fixed","Turnos semanales"],["date","Por fecha"]].map(([k,label])=>'<button class="tab '+(mode===k?"active":"")+'" data-action="yx-availability-tab" data-id="'+k+'" aria-pressed="'+(mode===k)+'">'+H(label)+'</button>').join("")+'</div>';
 const controls='<form data-form="yx-availability-filter" class="ym-inline">'+select("Mostrar","filter",filters,filter)+(mode==="fixed"?select("Día","day",[["all","Todos los días"],...DAYS.slice(1).map((d,i)=>[String(i+1),d])],day):field("Fecha","date","date",date,'required'))+'<button class="btn btn-outline" type="submit">Filtrar</button></form>';
 if(mode==="fixed"){
  const slots=data.slots.filter(s=>day==="all"||s.weekday===Number(day)).sort((a,b)=>a.weekday-b.weekday||a.start_time.localeCompare(b.start_time)),active=slots.filter(s=>s.active),counts=active.map(yxFixed);
  return header("Disponibilidad","Consultá los cupos de los turnos fijos o de una fecha concreta.",btn("Gestionar horarios","navigate",'data-view="horarios"',"outline"))+tabs+
  '<div class="metrics ym-four">'+metric("Turnos activos",active.length)+metric("Lugares fijos libres",counts.reduce((n,c)=>n+c.free,0))+metric("Turnos completos",counts.filter(c=>!c.free).length)+metric("Lugares asignados",counts.reduce((n,c)=>n+c.used,0))+'</div>'+section("Disponibilidad semanal",controls+'<p class="subtle">Muestra lugares de inscripción semanal, no ausencias o recuperaciones de una fecha puntual. El estudio confirma cada solicitud.</p>'+
  (slots.some(s=>match(yxFixed(s),!s.active))?'<div class="yx-week">'+DAYS.slice(1).map((label,i)=>{const group=slots.filter(s=>s.weekday===i+1&&match(yxFixed(s),!s.active));return group.length?'<section class="yx-day"><h4>'+H(label)+'</h4><div class="yx-day-grid">'+group.map(yxWeekCard).join("")+'</div></section>':""}).join("")+'</div>':empty("No hay turnos que coincidan.")));
 }
 const all=sortedSessions().filter(s=>s.class_date===date),open=all.filter(s=>future(s)),counts=open.map(yxSession),selected=all.filter(s=>match(yxSession(s),!future(s))),personals=data.personal_classes.filter(c=>c.date===date);
 return header("Disponibilidad","Los cupos por fecha incluyen reservas fijas y recuperaciones confirmadas.",btn("Agenda","navigate",'data-view="agenda"',"outline"))+tabs+
 '<div class="metrics">'+metric("Clases futuras",open.length)+metric("Cupos por clase libres",counts.reduce((n,c)=>n+c.free,0))+metric("Clases completas",counts.filter(c=>!c.free).length)+'</div>'+
 section("Clases de "+fmtDate(date),controls+
 (ymCloseAt(data,date)?'<div class="notice">El estudio está cerrado en esta fecha.</div>':"")+
 (date>plusDays(localDate(),55)?'<div class="notice">La demo genera clases grupales hasta 8 semanas. Consultá los turnos semanales para fechas posteriores.</div>':"")+
 (selected.length?'<div class="yx-session-grid">'+selected.map(s=>{const c=yxSession(s),closed=!future(s);return '<article class="yx-slot-card"><div class="yx-slot-top"><strong>'+H(when(s))+'</strong>'+(s.status==="cancelled"?pill("Cancelada","bad"):closed?pill("Horario pasado"):yxOccupancy(c))+'</div><p>'+H(s.label||slotOf(s.slot_id)?.label||"Pilates")+'</p>'+yxMeter(c)+'<small>'+c.used+' de '+c.capacity+' reservas no canceladas</small><div class="actions">'+(s.status!=="cancelled"?btn("Ver reservas","attendance",yfAttrs(s.id),"outline"):"")+'</div></article>'}).join("")+'</div>':empty("No hay clases grupales para esos filtros.")))+
 '<div class="yf-gap">'+section("Personalizadas de la fecha",rows(personals,c=>row(yoPersonalWhen(c),yoPersonalNames(c),yoPersonalBadge(c)+btn("Ver clase","yo-personal-detail",yfAttrs(c.id),"outline")),"No hay clases personalizadas."))+'</div>';
}
const YX_TEMPLATES=[["payment","Recordatorio de abono"],["paid","Comprobante aprobado"],["rejected","Comprobante a corregir"],["recovery","Consulta de recuperación"],["recovery-approved","Recuperación confirmada"],["schedule","Cambio o cancelación de clase"],["continuity","Consulta de continuidad"],["custom","Mensaje libre"]];
function yxWhatsAppTemplate(uid,type,period=ypPeriod()){
 const p=byId(data.profiles,uid),name=p?.full_name?.trim().split(/\s+/)[0]||"",hi=name?"Hola, "+name+"!":"Hola!",label=ypPeriodLabel(period),d=p?ymDebt(uid,period):null;
 switch(type){
 case "payment":return hi+" Te escribo desde Studio YP por tu abono de "+label+"."+((d?.state==="pending"||d?.state==="overdue"||d?.state==="review")&&period===ypPeriod()?" El saldo estimado registrado es de "+money(d.amount)+".":"")+" Si ya abonaste, mandame el comprobante así puedo revisarlo. Gracias!";
 case "paid":return hi+" Te confirmo que tu comprobante del abono de "+label+" está aprobado. Gracias!";
 case "rejected":return hi+" Necesito que revisemos el comprobante de tu abono de "+label+". ¿Me lo reenviás o me escribís para coordinar? Gracias!";
 case "recovery":return hi+" Te escribo para coordinar la recuperación de tu clase de Pilates. ¿Me confirmás qué horario te queda bien?";
 case "recovery-approved":return hi+" Tu recuperación de Pilates está confirmada. Te paso el día y horario: ";
 case "schedule":return hi+" Te aviso que hay un cambio en el horario de tu clase de Pilates. Te paso los detalles: ";
 case "continuity":return hi+" ¿Me confirmás si vas a continuar con tus clases el próximo mes? Así podemos organizar tu turno fijo. Gracias!";
 default:return hi+" ";
 }
}
function yxIntlPhone(raw){const text=String(raw||"").trim();if(!text||!/^[+\d\s().-]+$/.test(text))return "";const digits=text.replace(/\D/g,"");return /^[1-9]\d{7,14}$/.test(digits)?digits:""}
function yxPhoneGuess(raw){
 const s=String(raw||"").trim(),n=yxIntlPhone(s);if(!n)return "";
 // Do not infer an Argentine dialing prefix from local digits.
 return s.startsWith("+")||n.startsWith("549")||n.length>=12?n:"";
}
function yxComposer(){
 const st=window.yxMessage||{uid:data.profiles.find(p=>p.active!==false)?.id||"",type:"payment",period:ypPeriod(),text:null,phone:null},p=byId(data.profiles,st.uid),text=st.text??yxWhatsAppTemplate(st.uid,st.type,st.period),phone=st.phone??yxPhoneGuess(p?.phone);
 return header("Mensajes de WhatsApp","Prepará un mensaje y revisalo antes de abrir WhatsApp.")+
 '<div class="notice">No se envía nada automáticamente. En modo demostración usá solo un número de prueba autorizado. Los mensajes no se registran como enviados.</div>'+
 section("Preparar mensaje",'<form data-form="yx-message-template" class="ym-inline">'+select("Alumna","uid",[["","Sin alumna"],...data.profiles.map(p=>[p.id,p.full_name])],st.uid).replace(" required","")+select("Tipo de mensaje","type",YX_TEMPLATES,st.type)+select("Mes de referencia","period",yoMonths().map(m=>[m,ypPeriodLabel(m)]),st.period)+'<button class="btn btn-outline" type="submit">Generar texto</button></form>'+
 '<div class="field"><label for="yx-message-phone">Número de WhatsApp con código de país</label><input id="yx-message-phone" type="tel" inputmode="tel" autocomplete="off" value="'+H(phone)+'" placeholder="Ej. +54 9 ..." maxlength="25"><small class="subtle">'+(p?.phone?"En la ficha: "+H(p.phone)+". Verificá el formato internacional.":"No hay número internacional confirmado en la ficha.")+'</small></div>'+
 '<div class="field"><label for="yx-message-body">Mensaje (editable)</label><textarea id="yx-message-body" rows="6" maxlength="1200">'+H(text)+'</textarea></div>'+
 '<div class="actions">'+btn("Copiar texto","yx-copy","","outline")+btn("Abrir WhatsApp","yx-open","","dark")+'</div><p class="subtle yx-message-foot">El texto se abre como borrador en WhatsApp; vos decidís si lo enviás.</p>');
}
function yxReadMessage(){
 const text=$("#yx-message-body")?.value?.trim()||"",phone=$("#yx-message-phone")?.value||"";
 if(!text||text.length>1200)throw Error("Escribí un mensaje de hasta 1200 caracteres.");
 window.yxMessage={...window.yxMessage,text,phone};return {text,phone};
}
function yxStartMessage(uid,type="payment",period=ypPeriod()){
 if(!byId(data.profiles,uid))throw Error("Alumna no disponible.");
 if(!YX_TEMPLATES.some(([k])=>k===type))type="payment";
 view="mensajes";window.yxMessage={uid,type,period,text:null,phone:null};renderApp();
}
function yxAdminView(){if(role!=="admin")return null;if(view==="disponibilidad")return yxAvailability();if(view==="mensajes"){window.yxMessage??={uid:data.profiles.find(p=>p.active!==false)?.id||"",type:"payment",period:ypPeriod(),text:null,phone:null};return yxComposer()}return null}
async function yxAction(a,el){
 if(!a.startsWith("yx-"))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(a==="yx-availability-tab"){
  if(!["fixed","date"].includes(el.dataset.id))throw Error("Vista inválida.");
  window.yxAvailMode=el.dataset.id;window.yxAvailFilter="all";renderApp();return true;
 }
 if(a==="yx-message-student"){yxStartMessage(el.dataset.id,el.dataset.type,el.dataset.period||ypPeriod());return true}
 if(a==="yx-copy"||a==="yx-open"){
  if(view!=="mensajes")throw Error("Mensaje no disponible.");const m=yxReadMessage();
  if(a==="yx-copy"){
   try{await navigator.clipboard.writeText(m.text);toast("Texto copiado.");}catch{const input=$("#yx-message-body");input.focus();input.select();toast("Texto seleccionado. Mantenelo presionado para copiar.")}
   return true;
  }
  const phone=yxIntlPhone(m.phone);if(!phone||(!String(m.phone).trim().startsWith("+")&&!phone.startsWith("549")&&phone.length<12))throw Error("Ingresá el número internacional completo con código de país, por ejemplo +54 9…");
  const url="https://wa.me/"+phone+"?text="+encodeURIComponent(m.text);
  dlg("Revisar borrador",'<p>Se abrirá WhatsApp con este número y texto de prueba. No se enviará automáticamente.</p><p><strong>+'+H(phone)+'</strong></p><p class="yx-preview-message">'+H(m.text)+'</p><a href="'+H(url)+'" target="_blank" rel="noopener noreferrer" class="btn btn-dark">Continuar a WhatsApp</a>');
  return true;
 }
 return false;
}
async function yxForm(f,v,n){
 if(!n.startsWith("yx-"))return false;
 if(role!=="admin")throw Error("Solo administración.");
 if(n==="yx-availability-filter"){
  if(!["all","free","full","closed"].includes(v.filter))throw Error("Filtro inválido.");
  if((window.yxAvailMode||"fixed")==="fixed"){if(!["all","1","2","3","4","5","6","7"].includes(v.day))throw Error("Día inválido.");window.yxAvailDay=v.day;}
  else{if(!yoValidDate(v.date))throw Error("Fecha inválida.");window.yxAvailDate=v.date;}
  window.yxAvailFilter=v.filter;renderApp();return true;
 }
 if(n==="yx-message-template"){
  if(v.uid&&!byId(data.profiles,v.uid)||!YX_TEMPLATES.some(([k])=>k===v.type)||!ypValidPeriod(v.period))throw Error("Revisá alumna, tipo y mes.");
  window.yxMessage={uid:v.uid,type:v.type,period:v.period,text:null,phone:null};renderApp();return true;
 }
 return false;
}
function yxNavButton(v,t,small=false){
 const selected=view===v||view==="ficha-alumna"&&v==="alumnas",unread=demo&&v==="notificaciones"?data.notifications.filter(n=>n.user_id===user.id&&!n.read).length:0;
 return '<button type="button" class="'+(small?"yx-quick-btn":"side-btn")+(selected?" selected":"")+'" '+(selected?'aria-current="page" ':'')+'data-action="navigate" data-view="'+H(v)+'">'+H(t)+(unread?' <span class="ym-unread">'+unread+'</span>':'')+'</button>';
}
function yxNav(nav){
 const groups=role==="admin"?[["Estudio",["resumen","agenda","disponibilidad","horarios","alumnas","personalizadas"]],["Reservas",["solicitudes","recuperaciones","espera","feriados","continuidad"]],["Administración",["pagos","deudas","reportes","cierres","actividad"]],["Configuración",["notificaciones","mensajes","personalizacion","planes","ajustes","perfil"]]]:[["Mi cuenta",["inicio","agenda","turnos","recuperar","pagos","notificaciones","perfil"]]];
 const by=new Map(nav),links=groups.map(([label,ids])=>{const entries=ids.filter(v=>by.has(v));return entries.length?'<div class="yx-nav-group"><div class="side-label">'+H(label)+'</div>'+entries.map(v=>yxNavButton(v,by.get(v))).join("")+'</div>':""}).join("");
 const tail='<div class="yx-nav-group yx-nav-tail"><button class="side-btn" data-action="home">Ver página</button><button class="side-btn" data-action="yx-install">Instalar app</button><button class="side-btn" data-action="logout">Salir</button></div>';
 const quickKeys=role==="admin"?[["resumen","Inicio"],["agenda","Agenda"],["alumnas","Alumnas"],["pagos","Pagos"]]:[["inicio","Inicio"],["agenda","Agenda"],["turnos","Turnos"],["pagos","Pagos"]];
 const current=view==="ficha-alumna"?"Ficha de alumna":by.get(view)||"Mi espacio";
 return '<aside class="sidebar yx-desktop-nav" aria-label="Navegación del portal">'+links+tail+'</aside><nav class="yx-mobile-nav" aria-label="Navegación móvil"><div class="yx-mobile-current"><span>'+H(role==="admin"?"Administración":"Mi cuenta")+'</span><strong>'+H(current)+'</strong></div><div class="yx-quick-nav">'+quickKeys.map(([v,t])=>yxNavButton(v,t,true)).join("")+'<details class="yx-more"><summary>Más <span aria-hidden="true">⌄</span></summary><div class="yx-more-panel">'+links+tail+'</div></details></div></nav>';
}

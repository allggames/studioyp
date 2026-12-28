"use strict";
const $=s=>document.querySelector(s), H=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DAYS=["","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const cfg=window.YP_CONFIG||{}, db=cfg.url&&cfg.publishableKey&&window.supabase?window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{storageKey:"yp-studio-session-v1"}}):null;
const TZ="America/Argentina/Buenos_Aires";
const localDate=()=>{const parts=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=k=>parts.find(p=>p.type===k).value;return v("year")+"-"+v("month")+"-"+v("day")};
const plusDays=(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const weekday=d=>new Date(d+"T12:00:00Z").getUTCDay()||7;
const fmtDate=d=>new Intl.DateTimeFormat("es-AR",{weekday:"short",day:"numeric",month:"short",timeZone:TZ}).format(new Date(d.length===10?d+"T12:00:00-03:00":d));
const time=t=>String(t||"").slice(0,5), money=v=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(v);
const when=s=>s?fmtDate(s.class_date)+" · "+time(s.starts_at?new Intl.DateTimeFormat("es-AR",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:TZ}).format(new Date(s.starts_at)):""):"Clase";
const uuid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
const DEMO_USER="demo-alumna", STORAGE="yp-studio-demo-v6";
let demo=false, role="", user=null, view="inicio", data={}, publicData={slots:[],plans:[]}, busy=false, toastTimer;
const empty=t=>'<div class="empty">'+H(t)+'</div>';
const btn=(label,action,attrs="",kind="soft")=>'<button class="btn btn-'+kind+'" data-action="'+action+'" '+attrs+'>'+H(label)+'</button>';
const pill=(t,k="")=>'<span class="pill '+k+'">'+H(t)+'</span>';
const field=(label,name,type="text",val="",extra="")=>'<div class="field"><label for="f-'+name+'">'+H(label)+'</label><input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+H(val)+'" '+extra+'></div>';
const select=(label,name,options,chosen="")=>'<div class="field"><label for="f-'+name+'">'+H(label)+'</label><select name="'+name+'" id="f-'+name+'" required>'+options.map(([v,t])=>'<option value="'+H(v)+'" '+(String(v)===String(chosen)?"selected":"")+'>'+H(t)+'</option>').join("")+'</select></div>';
const status=(s)=>({booked:"Reservada",cancelled:"Cancelada",attended:"Presente",absent:"Ausente",pending:"Pendiente",approved:"Aprobada",rejected:"Rechazada",paid:"Pagado",scheduled:"Programada",fixed:"Turno fijo",makeup:"Recuperación"}[s]||s);
const byId=(a,id)=>a.find(x=>x.id===id);
const slotOf=id=>byId(data.slots||[],id);
const sessionOf=id=>byId(data.sessions||[],id);
const who=id=>byId(data.profiles||[],id)?.full_name||"Alumna";
const slotLabel=s=>s?DAYS[s.weekday]+" · "+time(s.start_time)+" · "+s.label:"Horario";
const nameFirst=()=>((byId(data.profiles||[],user?.id)?.full_name||"").split(" ")[0]||"");
const booked=b=>b.status!=="cancelled";
const future=s=>s&&new Date(s.starts_at)>new Date()&&s.status==="scheduled";
const sortedSessions=()=>[...data.sessions].sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
const mine=(a)=>a.filter(x=>x.user_id===user?.id);
const creditActive=c=>!c.used_booking&&new Date(c.expires_at)>new Date();
const toast=(t,error=false)=>{const e=$("#toast");e.textContent=t;e.className="show"+(error?" error-toast":"");clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.className="",3500)};
function dlg(title,html){$("#dialogTitle").textContent=title;$("#dialogBody").innerHTML=html;if(!$("#dialog").open)$("#dialog").showModal()}
function closeDlg(){if($("#dialog").open)$("#dialog").close()}
function demoSeed(){
 const slots=[ [1,"09:00"],[1,"18:00"],[2,"10:00"],[2,"19:00"],[3,"09:00"],[3,"18:00"],[4,"10:00"],[4,"19:00"],[5,"09:00"],[5,"17:00"],[6,"10:00"] ].map((v,i)=>({id:"s"+i,weekday:v[0],start_time:v[1],duration:50,capacity:5,label:"Pilates Reformer",active:true}));
 const profiles=[{id:DEMO_USER,full_name:"Sofía Ejemplo",phone:""},{id:"demo-2",full_name:"Martina Ejemplo",phone:""},{id:"demo-3",full_name:"Valentina Ejemplo",phone:""}];
 const enrollments=[{id:"e1",user_id:DEMO_USER,slot_id:"s1",active:true},{id:"e2",user_id:DEMO_USER,slot_id:"s5",active:true},{id:"e3",user_id:"demo-2",slot_id:"s1",active:true},{id:"e4",user_id:"demo-3",slot_id:"s3",active:true}];
 const plans=[[1,"1 vez por semana",45000],[2,"2 veces por semana",60000],[3,"3 veces por semana",68000],[4,"4 veces por semana",74000],[7,"Todos los días",80000]].map(([weekly_classes,name,price],i)=>({id:"p"+(i+1),name,weekly_classes,price,description:"Abono por mes calendario.",active:true}));
 let d={slots,profiles,enrollments,plans,sessions:[],bookings:[],requests:[{id:"r1",user_id:"demo-2",slot_id:"s6",status:"pending"}],credits:[],payments:[{id:"pay1",user_id:DEMO_USER,plan_id:"p2",period:localDate().slice(0,7),amount:60000,status:"paid"},{id:"pay2",user_id:"demo-2",plan_id:"p1",period:localDate().slice(0,7),amount:45000,status:"pending"},{id:"pay3",user_id:"demo-3",plan_id:"p1",period:localDate().slice(0,7),amount:45000,status:"paid"}],settings:{cancel_hours:6,credit_days:30}};
 ypSeed(d);
 generateDemo(d);
 return d;
}
function generateDemo(d){ymGenerate(d)}
function saveDemo(record=true){yfInit(data);yoInit(data);if(record){let previous=null;try{previous=JSON.parse(localStorage.getItem(STORAGE))}catch{}yfAudit(data,previous);yoAudit(data,previous)}localStorage.setItem(STORAGE,JSON.stringify(data))}
function loadDemo(){try{data=JSON.parse(localStorage.getItem(STORAGE))||demoSeed()}catch{data=demoSeed()}generateDemo(data);saveDemo(false)}
async function query(p){const r=await p;if(r.error)throw Error(r.error.message);return r.data}
async function rpc(name,params={}){return await query(db.rpc("yp_"+name,params))}
async function reload(){
 if(demo){saveDemo();return}
 if(!db||!user)return;
 await rpc("refresh_agenda");
 const table=n=>query(db.from("yp_"+n).select("*"));
 const [profiles,slots,sessions,enrollments,requests,bookings,credits,payments,plans,settings,available,slotAvailable]=await Promise.all([
 table("profiles"),table("slots"),query(db.from("yp_sessions").select("*").gte("class_date",plusDays(localDate(),-31))),table("enrollments"),table("requests"),table("bookings"),table("credits"),table("payments"),table("plans"),query(db.from("yp_settings").select("*").single()),rpc("session_availability"),rpc("slot_availability")]);
 data={profiles,slots,sessions,enrollments,requests,bookings,credits,payments,plans,settings,available,slotAvailable};
}
const remaining=s=>demo?Math.max(0,s.capacity-data.bookings.filter(b=>b.session_id===s.id&&booked(b)).length):(data.available.find(x=>x.session_id===s.id)?.remaining||0);
const fixedRemaining=s=>demo?Math.max(0,s.capacity-data.enrollments.filter(e=>e.slot_id===s.id&&e.active).length):(data.slotAvailable.find(x=>x.slot_id===s.id)?.remaining||0);
async function showPublic(){
 $("#portal").hidden=true;$("#public").hidden=false;$("#preview-tools").hidden=!!db;
 try{if(db){publicData.slots=await query(db.from("yp_slots").select("*").eq("active",true));publicData.plans=await query(db.from("yp_plans").select("*").eq("active",true));}else{let sample;try{sample=JSON.parse(localStorage.getItem(STORAGE))}catch{}sample=sample||demoSeed();ymPublic(sample);publicData={slots:sample.slots.filter(s=>s.active),plans:sample.plans.filter(p=>p.active)}}}catch(e){publicData={slots:[],plans:[]};toast("No pudimos cargar los horarios: "+e.message,true)}
 $("#scheduleNote").textContent=db?"Solicitá un turno fijo semanal desde tu espacio. La disponibilidad se confirma con el estudio.":"Horarios de ejemplo. Todavía no son horarios oficiales del estudio.";
 $("#publicSchedule").innerHTML=publicData.slots.length?DAYS.slice(1,publicData.slots.some(s=>s.weekday===7)?8:7).map((day,i)=>'<div class="schedule-day"><strong>'+day+'</strong>'+publicData.slots.filter(s=>s.weekday===i+1).sort((a,b)=>a.start_time.localeCompare(b.start_time)).map(s=>'<div class="slot"><span>'+time(s.start_time)+'</span><span>'+s.duration+' min</span></div>').join("")+'</div>').join(""):empty("Los horarios se publicarán próximamente.");
 $("#publicPlans").innerHTML=publicData.plans.length?publicData.plans.map(p=>'<article class="card"><h3>'+H(p.name)+'</h3><div class="price">'+money(p.price)+'</div><p class="subtle">Por mes</p>'+btn("Consultar disponibilidad","portal","","outline")+'</article>').join(""):empty("Los planes estarán disponibles pronto.");
}
function showAuth(mode="login"){
 $("#public").hidden=true;$("#portal").hidden=false;
 const signup=mode==="signup",reset=mode==="reset",recover=mode==="recover";
 const demoHtml='<div class="notice">Vista de prueba: datos ficticios guardados solo en este dispositivo.</div><div class="form-grid">'+btn("Ver como alumna","demo-student","","outline")+btn("Ver como administración","demo-admin","","outline")+"</div>";
 $("#portal").innerHTML='<div class="auth-layout"><div class="card auth-card"><img src="assets/logo.webp" alt="Yuliana Protto"><h2>'+(recover?"Nueva contraseña":reset?"Recuperar contraseña":signup?"Creá tu cuenta":"Tu espacio")+'</h2><p class="subtle">'+(db?"Accedé a tus clases y reservas.":"El sistema real se habilitará al conectar Supabase.")+'</p>'+
 (db?'<form id="auth-form" data-mode="'+mode+'">'+(signup?field("Nombre y apellido","name","text","","required minlength=2 maxlength=120"):"")+(recover?"":field("Correo electrónico","email","email","","required autocomplete=email"))+(reset?"":field("Contraseña","password","password","","required minlength=8 autocomplete=\""+(signup||recover?"new-password":"current-password")+"\""))+'<button class="btn btn-dark full" type="submit">'+(recover?"Guardar contraseña":reset?"Enviar instrucciones":signup?"Crear cuenta":"Ingresar")+'</button><div id="authError" class="error"></div></form><p class="subtle" style="margin-top:18px">'+(signup||reset||recover?'<button class="link-button" data-action="login">Volver a ingresar</button>':'¿Primera vez? <button class="link-button" data-action="signup">Creá tu cuenta</button> · <button class="link-button" data-action="reset">Olvidé mi contraseña</button>')+'</p>':demoHtml)+
 (db?'':'')+'<p class="subtle"><button class="link-button" data-action="home">Volver al inicio</button></p></div></div>';
 scrollTo({top:0,behavior:"instant"});
}
async function enterPortal(){
 if(demo&&user){renderApp();return}
 if(!db){showAuth();return}
 const session=await query(db.auth.getSession());if(session.session?.user){await startUser(session.session.user);return}showAuth();
}
async function startUser(u){
 demo=false;user=u;
 const admins=await query(db.from("yp_admins").select("user_id").eq("user_id",u.id).maybeSingle());role=admins?"admin":"student";
 let p=await query(db.from("yp_profiles").select("*").eq("id",u.id).maybeSingle());
 if(!p){const name=String(u.user_metadata?.full_name||u.email?.split("@")[0]||"Alumna").slice(0,120).padEnd(2," ");await query(db.from("yp_profiles").insert({id:u.id,full_name:name}));}
 view=role==="admin"?"resumen":"inicio";await reload();renderApp();
}
function startDemo(r,uid=DEMO_USER){if(db)return;demo=true;role=r;loadDemo();user={id:r==="admin"?"demo-admin":(byId(data.profiles,uid)?uid:DEMO_USER)};if(r==="student"){ymReminders();saveDemo()}view=r==="admin"?"resumen":"inicio";renderApp()}
const studentNav=[["inicio","Mi espacio"],["agenda","Mi cronograma"],["recuperar","Recuperaciones"],["turnos","Turnos fijos"],["pagos","Mis pagos"],...(db?[]:[["notificaciones","Notificaciones"]]),["perfil","Mi perfil"]];
const adminNav=[["resumen","Resumen"],["agenda","Agenda"],["alumnas","Alumnas"],["solicitudes","Solicitudes"],["recuperaciones","Recuperaciones"],["horarios","Horarios"],["pagos","Pagos"],...(db?[]:[["deudas","Control de abonos"],["reportes","Reportes"],["cierres","Cierre mensual"],["actividad","Actividad"],["personalizadas","Personalizadas"],["feriados","Feriados y vacaciones"],["espera","Lista de espera"],["continuidad","Continuidad"],["notificaciones","Notificaciones"],["personalizacion","Personalización"]]),["planes","Planes"],["ajustes","Ajustes"],["perfil","Mi perfil"]];
const header=(t,s,actions="")=>'<div class="app-head"><div><h2>'+H(t)+'</h2><p>'+H(s)+'</p></div><div class="actions">'+actions+'</div></div>';
const metric=(label,value)=>'<div class="metric"><span>'+H(label)+'</span><strong>'+H(value)+'</strong></div>';
const section=(title,content,action="")=>'<section class="card"><div class="section-head"><h3>'+H(title)+'</h3>'+action+'</div>'+content+'</section>';
const rows=(a,fn,msg="No hay registros.")=>a.length?'<div class="list">'+a.map(fn).join("")+'</div>':empty(msg);
const table=(head,lines)=>lines.length?'<div class="table-wrap"><table class="table"><thead><tr>'+head.map(x=>'<th>'+H(x)+'</th>').join("")+'</tr></thead><tbody>'+lines.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':empty("No hay registros.");
const row=(top,sub,action="")=>'<div class="list-row"><div><strong>'+H(top)+'</strong><small>'+H(sub)+'</small></div><div class="actions">'+action+'</div></div>';
const badgeStatus=s=>pill(status(s),["paid","attended","approved","booked"].includes(s)?"good":s==="pending"?"warn":s==="cancelled"||s==="absent"||s==="rejected"?"bad":"");
function bookingRow(b){let s=sessionOf(b.session_id),sl=s?slotOf(s.slot_id):null;return row(s?when(s):"Clase anterior",(s?.label||sl?.label||"Pilates")+" · "+status(b.kind),badgeStatus(s?.status==="cancelled"?"cancelled":b.status)+(b.status==="booked"&&future(s)?btn("Cancelar","cancel",'data-id="'+H(b.id)+'"',"outline"):""))}
function renderStudent(){
 if(demo){const management=ymStudentView();if(management!==null)return management;const extended=ypStudentView();if(extended!==null)return extended;}
 const bs=mine(data.bookings).filter(b=>future(sessionOf(b.session_id))&&b.status==="booked").sort((a,b)=>sessionOf(a.session_id).starts_at.localeCompare(sessionOf(b.session_id).starts_at));
 const credits=mine(data.credits).filter(demo?ypAvailableCredit:creditActive), enroll=mine(data.enrollments).filter(e=>e.active);
 if(view==="inicio")return header("Hola, "+nameFirst(),"Tu rutina de movimiento empieza acá.")+(demo&&data.site.announcement?'<div class="notice"><strong>Aviso del estudio</strong><p class="announcement">'+H(data.site.announcement)+'</p></div>':"")+'<div class="metrics">'+metric("Próximas clases",bs.length)+metric("Turnos fijos",enroll.length)+metric("Recuperaciones",credits.length)+'</div><div class="split">'+section("Próximas clases",rows(bs.slice(0,4),bookingRow,"Todavía no tenés clases reservadas."),btn("Ver agenda","navigate",'data-view="agenda"',"outline"))+section("Tu rutina semanal",rows(enroll,e=>row(slotLabel(slotOf(e.slot_id)),"Turno fijo semanal",pill("Activo","good")),"Solicitá tu primer turno fijo."),btn("Ver turnos","navigate",'data-view="turnos"',"outline"))+'</div>';
 if(view==="agenda"){const past=mine(data.bookings).filter(b=>!future(sessionOf(b.session_id))||b.status!=="booked").sort((a,b)=>(sessionOf(b.session_id)?.starts_at||"").localeCompare(sessionOf(a.session_id)?.starts_at||""));return header("Mis clases","Consultá y administrá tus reservas.")+section("Próximas clases",rows(bs,bookingRow,"No tenés próximas clases."))+'<br>'+section("Historial",rows(past.slice(0,40),bookingRow))}
 if(view==="turnos"){const req=mine(data.requests);return header("Turnos fijos","Elegí un horario semanal. El estudio confirmará tu lugar.")+section("Horarios disponibles",rows(data.slots.filter(s=>s.active),s=>{const exists=enroll.some(e=>e.slot_id===s.id),pending=req.some(r=>r.slot_id===s.id&&r.status==="pending"),n=fixedRemaining(s);return row(slotLabel(s),n+" cupos fijos disponibles",exists?pill("Tu turno","good"):pending?pill("Solicitado","warn"):n?btn("Solicitar","request",'data-id="'+H(s.id)+'"',"dark"):pill("Completo"))}))+'<br>'+section("Mis solicitudes",rows(req,r=>row(slotLabel(slotOf(r.slot_id)),"Solicitud de turno fijo",badgeStatus(r.status))))}
 if(view==="recuperar"){const free=sortedSessions().filter(s=>future(s)&&remaining(s)>0&&!mine(data.bookings).some(b=>b.session_id===s.id&&booked(b))&&credits.some(c=>new Date(c.expires_at)>=new Date(s.starts_at))).slice(0,35);return header("Recuperaciones","Cancelá con al menos "+data.settings.cancel_hours+" horas de anticipación para recuperar la clase.")+'<div class="metrics">'+metric("Créditos disponibles",credits.length)+metric("Vigencia (días)",data.settings.credit_days)+metric("Usados",mine(data.credits).filter(c=>c.used_booking).length)+'</div>'+section("Reservá una recuperación",credits.length?rows(free,s=>row(when(s),slotOf(s.slot_id)?.label+" · "+remaining(s)+" cupos",btn("Reservar","makeup",'data-id="'+H(s.id)+'"',"dark")),"No hay clases disponibles para tus créditos.") :empty("Todavía no tenés créditos de recuperación."))+'<br>'+section("Mis créditos",rows(mine(data.credits),c=>row("Vence "+fmtDate(c.expires_at),"Crédito de recuperación",pill(c.used_booking?"Usado":creditActive(c)?"Disponible":"Vencido",creditActive(c)?"good":""))))}
 if(view==="pagos")return header("Mis pagos","Consultá los abonos registrados por el estudio.")+section("Historial de pagos",table(["Mes","Plan","Importe","Estado"],mine(data.payments).map(p=>[H(p.period),H(byId(data.plans,p.plan_id)?.name||"Abono"),money(p.amount),badgeStatus(p.status)])));
 if(view==="perfil"){const p=byId(data.profiles,user.id)||{};return header("Mi perfil","Tus datos de contacto.")+section("Datos personales",'<form data-form="profile">'+field("Nombre y apellido","name","text",p.full_name,"required minlength=2 maxlength=120")+field("Celular","phone","tel",p.phone||"","maxlength=50")+'<button class="btn btn-dark" type="submit">Guardar cambios</button></form>')}
 return "";
}
function renderAdmin(){
 if(demo){const operations=yoAdminView();if(operations!==null)return operations;const reports=yrView();if(reports!==null)return reports;const ficha=yfAdminView();if(ficha!==null)return ficha;const management=ymAdminView();if(management!==null)return management;const extended=ypAdminView();if(extended!==null)return extended;}
 const today=localDate(), sessions=sortedSessions().filter(s=>s.class_date===today), pending=data.requests.filter(r=>r.status==="pending"), active=data.enrollments.filter(e=>e.active);
 if(view==="resumen")return header("Resumen del estudio","Organizá tu día desde un solo lugar.",btn("Nuevo horario","slot-form","","dark"))+'<div class="metrics">'+metric("Alumnas registradas",data.profiles.length)+metric("Turnos activos",active.length)+metric("Solicitudes pendientes",pending.length+(demo?data.recovery_requests.filter(r=>r.status==="pending").length:0))+'</div><div class="split">'+section("Clases de hoy",rows(sessions,s=>row(when(s),slotOf(s.slot_id)?.label,data.bookings.filter(b=>b.session_id===s.id&&booked(b)).length+"/"+s.capacity)),"")+section("Solicitudes de turnos",rows(pending,r=>row(who(r.user_id),slotLabel(slotOf(r.slot_id)),btn("Revisar","navigate",'data-view="solicitudes"',"outline")),"No hay solicitudes pendientes."))+'</div>';
 if(view==="agenda"){return header("Agenda del estudio","Revisá las reservas y registrá asistencias.",btn("Actualizar","refresh","","outline"))+section("Clases",'<div class="field"><label for="agenda-date">Fecha</label><input type="date" id="agenda-date" value="'+H(window.ypAgendaDate||today)+'"></div><div id="agenda-list"></div>')}
 if(view==="alumnas")return header("Alumnas","Consultá sus datos y asigná turnos semanales.")+section("Registro de alumnas",table(["Nombre","Celular","Turnos fijos","Acciones"],data.profiles.map(p=>[H(p.full_name),H(p.phone||"—"),H(active.filter(e=>e.user_id===p.id).length),btn("Ver ficha","student-detail",'data-id="'+H(p.id)+'"',"outline")])));
 if(view==="solicitudes")return header("Solicitudes","Aprobá o rechazá pedidos de turno fijo.")+section("Pendientes",rows(pending,r=>row(who(r.user_id),slotLabel(slotOf(r.slot_id)),btn("Aprobar","approve",'data-id="'+H(r.id)+'"',"dark")+btn("Rechazar","reject",'data-id="'+H(r.id)+'"',"outline"))))+'<br>'+section("Historial",rows(data.requests.filter(r=>r.status!=="pending"),r=>row(who(r.user_id),slotLabel(slotOf(r.slot_id)),badgeStatus(r.status))));
 if(view==="horarios")return header("Horarios semanales","Definí los cupos de cada turno fijo.",btn("Nuevo horario","slot-form","","dark"))+section("Todos los horarios",table(["Día","Hora","Clase","Cupos fijos","Duración","Alumnas"],[...data.slots].sort((a,b)=>a.weekday-b.weekday||a.start_time.localeCompare(b.start_time)).map(s=>[DAYS[s.weekday],time(s.start_time),H(s.label),(s.capacity-fixedRemaining(s))+" / "+s.capacity,H(s.duration)+" min",demo?btn("Ver alumnas","yp-slot-students",'data-id="'+H(s.id)+'"',"outline"):"—"])));
 if(view==="pagos")return header("Pagos","Registrá abonos y cobros manualmente.",btn("Registrar pago","payment-form","","dark"))+section("Registro",table(["Alumna","Mes","Plan","Importe","Estado","Acciones"],data.payments.map(p=>[H(who(p.user_id)),H(p.period),H(byId(data.plans,p.plan_id)?.name||"Abono"),money(p.amount),badgeStatus(p.status),p.status==="pending"?btn("Marcar pagado","paid",'data-id="'+H(p.id)+'"',"outline"):"—"])));
 if(view==="planes")return header("Planes","Administrá los abonos que se muestran en la página.",btn("Nuevo plan","plan-form","","dark"))+'<div class="cards-grid">'+data.plans.map(p=>'<section class="card">'+pill(p.active?"Visible":"Oculto",p.active?"good":"")+'<h3>'+H(p.name)+'</h3><p>'+H(p.description)+'</p><p class="price">'+money(p.price)+'</p><p class="subtle">'+H(p.weekly_classes===7?'Todos los días':p.weekly_classes+' '+(p.weekly_classes===1?'clase':'clases')+' por semana')+'</p>'+btn("Editar","plan-form",'data-id="'+H(p.id)+'"',"outline")+'</section>').join("")+'</div>';
 if(view==="ajustes")return header("Ajustes","Configurá las reglas de recuperación.")+section("Políticas de reservas",'<form data-form="settings">'+field("Horas mínimas de aviso para recuperar","hours","number",data.settings.cancel_hours,"required min=0 max=72")+field("Días de vigencia del crédito","days","number",data.settings.credit_days,"required min=1 max=365")+'<button class="btn btn-dark" type="submit">Guardar ajustes</button></form>');
 return "";
}
function renderDay(){const date=$("#agenda-date")?.value;if(!date)return;window.ypAgendaDate=date;const sessions=sortedSessions().filter(s=>s.class_date===date);$("#agenda-list").innerHTML=rows(sessions,s=>{const b=data.bookings.filter(x=>x.session_id===s.id&&x.status!=="cancelled");return row(when(s),(s.label||slotOf(s.slot_id)?.label)+" · "+(s.status==="cancelled"?"Clase cancelada":b.length+"/"+s.capacity+" reservas"),s.status==="cancelled"?pill("Cancelada","bad"):btn("Ver lista","attendance",'data-id="'+H(s.id)+'"',"outline"))}, "No hay clases para esta fecha.")+(demo?yoAgenda(date):"")}
function renderApp(){closeDlg();$("#public").hidden=true;$("#portal").hidden=false;const nav=role==="admin"?adminNav:studentNav;$("#portal").innerHTML='<div class="app"><aside class="sidebar"><div class="side-label">'+(role==="admin"?"Administración":"Mi cuenta")+'</div>'+nav.map(([v,t])=>'<button class="side-btn '+((view===v||(view==="ficha-alumna"&&v==="alumnas"))?"selected":"")+'" data-action="navigate" data-view="'+v+'">'+H(t)+(demo&&v==="notificaciones"&&data.notifications.some(n=>n.user_id===user.id&&!n.read)?' <span class="ym-unread">'+data.notifications.filter(n=>n.user_id===user.id&&!n.read).length+'</span>':'')+'</button>').join("")+'<button class="side-btn" data-action="home">Ver página</button><button class="side-btn" data-action="logout">Salir</button></aside><section class="app-content">'+(demo?'<div class="demo-banner"><span>Modo demostración · no son datos reales</span>'+'<div class="actions">'+btn(role==="admin"?"Ver alumna":"Ver administración",role==="admin"?"demo-student":"demo-admin","","outline")+btn("Reiniciar demo","demo-reset","","soft")+'</div></div>':"")+(role==="admin"?renderAdmin():renderStudent())+'</section></div>';if(role==="admin"&&view==="agenda")renderDay();scrollTo({top:0,behavior:"instant"})}
function formDialog(title,name,content,label="Guardar"){dlg(title,'<form data-form="'+name+'">'+content+'<button class="btn btn-dark full" type="submit">'+H(label)+'</button></form>')}
const hid=(name,id)=>'<input type="hidden" name="'+name+'" value="'+H(id)+'">';
function demoAssign(userId,slotId){const sl=slotOf(slotId);if(!sl?.active||!ymActive(data,userId))throw Error("Horario o alumna no disponible.");if(data.enrollments.some(e=>e.active&&e.user_id===userId&&e.slot_id===slotId))throw Error("Ya tiene este turno fijo.");if(fixedRemaining(sl)<=0)throw Error("No hay cupos fijos.");if(data.sessions.some(s=>future(s)&&s.slot_id===slotId&&remaining(s)<=0&&!data.bookings.some(b=>b.user_id===userId&&b.session_id===s.id&&booked(b))))throw Error("Una próxima clase está completa.");const e=data.enrollments.find(e=>e.user_id===userId&&e.slot_id===slotId);if(e)e.active=true;else data.enrollments.push({id:uuid(),user_id:userId,slot_id:slotId,active:true});data.waitlist.filter(r=>r.user_id===userId&&r.slot_id===slotId&&r.status==="waiting").forEach(r=>r.status="assigned");generateDemo(data)}
async function action(a,el){
 const id=el?.dataset.id;
 if(demo&&(await yoAction(a,el)||await yrAction(a,el)||await yfAction(a,el)||await ymAction(a,el)||await ypAction(a,el)))return;
 switch(a){
 case "home":closeDlg();await showPublic();if(location.hash&&!["#inicio","#estudio","#planes","#horarios"].includes(location.hash))location.hash="inicio";return;
 case "portal":await enterPortal();return;
 case "close":closeDlg();return;
 case "login":case "signup":case "reset":showAuth(a);return;
 case "demo-student":startDemo("student");return;
 case "demo-admin":startDemo("admin");return;
 case "demo-reset":if(demo)dlg("Reiniciar demostración",'<p>Se restablecerán solo los datos de ejemplo de este navegador. No afecta a ningún sistema real.</p>'+btn("Reiniciar","demo-reset-confirm","","danger"));return;
 case "demo-reset-confirm":if(demo){data=demoSeed();saveDemo(false);view=role==="admin"?"resumen":"inicio";renderApp();toast("Demostración reiniciada.");}return;
 case "logout":if(!demo&&db)await query(db.auth.signOut());demo=false;user=null;role="";showAuth();return;
 case "navigate":view=el.dataset.view;renderApp();return;
 case "refresh":await reload();renderApp();toast("Agenda actualizada.");return;
 case "cancel":{const b=byId(data.bookings,id),s=sessionOf(b.session_id),eligible=new Date(s.starts_at)-Date.now()>=data.settings.cancel_hours*3600000;dlg("Cancelar clase",'<p>¿Querés cancelar tu clase del '+H(when(s))+'?</p><div class="notice">'+(eligible?"La cancelación respeta el plazo de recuperación.":"El plazo de recuperación ya pasó. No se generará un crédito.")+'</div>'+btn("Confirmar cancelación","cancel-confirm",'data-id="'+H(id)+'"',"danger"));return;}
 case "cancel-confirm":{if(demo){const b=byId(data.bookings,id),s=sessionOf(b.session_id);if(!future(s)||b.status!=="booked")throw Error("Clase no disponible.");const eligible=new Date(s.starts_at)-Date.now()>=data.settings.cancel_hours*3600000;b.status="cancelled";b.cancel_reason="student";if(eligible&&b.kind==="fixed")data.credits.push({id:uuid(),user_id:user.id,original_booking:b.id,expires_at:new Date(new Date(s.starts_at).getTime()+data.settings.credit_days*86400000).toISOString(),used_booking:null});if(eligible&&b.kind==="makeup"){const c=data.credits.find(c=>c.used_booking===b.id);if(c&&new Date(c.expires_at)>Date.now())c.used_booking=null}}else await rpc("cancel_booking",{p_booking:id});break;}
 case "request":{if(demo){const s=slotOf(id);if(!s?.active||fixedRemaining(s)<=0||data.requests.some(r=>r.user_id===user.id&&r.slot_id===id&&r.status==="pending")||data.enrollments.some(e=>e.user_id===user.id&&e.slot_id===id&&e.active))throw Error("El turno no está disponible.");data.requests.push({id:uuid(),user_id:user.id,slot_id:id,status:"pending"});ymNotify(data,"demo-admin","Solicitud de turno",who(user.id)+" · "+slotLabel(s));}else await query(db.from("yp_requests").insert({user_id:user.id,slot_id:id}));break;}
 case "makeup":{const s=sessionOf(id);const credits=mine(data.credits).filter(c=>creditActive(c)&&new Date(c.expires_at)>=new Date(s.starts_at));formDialog("Reservar recuperación","makeup",hid("session",id)+'<p>'+H(when(s))+'</p>'+select("Crédito","credit",credits.map(c=>[c.id,"Vence "+fmtDate(c.expires_at)])),"Confirmar reserva");return;}
 case "approve":case "reject":if(demo){let r=byId(data.requests,id);if(a==="approve")demoAssign(r.user_id,r.slot_id);r.status=a==="approve"?"approved":"rejected"}else await rpc("review_request",{p_request:id,p_approve:a==="approve"});break;
 case "slot-form":formDialog("Nuevo horario","slot",select("Día","weekday",DAYS.slice(1).map((d,i)=>[i+1,d]))+field("Hora de inicio","start","time","09:00","required")+field("Duración en minutos","duration","number",50,"required min=15 max=120")+field("Cupos","capacity","number",5,"required min=1 max=100")+field("Nombre de clase","label","text","Pilates Reformer","required maxlength=100"));return;
 case "student-detail":{const p=byId(data.profiles,id),es=data.enrollments.filter(e=>e.user_id===id&&e.active);dlg(who(id),'<p class="subtle">Celular: '+H(p.phone||"No registrado")+'</p><h4>Turnos fijos</h4>'+rows(es,e=>row(slotLabel(slotOf(e.slot_id)),"Turno semanal",btn("Quitar","remove-enroll",'data-id="'+H(e.id)+'"',"danger")))+"<hr>"+btn("Asignar turno","assign-form",'data-id="'+H(id)+'"',"dark"));return;}
 case "assign-form":formDialog("Asignar turno fijo","assign",hid("user",id)+select("Horario","slot",data.slots.filter(s=>s.active&&fixedRemaining(s)>0).map(s=>[s.id,slotLabel(s)+" ("+fixedRemaining(s)+" cupos)"])),"Asignar");return;
 case "remove-enroll":dlg("Quitar turno fijo",'<p>Se cancelarán las reservas futuras de ese turno fijo. No genera créditos de recuperación.</p>'+btn("Confirmar","remove-confirm",'data-id="'+H(id)+'"',"danger"));return;
 case "remove-confirm":if(demo){const e=byId(data.enrollments,id);e.active=false;data.bookings.filter(b=>b.user_id===e.user_id&&b.kind==="fixed"&&ymFutureTime(sessionOf(b.session_id))&&sessionOf(b.session_id).slot_id===e.slot_id).forEach(b=>{b.status="cancelled";b.cancel_reason="removed"})}else await rpc("remove_slot",{p_enrollment:id});break;
 case "attendance":{const s=sessionOf(id);if(demo&&s.status==="cancelled")throw Error("La clase está cancelada.");const b=data.bookings.filter(b=>b.session_id===id&&booked(b));dlg(when(s),rows(b,x=>row(who(x.user_id),status(x.kind),badgeStatus(x.status)+(!future(s)?btn("Presente","attended",'data-id="'+H(x.id)+'"',"outline")+btn("Ausente","absent",'data-id="'+H(x.id)+'"',"outline"):"")),"No hay reservas."));return;}
 case "attended":case "absent":if(demo)byId(data.bookings,id).status=a;else await rpc("mark_attendance",{p_booking:id,p_status:a});break;
 case "payment-form":formDialog("Registrar pago","payment",select("Alumna","user",data.profiles.map(p=>[p.id,p.full_name]))+select("Plan","plan",[["","Sin plan"],...data.plans.map(p=>[p.id,p.name])])+field("Mes","period","month",localDate().slice(0,7),"required")+field("Importe (ARS)","amount","number",0,"required min=0 step=0.01")+select("Estado","status",[["pending","Pendiente"],["paid","Pagado"]]));return;
 case "paid":if(demo){const p=byId(data.payments,id);p.status="paid";p.paid_at=new Date().toISOString()}else await query(db.from("yp_payments").update({status:"paid",paid_at:new Date().toISOString()}).eq("id",id));break;
 case "plan-form":{const p=byId(data.plans,id)||{};formDialog(id?"Editar plan":"Nuevo plan","plan",hid("id",id||"")+field("Nombre","name","text",p.name||"","required maxlength=100")+field("Descripción","description","text",p.description||"","maxlength=400")+field("Clases por semana","weekly","number",p.weekly_classes||1,"required min=1 max=7")+field("Precio mensual (ARS)","price","number",p.price??0,"required min=0 step=0.01")+select("Visibilidad","active",[["true","Visible"],["false","Oculto"]],String(p.active!==false)));return;}
 default:return;
 }
 await reload();renderApp();toast("Cambios guardados.");
}
async function formSubmit(f){
 const v=Object.fromEntries(new FormData(f));const n=f.dataset.form;
 if(demo&&(await yoForm(f,v,n)||await yrForm(f,v,n)||await yfForm(f,v,n)||await ymForm(f,v,n)||await ypForm(f,v,n)))return;
 if(n==="slot"){const p={weekday:+v.weekday,start_time:v.start,duration:+v.duration,capacity:+v.capacity,label:v.label,active:true};if(demo){yoAssertSlot(p.weekday,p.start_time,p.duration);if(data.slots.some(s=>s.weekday===p.weekday&&time(s.start_time)===p.start_time))throw Error("Ya existe este horario.");data.slots.push({id:uuid(),...p});generateDemo(data)}else await rpc("create_slot",{p_weekday:p.weekday,p_start:p.start_time,p_duration:p.duration,p_capacity:p.capacity,p_label:p.label})}
 if(n==="profile"){const p={full_name:v.name,phone:v.phone};if(demo)Object.assign(byId(data.profiles,user.id),p);else await query(db.from("yp_profiles").update(p).eq("id",user.id))}
 if(n==="assign"){if(demo)demoAssign(v.user,v.slot);else await rpc("assign_slot",{p_user:v.user,p_slot:v.slot})}
 if(n==="makeup"){const s=sessionOf(v.session),c=byId(data.credits,v.credit);if(demo){if(!c||!creditActive(c)||remaining(s)<1||new Date(c.expires_at)<new Date(s.starts_at))throw Error("El cupo o crédito ya no está disponible.");const b={id:uuid(),user_id:user.id,session_id:s.id,kind:"makeup",status:"booked"};data.bookings.push(b);c.used_booking=b.id}else await rpc("reserve_makeup",{p_session:v.session,p_credit:v.credit})}
 if(n==="payment"){const p={user_id:v.user,plan_id:v.plan||null,period:v.period,amount:+v.amount,status:v.status,paid_at:v.status==="paid"?new Date().toISOString():null};if(demo)data.payments.push({id:uuid(),...p});else await query(db.from("yp_payments").insert(p))}
 if(n==="plan"){const p={name:v.name,description:v.description,weekly_classes:+v.weekly,price:+v.price,active:v.active==="true"};if(demo){if(v.id)Object.assign(byId(data.plans,v.id),p);else data.plans.push({id:uuid(),...p})}else if(v.id)await query(db.from("yp_plans").update(p).eq("id",v.id));else await query(db.from("yp_plans").insert(p))}
 if(n==="settings"){const p={cancel_hours:+v.hours,credit_days:+v.days};if(demo)Object.assign(data.settings,p);else await query(db.from("yp_settings").update(p).eq("id",1))}
 await reload();renderApp();toast("Cambios guardados.");
}
async function authSubmit(f){let v=Object.fromEntries(new FormData(f)),mode=f.dataset.mode,redirectTo=location.origin+location.pathname;
 try{if(mode==="signup"){const r=await query(db.auth.signUp({email:v.email,password:v.password,options:{data:{full_name:v.name},emailRedirectTo:redirectTo}}));if(r.session)await startUser(r.user);else{showAuth();toast("Revisá tu correo para confirmar tu cuenta.");}}else if(mode==="reset"){await query(db.auth.resetPasswordForEmail(v.email,{redirectTo}));toast("Si el correo está registrado, recibirás instrucciones.");}else if(mode==="recover"){await query(db.auth.updateUser({password:v.password}));const u=await query(db.auth.getUser());await startUser(u.user);toast("Contraseña actualizada.");}else{const r=await query(db.auth.signInWithPassword({email:v.email,password:v.password}));await startUser(r.user)}}catch(e){const msg=$("#authError");if(msg)msg.textContent=e.message;else toast(e.message,true)}}
document.addEventListener("click",async e=>{const el=e.target.closest("[data-action]");if(!el||busy)return;e.preventDefault();const a=el.dataset.action;try{busy=true;el.disabled=true;await action(a,el);}catch(err){toast(err.message||"No pudimos completar la operación.",true)}finally{busy=false;el.disabled=false}});
document.addEventListener("submit",async e=>{const f=e.target;if(!f.matches("form[data-form],#auth-form"))return;e.preventDefault();if(busy)return;const submit=f.querySelector("button[type=submit]");try{busy=true;submit.disabled=true;if(f.id==="auth-form")await authSubmit(f);else await formSubmit(f);}catch(err){toast(err.message||"No pudimos guardar.",true)}finally{busy=false;submit.disabled=false}});
document.addEventListener("change",e=>{if(e.target.id==="agenda-date")renderDay()});
document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener("click",async()=>{if($("#public").hidden)await showPublic()}));
$("#year").textContent=new Date().getFullYear();
if(db)db.auth.onAuthStateChange((event)=>{if(event==="PASSWORD_RECOVERY")setTimeout(()=>showAuth("recover"),0)});
const previewMode=new URLSearchParams(location.search).get("demo");
if(!db&&previewMode==="admin")startDemo("admin");else if(!db&&previewMode==="alumna")startDemo("student");else showPublic();


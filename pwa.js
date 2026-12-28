/* Install only the Studio YP shell; no private data or responses are cached. */
let yxInstallPrompt=null;
function yxStandalone(){return (typeof matchMedia==="function"&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true}
if(typeof window.addEventListener==="function"){
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();yxInstallPrompt=e});
 window.addEventListener("appinstalled",()=>{yxInstallPrompt=null;closeDlg();toast("Studio YP instalado.")});
 window.addEventListener("load",()=>{
  if("serviceWorker" in navigator&&window.isSecureContext)navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{});
 });
}
async function yxInstall(){
 if(yxStandalone()){dlg("Studio YP ya está instalado",'<p>Estás usando el estudio como aplicación.</p>');return;}
 if(yxInstallPrompt){
  const prompt=yxInstallPrompt;yxInstallPrompt=null;
  try{await prompt.prompt();const result=await prompt.userChoice;if(result?.outcome==="accepted")toast("Solicitud de instalación aceptada.");return;}catch{}
 }
 dlg("Instalar Studio YP",'<div class="yx-install-guide"><p>Podés acceder al estudio desde un icono en tu pantalla de inicio.</p><h4>iPhone o iPad</h4><p>Abrí la página en Safari, tocá Compartir y elegí Agregar a pantalla de inicio.</p><h4>Android o computadora</h4><p>Abrí el menú de Chrome o Edge y buscá Instalar aplicación o Agregar a pantalla de inicio, si está disponible.</p><p class="subtle">La instalación depende del navegador. Esta versión necesita conexión para abrir la página y guarda únicamente los ejemplos en este dispositivo.</p></div>');
}

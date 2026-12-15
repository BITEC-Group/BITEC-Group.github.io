/* Lecture des codes de boîte (Data Matrix GS1, QR) par caméra, photo ou saisie, et affichage du résultat de vérification.
   Utilisé par la console, l'application mobile et la page publique. Nécessite gs1.js.
   Caméra : API BarcodeDetector du navigateur si elle lit le Data Matrix, sinon bibliothèque ZXing (chargée à la demande puis mise en cache). */
(function(){
'use strict';
const ZX='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let active=null,seq=0;
function stop(){if(active){try{active()}catch{}active=null}}
function loadZx(){return window.ZXing?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=ZX;s.crossOrigin='anonymous';s.onload=res;s.onerror=()=>{s.remove();rej(new Error('Lecteur indisponible hors ligne : saisissez le code imprimé sur la boîte'))};document.head.appendChild(s)})}
async function nativeDetector(){if(!('BarcodeDetector' in window))return null;try{const f=await BarcodeDetector.getSupportedFormats();return f.includes('data_matrix')?new BarcodeDetector({formats:['data_matrix','qr_code'].filter(x=>f.includes(x))}):null}catch{return null}}
const hints=()=>new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.DATA_MATRIX,ZXing.BarcodeFormat.QR_CODE]],[ZXing.DecodeHintType.TRY_HARDER,true]]);
async function camera(video,onCode,onError){
  stop();
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('Caméra indisponible (HTTPS ou localhost requis)');
    const det=await nativeDetector();video.style.display='block';
    if(det){const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});let on=true;
      active=()=>{on=false;stream.getTracks().forEach(t=>t.stop());video.style.display='none'};video.srcObject=stream;await video.play();
      (async function tick(){if(!on||!video.isConnected)return stop();try{const c=await det.detect(video);if(c.length){stop();return onCode(c[0].rawValue)}}catch{}setTimeout(tick,180)})();return}
    await loadZx();const reader=new ZXing.BrowserMultiFormatReader(hints());
    active=()=>{reader.reset();video.style.display='none'};
    await reader.decodeFromConstraints({video:{facingMode:'environment'}},video,r=>{if(r){stop();onCode(r.getText())}else if(!video.isConnected)stop()});
  }catch(e){stop();onError(e.name==='NotAllowedError'?new Error('Accès à la caméra refusé : autorisez-le ou saisissez le code'):e.name==='NotFoundError'?new Error('Aucune caméra détectée : utilisez une photo ou saisissez le code'):e)}}
async function photo(file){
  const det=await nativeDetector();
  if(det){const bmp=await createImageBitmap(file),c=await det.detect(bmp);if(c.length)return c[0].rawValue}
  await loadZx();const url=URL.createObjectURL(file);
  try{return (await new ZXing.BrowserMultiFormatReader(hints()).decodeFromImageUrl(url)).getText()}catch{throw new Error('Aucun code lisible sur cette photo : rapprochez-vous et évitez les reflets')}finally{URL.revokeObjectURL(url)}}
/* Bloc de saisie : champ + caméra + photo. onCode(texte) est appelé à chaque lecture. */
function widget(el,onCode,opt={}){
  const L=Object.assign({placeholder:'(01)…(17)…(10)…(21)… ou adresse du code',scan:'📷 Scanner',photo:'🖼 Photo',check:'Vérifier',stop:'Arrêter la caméra'},opt.labels),id='scn'+(++seq);
  el.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="'+id+'i" placeholder="'+esc(L.placeholder)+'" autocomplete="off" style="flex:1 1 220px"><button type="button" id="'+id+'g">'+esc(L.check)+'</button></div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" class="alt" id="'+id+'c">'+esc(L.scan)+'</button><label class="alt" style="display:inline-flex;align-items:center;border:1px solid #0E6B38;color:#0E6B38;border-radius:10px;padding:8px 12px;cursor:pointer;margin:0;font-weight:600;font-size:14px">'+esc(L.photo)+'<input type="file" accept="image/*" capture="environment" id="'+id+'f" style="display:none"></label></div>'+
    '<video id="'+id+'v" playsinline muted style="display:none;width:100%;max-height:300px;margin-top:8px;border-radius:12px;background:#000"></video><div id="'+id+'m" role="alert" style="color:#9D0B19;font-size:13px;margin-top:4px"></div>';
  const $=s=>el.querySelector('#'+id+s),err=e=>{$('m').textContent=e.message||e;$('c').textContent=L.scan};
  const got=t=>{$('m').textContent='';$('c').textContent=L.scan;const r=GS1.parse(t);if(!r.gtin||r.errors.length){$('i').value=t;return err(new Error('Code non reconnu : '+(r.errors.join(' ; ')||'GTIN absent')))}$('i').value=t.split(GS1.GS).join('<GS>');if(navigator.vibrate)navigator.vibrate(60);onCode(t)};
  $('g').onclick=()=>{const v=$('i').value.trim();if(v)got(v.split('<GS>').join(GS1.GS))};$('i').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('g').click()}};
  $('c').onclick=()=>{if(active&&$('v').style.display!=='none'){stop();$('c').textContent=L.scan;return}$('c').textContent=L.stop;camera($('v'),got,err)};
  $('f').onchange=async e=>{const f=e.target.files[0];if(!f)return;stop();$('m').textContent='';try{got(await photo(f))}catch(x){err(x)}e.target.value=''}}
/* Résultat de vérification */
const COL={ok:['#0E6B38','✔'],attention:['#8A6100','!'],danger:['#CE1021','✖'],inconnu:['#4B5A52','?'],simulation:['#1D4E89','ⓘ']};
function resultHtml(r,opt={}){
  const T=Object.assign({titre:{ok:'Code reconnu',attention:'À contrôler',danger:'Alerte : ne pas utiliser',inconnu:'Non vérifié',simulation:'Résultat simulé'},produit:'Produit',lot:'Lot',peremption:'Péremption',serie:'N° de série',statut:'Réponse de la PTPS',amm:'Autorisation de mise sur le marché',absent:'GTIN absent du registre AMM',ecarts:'Points à signaler',horsligne:'Hors ligne : dernière réponse enregistrée sur cet appareil, à revérifier.'},opt.labels);
  const v=r.verdict,c=COL[v.niveau]||COL.inconnu,k=r.code,a=r.amm,line=(l,x)=>x?'<div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #8883;padding:4px 0"><span style="opacity:.7">'+esc(l)+'</span><b style="text-align:right;overflow-wrap:anywhere">'+esc(x)+'</b></div>':'';
  return (opt.stale?'<div style="background:#FFF3C4;color:#5A4500;padding:8px;border-radius:8px;margin:8px 0">'+esc(T.horsligne)+'</div>':'')+
   '<div role="status" style="background:'+c[0]+';color:#fff;border-radius:14px;padding:16px;text-align:center;margin:10px 0"><div style="font-size:30px">'+c[1]+'</div><div style="font-size:20px;font-weight:700">'+esc(T.titre[v.niveau])+'</div><div>'+esc(opt.message||v.message)+'</div></div>'+
   (r.alertes_acorep||[]).map(h=>'<div style="border:1px solid #CE1021;border-left-width:6px;border-radius:10px;padding:8px;margin:8px 0"><b>'+esc(h.titre)+'</b><br><small>'+esc(h.message||'')+'</small></div>').join('')+
   '<div style="margin:8px 0">'+line('GTIN',k.gtin)+line(T.lot,k.lot)+line(T.peremption,k.expiry)+line(T.serie,k.serial)+line(T.statut,r.ptps.mode==='simulation'?(r.ptps.statut==='authentique'?'— (simulation)':r.ptps.libelle+' (simulation)'):r.ptps.libelle)+
   (a?line(T.produit,a.specialite+(a.dosage?' '+a.dosage:''))+line(T.amm,a.num+(a.validite?' · '+a.validite:''))+line('',a.titulaire):line(T.amm,T.absent))+'</div>'+
   ((r.ecarts||[]).length&&opt.ecarts!==false?'<div style="font-size:13px"><b>'+esc(T.ecarts)+'</b><ul style="margin:4px 0;padding-left:18px">'+r.ecarts.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul></div>':'')}
window.addEventListener('pagehide',stop);
window.EPScan={widget,camera,photo,stop,resultHtml};
})();

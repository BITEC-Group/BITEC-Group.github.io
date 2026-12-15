/* Application mobile : vérification des boîtes, filtres du référentiel (zone / aire), collecte terrain, rappels et alertes PTPS.
   Chargé après le script principal (réutilise $, esc, api, LOC, L_map, itin, REF, ROLE, USER, UID…). */
/* ---------- Terminal : identifiant de l'appareil, pour pouvoir le bloquer en cas de perte ---------- */
const TERM=(()=>{let id=safe('ep_term');if(!id){id=(crypto.randomUUID?crypto.randomUUID():'t-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12));safe('ep_term',id)}return id})();
let ENROLLED='';
function enroll(){if(ENROLLED===UID||!UID)return;ENROLLED=UID;const ua=navigator.userAgent,os=/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':'Navigateur';
  EP.api('POST','/api/terminaux',{id:TERM,libelle:os+' · application mobile'},{role:ROLE,user:USER,uid:UID,terminal:TERM,noQueue:true}).catch(()=>{ENROLLED=''})}
const CHIPS=(items,cur,attr)=>'<div style="display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px" role="tablist">'+items.map(([k,l])=>'<button role="tab" aria-selected="'+(k===cur)+'" class="'+(k===cur?'':'alt')+'" style="flex:0 0 auto;padding:7px 12px;font-size:14px" '+attr+'="'+k+'">'+l+'</button>').join('')+'</div>';
const errBox=e=>'<div class="err">'+esc(e.message||e)+'</div>';
const dtm=s=>s?new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—';

/* ---------- Onglet « Vérifier » : boîte (scan) ou nom du médicament ---------- */
const vCheckName=vCheck;let CHK='box';
vCheck=function(v){
  const nav=CHIPS([['box','📦 Boîte (scan)'],['name','🔤 Nom du médicament']],CHK,'data-chk');
  if(CHK==='name'){vCheckName(v);v.insertAdjacentHTML('afterbegin',nav)}
  else{const t=EPI18N.t();v.innerHTML=nav+'<h2>'+esc(t.h)+'</h2><div class="card"><label>'+esc(t.langue)+'</label><select id="vlang">'+EPI18N.LANGS.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select><div class="note">'+esc(t.intro)+(t.avis?' <i>'+esc(t.avis)+'</i>':'')+'</div><div id="vscan"></div></div><div id="vres" aria-live="polite"></div>';
    $('#vlang').value=EPI18N.lang;$('#vlang').onchange=e=>{EPI18N.set(e.target.value);vCheck(v)};
    EPScan.widget($('#vscan'),async code=>{const out=$('#vres');out.innerHTML='<div class="card">…</div>';
      try{const r=await EP.api('GET','/api/public/ptps/verifier?code='+encodeURIComponent(code),null,{});out.innerHTML=EPI18N.result(r,!EP.state().online)+'<button class="block" id="vsig" style="background:var(--red);border-color:var(--red)">'+esc(EPI18N.t().signaler)+'</button>';
        $('#vsig').onclick=()=>{PENDING_SCAN=code;go('report')}}
      catch(e){out.innerHTML=errBox(e.offline?{message:EPI18N.t().msg.inconnu}:e)}},{labels:EPI18N.scanLabels()})}
  v.querySelectorAll('[data-chk]').forEach(b=>b.onclick=()=>{CHK=b.dataset.chk;EPScan.stop();vCheck(v)})};

/* ---------- Signalement : boîte suspecte jointe ---------- */
let PENDING_SCAN='',SIGSCAN='';
function bindSigScan(){SIGSCAN='';const el=$('#sg_scan');if(!el)return;
  EPScan.widget(el,c=>{SIGSCAN=c;const g=GS1.parse(c);$('#sg_scm').textContent='Boîte jointe ✓ GTIN '+g.gtin+(g.lot?' · lot '+g.lot:'')},{labels:{check:'Joindre'}});
  if(PENDING_SCAN){el.querySelector('input').value=PENDING_SCAN.split(GS1.GS).join('<GS>');el.querySelector('button').click();PENDING_SCAN=''}}

/* ---------- « Près de moi » : filtres du référentiel (province, zone, aire, type, statut) et itinéraire intégré ---------- */
const vNearBase=vNear;let FILT={prov:'Kinshasa',zone:'',aire:'',type:'',statut:'autorise'},NEARMODE='radius',PYR={},TYPESETS=null;
vNear=function(v){
  const nav=CHIPS([['radius','📍 Autour de moi'],['filter','🗂 Par zone de santé']],NEARMODE,'data-nm');
  if(MAP){MAP.remove();MAP=null}RT.layer=RT.pin=RT.dest=null;
  if(NEARMODE==='radius'){vNearBase(v);v.insertAdjacentHTML('afterbegin',nav)}else{v.innerHTML=nav+'<h2>Établissements par zone de santé</h2>'+locBox()+'<div class="card" id="nf">Chargement…</div><div id="nres"></div>';bindLoc(()=>vNear(v));nearFilters(v)}
  v.querySelectorAll('[data-nm]').forEach(b=>b.onclick=()=>{NEARMODE=b.dataset.nm;vNear(v)})};
async function nearFilters(v){
  try{if(!TYPESETS)TYPESETS=await EP.api('GET','/api/public/types-ets',null,{});if(!PYR[FILT.prov])PYR[FILT.prov]=await EP.api('GET','/api/public/pyramide?prov='+encodeURIComponent(FILT.prov),null,{})}catch(e){$('#nf')&&($('#nf').innerHTML=errBox(e));return}
  const box=$('#nf');if(!box)return;const Z=PYR[FILT.prov]||[],z=Z.find(x=>x.zone===FILT.zone),o=(L,c,all)=>'<option value="">'+all+'</option>'+L.map(([val,l])=>'<option value="'+esc(val)+'"'+(val===c?' selected':'')+'>'+esc(l)+'</option>').join('');
  box.innerHTML='<label>Province</label><select id="f_prov">'+((REF&&REF.provs)||[{n:'Kinshasa'}]).map(p=>'<option'+(p.n===FILT.prov?' selected':'')+'>'+esc(p.n)+'</option>').join('')+'</select><div class="row"><div><label>Zone de santé</label><select id="f_zone">'+o(Z.map(x=>[x.zone,x.zone]),FILT.zone,'Toutes')+'</select></div><div><label>Aire de santé</label><select id="f_aire"'+(z?'':' disabled')+'>'+o(z?z.aires.map(a=>[a.aire,a.aire+' ('+a.etablissements+')']):[],FILT.aire,'Toutes')+'</select></div></div><div class="row"><div><label>Type</label><select id="f_type">'+o((TYPESETS||[]).map(t=>[t.code,t.libelle]),FILT.type,'Tous')+'</select></div><div><label>Statut</label><select id="f_statut">'+[['autorise','Autorisés'],['en_cours','En cours'],['non_autorise','Non autorisés']].map(([k,l])=>'<option value="'+k+'"'+(k===FILT.statut?' selected':'')+'>'+l+'</option>').join('')+'</select></div></div>';
  for(const k of Object.keys(FILT))$('#f_'+k).onchange=e=>{FILT[k]=e.target.value;if(k==='prov'){FILT.zone='';FILT.aire=''}if(k==='zone')FILT.aire='';if(MAP){MAP.remove();MAP=null}RT.layer=RT.pin=RT.dest=null;$('#rt')&&$('#rt').remove();nearFilters(v)};
  const out=$('#nres');out.innerHTML='<div class="card">Recherche…</div>';
  try{const qs=Object.entries(FILT).filter(([,x])=>x).map(([k,x])=>k+'='+encodeURIComponent(x)).join('&'),r=await EP.api('GET','/api/public/etablissements?'+qs+'&limit=600',null,{});
    if(!$('#nres')||TAB!=='near')return;
    const L_=r.etablissements.map(e=>({...e,distance:LOC?Math.round(hav(LOC.lat,LOC.lon,e.lat,e.lon)):null})).sort((a,b)=>LOC?a.distance-b.distance:a.nom.localeCompare(b.nom,'fr'));
    out.innerHTML=!r.total?'<div class="note">Aucun établissement pour ces filtres : changez de statut, de zone ou d’aire de santé.</div>':'<div class="note">'+r.total+' établissement(s)'+(r.total>60?' — les 60 '+(LOC?'plus proches':'premiers')+' sont affichés':'')+'</div>'+(L_.length?'<div id="map"></div><div id="rt"></div><div class="card">'+L_.slice(0,60).map(e=>'<div class="item"><div class="m"><b>'+esc(e.nom)+'</b> '+ouvBadge(e)+'<br><small>'+esc([e.zone_sante,e.aire_sante,e.adresse].filter(Boolean).join(' · ')||e.commune)+'</small></div><div class="d">'+(e.distance!=null?km(e.distance)+'<br>':'')+itin(e)+'</div></div>').join('')+'</div>':'');
    if(L_.length){if(MAP)MAP.remove();const near=LOC&&L_[0].distance<50000;MAP=mapBase();const pts=[];L_.slice(0,60).forEach(e=>{DEST[e.id]=e;L.circleMarker([e.lat,e.lon],{radius:8,color:'#fff',weight:2,fillColor:e.statut==='autorise'?'#0E6B38':e.statut==='en_cours'?'#E8A317':'#CE1021',fillOpacity:1}).bindPopup('<b>'+esc(e.nom)+'</b><br>'+itin(e)).addTo(MAP);pts.push([e.lat,e.lon])});
      if(near)L.circleMarker([LOC.lat,LOC.lon],{radius:8,color:'#fff',weight:2,fillColor:'#007FFF',fillOpacity:1}).addTo(MAP);MAP.fitBounds(near?pts.slice(0,8).concat([[LOC.lat,LOC.lon]]):pts,{padding:[24,24],maxZoom:16});const m=MAP;setTimeout(()=>{if(m===MAP)m.invalidateSize()},50)}
  }catch(e){out.innerHTML=errBox(e)}}
/* Carte pour l'itinéraire depuis l'espace professionnel */
function ensureProMap(){if(MAP||$('#map'))return;const d=document.createElement('div');d.id='map';$('#pro').prepend(d);MAP=mapBase();d.scrollIntoView({block:'start'})}

/* ---------- Espace professionnel : onglets complémentaires ---------- */
let PROTAB='main';
const PROTABS={insp:[['main','📋 PV'],['scan','📦 Scan'],['collecte','🛰 Collecte'],['rappels','⛔ Rappels'],['alertes','🔔 Alertes']],
  verif:[['main','🚨 Signalements'],['scan','📦 Scan'],['collecte','🛰 Collecte'],['alertes','🔔 Alertes']],
  dp:[['main','🚨 Signalements'],['collecte','🛰 Validation'],['rappels','⛔ Rappels'],['alertes','🔔 Alertes']],
  pharma:[['main','💊 Délivrance'],['scan','📦 Scan'],['collecte','🕑 Mes horaires'],['rappels','⛔ Rappels']]};
async function proNav(v,P,offs){
  enroll();const L=PROTABS[ROLE]||PROTABS.insp;if(!L.some(x=>x[0]===PROTAB))PROTAB='main';
  const n=$('#pnav');n.innerHTML=CHIPS(L,PROTAB,'data-pt');n.querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{PROTAB=b.dataset.pt;EPScan.stop();render()});
  if(PROTAB==='main')return false;
  const el=$('#pro');el.innerHTML='<div class="note">Chargement…</div>';
  try{await({scan:pScan,collecte:pCollecte,rappels:pRappels,alertes:pAlertes})[PROTAB](el,P,offs)}catch(e){el.innerHTML=errBox(e)}
  return true}
const offOptions=offs=>offs.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.nom)+' — '+esc(o.entite||'')+'</option>').join('');
async function pScan(el,P,offs){
  el.innerHTML='<label>Établissement contrôlé</label><select id="ps_off">'+(ROLE==='pharma'?offOptions(offs.filter(o=>o.id===USER)):'<option value="">— choisir pour joindre le scan —</option>'+offOptions(offs))+'</select><div id="ps_scan" style="margin-top:8px"></div><div id="ps_res"></div>';
  EPScan.widget($('#ps_scan'),async code=>{const out=$('#ps_res');out.innerHTML='<div class="card">Vérification…</div>';let r,stale=false;
    try{r=await api('GET','/api/public/ptps/verifier?code='+encodeURIComponent(code),null,'x');stale=!EP.state().online}catch(e){out.innerHTML=errBox(e.offline?{message:'Hors ligne : boîte jamais vérifiée sur cet appareil. Le scan peut quand même être joint : il sera envoyé au retour du réseau.'}:e)}
    if(r)out.innerHTML=EPScan.resultHtml(r,{stale});
    out.insertAdjacentHTML('beforeend','<button class="block" id="ps_join">Joindre à l’établissement contrôlé</button><div id="ps_m"></div>');
    $('#ps_join').onclick=async()=>{const off=$('#ps_off').value;if(!off){$('#ps_m').innerHTML=errBox({message:'Choisissez l’établissement contrôlé.'});return}
      try{const x=await api('POST','/api/ptps/preuves',{code,officine_id:off});$('#ps_m').innerHTML='<div class="okm">'+esc(x.queued?x.message:'Scan joint à l’établissement.')+'</div>';$('#ps_join').disabled=true}catch(e){$('#ps_m').innerHTML=errBox(e)}}})}
async function pCollecte(el,P,offs){
  const mine=ROLE==='pharma',canV=ROLE==='dp';
  const L=await api('GET','/api/collecte');
  let todo=[];if(ROLE!=='pharma'&&!canV)try{todo=(await api('GET','/api/collecte/a-completer'+(LOC?'?lat='+LOC.lat+'&lon='+LOC.lon:''))).etablissements}catch{}
  const list='<h2>'+(canV?'Propositions à valider':'Mes propositions')+'</h2>'+(L.length?L.slice(0,30).map(c=>'<div class="card"><b>'+esc(c.officine_nom)+'</b> <span class="tag '+(c.statut==='proposee'?'warn':c.statut==='rejetee'?'bad':'ok')+'">'+esc(c.statut_lbl)+'</span><br><small>'+esc(c.champ_lbl)+' : '+esc(c.ancienne_lbl||'—')+' → <b>'+esc(c.proposee_lbl)+'</b><br>'+esc(c.auteur)+' · '+dtm(c.created)+(c.motif?'<br>'+esc(c.motif):'')+'</small>'+(canV&&c.statut==='proposee'?'<div class="row" style="margin-top:6px"><button data-cv="'+c.id+'">Valider</button><button class="alt" data-cr="'+c.id+'">Rejeter</button></div>':'')+'</div>').join(''):'<div class="note">Aucune proposition.</div>');
  el.innerHTML=(canV?'':'<div class="note">La cartographie de l’ACOREP fait foi : votre relevé est proposé, validé par l’ACOREP, puis inscrit dans son référentiel. Fonctionne hors ligne.</div><label>Établissement</label><select id="pc_off">'+(mine?offOptions(offs.filter(o=>o.id===USER)):(todo.length?'<optgroup label="À compléter, les plus proches">'+todo.slice(0,20).map(o=>'<option value="'+esc(o.id)+'">'+esc(o.nom)+(o.distance!=null?' — '+km(o.distance):'')+'</option>').join('')+'</optgroup>':'')+'<optgroup label="Tous">'+offOptions(offs.slice(0,1500))+'</optgroup>')+'</select><label>Information relevée</label><select id="pc_ch">'+(mine?[['horaires','Horaires d’ouverture'],['pharmacien','Pharmacien responsable'],['cnop','N° CNOP']]:[['cnop','N° CNOP du pharmacien'],['pharmacien','Pharmacien responsable'],['num_autorisation','N° d’autorisation'],['adresse','Adresse'],['position','Position GPS'],['horaires','Horaires d’ouverture'],['constat','Constat sur site']]).map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select><div id="pc_f"></div><label>Note (source, pièce vue)</label><input id="pc_n"><div style="margin-top:8px"><button class="block" id="pc_ok">Envoyer la proposition</button></div><div id="pc_m"></div>')+list;
  let pos=null;
  if(!canV){const draw=()=>{const c=$('#pc_ch').value;pos=null;$('#pc_f').innerHTML=c==='position'?'<button class="block blue" id="pc_g" style="margin-top:8px">📍 Relever ma position sur place</button><div class="note" id="pc_gs">Placez-vous devant l’entrée.</div>':
      c==='horaires'?'<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pc_24" style="width:22px;height:22px"> Ouvert 24 h/24</label><div class="row"><div><label>Lun–ven : de</label><input type="time" id="pc_a" value="08:00"></div><div><label>à</label><input type="time" id="pc_b" value="20:00"></div></div><div class="row"><div><label>Samedi : de</label><input type="time" id="pc_c" value="08:00"></div><div><label>à (vide = fermé)</label><input type="time" id="pc_d" value="13:00"></div></div><div class="row"><div><label>Dimanche : de</label><input type="time" id="pc_e"></div><div><label>à (vide = fermé)</label><input type="time" id="pc_f2"></div></div>':
      c==='constat'?'<label>Constat</label><select id="pc_v"><option value="ouvert_conforme">Ouvert, informations conformes</option><option value="ferme_definitivement">Fermé définitivement</option><option value="introuvable">Introuvable à l’adresse</option><option value="non_autorise_en_activite">En activité sans autorisation</option><option value="autre">Autre</option></select>':'<label>Valeur relevée</label><input id="pc_v">';
      const g=$('#pc_g');if(g)g.onclick=()=>{$('#pc_gs').textContent='Localisation…';navigator.geolocation.getCurrentPosition(p=>{pos={lat:p.coords.latitude,lon:p.coords.longitude,precision:Math.round(p.coords.accuracy)};$('#pc_gs').textContent='Position relevée ('+pos.lat.toFixed(5)+', '+pos.lon.toFixed(5)+') — précision '+pos.precision+' m'},()=>{$('#pc_gs').textContent='Position refusée ou indisponible.'},{enableHighAccuracy:true,timeout:15000})}};
    $('#pc_ch').onchange=draw;draw();
    $('#pc_ok').onclick=async()=>{const c=$('#pc_ch').value,body={officine_id:$('#pc_off').value,champ:c,note:$('#pc_n').value};
      if(c==='position'){if(!pos){$('#pc_m').innerHTML=errBox({message:'Relevez d’abord la position.'});return}Object.assign(body,pos)}
      else if(c==='horaires'){if($('#pc_24').checked)body.pharmacie_24h=true;else{const day=(a,b)=>a&&b?{ferme:false,plages:[{debut:a,fin:b}]}:{ferme:true},w=day($('#pc_a').value,$('#pc_b').value);body.horaires={1:w,2:w,3:w,4:w,5:w,6:day($('#pc_c').value,$('#pc_d').value),7:day($('#pc_e').value,$('#pc_f2').value)}}}
      else body.valeur=$('#pc_v').value;
      try{const r=await api('POST','/api/collecte',body);$('#pc_m').innerHTML='<div class="okm">'+esc(r.queued?r.message:'Proposition '+r.ref+' envoyée.'+(r.distance_m>200?' Attention : vous êtes à '+r.distance_m+' m de la position enregistrée.':''))+'</div>';if(!r.queued)setTimeout(render,1800)}catch(e){$('#pc_m').innerHTML=errBox(e)}}}
  el.querySelectorAll('[data-cv],[data-cr]').forEach(b=>b.onclick=async()=>{const ok=!!b.dataset.cv;let motif='';if(!ok){motif=prompt('Motif du rejet')||'';if(!motif)return}try{await api('PATCH','/api/collecte/'+(b.dataset.cv||b.dataset.cr),{decision:ok?'validee':'rejetee',motif});render()}catch(e){alert(e.message)}})}
async function pRappels(el){
  const L=await api('GET','/api/rappels'),open=L.filter(r=>r.statut==='signe');
  if(!open.length){el.innerHTML='<div class="note">Aucun rappel en cours.</div>';return}
  const D=await Promise.all(open.slice(0,10).map(r=>api('GET','/api/rappels/'+r.id)));
  const lbl={accuse:'Reçu',quarantaine:'En quarantaine',retire:'Retiré',non_detenu:'Non détenu'};
  el.innerHTML=D.map(r=>'<div class="card" style="border-left:5px solid var(--red)"><b>'+esc(r.ref)+' — '+esc(r.produit_nom)+'</b><br><small>'+esc(r.type)+' classe '+esc(r.classe)+(r.lots?' · lots '+esc(r.lots):' · tous les lots')+' · avant le '+dtm(r.suivi.echeance)+'</small><div>'+esc(r.motif)+'</div><div class="note">'+esc(r.conduite||'')+'</div>'+
    (r.cibles.length?r.cibles.map(c=>'<div class="item"><div class="m"><b>'+esc(c.nom)+'</b><br><span class="tag '+(c.statut==='retire'||c.statut==='non_detenu'?'ok':c.statut==='notifie'?'bad':'warn')+'">'+esc(c.statut_lbl)+'</span>'+(c.pv_retrait?' <small>'+esc(c.pv_retrait)+'</small>':'')+'</div><div class="d">'+c.next.filter(n=>ROLE!=='pharma'||n==='accuse'||n==='quarantaine').map(n=>'<button class="alt" style="padding:6px 10px;font-size:13px;margin-top:4px" data-rc="'+r.id+'/'+c.id+'/'+n+'">'+lbl[n]+'</button>').join('<br>')+'</div></div>').join(''):'<div class="note">Aucun détenteur dans votre périmètre.</div>')+'</div>').join('');
  el.querySelectorAll('[data-rc]').forEach(b=>b.onclick=async()=>{const [r,c,st]=b.dataset.rc.split('/'),body={statut:st};
    if(st==='retire'){const n=prompt('Quantité retirée (unités)');if(n===null||n==='')return;body.quantite=n}if(st==='non_detenu'){const n=prompt('Constat');if(!n)return;body.note=n}
    b.disabled=true;try{const x=await api('PATCH','/api/rappels/'+r+'/cibles/'+c,body);if(x.queued)alert(x.message);else{if(x.pv_retrait)alert('PV de retrait '+x.pv_retrait);render()}}catch(e){b.disabled=false;alert(e.message)}})}
async function pAlertes(el){
  const L=(await api('GET','/api/ptps/alertes')).filter(a=>a.statut!=='traitee'),lbl={prise_en_charge:'Prendre en charge',ecart_signale:'Signaler l’écart',traitee:'Clôturer'},next={nouvelle:['prise_en_charge'],prise_en_charge:['ecart_signale','traitee'],ecart_signale:['traitee']};
  el.innerHTML=L.length?L.slice(0,30).map(a=>'<div class="card"><b>'+esc(a.ref)+'</b> <span class="tag '+(a.statut==='nouvelle'?'bad':'warn')+'">'+esc(a.statut_lbl)+'</span>'+(a.mode==='simulation'?' <span class="tag info">Simulation</span>':'')+'<br><small>'+esc(a.type_lbl)+' · '+esc([a.officine_nom,a.entite,a.prov].filter(Boolean).join(' / '))+'<br>'+dtm(a.recu)+(a.gtin?' · GTIN '+esc(a.gtin):'')+(a.lot?' · lot '+esc(a.lot):'')+'</small><div>'+esc(a.message||'')+'</div>'+
    (a.officine_id||a.lat!=null?'':'')+(a.lat!=null?itin({id:'al'+a.id,nom:a.ref,lat:a.lat,lon:a.lon})+' ':'')+(ROLE==='verif'||ROLE==='pharma'?'':(next[a.statut]||[]).map(s=>'<button class="alt" data-al="'+a.id+'/'+s+'">'+lbl[s]+'</button>').join(' '))+'</div>').join(''):'<div class="note">Aucune alerte en cours dans votre périmètre.</div>';
  el.querySelectorAll('[data-al]').forEach(b=>b.onclick=async()=>{const [id,s]=b.dataset.al.split('/');let note='';if(s!=='prise_en_charge'){note=prompt('Constat sur place')||'';if(!note)return}
    try{const r=await api('PATCH','/api/ptps/alertes/'+id,{statut:s,note});if(r.queued)alert(r.message);else render()}catch(e){alert(e.message)}})}
/* Boîtes contrôlées jointes au PV */
let PVSCANS=[];
function bindPvScan(){PVSCANS=[];const el=$('#pv_scan');if(!el)return;
  const draw=()=>{$('#pv_scl').innerHTML=PVSCANS.map((c,i)=>{const g=GS1.parse(c);return '<div class="item"><div class="m"><small>GTIN '+esc(g.gtin)+(g.lot?' · lot '+esc(g.lot):'')+(g.serial?' · série '+esc(g.serial):'')+'</small></div><div class="d"><button class="alt" style="padding:4px 9px" data-pvx="'+i+'" aria-label="Retirer">✕</button></div></div>'}).join('');$('#pv_scl').querySelectorAll('[data-pvx]').forEach(b=>b.onclick=()=>{PVSCANS.splice(+b.dataset.pvx,1);draw()})};
  EPScan.widget(el,c=>{if(!PVSCANS.includes(c))PVSCANS.push(c);el.querySelector('input').value='';draw()},{labels:{check:'Ajouter'}})}

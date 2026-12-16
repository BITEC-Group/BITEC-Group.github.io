/* Modules d'appui de la console (chargé après le script principal : réutilise api, head, tag, msg, openM, closeM, formModal, can, ROLES, MODS…) :
   Appui PTPS-RDC · Terrain & cartographie ACOREP · Rappels et retraits · Connecteurs & preuves · Sécurité & comptes. */
(function(){
'use strict';
const ADD={ptps:['Appui PTPS-RDC','🔎','Boîtes, alertes, données GS1, concession et indicateurs',['admin','dg','dga','dp','manager','insp','verif','pharma','med']],
  collecte:['Terrain & cartographie ACOREP','🛰️','Collecte terrain, validation et synchronisation du référentiel',['admin','dg','dga','dp','manager','insp','verif','pharma']],
  rappels:['Rappels & retraits','⛔','Décisions signées, quarantaine et PV de retrait',['admin','dg','dga','dp','manager','insp','pharma']],
  connecteurs:['Connecteurs & preuves','🔗','DHIS2, SIGL, InfoMed, DGRAD et dossiers d’enquête',['admin','dg','dga','dp','manager']],
  securite:['Sécurité & comptes','🛡️','Double authentification, droits, terminaux, audit, réversibilité',['admin','dg','dga','dp','manager','insp','verif','pharma','med']]};
for(const [k,[n,ico,d,roles]] of Object.entries(ADD)){MODS[k]=[n];MICON[k]=ico;MDESC[k]=d;for(const r of roles)if(ROLES[r]&&!ROLES[r].m.includes(k))ROLES[r].m.push(k)}
if(ADD[location.hash.slice(1)])CUR=location.hash.slice(1);

/* ---------- Utilitaires ---------- */
const E=esc,dt=s=>s?new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—',nb=x=>x===null||x===undefined?'—':Number(x).toLocaleString('fr-FR');
const el=id=>document.getElementById(id);
const table=(H,rows,vide)=>rows.length?'<div class="scroll"><table><tr>'+H.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+(c??'')+'</td>').join('')+'</tr>').join('')+'</table></div>':'<div class="sub" style="margin-top:8px">'+(vide||'Aucune donnée.')+'</div>';
const card=(title,body)=>'<div class="card" style="margin-top:14px">'+(title?'<h3>'+title+'</h3>':'')+body+'</div>';
const btn=(label,attr,cls='sm alt')=>'<button class="'+cls+'" '+attr+'>'+label+'</button>';
const on=(sel,fn,root=document)=>root.querySelectorAll(sel).forEach(b=>b.onclick=ev=>{ev.preventDefault();fn(b,ev)});
const opts=(list,cur)=>list.map(([v,l])=>'<option value="'+E(v)+'"'+(String(v)===String(cur??'')?' selected':'')+'>'+E(l)+'</option>').join('');
const provOpts=(cur,all)=>(all?'<option value="">'+all+'</option>':'')+PROVS.map(p=>'<option'+(p[0]===cur?' selected':'')+'>'+E(p[0])+'</option>').join('');
const offName=id=>{const o=DB.officines.find(x=>x.id===id);return o?o.nom:id};
const modeTag=m=>m==='live'?tag('Raccordé','ok'):m==='import'?tag('Import','info'):tag('Simulation','warn');
const act=async(fn,box)=>{try{await fn()}catch(e){if(box&&el(box))el(box).innerHTML=msg(E(e.message),'err');else fail(e)}};
/* Opérations en ligne longues ou non rejouables (imports, synchronisations, comptes) : jamais mises en file hors ligne */
async function direct(method,url,body){
  const h={'content-type':'application/json','x-role':ROLE,'x-uid':PID};const u=USERID();if(u)h['x-user']=u;if(SES.tok)h.authorization='Bearer '+SES.tok;
  let r;try{r=await fetch((window.API_BASE||'')+url,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)})}catch{throw Object.assign(new Error('Hors ligne : cette action nécessite une connexion'),{offline:true})}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Erreur '+r.status));return j}
function download(name,data,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,1)],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
/* Lecture d'un fichier Excel / CSV en lignes ; les en-têtes sont normalisés (sans accents, en minuscules, _ ) */
async function readRows(file){
  if(!window.XLSX)throw new Error('Lecteur Excel indisponible hors ligne');
  const csv=/\.(csv|txt)$/i.test(file.name),wb=csv?XLSX.read(await file.text(),{type:'string',raw:true}):XLSX.read(await file.arrayBuffer(),{type:'array'});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{raw:false,defval:''}).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[String(k).normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,''),String(v).trim()])))}
const report=r=>'<b>Compte rendu</b><br>'+Object.entries(r).filter(([k,v])=>typeof v==='number').map(([k,v])=>E(k.replace(/_/g,' '))+' : '+v).join(' · ')+((r.erreurs||[]).length?'<br><small>'+r.erreurs.map(E).join('<br>')+'</small>':'');
function tabsUI(v,title,sub,key,list){
  const L=list.filter(x=>x&&x[3]!==false);if(!L.some(x=>x[0]===TAB[key]))TAB[key]=L[0][0];
  v.innerHTML=head(title,sub)+'<div class="row" style="flex-wrap:wrap;gap:6px;justify-content:flex-start" role="tablist">'+L.map(x=>'<button role="tab" aria-selected="'+(x[0]===TAB[key])+'" class="sm'+(x[0]===TAB[key]?'':' alt')+'" style="flex:0 0 auto" data-tab="'+x[0]+'">'+x[1]+'</button>').join('')+'</div><div id="tabBody"><div class="sub" style="margin-top:10px">Chargement…</div></div>';
  on('[data-tab]',b=>{TAB[key]=b.dataset.tab;go()},v);
  const body=el('tabBody'),cur=L.find(x=>x[0]===TAB[key]);
  Promise.resolve(cur[2](body)).catch(e=>{body.innerHTML=msg(E(e.message),'err')})}
const TAB={};

/* ====================== Appui PTPS-RDC ====================== */
const NIVEAU={ok:'ok',attention:'warn',danger:'bad',inconnu:'grey',simulation:'info'};
window.vPtps=async function(v){
  window.EPScan&&EPScan.stop();
  const pro=!['pharma','med'].includes(ROLE);
  let mode='simulation';try{mode=(await api('GET','/api/public/ptps/mode')).mode}catch{}
  tabsUI(v,'Appui à l’ACOREP — PTPS-RDC',(mode==='live'?'PTPS-RDC raccordée.':'PTPS-RDC non raccordée : les réponses sont <b>simulées</b> et sans valeur d’authentification.')+' E-Pharma ne génère ni code, ni timbre, ni statut.','ptps',[
    ['verif','Vérifier une boîte',tVerify,can('ptps','R')],
    ['prep','Préparation',tPrep,can('gs1','R')],
    ['alertes','Alertes',tAlerts,can('ptps','R')&&ROLE!=='med'],
    ['gs1','GLN & AMM',tGs1,can('gs1','R')],
    ['doublons','Doublons',tDup,can('gs1','R')],
    ['mouv','Mouvements',tMoves,pro&&can('ptps','R')&&ROLE!=='verif'],
    ['imports','Timbres & BAE',tStamps,can('imports','R')&&can('ptps','R')],
    ['concession','Concession',tConc,can('concession','R')],
    ['indic','Indicateurs',tInd,can('indicateurs','R')],
    ['publi','Référentiel & contrat',tPub,can('gs1','R')]])};

async function tVerify(b){
  b.innerHTML=card('Scanner une boîte','<div id="vscan"></div><div id="vres"></div>')+(ROLE==='med'?'':card('Scans joints',  '<div id="vproofs"></div>'));
  const proofs=async()=>{if(!el('vproofs'))return;const L=await api('GET','/api/ptps/preuves');el('vproofs').innerHTML=table(['Date','Contexte','GTIN / lot','Statut','Lié à','Établissement'],L.slice(0,40).map(x=>[dt(x.ts),E(x.contexte),E(x.gtin)+(x.lot?'<br><small>lot '+E(x.lot)+'</small>':''),E(x.statut)+(x.mode==='simulation'?' <small>(simulation)</small>':''),E(x.pv_id||x.sig_ref||x.rx_id||'—'),E(x.officine_id?offName(x.officine_id):'—')]),'Aucun scan joint pour le moment.')};
  EPScan.widget(el('vscan'),async code=>{const out=el('vres');out.innerHTML='<div class="sub">Vérification…</div>';let r,stale=false;
    try{r=await direct('POST','/api/ptps/verifier',{code})}
    catch(e){if(!e.offline){out.innerHTML=msg(E(e.message),'err');return}try{r=await EP.api('GET','/api/public/ptps/verifier?code='+encodeURIComponent(code),null,{});stale=true}catch{out.innerHTML=msg('Hors ligne : cette boîte n’a jamais été vérifiée sur cet appareil. Statut inconnu.','err');return}}
    out.innerHTML=EPScan.resultHtml(r,{stale})+(can('ptps','C')?'<div class="row"><div><label>Joindre au PV n°</label><input id="vp_pv" placeholder="PV-2026-00001"></div><div><label>ou au signalement</label><input id="vp_sig" placeholder="SIG-2026-000001"></div><div><label>Établissement</label><input id="vp_off" list="vp_ofl" placeholder="Identifiant"><datalist id="vp_ofl">'+DB.officines.slice(0,500).map(o=>'<option value="'+E(o.id)+'">'+E(o.nom)+'</option>').join('')+'</datalist></div><div style="flex:0"><button id="vp_ok">Joindre le scan</button></div></div><div id="vp_m"></div>':'');
    const ok=el('vp_ok');if(ok)ok.onclick=()=>act(async()=>{await api('POST','/api/ptps/preuves',{code,pv_id:el('vp_pv').value.trim()||undefined,sig_ref:el('vp_sig').value.trim()||undefined,officine_id:el('vp_off').value.trim()||undefined});el('vp_m').innerHTML=msg('Scan joint.');proofs()},'vp_m')});
  await proofs()}

async function tPrep(b){
  const [p,s]=await Promise.all([api('GET','/api/ptps/preparation'),['pharma','med'].includes(ROLE)||!can('ptps','R')?null:api('GET','/api/ptps/scans/stats').catch(()=>null)]);
  b.innerHTML='<div class="grid g4" style="margin-top:14px"><div class="card kpi"><div class="v">'+nb(p.registre_amm)+'</div><div class="l">Présentations au registre AMM</div></div><div class="card kpi"><div class="v">'+nb(p.fabricants)+'</div><div class="l">Fabricants et titulaires</div></div><div class="card kpi y"><div class="v">'+nb(p.doublons_non_resolus_pct)+' %</div><div class="l">Doublons probables non résolus (cible &lt; 1 %)</div></div><div class="card kpi '+(p.publication.actif?'g':'r')+'"><div class="v">'+(p.publication.actif?'Ouvert':'Fermé')+'</div><div class="l">Référentiel mis à disposition de la PTPS</div></div></div>'+
  card('Données à fiabiliser avant le raccordement',table(['Donnée','Renseignés','Couverture','Où agir'],p.points.map(x=>[E(x.libelle),nb(x.n)+' / '+nb(x.total),x.pct===null?'—':'<progress max="100" value="'+x.pct+'" style="width:110px"></progress> '+x.pct+' %',E(x.action)])))+
  (s?card('Vérifications de boîtes (30 jours)','<div class="sub">'+nb(s.total)+' scan(s) — '+Object.entries(s.par_statut).map(([k,n])=>E(k)+' : '+n).join(' · ')+'</div>'+table(['GTIN','Lot','Statut','Scans','Mode'],s.lots_suspects.map(x=>[E(x.gtin),E(x.lot),E(x.statut),x.n,modeTag(x.mode)]),'Aucun lot suspect.')):'')}

async function tAlerts(b){
  const L=await api('GET','/api/ptps/alertes');
  b.innerHTML=card('Alertes de traçabilité reçues de la PTPS',(['admin','dg','dga','manager'].includes(ROLE)?'<div class="row" style="justify-content:flex-start"><div><label>Province (démonstration)</label><select id="al_p">'+provOpts(SCOPE||'Kinshasa')+'</select></div><div style="flex:0"><button class="alt" id="al_sim">Simuler une alerte</button></div></div>':'')+
    table(['Réf.','Type','Lieu','Code','Reçue le','Statut',''],L.map(a=>[E(a.ref)+(a.mode==='simulation'?'<br>'+tag('Simulation','warn'):''),E(a.type_lbl),E(a.officine_nom||'')+'<br><small>'+E([a.prov,a.entite].filter(Boolean).join(' / '))+'</small>',E(a.gtin||'')+(a.lot?'<br><small>lot '+E(a.lot)+'</small>':''),dt(a.recu),tag(a.statut_lbl,a.statut==='traitee'?'ok':a.statut==='nouvelle'?'bad':'warn'),btn('Ouvrir','data-al="'+a.id+'"')]),'Aucune alerte.'));
  const s=el('al_sim');if(s)s.onclick=()=>act(async()=>{await api('POST','/api/ptps/alertes/simuler',{prov:el('al_p').value});go()});
  on('[data-al]',x=>act(async()=>{const a=await api('GET','/api/ptps/alertes/'+x.dataset.al);
    openM('<h3>'+E(a.ref)+' — '+E(a.type_lbl)+'</h3><p>'+E(a.message||'')+'</p><div class="sub">'+E(a.officine_nom)+' '+E([a.prov,a.entite].filter(Boolean).join(' / '))+(a.serial?' · série '+E(a.serial):'')+(a.lat!=null?' · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+a.lat+'&mlon='+a.lon+'#map=17/'+a.lat+'/'+a.lon+'">position</a>':'')+'</div>'+
      (can('ptps','U')&&a.next.length?'<label>Nouveau statut</label><select id="ad_s">'+opts(a.next.map(k=>[k,{prise_en_charge:'Prise en charge',ecart_signale:'Écart signalé à la PTPS',traitee:'Traitée'}[k]]))+'</select><label>Constat (obligatoire pour clôturer ou signaler un écart)</label><input id="ad_n"><label>PV lié</label><input id="ad_pv" value="'+E(a.pv_id||'')+'"><div style="margin:8px 0"><button id="ad_ok">Enregistrer</button></div><div id="ad_m"></div>':'')+
      '<b>Historique</b>'+table(['Date','Statut','Note'],a.events.map(e=>[dt(e.ts),E(e.statut),E(e.note)])));
    const ok=el('ad_ok');if(ok)ok.onclick=()=>act(async()=>{await api('PATCH','/api/ptps/alertes/'+a.id,{statut:el('ad_s').value,note:el('ad_n').value,pv_id:el('ad_pv').value});closeM();go()},'ad_m')}),b)}

async function tGs1(b){
  const [G,A,F]=await Promise.all([api('GET','/api/gs1/gln'),api('GET','/api/amm-registre'),api('GET','/api/gs1/fabricants')]),W=can('gs1','C');
  b.innerHTML=card('Identifiants d’acteurs (GLN)','<div class="sub">Le GLN est attribué par GS1 : E-Pharma l’enregistre et vérifie sa clé de contrôle.</div>'+(W?'<div class="row"><div><label>Rechercher un acteur</label><input id="gl_q" placeholder="Nom ou identifiant"></div><div style="flex:0"><label>Import (colonnes : id ou acorep_id ou nom, gln)</label><input type="file" id="gl_f" accept=".csv,.xlsx"></div></div><div id="gl_r"></div><div id="gl_m"></div>':'')+table(['GLN','Acteur','Genre','Province / pays','Source'],G.slice(0,100).map(g=>['<code>'+E(g.gln)+'</code>',E(g.nom||g.sujet),E(g.genre),E(g.prov),E(g.source)]),'Aucun GLN enregistré.'))+
  card('Registre des AMM — présentations et GTIN',(W?'<div class="row"><div style="flex:0"><button id="am_new">+ Présentation</button></div><div><label>Import (num, specialite, titulaire, fabricant, conditionnement, gtin, validite, code_lnme…)</label><input type="file" id="am_f" accept=".csv,.xlsx"></div></div><div id="am_m"></div>':'')+
    table(['N° AMM','Spécialité','Titulaire','Conditionnement','GTIN','LNME','Validité','Statut',''],A.slice(0,300).map(a=>[E(a.num),E(a.specialite),E(a.titulaire),E(a.conditionnement),a.gtin?'<code>'+E(a.gtin)+'</code>':tag('manquant','warn'),a.product_id?E(a.product_id):tag('non relié','grey'),E(a.validite||'—'),E(a.statut_lbl),(can('gs1','U')?btn('Modifier','data-ame="'+a.id+'"')+' ':'')+(can('gs1','D')?btn('Retirer','data-amd="'+a.id+'"','sm red'):'')]),'Registre vide : importez l’export signé du registre des AMM (point V6).'))+
  card('Fabricants et titulaires',(W?'<button id="fb_new">+ Opérateur</button>':'')+table(['Identifiant','Nom','Type','Pays','GLN'],F.map(f=>[E(f.id),E(f.nom),E(f.type_lbl),E(f.pays),E(f.gln||'—')])));
  const q=el('gl_q');let tm;if(q)q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>act(async()=>{const L=q.value.trim().length<2?[]:await api('GET','/api/gs1/acteurs?q='+encodeURIComponent(q.value.trim()));
    el('gl_r').innerHTML=L.length?table(['Acteur','Genre','GLN',''],L.map(x=>[E(x.nom)+'<br><small>'+E(x.id)+' · '+E(x.prov||'')+'</small>',E(x.genre),E(x.gln||'—'),btn(x.gln?'Modifier':'Saisir','data-gl="'+E(x.id)+'" data-v="'+E(x.gln)+'"')])):'';
    on('[data-gl]',z=>formModal('GLN de l’acteur '+z.dataset.gl,[['gln','GLN (13 chiffres)','text',z.dataset.v]],val=>api('PUT','/api/gs1/gln/'+encodeURIComponent(z.dataset.gl),val)),el('gl_r'))},'gl_m'),250)};
  const bindImport=(input,url,box)=>{if(el(input))el(input).onchange=e=>act(async()=>{const rows=await readRows(e.target.files[0]),r=await direct('POST',url,{rows,source:e.target.files[0].name});el(box).innerHTML=msg(report(r));setTimeout(go,2500)},box)};
  bindImport('gl_f','/api/gs1/gln/import','gl_m');bindImport('am_f','/api/amm-registre/import','am_m');
  const ammForm=a=>formModal(a?'Modifier la présentation':'Nouvelle présentation',[['num','N° d’enregistrement','text',a&&a.num],['specialite','Spécialité','text',a&&a.specialite],['product_id','Code LNME relié (facultatif)','text',a&&a.product_id],['titulaire','Titulaire','text',a&&a.titulaire],['fabricant','Fabricant','text',a&&a.fabricant],['pays','Pays d’origine','text',a&&a.pays],['forme','Forme','text',a&&a.forme],['dosage','Dosage','text',a&&a.dosage],['conditionnement','Conditionnement','text',a&&a.conditionnement],['gtin','GTIN','text',a&&a.gtin],['validite','Validité','date',a&&a.validite],['statut','Statut','select',a?a.statut:'valide',[['valide','Valide'],['suspendue','Suspendue'],['retiree','Retirée'],['expiree','Expirée']]]],x=>api(a?'PATCH':'POST','/api/amm-registre'+(a?'/'+a.id:''),x));
  if(el('am_new'))el('am_new').onclick=()=>ammForm();
  on('[data-ame]',x=>ammForm(A.find(a=>String(a.id)===x.dataset.ame)),b);on('[data-amd]',x=>delRec('amm-registre',x.dataset.amd,'cette présentation'),b);
  if(el('fb_new'))el('fb_new').onclick=()=>formModal('Nouveau fabricant ou titulaire',[['nom','Nom','text',''],['type','Type','select','fabricant_etranger',[['fabricant_local','Fabricant local'],['fabricant_etranger','Fabricant étranger'],['grossiste','Grossiste'],['titulaire','Titulaire d’AMM']]],['pays','Pays','text',''],['adresse','Adresse','text',''],['gln','GLN (facultatif)','text','']],x=>api('POST','/api/gs1/fabricants',x))}

async function tDup(b){
  const d=await api('GET','/api/gs1/doublons');
  b.innerHTML=card('Doublons probables ('+d.total+' groupe(s) sans décision · '+d.pct_non_resolus+' % des fiches)','<div class="sub">'+E(d.regle)+'</div>'+table(['Motif','Établissements','Décision'],d.groupes.slice(0,80).map(g=>[E(g.label),g.membres.slice(0,6).map(m=>E(m.nom)+' <small>('+E(m.id)+' · '+E([m.prov,m.entite].filter(Boolean).join(' / '))+')</small>').join('<br>')+(g.membres.length>6?'<br>…':''),can('gs1','U')?btn('Doublon','data-dd="'+E(g.cle)+'" data-v="doublon"','sm')+' '+btn('Distincts','data-dd="'+E(g.cle)+'" data-v="distinct"'):'—']),'Aucun doublon en attente.'));
  on('[data-dd]',x=>act(async()=>{const note=prompt('Note pour l’ACOREP (facultatif)');if(note===null)return;await api('PATCH','/api/gs1/doublons/'+encodeURIComponent(x.dataset.dd),{decision:x.dataset.v,note});go()}),b)}

async function tMoves(b){
  const [M,X]=await Promise.all([api('GET','/api/ptps/mouvements'),api('GET','/api/ptps/ecarts')]);
  b.innerHTML=card('Écarts entre les déclarations et les événements PTPS','<div class="sub">'+E(X.regle)+'</div>'+table(['Lot','Produit','Déclaré (expédié / reçu)','PTPS (expédié / reçu)','Écarts'],X.ecarts.map(e=>[E(e.lot),E(e.produit),e.declare.expedie+' / '+e.declare.recu,e.ptps.expedie+' / '+e.ptps.recu,e.ecarts.map(E).join('<br>')]),'Aucun écart relevé.'))+
  card('Mouvements agrégés par lot (EPCIS 2.0)',(can('ptps','C')&&['admin','dg','dga','manager'].includes(ROLE)?'<label>Importer un document EPCIS (.json)</label><input type="file" id="ep_f" accept=".json,.jsonld"><div id="ep_m"></div>':'')+table(['Jour','GTIN','Lot','Étape','Lieu (GLN)','Boîtes','Source'],M.slice(0,200).map(m=>[E(m.jour),E(m.gtin),E(m.lot),E(m.etape),E(m.lieu),nb(m.quantite),modeTag(m.mode)]),'Aucun événement reçu.'));
  if(el('ep_f'))el('ep_f').onchange=e=>act(async()=>{const r=await direct('POST','/api/ptps/epcis/import',{document:JSON.parse(await e.target.files[0].text())});el('ep_m').innerHTML=msg(report(r));setTimeout(go,2000)},'ep_m')}

async function tStamps(b){
  const L=await direct('GET','/api/ptps/importations');
  b.innerHTML=card('Quantités autorisées et pose des timbres','<div class="sub">Les quantités ne sont transmises que si la PTPS les requiert. Le statut de pose vient de la PTPS.</div>'+table(['Autorisation','Opérateur','Statut douane','Quantité autorisée','Timbres apposés','Pose','Dernière transmission',''],L.map(d=>[E(d.numero_autorisation),E(d.operateur_nom),E(d.statut),nb(d.quantite_autorisee),nb(d.timbres.timbres_apposes),E(d.timbres.statut)+' '+modeTag(d.timbres.mode),d.transmission?dt(d.transmission.ts):'—',['admin','dg','dga','manager'].includes(ROLE)?btn('Transmettre','data-tq="'+E(d.id)+'"'):'']),'Aucune autorisation d’importation délivrée.'));
  on('[data-tq]',x=>act(async()=>{if(!confirm('Transmettre les quantités autorisées de ce dossier à la PTPS ?'))return;const r=await direct('POST','/api/ptps/importations/'+encodeURIComponent(x.dataset.tq)+'/transmettre');alert(r.message);go()}),b)}

async function tConc(b){
  const c=await api('GET','/api/concession'),m=new Date();m.setMonth(m.getMonth()-1);
  b.innerHTML=card('Suivi de la concession pour le compte de l’ACOREP','<div class="sub">'+E(c.note)+'</div><div class="row">'+(can('concession','C')?'<div style="flex:0"><label>Période</label><input type="month" id="cc_p" value="'+m.toISOString().slice(0,7)+'"></div><div style="flex:0"><button id="cc_go">Relever le rapport</button></div>':'')+
    (can('concession','config')?'<div><label>Disponibilité minimale attendue (%)</label><input id="cc_d" type="number" step="0.01" min="0" max="100" value="'+(c.cibles.disponibilite_pct??'')+'"></div><div><label>Écart de pose toléré (%)</label><input id="cc_e" type="number" step="0.1" min="0" max="100" value="'+(c.cibles.ecart_pose_pct??'')+'"></div><div style="flex:0"><button class="alt" id="cc_s">Fixer les seuils</button></div>':'')+'</div><div id="cc_m"></div>'+
    table(['Période','Timbres émis','Payés','Apposés','Disponibilité','Redevance déclarée','Part ACOREP déclarée','Points à contrôler','Source'],c.rapports.map(r=>[E(r.period),nb(r.timbres_emis),nb(r.timbres_payes),nb(r.timbres_apposes),r.disponibilite_pct==null?'—':r.disponibilite_pct+' %',r.redevance_facturee_usd==null?'non communiquée':nb(r.redevance_facturee_usd)+' $',r.part_acorep_usd==null?'non communiquée':nb(r.part_acorep_usd)+' $',r.points.length?'<ul style="margin:0;padding-left:16px">'+r.points.map(p=>'<li>'+E(p)+'</li>').join('')+'</ul>':tag('aucun','ok'),modeTag(r.mode)]),'Aucun rapport reçu.'));
  if(el('cc_go'))el('cc_go').onclick=()=>act(async()=>{await direct('POST','/api/concession/sync',{period:el('cc_p').value});go()},'cc_m');
  if(el('cc_s'))el('cc_s').onclick=()=>act(async()=>{await api('PUT','/api/concession/cibles',{disponibilite_pct:el('cc_d').value,ecart_pose_pct:el('cc_e').value});go()},'cc_m')}

async function tInd(b){
  const L=await api('GET','/api/indicateurs');
  b.innerHTML=card('Référentiel d’indicateurs','<div class="sub">Les cibles non documentées restent à fixer par l’ACOREP. Chaque mesure s’ajoute à l’historique, aucune n’est écrasée.</div>'+(can('indicateurs','C')?'<button id="in_rel">Relever les indicateurs du mois</button> <span id="in_m"></span>':'')+
    table(['Code','Indicateur','Référence','Valeur','Cible','Atteinte','Formule et source',''],L.map(i=>[E(i.code),E(i.libelle)+'<br><small>'+E(i.periodicite)+'</small>',i.reference===null?'—':nb(i.reference)+' '+E(i.unite),i.valeur===null?'—':'<b>'+nb(i.valeur)+'</b> '+E(i.unite),i.cible===null?tag('à fixer','grey'):(i.sens==='baisse'?'≤ ':'≥ ')+nb(i.cible)+' '+E(i.unite),i.atteinte===null?'—':i.atteinte?tag('oui','ok'):tag('non','bad'),'<small>'+E(i.formule)+'<br>'+E(i.source)+'</small>',btn('Historique','data-ih="'+i.code+'"')+(can('indicateurs','U')?' '+btn('Cible','data-ic="'+i.code+'"'):'')+(can('indicateurs','C')&&!i.calcul?' '+btn('Mesure','data-im="'+i.code+'"','sm'):'')])));
  if(el('in_rel'))el('in_rel').onclick=()=>act(async()=>{const r=await api('POST','/api/indicateurs/relever',{});alert(r.mesures+' mesure(s) relevée(s) pour '+r.periode);go()});
  const find=c=>L.find(i=>i.code===c);
  on('[data-ic]',x=>{const i=find(x.dataset.ic);formModal('Cible — '+E(i.libelle),[['reference','Valeur de référence','number',i.reference??''],['cible','Cible','number',i.cible??''],['source','Source','text',i.source]],v=>api('PATCH','/api/indicateurs/'+i.code,{...v,reference:v.reference??null,cible:v.cible??null}))},b);
  on('[data-im]',x=>formModal('Nouvelle mesure — '+x.dataset.im,[['periode','Période','month',new Date().toISOString().slice(0,7)],['valeur','Valeur','number',''],['note','Note et source','text','']],v=>api('POST','/api/indicateurs/'+x.dataset.im+'/mesures',v)),b);
  on('[data-ih]',x=>act(async()=>{const H=await api('GET','/api/indicateurs/'+x.dataset.ih+'/mesures');openM('<h3>Historique — '+x.dataset.ih+'</h3>'+table(['Période','Valeur','Origine','Note','Saisie le'],H.map(h=>[E(h.periode),nb(h.valeur),E(h.origine),E(h.note),dt(h.ts)]),'Aucune mesure.'))}),b)}

async function tPub(b){
  const p=await api('GET','/api/ptps/publication'),base=(window.API_BASE||location.origin);
  b.innerHTML=card('Mise à disposition du référentiel réglementaire','<div>État : '+(p.actif?tag('Ouverte','ok')+' depuis le '+dt(p.depuis)+' — décision '+E(p.decision_ref):tag('Fermée','bad'))+'</div><div class="sub">Clé d’accès côté serveur : '+(p.cle_configuree?'configurée':'non configurée (PTPS_API_KEY) : les routes répondent 503')+'. Aucune donnée personnelle ni fictive n’est servie.</div>'+(can('gs1','publish')?'<label>Référence de la décision de l’ACOREP</label><input id="pb_r" value="'+E(p.decision_ref)+'"><div style="margin-top:8px"><button id="pb_ok" class="'+(p.actif?'red':'')+'">'+(p.actif?'Fermer l’accès':'Ouvrir l’accès')+'</button></div><div id="pb_m"></div>':'<div class="note">La décision d’ouverture revient à la Direction générale.</div>'))+
  card('Contrat d’échange','<p><a href="'+base+'/api/public/ptps/openapi.json" target="_blank" rel="noopener">Contrat OpenAPI 3.1</a> (proposition, à aligner sur les formats officiels).</p>'+table(['Flux','Sens','Route'],[['F1 Référentiel','E-Pharma → PTPS','GET /api/ptps/v1/referentiel/{acteurs, produits, autorisations-import, changements}'],['F2 Quantités autorisées','E-Pharma → PTPS','Onglet « Timbres & BAE »'],['F4 Rappels','E-Pharma → PTPS','À la signature d’un rappel'],['F5 Vérification','Dans les deux sens','À chaque scan'],['F6 Alertes et rapports','PTPS → E-Pharma','POST /api/ptps/v1/alerts, /rapports'],['Mouvements','PTPS → E-Pharma','POST /api/ptps/v1/epcis']]));
  if(el('pb_ok'))el('pb_ok').onclick=()=>act(async()=>{if(!p.actif&&!confirm('Ouvrir le référentiel de l’ACOREP à la PTPS ?'))return;await api('PUT','/api/ptps/publication',{actif:!p.actif,decision_ref:el('pb_r').value});go()},'pb_m')}

/* ====================== Terrain & cartographie ACOREP ====================== */
window.vCollecte=function(v){
  tabsUI(v,'Terrain & cartographie ACOREP','La cartographie de l’ACOREP fait foi. E-Pharma collecte sur le terrain, l’ACOREP valide, puis inscrit dans son référentiel.','collecte',[
    ['props','Propositions',tProps],['todo','À compléter',tTodo,ROLE!=='pharma'],['sync','Synchronisation',tSync,can('officines','R')&&!['pharma','verif'].includes(ROLE)]])};
const CST={proposee:'warn',validee:'info',rejetee:'grey',inscrite:'ok'};
async function tProps(b){
  const L=await api('GET','/api/collecte');
  b.innerHTML=card('Propositions de mise à jour',(can('collecte','C')?'<button id="co_new">+ Proposer une information</button>':'')+table(['Réf.','Établissement','Information','Référentiel','Proposé','Par','Statut',''],L.map(c=>[E(c.ref)+'<br><small>'+dt(c.created)+'</small>',E(c.officine_nom)+'<br><small>'+E(c.prov)+'</small>',E(c.champ_lbl)+(c.note?'<br><small>'+E(c.note)+'</small>':''),'<small>'+E(c.ancienne_lbl||'—')+'</small>','<b>'+E(c.proposee_lbl)+'</b>',E(c.auteur),tag(c.statut_lbl,CST[c.statut]),can('collecte','validate')&&c.statut==='proposee'?btn('Valider','data-cv="'+c.id+'"','sm')+' '+btn('Rejeter','data-cr="'+c.id+'"','sm red'):(c.motif?'<small>'+E(c.motif)+'</small>':'')]),'Aucune proposition.'));
  if(el('co_new'))el('co_new').onclick=()=>colModal(ROLE==='pharma'?DB.pharmaOff:'');
  on('[data-cv]',x=>act(async()=>{await api('PATCH','/api/collecte/'+x.dataset.cv,{decision:'validee'});go()}),b);
  on('[data-cr]',x=>act(async()=>{const m=prompt('Motif du rejet');if(!m)return;await api('PATCH','/api/collecte/'+x.dataset.cr,{decision:'rejetee',motif:m});go()}),b)}
function colModal(off){
  const days=JOURS.map(([k,l])=>'<tr><td>'+l+'</td><td><label style="margin:0"><input type="checkbox" id="ch_f'+k+'" style="width:auto"'+(k==='7'?' checked':'')+'> fermé</label></td><td><input type="time" id="ch_d'+k+'" value="08:00"></td><td><input type="time" id="ch_e'+k+'" value="20:00"></td></tr>').join('');
  openM('<h3>Proposer une information au référentiel</h3><label>Établissement (identifiant)</label><input id="cm_o" list="cm_ol" value="'+E(off)+'"'+(ROLE==='pharma'?' readonly':'')+'><datalist id="cm_ol">'+DB.officines.slice(0,2000).map(o=>'<option value="'+E(o.id)+'">'+E(o.nom+' — '+(o.entite||''))+'</option>').join('')+'</datalist><label>Information</label><select id="cm_c">'+opts([['cnop','N° CNOP du pharmacien'],['pharmacien','Pharmacien responsable'],['num_autorisation','N° d’autorisation'],['adresse','Adresse'],['position','Position GPS'],['horaires','Horaires d’ouverture'],['constat','Constat sur site']])+'</select><div id="cm_f"></div><label>Note (source, pièce vue)</label><input id="cm_n"><div id="cm_m"></div><div style="margin-top:10px"><button id="cm_ok">Envoyer</button></div>');
  const draw=()=>{const c=el('cm_c').value;el('cm_f').innerHTML=c==='position'?'<div class="row"><div><label>Latitude</label><input id="cm_la" type="number" step="any"></div><div><label>Longitude</label><input id="cm_lo" type="number" step="any"></div><div style="flex:0"><button type="button" class="alt" id="cm_g">📍 Ma position</button></div></div>':c==='horaires'?'<label><input type="checkbox" id="ch_24" style="width:auto"> Ouvert 24 h/24</label><table>'+days+'</table>':c==='constat'?'<label>Constat</label><select id="cm_v">'+opts([['ouvert_conforme','Ouvert, informations conformes'],['ferme_definitivement','Fermé définitivement'],['introuvable','Introuvable à l’adresse'],['non_autorise_en_activite','En activité sans autorisation'],['autre','Autre']])+'</select>':'<label>Valeur relevée</label><input id="cm_v">';
    const g=el('cm_g');if(g)g.onclick=()=>navigator.geolocation.getCurrentPosition(p=>{el('cm_la').value=p.coords.latitude.toFixed(6);el('cm_lo').value=p.coords.longitude.toFixed(6)},()=>{el('cm_m').innerHTML=msg('Position indisponible','err')},{enableHighAccuracy:true,timeout:12000})};
  el('cm_c').onchange=draw;draw();
  el('cm_ok').onclick=()=>act(async()=>{const c=el('cm_c').value,body={officine_id:el('cm_o').value.trim(),champ:c,note:el('cm_n').value};
    if(c==='position'){body.lat=el('cm_la').value;body.lon=el('cm_lo').value}else if(c==='horaires'){if(el('ch_24').checked)body.pharmacie_24h=true;else{body.horaires={};for(const [k] of JOURS)body.horaires[k]=el('ch_f'+k).checked?{ferme:true}:{ferme:false,plages:[{debut:el('ch_d'+k).value,fin:el('ch_e'+k).value}]}}}else body.valeur=el('cm_v').value;
    const r=await api('POST','/api/collecte',body);closeM();go();alert(r.queued?r.message:'Proposition '+r.ref+' envoyée pour validation.')},'cm_m')}
async function tTodo(b){
  const r=await api('GET','/api/collecte/a-completer'),L={cnop:'CNOP',horaires:'horaires',num_autorisation:'n° d’autorisation',position:'position'};
  b.innerHTML=card('Établissements à compléter ('+nb(r.total)+')',table(['Établissement','Lieu','Statut','Informations manquantes',''],r.etablissements.map(o=>[E(o.nom)+'<br><small>'+E(o.id)+'</small>',E(o.prov+' · '+(o.commune||'')),tag((statLbl[o.statut]||[o.statut])[0],(statLbl[o.statut]||[0,'grey'])[1]),o.manquants.map(m=>tag(L[m],'warn')).join(' '),can('collecte','C')?btn('Compléter','data-cc="'+E(o.id)+'"'):''])));
  on('[data-cc]',x=>colModal(x.dataset.cc),b)}
async function tSync(b){
  const [s,st]=await Promise.all([api('GET','/api/acorep/sync-config'),api('GET','/api/acorep/status')]),adm=['admin','dg','dga'].includes(ROLE),mg=adm||ROLE==='manager';
  b.innerHTML=card('Cartographie ACOREP → E-Pharma','<div>'+nb(st.etablissements)+' établissements · dernière synchronisation : <b>'+dt(st.derniere_synchro)+'</b></div><div class="sub">Dernier passage : '+dt(s.dernier_passage)+(s.resultat?' — '+(s.resultat.ok?E(s.resultat.message):'<span style="color:#CE1021">'+E(s.resultat.message)+'</span>'):'')+'</div>'+
    (adm?'<label><input type="checkbox" id="sy_a" style="width:auto"'+(s.actif?' checked':'')+'> Synchronisation planifiée</label><div class="row"><div style="flex:0;min-width:140px"><label>Intervalle (minutes)</label><input id="sy_i" type="number" min="1" max="1440" value="'+s.intervalle_min+'"></div><div><label>Référence de l’autorisation de l’ACOREP (obligatoire, point V15)</label><input id="sy_r" value="'+E(s.autorisation_ref)+'"></div><div style="flex:0"><button id="sy_s">Enregistrer</button></div></div>':'<div>Synchronisation planifiée : '+(s.actif?'active, toutes les '+s.intervalle_min+' min':'inactive')+'</div>')+(mg?'<button class="alt" id="sy_n">Synchroniser maintenant</button>':'')+'<div id="sy_m"></div>')+
  card('E-Pharma → back-office ACOREP','<div>Mode : '+modeTag(s.envoi.mode)+' · dernier envoi : '+dt(s.envoi.dernier_envoi)+'</div><div class="sub">Le flux comprend les décisions d’ouverture, PV, cartes, AMM, signalements, collecte validée, doublons et rappels. Il reste consultable par l’ACOREP (GET /api/sync/acorep/events).</div>'+(mg?'<button id="sy_p">Envoyer les événements en attente</button><div id="sy_pm"></div>':''));
  if(el('sy_s'))el('sy_s').onclick=()=>act(async()=>{await api('PUT','/api/acorep/sync-config',{actif:el('sy_a').checked,intervalle_min:+el('sy_i').value,autorisation_ref:el('sy_r').value});go()},'sy_m');
  if(el('sy_n'))el('sy_n').onclick=()=>{if(!confirm('Lire maintenant l’API de la cartographie ACOREP et mettre à jour le référentiel ?'))return;el('sy_m').innerHTML=msg('Synchronisation en cours…');act(async()=>{const r=await direct('POST','/api/acorep/sync-now');el('sy_m').innerHTML=msg(E(r.message),r.ok?'okmsg':'err');if(r.ok){await refresh();setTimeout(go,1500)}},'sy_m')};
  if(el('sy_p'))el('sy_p').onclick=()=>act(async()=>{const r=await direct('POST','/api/acorep/push');el('sy_pm').innerHTML=msg(E(r.message)+(r.en_attente!==undefined?' ('+r.en_attente+' événement(s) en attente)':''),r.ok?'okmsg':'err')},'sy_pm')}

/* ====================== Rappels et retraits ====================== */
window.vRappels=async function(v){
  v.innerHTML=head('Rappels & retraits de lots','Décision signée par l’ACOREP, détenteurs ciblés, quarantaine (délivrance bloquée), PV de retrait et délai mesuré.')+'<div id="rp"></div>';
  await act(async()=>{const L=await api('GET','/api/rappels');
    el('rp').innerHTML=card('',(can('rappels','C')?'<button id="rp_new">+ Préparer un rappel</button>':'')+table(['Réf.','Type','Produit / lots','Statut','Détenteurs traités','Délai médian','Échéance',''],L.map(r=>[E(r.ref),E(r.type)+' '+tag(r.classe,r.classe==='I'?'bad':'warn'),E(r.produit_nom)+(r.lots?'<br><small>lots '+E(r.lots)+'</small>':''),tag(r.statut_lbl,r.statut==='clos'?'ok':r.statut==='signe'?'bad':'grey')+(r.suivi.en_retard?' '+tag('En retard','bad'):''),r.suivi.traitees+' / '+r.suivi.cibles,r.suivi.delai_median_h===null?'—':r.suivi.delai_median_h+' h',r.suivi.echeance?dt(r.suivi.echeance):'—',btn('Ouvrir','data-rp="'+r.id+'"')]),'Aucun rappel.'));
    on('[data-rp]',x=>rappelModal(x.dataset.rp),el('rp'));
    if(el('rp_new'))el('rp_new').onclick=()=>formModal('Préparer un rappel ou un retrait',[['type','Type','select','rappel',[['rappel','Rappel de lot'],['retrait','Retrait du marché']]],['classe','Classe de risque','select','II',[['I','I — risque grave'],['II','II — risque modéré'],['III','III — risque faible']]],['produit_id','Médicament','select','',[['','— saisir le nom ci-dessous —'],...PRODUCTS.map(p=>[p[0],p[1]])]],['produit_nom','Nom du produit (si hors liste)','text',''],['gtin','GTIN (facultatif)','text',''],['lots','Lots (séparés par des virgules)','text',''],['motif','Motif','text',''],['conduite','Conduite à tenir','text','Mettre en quarantaine et attendre l’inspecteur.'],['prov','Province (vide = national)','select',SCOPE||'',[['','National'],...PROVS.map(p=>[p[0],p[0]])]],['delai_h','Délai de retrait (heures, vide = selon la classe)','number','']],x=>api('POST','/api/rappels',x))},'rp')};
async function rappelModal(id){await act(async()=>{
  const r=await api('GET','/api/rappels/'+id),s=r.suivi,open=r.statut==='signe';
  openM('<h3>'+E(r.ref)+' — '+E(r.produit_nom)+'</h3><div>'+tag(r.statut_lbl,r.statut==='clos'?'ok':open?'bad':'grey')+' '+E(r.classe_lbl)+' · délai '+r.delai_h+' h</div><p>'+E(r.motif)+'<br><small>'+E(r.conduite||'')+(r.lots?' · lots '+E(r.lots):' · tous les lots')+(r.gtin?' · GTIN '+E(r.gtin):'')+'</small></p>'+
    (r.signe_le?'<div class="sub">Signé par '+E(r.signataire)+' le '+dt(r.signe_le)+' — décision '+E(r.decision_ref)+' · signature '+(r.signature_valide?tag('vérifiée','ok'):tag('invalide','bad'))+'</div>':'<div class="sub">'+(r.detenteurs_probables||[]).length+' détenteur(s) probable(s) : '+(r.detenteurs_probables||[]).slice(0,12).map(h=>E(h.nom)+' ('+E(h.source)+')').join(', ')+'</div>')+
    (r.statut==='projet'&&can('rappels','decide')?'<label>Référence de la décision signée</label><input id="rd_ref"><div style="margin:8px 0"><button class="red" id="rd_sign">Signer et notifier les détenteurs</button></div>':'')+
    (r.signe_le?'<div class="sub">'+s.traitees+' / '+s.cibles+' traités · '+s.quarantaine+' en quarantaine · '+s.sans_reponse+' sans réponse · '+s.quantite_retiree+' unité(s) retirée(s)'+(s.dans_le_delai_pct===null?'':' · '+s.dans_le_delai_pct+' % dans le délai')+'</div>'+
      table(['Détenteur','Source','Qté connue','Statut','PV de retrait',''],r.cibles.map(c=>[E(c.nom)+'<br><small>'+E(c.prov)+'</small>',E(c.source),nb(c.quantite_connue),tag(c.statut_lbl,c.statut==='retire'||c.statut==='non_detenu'?'ok':c.statut==='notifie'?'bad':'warn'),E(c.pv_retrait||'—')+(c.quantite_retiree!=null?'<br><small>'+c.quantite_retiree+' unité(s)</small>':''),open&&can('rappels','U')?c.next.filter(n=>ROLE!=='pharma'||['accuse','quarantaine'].includes(n)).map(n=>btn({accuse:'Reçu',quarantaine:'Quarantaine',retire:'Retiré',non_detenu:'Non détenu'}[n],'data-cb="'+c.id+'" data-v="'+n+'"')).join(' '):''])):'')+
    (open&&can('rappels','U')&&ROLE!=='pharma'?'<div class="row"><div><label>Ajouter un détenteur (identifiant)</label><input id="rd_add" list="rd_al"><datalist id="rd_al">'+DB.officines.slice(0,800).map(o=>'<option value="'+E(o.id)+'">'+E(o.nom)+'</option>').join('')+'</datalist></div><div style="flex:0"><button class="alt" id="rd_addok">Ajouter</button></div></div>':'')+
    (open&&can('rappels','decide')?'<label>Bilan de clôture</label><input id="rd_bil"><div style="margin-top:8px"><button id="rd_close">Clôturer le rappel</button></div>':'')+
    (r.bilan?'<p><b>Bilan :</b> '+E(r.bilan)+'</p>':'')+(r.statut==='projet'&&can('rappels','D')?'<button class="red" id="rd_del">Supprimer le projet</button>':'')+'<div id="rd_m"></div>');
  const again=()=>{go();rappelModal(id)};
  if(el('rd_sign'))el('rd_sign').onclick=()=>act(async()=>{if(!confirm('Signer cette décision ? Les détenteurs seront notifiés et la délivrance des lots bloquée.'))return;const x=await direct('POST','/api/rappels/'+id+'/signer',{decision_ref:el('rd_ref').value});alert(x.detenteurs+' détenteur(s) notifié(s). PTPS : '+x.ptps.message);again()},'rd_m');
  on('[data-cb]',x=>act(async()=>{const st=x.dataset.v,body={statut:st};if(st==='retire'){const n=prompt('Quantité retirée (unités)');if(n===null)return;body.quantite=n}if(st==='non_detenu'){const n=prompt('Constat');if(!n)return;body.note=n}await api('PATCH','/api/rappels/'+id+'/cibles/'+x.dataset.cb,body);again()},'rd_m'),el('mbody'));
  if(el('rd_addok'))el('rd_addok').onclick=()=>act(async()=>{await api('POST','/api/rappels/'+id+'/cibles',{sujet:el('rd_add').value.trim()});again()},'rd_m');
  if(el('rd_close'))el('rd_close').onclick=()=>act(async()=>{await api('POST','/api/rappels/'+id+'/cloturer',{bilan:el('rd_bil').value});closeM();go()},'rd_m');
  if(el('rd_del'))el('rd_del').onclick=()=>act(async()=>{await api('DELETE','/api/rappels/'+id);closeM();go()},'rd_m')})}

/* ====================== Connecteurs et preuves ====================== */
window.vConnecteurs=function(v){
  tabsUI(v,'Connecteurs & preuves','Échanges avec les systèmes de l’État. Chaque interface reste en simulation tant que son URL et sa convention ne sont pas en place.','connecteurs',[
    ['int','Interfaces',tInt,can('connecteurs','R')],['fosa','Formations & stocks',tFosa,can('connecteurs','R')],['dgrad','DGRAD',tDgrad,can('connecteurs','R')],['preuves','Preuves',tProofs,can('preuves','R')]])};
async function tInt(b){
  const c=await api('GET','/api/connecteurs'),w=can('connecteurs','C');
  b.innerHTML=card('Interfaces',table(['Interface','Rôle','Mode','Dernier échange'],c.interfaces.map(i=>['<b>'+E(i.nom)+'</b>',E(i.role),modeTag(i.mode),i.dernier?dt(i.dernier.ts)+' · '+E(i.dernier.kind)+(i.dernier.ok?'':' '+tag('échec','bad')):'—'])))+
  (w?card('Actions','<button data-cx="/api/connecteurs/dhis2/unites">DHIS2 : importer les unités d’organisation</button> <button data-cx="/api/connecteurs/sigl/stocks">SIGL : relever les stocks</button> '+(can('connecteurs','U')?'<button class="alt" data-cx="/api/connecteurs/dhis2/indicateurs">DHIS2 : transmettre les indicateurs du mois</button>':'')+'<div id="cx_m"></div>'):'');
  on('[data-cx]',x=>act(async()=>{el('cx_m').innerHTML=msg('En cours…');const r=await direct('POST',x.dataset.cx,{});el('cx_m').innerHTML=msg(E(r.message||((r.importees??r.transmises??0)+' ligne(s)'))+' — '+(r.mode==='live'?'réel':'simulation'))},'cx_m'),b)}
async function tFosa(b){
  const [F,R_]=await Promise.all([api('GET','/api/connecteurs/dhis2/unites'),api('GET','/api/connecteurs/sigl/ruptures')]);
  b.innerHTML=card('Stocks sous un mois de consommation (SIGL)',table(['Période','Structure','Province','Produit','Stock','Consommation','Source'],R_.slice(0,100).map(r=>[E(r.periode),E(r.structure_nom||r.structure),E(r.prov||''),E(r.produit_nom||r.produit),nb(r.quantite),nb(r.consommation),E(r.source)]),'Aucune donnée : relevez les stocks.'))+
  card('Formations sanitaires ('+F.length+')',table(['Identifiant','Nom','Province','Niveau','Source'],F.slice(0,200).map(f=>[E(f.id),E(f.nom),E(f.prov),f.niveau??'',E(f.source)]),'Aucune formation sanitaire importée.'))}
async function tDgrad(b){
  const L=await api('GET','/api/connecteurs/dgrad/notes'),u=can('connecteurs','U');
  b.innerHTML=card('Notes de perception',(u?'<button id="dg_t">Transmettre les nouvelles notes (amendes)</button><label>Rapprocher un relevé de quittances (colonnes : ref, montant, quittance)</label><input type="file" id="dg_f" accept=".csv,.xlsx"><div id="dg_m"></div>':'')+table(['Référence','Objet','Montant','Statut','Quittance','Mode'],L.map(n=>[E(n.ref),E(n.objet),nb(n.montant)+' $',tag(n.statut,n.statut==='rapprochee'?'ok':'warn'),E(n.quittance||'—'),modeTag(n.mode)]),'Aucune note.'));
  if(el('dg_t'))el('dg_t').onclick=()=>act(async()=>{const r=await direct('POST','/api/connecteurs/dgrad/transmettre');el('dg_m').innerHTML=msg(r.transmises+' note(s) — '+(r.mode==='live'?'transmises':'simulation'));setTimeout(go,1500)},'dg_m');
  if(el('dg_f'))el('dg_f').onchange=e=>act(async()=>{const r=await direct('POST','/api/connecteurs/dgrad/rapprocher',{rows:await readRows(e.target.files[0])});el('dg_m').innerHTML=msg(r.rapprochees+' rapprochée(s)'+r.ecarts.map(x=>'<br>'+E(x.ref+' : '+x.motif)).join(''))},'dg_m')}
async function tProofs(b){
  const L=await api('GET','/api/preuves');
  b.innerHTML=card('Exporter un dossier de preuves',(can('preuves','C')?'<label>Références (SIG-…, PV-…, ALP-…, RPL-…)</label><input id="pr_r"><label>Service destinataire</label><input id="pr_d"><label>Motif et base de la communication</label><input id="pr_m"><div style="margin-top:8px"><button id="pr_ok">Générer le lot horodaté et signé</button></div><div id="pr_x"></div>':''))+
  card('Communications effectuées',table(['Réf.','Date','Destinataire','Éléments','Motif','Empreinte SHA-256'],L.map(x=>[E(x.ref),dt(x.ts),E(x.destinataire),E(x.elements),E(x.motif),'<code style="font-size:11px">'+E(x.empreinte.slice(0,16))+'…</code>']),'Aucune communication.'));
  if(el('pr_ok'))el('pr_ok').onclick=()=>act(async()=>{if(!confirm('Ce dossier contient des données personnelles. Confirmer sa génération ?'))return;const r=await direct('POST','/api/preuves/export',{refs:el('pr_r').value,destinataire:el('pr_d').value,motif:el('pr_m').value});download(r.contenu.reference+'.json',r);go()},'pr_x')}

/* ====================== Sécurité et comptes ====================== */
window.vSecurite=function(v){
  tabsUI(v,'Sécurité & comptes','Double authentification, droits, comptes et terminaux, journal d’audit, réversibilité.','securite',[
    ['moi','Mon compte',tMe],['etat','Mise en production',tState,can('securite','R')],['audit','Journal d’audit',tAudit,can('securite','R')],['droits','Droits',tRights,ROLE==='admin'&&can('users','U')],['masse','Comptes en masse',tBulk,can('users','C')],['term','Terminaux',tTerm,can('terminaux','R')],['export','Réversibilité',tExport,can('export','R')]])};
async function tMe(b){
  if(!SES.tok){b.innerHTML=card('Mon compte','<p>Connectez-vous avec votre identifiant et votre mot de passe (bouton « Connexion ») pour changer le mot de passe ou activer la double authentification.</p>');return}
  const m=await direct('GET','/api/auth/mfa'),u=SES.user||{};
  b.innerHTML=(u.mustChange?msg('Mot de passe initial : changez-le maintenant.','err'):'')+card('Mot de passe','<label>Mot de passe actuel</label><input type="password" id="me_c" autocomplete="current-password"><label>Nouveau mot de passe (8 caractères minimum)</label><input type="password" id="me_n" autocomplete="new-password"><div style="margin-top:8px"><button id="me_ok">Changer</button></div><div id="me_m"></div>')+
  card('Double authentification (TOTP)','<div>État : '+(m.active?tag('Active','ok'):tag('Inactive',m.obligatoire?'bad':'warn'))+(m.obligatoire?' — obligatoire sur ce serveur':'')+'</div>'+(m.active?'<label>Mot de passe</label><input type="password" id="mf_p"><label>Code actuel</label><input id="mf_c" inputmode="numeric" maxlength="6"><div style="margin-top:8px"><button class="red" id="mf_off">Désactiver</button></div>':'<button id="mf_set">Configurer</button><div id="mf_box"></div>')+'<div id="mf_m"></div>');
  el('me_ok').onclick=()=>act(async()=>{await direct('POST','/api/auth/password',{current:el('me_c').value,password:el('me_n').value});SES.set(SES.tok,{...u,mustChange:false});el('me_m').innerHTML=msg('Mot de passe modifié.')},'me_m');
  if(el('mf_off'))el('mf_off').onclick=()=>act(async()=>{await direct('POST','/api/auth/mfa/disable',{password:el('mf_p').value,code:el('mf_c').value});go()},'mf_m');
  if(el('mf_set'))el('mf_set').onclick=()=>act(async()=>{const s=await direct('POST','/api/auth/mfa/setup',{});el('mf_box').innerHTML='<p>1. Scannez ce code avec une application d’authentification, ou saisissez la clé : <code>'+E(s.secret)+'</code></p>'+qrSvg(s.uri,180)+'<label>2. Saisissez le code à 6 chiffres affiché</label><input id="mf_code" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><div style="margin-top:8px"><button id="mf_on">Activer</button></div>';
    el('mf_on').onclick=()=>act(async()=>{await direct('POST','/api/auth/mfa/enable',{code:el('mf_code').value});go()},'mf_m')},'mf_m')}
async function tState(b){
  const e=await api('GET','/api/securite/etat');
  b.innerHTML=card('Contrôles avant mise en production',(e.pret?msg('Tous les contrôles applicatifs sont satisfaits.'):msg('Ce serveur n’est pas prêt pour la production.','err'))+table(['Contrôle','État','Action'],e.points.map(p=>[E(p.libelle),p.ok?tag('Conforme','ok'):tag('À faire','bad'),p.ok?'':'<code>'+E(p.action)+'</code>'])))+
  card('Interfaces',e.interfaces.map(i=>E(i.id)+' '+modeTag(i.mode)).join(' · '))+card('À organiser hors de l’application','<ul>'+e.hors_application.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>')}
async function tAudit(b){
  b.innerHTML=card('Journal d’audit chaîné','<div class="row"><div><label>Recherche</label><input id="au_q"></div><div style="flex:0"><button id="au_v">Vérifier l’intégrité</button></div></div><div id="au_m"></div><div id="au_l"></div>');
  const draw=async()=>{const L=await api('GET','/api/securite/audit?q='+encodeURIComponent(el('au_q').value));el('au_l').innerHTML=table(['Date','Action','Utilisateur','Avant / après','Empreinte'],L.map(a=>[dt(a.ts),E(a.text),E(a.nom||a.uid||'—'),a.detail?'<details><summary>voir</summary><pre style="white-space:pre-wrap;max-width:360px;font-size:11px">'+E(a.detail)+'</pre></details>':'','<code style="font-size:11px">'+E((a.hash||'').slice(0,12))+'</code>']))};
  let tm;el('au_q').oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>act(draw,'au_m'),300)};
  el('au_v').onclick=()=>act(async()=>{const r=await direct('GET','/api/securite/audit/verifier');el('au_m').innerHTML=r.integre?msg('Journal intègre : '+r.entrees+' entrées. Empreinte de tête : <code>'+E(r.empreinte_de_tete)+'</code><br><small>'+E(r.conseil)+'</small>'):msg('Anomalie à l’entrée n° '+r.premiere_anomalie.id+' : '+E(r.premiere_anomalie.motif),'err')},'au_m');await draw()}
async function tRights(b){
  const [r,s]=await Promise.all([api('GET','/api/rbac'),api('GET','/api/rbac/surcharges')]);
  b.innerHTML=card('Modifier un droit','<div class="row"><div><label>Profil</label><select id="rg_r">'+opts(Object.keys(r.rbac).filter(k=>k!=='consumer').map(k=>[k,r.roles[k]]),'manager')+'</select></div><div><label>Ressource</label><select id="rg_s">'+opts(Object.entries(r.resources))+'</select></div><div style="flex:0;min-width:200px"><label>Droits (ex. CRU+validate ; vide = aucun)</label><input id="rg_p"></div></div><div class="sub" id="rg_x"></div><button id="rg_ok">Appliquer</button> <button class="alt" id="rg_def">Rétablir la valeur d’origine</button><div id="rg_m"></div>')+
    card('Droits modifiés',table(['Profil','Ressource','Droits','Modifié le'],s.surcharges.map(o=>[E(r.roles[o.role]),E(r.resources[o.res]),E(o.perm||'aucun accès'),dt(o.ts)]),'Aucune modification : la matrice d’origine s’applique.'));
  const sync=()=>{const ro=el('rg_r').value,re=el('rg_s').value;el('rg_p').value=r.rbac[ro][re]||'';el('rg_x').textContent=(s.extras[re]||[]).length?'Droits spécifiques possibles : '+s.extras[re].join(', '):''};
  el('rg_r').onchange=sync;el('rg_s').onchange=sync;sync();
  const send=m=>act(async()=>{await direct(m,'/api/rbac/'+el('rg_r').value+'/'+el('rg_s').value,m==='PUT'?{perm:el('rg_p').value}:undefined);await refresh();go()},'rg_m');
  el('rg_ok').onclick=()=>{if(confirm('Modifier les droits de ce profil ?'))send('PUT')};el('rg_def').onclick=()=>send('DELETE')}
async function tBulk(b){
  b.innerHTML=card('Créer des comptes en masse (brigade d’inspection)','<div class="sub">Colonnes : prenom, nom, role (insp, verif, dp, manager), province, secteur, email, telephone. 200 lignes au maximum par fichier.</div><input type="file" id="bk_f" accept=".csv,.xlsx"> <button class="alt sm" id="bk_t">Modèle CSV</button><div id="bk_m"></div>');
  el('bk_t').onclick=()=>download('modele-comptes.csv','﻿prenom;nom;role;province;secteur;email;telephone\nJeanne;Exemple;insp;Kinshasa;Limete,Kalamu;;\n','text/csv');
  el('bk_f').onchange=e=>act(async()=>{const rows=await readRows(e.target.files[0]);if(!confirm('Créer '+rows.length+' compte(s) ?'))return;el('bk_m').innerHTML=msg('Création en cours…');const r=await direct('POST','/api/users/bulk',{rows});
    el('bk_m').innerHTML=msg(r.crees+' compte(s) créé(s), '+r.rejetes+' rejeté(s).<br>'+r.erreurs.map(E).join('<br>'))+(r.comptes.length?'<div class="err">'+E(r.avertissement)+'</div><button id="bk_dl">Télécharger les identifiants (une seule fois)</button>'+table(['Nom','Identifiant','Province'],r.comptes.map(c=>[E(c.nom),E(c.identifiant),E(c.province)])):'');
    if(el('bk_dl'))el('bk_dl').onclick=()=>download('identifiants-initiaux.csv','﻿nom;identifiant;mot_de_passe_initial;role;province\n'+r.comptes.map(c=>[c.nom,c.identifiant,c.mot_de_passe_initial,c.role,c.province].join(';')).join('\n'),'text/csv')},'bk_m')}
async function tTerm(b){
  const L=await api('GET','/api/terminaux');
  b.innerHTML=card('Terminaux de terrain','<div class="sub">Un terminal déclaré perdu ou révoqué n’accède plus aux fonctions professionnelles.</div>'+table(['Terminal','Utilisateur','Province','Dernier accès','Statut',''],L.map(t=>[E(t.libelle)+'<br><small>'+E(t.id.slice(0,13))+'</small>',E(t.utilisateur||'—'),E(t.prov),dt(t.dernier_acces),tag(t.statut,t.statut==='actif'?'ok':'bad'),can('terminaux','U')?(t.statut==='actif'?btn('Déclarer perdu','data-tm="'+E(t.id)+'" data-v="perdu"','sm red')+' '+btn('Révoquer','data-tm="'+E(t.id)+'" data-v="revoque"'):btn('Réactiver','data-tm="'+E(t.id)+'" data-v="actif"')):'']),'Aucun terminal enrôlé : l’enrôlement se fait depuis l’application mobile (espace Pro).'));
  on('[data-tm]',x=>act(async()=>{if(!confirm('Changer le statut de ce terminal ?'))return;await api('PATCH','/api/terminaux/'+encodeURIComponent(x.dataset.tm),{statut:x.dataset.v});go()}),b)}
async function tExport(b){
  const d=await api('GET','/api/export/dictionnaire');
  b.innerHTML=card('Réversibilité : dictionnaire et export complet','<button class="alt" id="ex_d">Télécharger le dictionnaire de données</button><label>Motif de l’export complet (le fichier contient des données personnelles)</label><input id="ex_m"><div style="margin-top:8px"><button id="ex_ok">Exporter toutes les données (JSON)</button></div><div id="ex_x"></div>')+
  card('Dictionnaire ('+d.tables.length+' tables, moteur '+E(d.moteur)+')',table(['Table','Description','Colonnes','Lignes'],d.tables.map(t=>['<code>'+E(t.table)+'</code>',E(t.description),'<small>'+t.colonnes.map(c=>E(c.nom)).join(', ')+'</small>',nb(t.lignes)])));
  el('ex_d').onclick=()=>download('e-pharma-dictionnaire.json',d);
  el('ex_ok').onclick=()=>act(async()=>{if(!confirm('Exporter toutes les données, y compris les données personnelles ?'))return;el('ex_x').innerHTML=msg('Préparation…');const r=await direct('POST','/api/export/complet',{motif:el('ex_m').value});download('e-pharma-export-'+new Date().toISOString().slice(0,10)+'.json',r);el('ex_x').innerHTML=msg('Export généré.')},'ex_x')}
/* Bouton d'en-tête : synchronisation immédiate avec la cartographie ACOREP en ligne (mêmes droits que l'onglet « Terrain & cartographie ») */
(()=>{const ref=$('#authBtn');if(!ref)return;
  const b=document.createElement('button');b.id='acrSyncTop';b.className='navb';const libelle=t=>{b.innerHTML='⟳ <span class="lbl">'+t+'</span>'};libelle('ACOREP');b.setAttribute('aria-label','Synchroniser avec la cartographie ACOREP');b.title='Synchroniser avec la cartographie ACOREP';ref.after(b);
  const show=()=>{b.style.display=['admin','dg','dga','manager'].includes(ROLE)?'':'none'};
  const rendre=window.go;window.go=function(){show();return rendre.apply(this,arguments)};show();
  b.onclick=async()=>{if(!confirm('Lire maintenant la cartographie ACOREP en ligne et mettre à jour le registre des établissements ?'))return;
    b.disabled=true;libelle('Synchronisation…');
    try{const r=await direct('POST','/api/acorep/sync-now');if(r.ok){await refresh();go()}alert((r.ok?'Synchronisation ACOREP : ':'Synchronisation impossible : ')+r.message+(r.recus?' ('+r.recus+' établissements lus)':''))}
    catch(e){alert('Synchronisation impossible : '+e.message)}
    finally{b.disabled=false;libelle('ACOREP')}}})();
})();

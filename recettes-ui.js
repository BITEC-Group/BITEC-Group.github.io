/* Console : recouvrement des droits, taxes et redevances (chargé après le script principal : réutilise api, head, tag, msg, openM, formModal, can, ROLES, MODS…). */
(function(){
'use strict';
const ROLS=['admin','dg','dga','dp','manager','insp'];
const E=esc,el=id=>document.getElementById(id);
const m$=v=>v===null||v===undefined?'—':Number(v).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' $';
const day=s=>s?new Date(String(s).slice(0,10)+'T12:00:00').toLocaleDateString('fr-FR'):'—';
const table=(H,rows,vide)=>rows.length?'<div class="scroll"><table><tr>'+H.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+(c??'')+'</td>').join('')+'</tr>').join('')+'</table></div>':'<div class="sub" style="margin-top:8px">'+(vide||'Aucun élément.')+'</div>';
const card=(t,b)=>'<div class="card" style="margin-top:14px">'+(t?'<h3>'+t+'</h3>':'')+b+'</div>';
const opts=(L,cur)=>L.map(([v,l])=>'<option value="'+E(v)+'"'+(String(v)===String(cur??'')?' selected':'')+'>'+E(l)+'</option>').join('');
const on=(root,sel,fn)=>root.querySelectorAll(sel).forEach(b=>b.onclick=ev=>{ev.preventDefault();fn(b)});
const TONE={taxee:'warn',renvoyee:'bad',ordonnancee:'info',prise_en_charge:'info',partielle:'warn',soldee:'ok',annulee:'grey'};
const today=()=>new Date().toISOString().slice(0,10);

/* Les écritures financières ne sont jamais mises en file hors ligne */
async function send(method,url,body){
  const h={'content-type':'application/json','x-role':ROLE,'x-uid':PID};const u=USERID();if(u)h['x-user']=u;if(SES.tok)h.authorization='Bearer '+SES.tok;
  let r;try{r=await fetch((window.API_BASE||'')+url,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)})}catch{throw new Error('Hors ligne : cette action nécessite une connexion')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('Erreur '+r.status));return j}

let TAB='notes',REF=null;const F={statut:'',circuit:''};
const ben=k=>REF.beneficiaires[k]||k;
const parts=P=>P.map(([b,p])=>E(ben(b))+' '+p+' %').join('<br>');
const ventil=V=>table(['Bénéficiaire','Clé','Montant'],V.map(v=>[E(ben(v.beneficiaire)),v.pct===undefined?'':v.pct+' %',m$(v.montant)]));

window.vRecettes=async function(v){
  v.innerHTML=head('Recouvrement des droits, taxes et redevances','Chargement…');
  try{REF=await api('GET','/api/recettes/bareme')}catch(e){v.innerHTML=head('Recouvrement','')+msg(E(e.message),'err');return}
  const T=[['notes','Notes',tNotes],['simu','Simulateur',tSimu],['suivi','Suivi & ventilation',tSuivi],['cats','Catégories & clés',tCats],['bareme','Barème',tBareme],['params','Cours BCC & paramètres',tParams]];
  v.innerHTML=head('Recouvrement des droits, taxes et redevances','Taxation → ordonnancement → prise en charge → paiement → certification → ventilation. E-Pharma n’encaisse et ne vire aucun fonds.')+
    '<div class="err">'+E(REF.avertissement)+'</div><div class="row" style="flex-wrap:wrap;gap:6px;justify-content:flex-start;margin-top:8px" role="tablist">'+T.map(t=>'<button role="tab" aria-selected="'+(t[0]===TAB)+'" class="sm'+(t[0]===TAB?'':' alt')+'" style="flex:0 0 auto" data-t="'+t[0]+'">'+t[1]+'</button>').join('')+'</div><div id="rcBody"></div>';
  on(v,'[data-t]',b=>{TAB=b.dataset.t;go()});
  const body=el('rcBody');
  if(!REF.categories){v.querySelector('[data-t="cats"]')?.remove();if(TAB==='cats')TAB='notes'}   // serveur pas encore redémarré
  try{await T.find(t=>t[0]===TAB)[2](body)}catch(e){body.innerHTML=msg(E(e.message),'err')}};

/* ---------- Notes ---------- */
async function tNotes(b){
  const qs=new URLSearchParams(Object.entries(F).filter(([,x])=>x)).toString(),L=await api('GET','/api/recettes/notes'+(qs?'?'+qs:''));
  const sel=(id,key,all,list)=>'<div><label>'+all+'</label><select id="'+id+'" data-f="'+key+'">'+opts([['','Tous'],...list],F[key])+'</select></div>';
  b.innerHTML=card('','<div class="row">'+sel('rc_s','statut','Statut',Object.entries(REF.statuts))+sel('rc_c','circuit','Circuit',[['DGRAD','DGRAD (note de perception)'],['PROPRE','Ressource propre (note de débit)']])+'</div>'+
    (can('recettes','C')?'<button id="rc_new">Nouvelle note de taxation</button>':''))+
    card(L.length+' note(s)',table(['N°','Redevable','Acte','Montant','Reste dû','Statut',''],L.map(n=>[
      '<b>'+E(n.numero||n.ref)+'</b><br><small>'+E(n.circuit)+' · '+E(n.prov)+'</small>',E(n.redevable),E(n.libelle),m$(n.montant),
      n.situation?m$(n.situation.reste)+(n.situation.en_retard?' '+tag('En retard','bad'):''):'—',
      tag(n.statut_label,TONE[n.statut])+(n.provisoire?' '+tag('Provisoire','warn'):''),'<button class="sm alt" data-n="'+n.id+'">Ouvrir</button>']),'Aucune note.'));
  b.querySelectorAll('[data-f]').forEach(s=>s.onchange=()=>{F[s.dataset.f]=s.value;go()});
  on(b,'[data-n]',x=>openNote(+x.dataset.n));
  if(el('rc_new'))el('rc_new').onclick=newNote}

/* Champs de liquidation selon l'acte (note, correction, simulateur) */
function champs(a,p){
  if(a.base==='pct')return '<label>Valeur de l’assiette (USD) — CIF ou valeur expertisée</label><input id="'+p+'_base" type="number" min="0" step="0.01">'+
    (a.taux!==null?'<div class="sub">Taux fixé : '+a.taux+' %'+(a.quotite!==100?' × quotité '+a.quotite+' %':'')+'</div>':a.taux_min!==null?'<label>Taux (%) entre '+a.taux_min+' et '+a.taux_max+'</label><input id="'+p+'_taux" type="number" step="0.01">':'<div class="err">Taux non fixé : à renseigner dans le barème.</div>');
  return (a.montant!==null?'<div class="sub">Montant unitaire fixé : '+m$(a.montant)+'</div>':'<label>Montant unitaire (USD) entre '+a.montant_min+' et '+a.montant_max+'</label><input id="'+p+'_mt" type="number" step="0.01">')+
    '<label>Quantité (dossiers, cartes…)</label><input id="'+p+'_qte" type="number" min="1" step="1" value="1">'}
function saisie(p){const o={};for(const [id,k] of [['base','base_usd'],['taux','taux'],['mt','montant'],['qte','quantite']]){const e=el(p+'_'+id);if(e&&e.value!=='')o[k]=+e.value}return o}
function acteSelect(p,usable){
  const L=REF.actes.filter(usable);
  return '<label>Acte générateur</label><select id="'+p+'_acte">'+opts(L.map(a=>[a.code,a.libelle]))+'</select><div id="'+p+'_ch"></div>'}
function bindActe(p){
  const draw=()=>{const a=REF.actes.find(x=>x.code===el(p+'_acte').value);
    el(p+'_ch').innerHTML='<div class="sub">'+(a.circuit==='DGRAD'?'Circuit DGRAD : note de perception':'Ressource propre : note de débit')+' · '+E(a.source)+(a.reserve?'<br><b>Réserve :</b> '+E(a.reserve):'')+'</div>'+champs(a,p)};
  el(p+'_acte').onchange=draw;draw()}

function newNote(){
  const types=Object.entries(REF.types).filter(([k])=>k!=='office'||can('recettes','ordonnancer'));
  openM('<h3>Nouvelle note de taxation</h3>'+acteSelect('nn',a=>a.actif&&a.module!=='imports')+
    '<label>Redevable (nom ou raison sociale)</label><input id="nn_red"><div class="row"><div><label>NIF</label><input id="nn_nif"></div><div><label>Province</label><select id="nn_prov">'+opts(PROVS.map(p=>[p[0],p[0]]),SCOPE||'Kinshasa')+'</select></div></div>'+
    '<label>Adresse</label><input id="nn_adr"><label>Référence du dossier (facultative)</label><input id="nn_dos"><label>Type</label><select id="nn_type">'+opts(types)+'</select><label>Motif (régularisation ou d’office)</label><input id="nn_motif">'+
    '<div style="margin-top:10px"><button id="nn_ok">Liquider</button> <button class="alt" onclick="closeM()">Annuler</button></div><div id="nn_msg"></div>');
  bindActe('nn');
  el('nn_ok').onclick=async()=>{try{const n=await send('POST','/api/recettes/notes',{acte:el('nn_acte').value,...saisie('nn'),redevable:el('nn_red').value,nif:el('nn_nif').value,prov:el('nn_prov').value,adresse:el('nn_adr').value,dossier:el('nn_dos').value,type_note:el('nn_type').value,motif:el('nn_motif').value});
    go();openNote(n.id)}catch(e){el('nn_msg').innerHTML=msg(E(e.message),'err')}}}

async function openNote(id){
  let n;try{n=await api('GET','/api/recettes/notes/'+id)}catch(e){return fail(e)}
  const s=n.situation,payable=(n.circuit==='DGRAD'?['prise_en_charge','partielle']:['ordonnancee','partielle']).includes(n.statut),vivants=n.paiements.filter(p=>p.statut!=='rejete');
  const A=[],add=(cond,k,l)=>{if(cond)A.push('<button class="sm'+(A.length?' alt':'')+'" data-a="'+k+'">'+l+'</button>')};
  add(n.statut==='taxee'&&can('recettes','ordonnancer'),'ordo','Ordonnancer');
  add(n.statut==='taxee'&&can('recettes','ordonnancer'),'renvoi','Renvoyer');
  add(n.statut==='renvoyee'&&can('recettes','U'),'corr','Corriger');
  add(n.circuit==='DGRAD'&&n.statut==='ordonnancee'&&can('recettes','recouvrer'),'charge','Prendre en charge');
  add(payable&&can('recettes','recouvrer'),'pay','Enregistrer un paiement');
  add(n.numero&&!n.reception&&n.statut!=='annulee'&&can('recettes','U'),'recu','Date de réception');
  add(['ordonnancee','prise_en_charge'].includes(n.statut)&&!vivants.length&&can('recettes','ordonnancer'),'ech','Échelonner');
  add(!!n.numero,'doc','Imprimer');
  add(n.statut!=='annulee'&&!vivants.length&&can('recettes','annuler'),'annul','Annuler la note');
  openM('<h3>'+E(n.numero||n.ref)+' '+tag(n.statut_label,TONE[n.statut])+(n.provisoire?' '+tag('Provisoire','warn'):'')+'</h3>'+
    '<div class="sub">'+E(n.libelle)+'<br><b>'+E(n.redevable)+'</b>'+(n.nif?' · NIF '+E(n.nif):'')+' · '+E(n.prov)+' · '+E(n.type_label)+(n.motif?' : '+E(n.motif):'')+'<br>'+E(n.calcul.formule)+' = <b>'+m$(n.montant)+'</b>'+(n.logirad?' · LOGIRAD '+E(n.logirad):'')+(n.annulation?'<br>Annulation : '+E(n.annulation):'')+'</div>'+
    (s?'<div class="sub">Reçue le '+day(n.reception)+' · échéance '+day(s.echeance)+' · pénalités '+m$(s.penalite)+' ('+n.penalite_taux+' % par jour) · payé '+m$(s.paye)+' · <b>reste '+m$(s.reste)+'</b></div>':'')+
    (n.echeancier?table(['Échéance','Tranche'],n.echeancier.map(t=>[day(t.echeance),m$(t.montant)])):'')+
    '<div style="margin:8px 0;display:flex;gap:6px;flex-wrap:wrap">'+A.join('')+'</div><div id="rn_msg"></div>'+
    '<h4>Paiements</h4>'+table(['Valeur','Montant','Banque / référence','Statut',''],n.paiements.map(p=>[day(p.jour),m$(p.montant)+(p.devise==='CDF'?'<br><small>'+Number(p.montant_devise).toLocaleString('fr-FR')+' CDF à '+p.cours+'</small>':''),E(p.banque)+'<br><small>'+E(p.ref_bancaire)+'</small>',
      tag(p.statut==='certifie'?'Certifié':p.statut==='rejete'?'Rejeté':'Déclaré',p.statut==='certifie'?'ok':p.statut==='rejete'?'bad':'warn'),
      p.statut==='declare'&&can('recettes','recouvrer')?'<button class="sm" data-cert="'+p.id+'">Certifier</button> <button class="sm alt" data-rej="'+p.id+'">Rejeter</button>':'']),'Aucun paiement.')+
    '<h4>'+(n.ventilation.length?'Répartition appliquée':'Clé figée à la taxation, appliquée une fois la note intégralement encaissée et certifiée')+'</h4>'+
    (n.ventilation.length?table(['Bénéficiaire','Clé','Nature','Montant','Reversement'],n.ventilation.map(x=>[E(ben(x.beneficiaire)),x.pct+' %',x.nature==='penalite'?'Pénalité':'Principal',m$(x.montant),x.statut==='reverse'?tag('Reversé','ok')+' '+E(x.ref_reversement):tag('À reverser','warn')])):'<div class="sub">'+parts(n.parts)+'</div>')+
    '<h4>Historique</h4>'+table(['Date','Étape','Agent','Détail'],n.historique.map(h=>[new Date(h.ts).toLocaleString('fr-FR'),E(REF.statuts[h.statut]||h.statut),E(h.par),E(h.note)]))+
    '<div style="margin-top:10px"><button class="alt" onclick="closeM()">Fermer</button></div>');
  const root=el('mbody'),url='/api/recettes/notes/'+id;
  const step=async fn=>{try{await fn();go();openNote(id)}catch(e){if(el('rn_msg'))el('rn_msg').innerHTML=msg(E(e.message),'err')}};
  const ask=(title,fields,method,path,map)=>formModal(title,fields,async v=>{await send(method,path,map?map(v):v);setTimeout(()=>openNote(id),0)});
  const act={
    ordo:()=>ask('Ordonnancer la note',[['logirad','Référence LOGIRAD (facultative)']],'POST',url+'/ordonnancer'),
    renvoi:()=>ask('Renvoyer au taxateur',[['motif','Motif du renvoi']],'POST',url+'/renvoyer'),
    corr:()=>{const a=REF.actes.find(x=>x.code===n.acte);openM('<h3>Corriger '+E(n.ref)+'</h3>'+champs(a,'cr')+'<div style="margin-top:10px"><button id="cr_ok">Reliquider</button> <button class="alt" onclick="closeM()">Annuler</button></div><div id="rn_msg"></div>');
      el('cr_ok').onclick=()=>step(()=>send('POST',url+'/corriger',saisie('cr')))},
    charge:()=>step(()=>send('POST',url+'/prise-en-charge',{})),
    pay:()=>ask('Paiement sur relevé bancaire',[['jour','Date de valeur','date',today()],['devise','Devise','select','USD',[['USD','USD'],['CDF','CDF (cours BCC du jour de valeur)']]],['montant','Montant','number'],['banque','Banque agréée'],['ref_bancaire','Référence bancaire']],'POST',url+'/paiements'),
    recu:()=>ask('Réception par le redevable',[['jour','Date de réception','date',today()]],'POST',url+'/reception'),
    ech:()=>ask('Paiement échelonné',[['lignes','Tranches : AAAA-MM-JJ=montant, séparées par ;'],['motif','Motif de l’autorisation']],'POST',url+'/echeancier',v=>({motif:v.motif,tranches:v.lignes.split(';').filter(x=>x.trim()).map(x=>{const [d,m]=x.split('=');return{echeance:(d||'').trim(),montant:+String(m||'').trim().replace(',','.')}})})),
    annul:()=>ask('Annuler la note',[['motif','Motif'],['autorisation','Autorisation du Ministre des Finances (circuit DGRAD)']],'POST',url+'/annuler'),
    doc:async()=>{try{const r=await api('GET',url+'/lien');window.open(r.url,'_blank','noopener')}catch(e){el('rn_msg').innerHTML=msg(E(e.message),'err')}}};
  on(root,'[data-a]',x=>act[x.dataset.a]());
  on(root,'[data-cert]',x=>step(()=>send('POST','/api/recettes/paiements/'+x.dataset.cert+'/certifier',{})));
  on(root,'[data-rej]',x=>ask('Rejeter le paiement',[['motif','Motif du rejet']],'POST','/api/recettes/paiements/'+x.dataset.rej+'/rejeter'))}

/* ---------- Simulateur ---------- */
function tSimu(b){
  b.innerHTML=card('Simuler une liquidation (rien n’est enregistré)',acteSelect('sm',a=>a.actif)+'<label>Province</label><select id="sm_prov">'+opts(PROVS.map(p=>[p[0],p[0]]),SCOPE||'Kinshasa')+'</select><div style="margin-top:8px"><button id="sm_ok">Calculer</button></div><div id="sm_out"></div>');
  bindActe('sm');
  el('sm_ok').onclick=async()=>{try{const r=await send('POST','/api/recettes/simuler',{prov:el('sm_prov').value,lignes:[{acte:el('sm_acte').value,...saisie('sm')}]}),l=r.lignes[0];
    el('sm_out').innerHTML=msg(E(l.formule)+' = <b>'+m$(l.montant)+'</b>'+(l.provisoire?' — tarif ou clé à confirmer':''))+ventil(l.ventilation)}catch(e){el('sm_out').innerHTML=msg(E(e.message),'err')}}}

/* ---------- Suivi ---------- */
let EX=null;
async function tSuivi(b){
  EX=EX||new Date().getFullYear();
  const t=await api('GET','/api/recettes/tableau?exercice='+EX);
  b.innerHTML=card('','<div class="row"><div><label>Exercice</label><input id="sv_ex" type="number" value="'+EX+'"></div></div><button class="alt sm" id="sv_csv">Exporter le registre (CSV)</button><div class="sub">Périmètre : '+E(t.perimetre)+(t.provisoires?' · '+t.provisoires+' note(s) provisoire(s)':'')+'</div>')+
    card('Par entité et circuit',table(['Entité','Circuit','Notes','Constaté','Ordonnancé','Déclaré','Certifié','Pénalités','Reste dû'],t.par_entite.map(g=>[E(g.entite),E(g.circuit),g.notes,m$(g.constate),m$(g.ordonnance),m$(g.declare),m$(g.certifie),m$(g.penalites),m$(g.reste)])))+
    card('Répartition (notes intégralement encaissées et certifiées)',table(['Bénéficiaire','À reverser','Reversé'],t.par_beneficiaire.map(x=>[E(ben(x.beneficiaire)),m$(x.a_reverser),m$(x.reverse)]))+(can('recettes','recouvrer')&&!SCOPE?'<button class="sm" id="sv_rev">Enregistrer un reversement</button>':''))+
    (t.importations&&t.importations.length?card('Quote-part des importations (module Importations, non additionnée ci-dessus)',table(['Compte','Montant'],t.importations.map(x=>[E(x.beneficiaire),m$(x.montant)]))):'');
  el('sv_ex').onchange=e=>{EX=+e.target.value;go()};
  el('sv_csv').onclick=async()=>{try{const h={'x-role':ROLE,'x-uid':PID};const u=USERID();if(u)h['x-user']=u;if(SES.tok)h.authorization='Bearer '+SES.tok;
    const r=await fetch((window.API_BASE||'')+'/api/recettes/export.csv?exercice='+EX,{headers:h});if(!r.ok)throw new Error('Export refusé');
    const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='registre-recettes-'+EX+'.csv';document.body.appendChild(a);a.click();a.remove()}catch(e){fail(e)}};
  if(el('sv_rev'))el('sv_rev').onclick=()=>formModal('Reversement effectué (hors E-Pharma)',[['beneficiaire','Bénéficiaire','select',t.par_beneficiaire[0]?.beneficiaire,Object.entries(REF.beneficiaires)],['mois','Mois d’encaissement (AAAA-MM)','text',today().slice(0,7)],['reference','Référence du virement']],v=>send('POST','/api/recettes/reversements',v))}

/* ---------- Catégories de recettes et clés de répartition ---------- */
const stat=s=>s==='confirme'?tag('Confirmé','ok'):tag('À confirmer','warn');
const ST=[['a_confirmer','À confirmer'],['confirme','Confirmé sur le texte cité']];
const ORIGINE={actes:'Notes de ce module',imports:'Module Importations',amendes:'Procès-verbaux'};
const catNom=code=>(REF.categories||[]).find(c=>c.code===code)?.libelle||code||'—';

/* Saisie d'une clé : une case par bénéficiaire, total contrôlé en direct */
function saisieParts(allowed,P){
  const cur=Object.fromEntries(P||[]);
  return '<table><tr><th>Bénéficiaire</th><th>Part (%)</th></tr>'+allowed.map(b=>'<tr><td>'+E(ben(b))+'</td><td><input type="number" min="0" max="100" step="0.01" aria-label="Part de '+E(ben(b))+'" data-part="'+E(b)+'" value="'+(cur[b]??'')+'"></td></tr>').join('')+'<tr><td><b>Total</b></td><td id="kp_tot"></td></tr></table>'}
const lireParts=()=>[...document.querySelectorAll('[data-part]')].filter(i=>+i.value>0).map(i=>[i.dataset.part,+i.value]);
function suivreTotal(){const f=()=>{const t=Math.round(lireParts().reduce((a,p)=>a+p[1],0)*100)/100;el('kp_tot').innerHTML=tag(t+' %',t===100?'ok':'bad')};
  document.querySelectorAll('[data-part]').forEach(i=>i.oninput=f);f()}
const beneficiairesDe=origine=>Object.keys(REF.beneficiaires).filter(b=>origine!=='imports'||['ACOREP','MIN_SANTE','CNCSU'].includes(b));
const champsCle=()=>'<label>Texte légal ou décision qui fonde la clé</label><input id="kp_src"><label>Statut</label><select id="kp_st">'+opts(ST,'a_confirmer')+'</select>';
function modale(title,body,onSave){
  openM('<h3>'+title+'</h3>'+body+'<div style="margin-top:10px"><button id="kp_ok">Enregistrer</button></div><div id="kp_msg"></div>');
  el('kp_ok').onclick=async()=>{try{await onSave();closeM();go()}catch(e){el('kp_msg').innerHTML=msg(E(e.message),'err')}}}

function publierCle(c){
  modale('Nouvelle clé — '+E(c.libelle),'<div class="sub">La nouvelle clé s’applique à partir de sa date d’effet. Les titres déjà émis et les écritures passées ne changent pas.</div>'+
    saisieParts(beneficiairesDe(c.origine),c.en_vigueur.parts)+'<label>Date d’effet</label><input id="kp_eff" type="date" min="'+REF.aujourdhui+'" value="'+REF.aujourdhui+'">'+champsCle(),
    ()=>send('POST','/api/recettes/categories/'+c.code+'/repartitions',{parts:lireParts(),effet:el('kp_eff').value,source:el('kp_src').value,statut:el('kp_st').value}));
  suivreTotal()}
function nouvelleCategorie(){
  modale('Nouvelle catégorie de recettes','<label>Code (ex. INSPECTIONS)</label><input id="kp_code"><label>Libellé</label><input id="kp_lib"><label>Description</label><input id="kp_desc">'+saisieParts(beneficiairesDe('actes'),[])+champsCle(),
    ()=>send('POST','/api/recettes/categories',{code:el('kp_code').value,libelle:el('kp_lib').value,description:el('kp_desc').value,parts:lireParts(),source:el('kp_src').value,statut:el('kp_st').value}));
  suivreTotal()}
function historique(c){
  openM('<h3>Historique — '+E(c.libelle)+'</h3>'+table(['Effet','Parts','Texte','Statut','Publiée par',''],c.versions.map(v=>[
    (v.effet<'2001'?'Origine':day(v.effet))+(v.id===c.en_vigueur.id?' '+tag('En vigueur','ok'):v.effet>REF.aujourdhui?' '+tag('Programmée','info'):''),parts(v.parts),'<small>'+E(v.source)+'</small>',stat(v.statut),E(v.par),
    REF.superadmin&&v.effet>REF.aujourdhui?'<button class="sm alt" data-del="'+v.id+'">Retirer</button>':'']))+'<div id="kp_msg"></div>');
  on(el('mbody'),'[data-del]',async x=>{if(!confirm('Retirer cette clé programmée ?'))return;try{await send('DELETE','/api/recettes/repartitions/'+x.dataset.del);closeM();go()}catch(e){el('kp_msg').innerHTML=msg(E(e.message),'err')}})}

function tCats(b){
  const sa=REF.superadmin,bt=(k,v,l)=>'<button class="sm alt" data-'+k+'="'+E(v)+'">'+l+'</button> ';
  b.innerHTML=card('Catégories de recettes',(sa?'<button class="sm" id="ct_new">Nouvelle catégorie</button> <button class="sm alt" id="ct_ben">Ajouter un bénéficiaire</button>':'<div class="sub">Consultation. Seul le superadministrateur modifie les catégories et les clés.</div>')+
    table(['Catégorie','Alimentée par','Clé en vigueur','Texte et statut',''],REF.categories.map(c=>{const v=c.en_vigueur,next=c.versions.filter(x=>x.effet>REF.aujourdhui).pop(),n=REF.actes.filter(a=>a.categorie===c.code).length;
      return['<b>'+E(c.libelle)+'</b>'+(c.actif?'':' '+tag('Désactivée','grey'))+'<br><small>'+E(c.description||'')+'</small>',E(ORIGINE[c.origine])+(n?'<br><small>'+n+' acte(s)</small>':''),parts(v.parts)+(next?'<br>'+tag('Nouvelle clé au '+day(next.effet),'info'):''),
        '<small>'+E(v.source)+'</small><br>'+stat(v.statut),(sa?bt('cle',c.code,'Nouvelle clé')+bt('ed',c.code,'Modifier'):'')+bt('hist',c.code,'Historique')]})));
  const cat=code=>REF.categories.find(c=>c.code===code);
  on(b,'[data-cle]',x=>publierCle(cat(x.dataset.cle)));
  on(b,'[data-hist]',x=>historique(cat(x.dataset.hist)));
  on(b,'[data-ed]',x=>{const c=cat(x.dataset.ed);formModal('Modifier la catégorie',[['libelle','Libellé','text',c.libelle],['description','Description','text',c.description],['actif','Catégorie active','check',c.actif]],v=>send('PATCH','/api/recettes/categories/'+c.code,v))});
  if(el('ct_new'))el('ct_new').onclick=nouvelleCategorie;
  if(el('ct_ben'))el('ct_ben').onclick=()=>formModal('Nouveau bénéficiaire',[['code','Code (ex. FONDS_SANTE)'],['libelle','Libellé']],v=>send('POST','/api/recettes/beneficiaires',v))}

/* ---------- Barème des actes ---------- */
/* Création d'un acte : les champs affichés suivent le mode de calcul choisi */
function nouvelActe(){
  const cats=REF.categories.filter(c=>c.origine==='actes'&&c.actif).map(c=>[c.code,c.libelle]);
  const champ=(k,l,type)=>'<label for="na_'+k+'">'+l+'</label><input id="na_'+k+'"'+(type?' type="'+type+'" step="any" min="0"':'')+'>';
  const choix=(k,l,L)=>'<label for="na_'+k+'">'+l+'</label><select id="na_'+k+'">'+opts(L)+'</select>';
  modale('Nouvel acte de recettes',champ('code','Code (ex. INSPECTION_SITE)')+champ('libelle','Libellé')+choix('categorie','Catégorie de recettes (fixe la clé de répartition)',[['','— choisir —'],...cats])+
    choix('entite','Service d’assiette',Object.entries(REF.entites))+choix('circuit','Circuit',[['PROPRE','Ressource propre (note de débit)'],['DGRAD','DGRAD (note de perception)']])+
    choix('base','Mode de calcul',[['forfait','Montant en USD'],['pct','Pourcentage d’une valeur']])+
    '<div id="na_f">'+champ('montant','Montant fixe (USD)','number')+'<div class="sub">ou une fourchette :</div>'+champ('montant_min','Montant minimum (USD)','number')+champ('montant_max','Montant maximum (USD)','number')+'</div>'+
    '<div id="na_p">'+champ('taux','Taux fixe (%)','number')+'<div class="sub">ou une fourchette :</div>'+champ('taux_min','Taux minimum (%)','number')+champ('taux_max','Taux maximum (%)','number')+champ('quotite','Quotité de l’assiette (%) — 100 si vide','number')+'</div>'+
    '<label><input id="na_penalite" type="checkbox" style="width:auto"> Pénalité de retard applicable</label>'+champ('source','Texte légal ou décision qui fonde l’acte')+champ('reserve','Réserve (facultatif)')+choix('statut','Statut',ST),
    ()=>{const v={penalite:el('na_penalite').checked};for(const k of ['code','libelle','categorie','entite','circuit','base','montant','montant_min','montant_max','taux','taux_min','taux_max','quotite','source','reserve','statut'])v[k]=el('na_'+k).value.trim();return send('POST','/api/recettes/actes',v)});
  const voir=()=>{const p=el('na_base').value==='pct';el('na_p').style.display=p?'':'none';el('na_f').style.display=p?'none':''};
  el('na_base').onchange=voir;voir()}

const tarif=a=>a.base==='pct'?(a.taux!==null?a.taux+' %':a.taux_min!==null?a.taux_min+' à '+a.taux_max+' %':'non fixé')+(a.quotite!==100?' × '+a.quotite+' %':''):a.montant!==null?m$(a.montant):a.montant_min+' à '+a.montant_max+' USD';
function tBareme(b){
  const cfg=can('recettes','config');
  b.innerHTML=card('Actes générateurs',(REF.superadmin?'<button class="sm" id="ac_new">Nouvel acte</button>':'')+table(['Acte','Catégorie','Tarif','Circuit','Source et réserve','Statut',''],REF.actes.map(a=>[E(a.libelle)+(a.actif?'':' '+tag('Désactivé','grey')),E(catNom(a.categorie)),tarif(a),E(a.circuit),'<small>'+E(a.source)+(a.reserve?'<br><b>Réserve :</b> '+E(a.reserve):'')+'</small>',stat(a.statut),cfg?'<button class="sm alt" data-ac="'+a.code+'">Modifier</button>':''])))+
    (REF.cles?card('Clés de répartition',table(['Clé','Parts','Statut'],REF.cles.map(c=>[E(c.libelle),parts(c.parts),stat(c.statut)]))):'');   // serveur pas encore redémarré
  if(el('ac_new'))el('ac_new').onclick=nouvelActe;
  on(b,'[data-ac]',x=>{const a=REF.actes.find(y=>y.code===x.dataset.ac);
    const K=a.base==='pct'?[['taux','Taux fixe (%)'],['taux_min','Taux minimum (%)'],['taux_max','Taux maximum (%)'],['quotite','Quotité de l’assiette (%)']]:[['montant','Montant fixe (USD)'],['montant_min','Montant minimum (USD)'],['montant_max','Montant maximum (USD)']];
    const cats=REF.superadmin&&!a.module?[['categorie','Catégorie de recettes','select',a.categorie,REF.categories.filter(c=>c.origine==='actes').map(c=>[c.code,c.libelle])]]:[];
    const sa=REF.superadmin?[['libelle','Libellé','text',a.libelle],['penalite','Pénalité de retard applicable','check',!!a.penalite]]:[];
    formModal(E(a.libelle),[...sa,...K.map(([k,l])=>[k,l,'text',a[k]??'']),...cats,['circuit','Circuit','select',a.circuit,[['DGRAD','DGRAD'],['PROPRE','Ressource propre']]],['source','Référence du texte légal','text',a.source],['statut','Statut','select',a.statut,ST],['actif','Acte actif','check',!!a.actif]],
      v=>{for(const [k] of K)v[k]=String(v[k]).trim().replace(',','.');return send('PATCH','/api/recettes/actes/'+a.code,v)})})}

/* ---------- Cours et paramètres ---------- */
function tParams(b){
  const p=REF.params;
  b.innerHTML=card('Cours officiel BCC (CDF pour 1 USD)',(can('recettes','recouvrer')?'<button class="sm" id="pm_c">Saisir un cours</button>':'')+table(['Jour','Cours','Source'],REF.cours.map(c=>[day(c.jour),Number(c.cdf_par_usd).toLocaleString('fr-FR'),E(c.source)]),'Aucun cours saisi : les paiements en CDF sont refusés.'))+
    card('Pénalités de retard (redevances ACOREP)','<div class="sub">'+p.penalite_taux_jour+' % du principal impayé par jour, au-delà de '+p.delai_jours+' jours après réception. Valeurs citées à l’article 12 de l’arrêté 058/2023, non vérifiées.</div>'+(can('recettes','config')?'<button class="sm alt" id="pm_p">Modifier</button>':''))+
    card('ACOREP : siège et antennes','<div class="sub">Modèle centralisé : les redevances sont encaissées au siège ; les antennes fonctionnent sur dotations, sans retenue à la source.</div>');
  if(el('pm_c'))el('pm_c').onclick=()=>formModal('Cours BCC',[['jour','Jour','date',today()],['cdf_par_usd','CDF pour 1 USD','number'],['source','Source (publication BCC)']],v=>send('PUT','/api/recettes/cours',v));
  if(el('pm_p'))el('pm_p').onclick=()=>formModal('Pénalités',[['penalite_taux_jour','Taux par jour (%)','number',p.penalite_taux_jour],['delai_jours','Délai de paiement (jours)','number',p.delai_jours]],v=>send('PUT','/api/recettes/params',v))}

/* ---------- Rapport des recettes en tête du tableau de bord (direction) ---------- */
let DX=null;
async function rapport(v){
  if(!can('recettes_synthese','R'))return;
  const box=document.createElement('div');box.id='rcDash';
  const ref=v.querySelector('.grid');if(!ref)return;v.insertBefore(box,ref);
  const draw=async()=>{
    DX=DX||new Date().getFullYear();
    let r;try{r=await api('GET','/api/recettes/synthese?exercice='+DX)}catch(e){box.innerHTML=card('Recettes','<div class="sub">Rapport indisponible : '+E(e.message)+'</div>');return}
    const t=r.total,kpi=(val,l,c)=>'<div class="card kpi '+c+'"><div class="v">'+m$(val)+'</div><div class="l">'+l+'</div></div>';
    box.innerHTML='<div class="card" style="margin-bottom:14px"><h3>Recettes — exercice '+r.exercice+'</h3><div class="row"><div style="flex:0;min-width:120px"><label for="rd_ex">Exercice</label><input id="rd_ex" type="number" value="'+r.exercice+'"></div></div>'+
      '<div class="grid g4">'+kpi(t.du,'Montant dû (pénalités comprises)','')+kpi(t.encaisse,'Encaissé et certifié','g')+kpi(t.reste,'Reste à recouvrer','y')+kpi(t.reparti,'Réparti entre bénéficiaires','')+'</div>'+
      '<h4>1. Encaissement par source</h4>'+table(['Source','Dû','Encaissé','À certifier','Reste','Réparti','En attente de solde'],[...r.sources,{libelle:'Total',...t}].map(s=>[E(s.libelle),m$(s.du),m$(s.encaisse),m$(s.a_certifier),m$(s.reste),m$(s.reparti),m$(s.en_attente)]))+
      '<h4>2. Application des clés de répartition</h4>'+table(['Bénéficiaire','Droits et redevances','Importations','Amendes','Total'],r.repartition.map(x=>[E(x.libelle),m$(x.notes),m$(x.importations),m$(x.amendes),'<b>'+m$(x.total)+'</b>']),'Rien à répartir pour cet exercice.')+
      '<div class="sub">La répartition des amendes (clé de la catégorie Amendes) est calculée pour ce rapport.'+(r.provisoires?' '+r.provisoires+' note(s) provisoire(s) : tarif ou clé à confirmer.':'')+'</div></div>';
    el('rd_ex').onchange=e=>{DX=+e.target.value||null;draw()}};
  await draw()}
const dash=vDash;
vDash=function(v){dash(v);rapport(v)};

/* Menu Paramétrage : les règles du recouvrement */
const section=(id,titre,desc,fn)=>window.ajouterReglage&&window.ajouterReglage({id,titre,desc,roles:['admin','dg','dga'],voir:()=>can('recettes','config'),
  render:async b=>{REF=await api('GET','/api/recettes/bareme');if(fn===tCats&&!REF.categories){b.innerHTML=msg('Disponible après le redémarrage du serveur.','err');return}await fn(b)}});
function sections(){
  section('actes','Actes de recettes','Créer et tarifer les actes générateurs',tBareme);
  section('cles','Catégories & clés de répartition','Catégories, bénéficiaires et clés datées',tCats);
  section('recouvrement','Pénalités, délais & cours BCC','Règles de paiement des notes',tParams)}

/* Le menu n'apparaît que si l'API du recouvrement répond (un serveur pas encore redémarré garde sa console inchangée) */
fetch((window.API_BASE||'')+'/api/public/recettes-note?id=0&k=').then(r=>r.json()).then(j=>{
  if(!j||j.error==='Route inconnue')return;
  sections();
  MODS.recettes=['Recouvrement'];MICON.recettes='🧾';MDESC.recettes='Notes de perception, paiements et ventilation';
  for(const r of ROLS)if(ROLES[r]&&!ROLES[r].m.includes('recettes'))ROLES[r].m.push('recettes');
  const h=location.hash.slice(1);
  if((h==='recettes'||h==='parametrage')&&MODS[h]&&ROLES[ROLE].m.includes(h))navTo(h);
  else if(CUR==='home')go();else buildNav()}).catch(()=>{});
})();

/* Module « Démarches en ligne » de la console web : instruction des demandes et réglages (chargé après le script principal). */
(function(){
'use strict';
MODS.demarches=['Démarches en ligne'];MICON.demarches='📨';MDESC.demarches='Dossiers de bout en bout : dépôt, suivi, paiement et délivrance du titre';
['admin','dg','dga','dp','manager','insp'].forEach(r=>{if(ROLES[r]&&!ROLES[r].m.includes('demarches')){const i=ROLES[r].m.indexOf('reg');ROLES[r].m.splice(i<0?ROLES[r].m.length:i+1,0,'demarches')}});
const COUL={depose:'info',complement:'warn',recevable:'info',evaluation:'warn',inspection:'warn',accorde:'ok',rejete:'bad',retire:'grey',classe:'grey'};
const LIB={recevable:'Déclarer recevable',complement:'Demander un complément',evaluation:'Mettre en évaluation',inspection:'Passer en inspection',accorde:'Accorder',rejete:'Refuser',classe:'Classer sans suite'};
const jj=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'—';
/* Une seule file pour tout ce qui attend une décision. Les statuts des deux origines sont ramenés aux mêmes étapes. */
const ETAPES=[['examiner','À examiner'],['attente','Chez le demandeur'],['cours','En cours d’instruction'],['accordees','Accordées'],['closes','Refusées, retirées ou classées']];
const ETAPE={depose:'examiner',complement:'attente',recevable:'cours',evaluation:'cours',inspection:'cours',accorde:'accordees',rejete:'closes',retire:'closes',classe:'closes'};
const ANCIEN={recu:'examiner',instruction:'cours',inspection:'cours',accordee:'accordees',refusee:'closes',classee:'closes'};
const OUVERTURE='Ouverture d’établissement',plain=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ouverte=x=>x.etape!=='accordees'&&x.etape!=='closes';
const age=d=>d?Math.max(0,Math.floor((Date.now()-Date.parse(d))/864e5)):null;
const F={q:'',type:'',etape:'',retard:false,agent:'',pas:''};
/* Les cinq étapes du parcours filtrent la file */
const PAS=[['depot','Dépôt en ligne',x=>x.etape==='examiner'],['recevabilite','Recevabilité et frais',x=>x.prochaine==='Vérifier la recevabilité'||x.etape==='attente'],['paiement','Paiement',x=>x.du],['instruction','Instruction',x=>x.etape==='cours'&&!x.du],['titre','Décision et titre',x=>x.etape==='accordees']];
window.vDemarches=async function(v){
  const titre='Démarches en ligne';
  const [a,b]=await Promise.allSettled([api('GET','/api/demarches'),api('GET','/api/ouvertures')]);
  if(a.status==='rejected'&&b.status==='rejected'){v.innerHTML=head(titre,'')+msg(esc(a.reason.message),'err');return}
  const L=[...(a.value||[]).map(x=>({id:x.id,ref:x.ref,objet:x.titre,type:String(x.groupe||'').replace(/'/g,'’'),qui:x.demandeur,prov:x.prov,depose:x.depose,etape:ETAPE[x.statut]||'cours',statut:tag(x.statut_lbl,COUL[x.statut]||'grey'),retard:x.retard,agent:x.agent,agent_nom:x.agent_nom,moi:x.moi,du:x.du,prochaine:x.prochaine})),
    ...(b.value||[]).map(x=>({id:x.id,ancien:true,ref:x.ref,objet:x.nom_projet,type:OUVERTURE,qui:x.promoteur,prov:x.prov,depose:x.created,etape:ANCIEN[x.status]||'cours',statut:tag(x.status_lbl,OUV_ST[x.status]?OUV_ST[x.status][1]:'grey'),conflit:x.conflit?x.plus_proche_m:null,agent:'',prochaine:['accordee','refusee','classee'].includes(x.status)?'—':x.status==='recu'?'Vérifier la recevabilité':'Décider'}))]
    .sort((x,y)=>String(y.depose).localeCompare(String(x.depose)));
  const types=[...new Set(L.map(x=>x.type))].filter(Boolean);
  v.innerHTML=head(titre,'Les usagers déposent, suivent et paient en ligne ; vous examinez, décidez et délivrez le titre.'+(SCOPE?' Province : '+esc(SCOPE)+'.':'')+'<span class="actions"><a class="btn alt" href="/demarches.html" target="_blank" rel="noopener">📝 Ouvrir la page des usagers ↗</a></span>')+
    ((a.status==='rejected'||b.status==='rejected')?msg(esc('Liste incomplète : '+(a.reason||b.reason).message),'err'):'')+
    '<div class="card parcours"><b>Parcours d’un dossier</b><ol>'+PAS.map(([k,l,t])=>'<li><button type="button" class="alt" data-pas="'+k+'" aria-pressed="false">'+l+' ('+L.filter(t).length+')</button></li>').join('')+'</ol></div>'+
    '<div class="grid g4" id="dm_k">'+ETAPES.slice(0,4).map(([k,l])=>'<button type="button" class="card kpi kpib'+(k==='examiner'?' y':k==='accordees'?' g':'')+'" data-e="'+k+'" aria-pressed="false"><span class="v">'+L.filter(x=>x.etape===k).length+'</span><span class="l">'+l+'</span></button>').join('')+'</div>'+
    '<div class="card" style="margin-top:14px"><div class="row"><div><label>Recherche</label><input id="dm_q" type="search" placeholder="Référence, demandeur, province…" value="'+esc(F.q)+'"></div>'+
    '<div><label>Type de démarche</label><select id="dm_ty"><option value="">Tous</option>'+types.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></div>'+
    '<div><label>Étape</label><select id="dm_st"><option value="">Toutes</option>'+ETAPES.map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select></div>'+
    '<div><label>Attribution</label><select id="dm_ag"><option value="">Tous les dossiers</option><option value="moi">Mes dossiers ('+L.filter(x=>x.moi).length+')</option><option value="sans">Non attribués</option></select></div>'+
    '<div style="flex:0 0 auto"><label><input type="checkbox" id="dm_r" style="width:auto"'+(F.retard?' checked':'')+'> Délai dépassé ('+L.filter(x=>x.retard).length+')</label></div></div>'+
    '<div id="dm_c" class="sub" role="status" style="margin:10px 0 6px"></div><div id="dm_l"></div></div>';
  const draw=()=>{const n=plain(F.q.trim());
    const R=L.filter(x=>(!F.type||x.type===F.type)&&(!F.etape||x.etape===F.etape)&&(!F.retard||x.retard)&&(!F.agent||(F.agent==='moi'?x.moi:!x.agent&&ouverte(x)))&&(!F.pas||PAS.find(p=>p[0]===F.pas)[2](x))&&(!n||plain([x.ref,x.objet,x.qui,x.prov].join(' ')).includes(n)));
    v.querySelectorAll('#dm_k [data-e]').forEach(k=>k.setAttribute('aria-pressed',k.dataset.e===F.etape));
    v.querySelectorAll('[data-pas]').forEach(k=>k.setAttribute('aria-pressed',k.dataset.pas===F.pas));
    $('#dm_c').textContent=R.length+' dossier'+(R.length>1?'s':'')+(R.length<L.length?' sur '+L.length:'');
    $('#dm_l').innerHTML=R.length?'<div class="scroll"><table><tr><th>Référence</th><th>Démarche</th><th>Demandeur</th><th>Province</th><th>Déposée</th><th>Statut</th><th>Agent chargé</th><th>Prochaine action</th><th></th></tr>'+R.map(x=>'<tr><td>'+esc(x.ref)+'</td><td>'+esc(x.objet)+'<br><small>'+esc(x.type)+(x.ancien?' · ancien formulaire':'')+'</small></td><td>'+esc(x.qui)+'</td><td>'+esc(x.prov)+'</td><td>'+jj(x.depose)+(ouverte(x)&&age(x.depose)!==null?'<br><small>'+(age(x.depose)?'il y a '+age(x.depose)+' j':'aujourd’hui')+'</small>':'')+'</td><td>'+x.statut+(x.retard?' '+tag('Délai dépassé','bad'):'')+(x.conflit&&ouverte(x)?' '+tag('Distance '+x.conflit+' m','bad'):'')+'</td><td>'+(x.agent?esc(x.agent_nom)+(x.moi?' '+tag('Vous','info'):''):'<small>'+(x.ancien?'—':'Non attribué')+'</small>')+'</td><td>'+esc(x.prochaine||'—')+'</td><td><button class="sm" data-dm="'+x.id+'"'+(x.ancien?' data-ancien="1"':'')+' aria-label="Ouvrir le dossier '+esc(x.ref)+'">Ouvrir</button></td></tr>').join('')+'</table></div>':
      '<div class="note">'+(L.length?'Aucun dossier ne correspond à ces filtres.':'Aucun dossier reçu pour le moment.')+'</div>';
    v.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>b.dataset.ancien?ouvDetail(+b.dataset.dm):detail(+b.dataset.dm))};
  const ty=$('#dm_ty');ty.value=F.type;if(ty.value!==F.type)F.type=ty.value='';$('#dm_st').value=F.etape;
  ty.onchange=e=>{F.type=e.target.value;draw()};$('#dm_st').onchange=e=>{F.etape=e.target.value;draw()};
  $('#dm_q').oninput=e=>{F.q=e.target.value;draw()};$('#dm_r').onchange=e=>{F.retard=e.target.checked;draw()};
  $('#dm_ag').value=F.agent;$('#dm_ag').onchange=e=>{F.agent=e.target.value;draw()};
  v.querySelectorAll('[data-pas]').forEach(k=>k.onclick=()=>{F.pas=F.pas===k.dataset.pas?'':k.dataset.pas;F.etape='';$('#dm_st').value='';draw()});
  v.querySelectorAll('#dm_k [data-e]').forEach(k=>k.onclick=()=>{F.etape=F.etape===k.dataset.e?'':k.dataset.e;$('#dm_st').value=F.etape;draw()});
  draw()};

const dl=(o,libelles)=>'<table>'+Object.entries(o||{}).filter(([,v])=>v!==''&&v!==false).map(([k,v])=>'<tr><td><b>'+esc((libelles||{})[k]||k)+'</b></td><td>'+(v===true?'Oui':esc(v))+'</td></tr>').join('')+'</table>';
async function detail(id){
  try{const x=await api('GET','/api/demarches/'+id),upd=can('demarches','U'),dec=can('demarches','decide');
    const suite=x.suite.filter(s=>(dec||!['accorde','rejete','classe'].includes(s))&&(s!=='inspection'||x.inspection)&&!(s==='accorde'&&x.inspection&&x.statut!=='inspection'));
    const p=x.paiement,paie=p.mode==='note'?'Note '+esc(p.numero||p.note)+' : '+p.montant+' USD — '+esc(p.statut)+' <button class="sm alt" data-aller="recouvrement">Recouvrement</button>':p.mode==='importation'?(p.dossier?'Dossier '+esc(p.dossier)+' — '+esc(p.statut)+' <button class="sm alt" data-aller="imports">Importations</button>':esc(p.etape)):p.mode==='exonere'?'Aucun montant : '+esc(p.motif):esc(p.etape||'');
    const tarifs=x.actes||[];
    openM('<h3>'+esc(x.ref)+' — '+esc(x.titre)+'</h3><div>'+tag(x.statut_lbl,COUL[x.statut]||'grey')+' <small>'+esc(x.base)+(x.echeance?' · à traiter avant le '+jj(x.echeance):'')+'</small></div>'+
      (upd&&['admin','dg','dga','dp','manager'].includes(ROLE)?'<label>Agent chargé du dossier</label><select id="dm_as"><option value="">Non attribué</option>'+x.assignables.map(u=>'<option value="'+esc(u.id)+'"'+(u.id===x.agent?' selected':'')+'>'+esc(u.nom)+'</option>').join('')+'</select>':'<p>Agent chargé : <b>'+esc(x.agent_nom||'non attribué')+'</b>'+(upd&&!x.agent?' <button class="sm" id="dm_prendre">Prendre en charge</button>':'')+'</p>')+
      '<p><b>'+esc(x.demandeur)+'</b> — '+esc(x.contact)+' — '+esc(x.prov)+'</p>'+
      x.controles.map(c=>'<div class="note">⚠ '+esc(c.msg)+'</div>').join('')+
      '<details open><summary><b>Renseignements</b></summary>'+dl(x.champs,x.champs_libelles)+(x.champs.lat&&x.champs.lon?'<p><a class="btn alt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+encodeURIComponent(x.champs.lat)+'&mlon='+encodeURIComponent(x.champs.lon)+'#map=18/'+encodeURIComponent(x.champs.lat)+'/'+encodeURIComponent(x.champs.lon)+'">📍 Voir le local sur la carte ↗</a></p>':'')+(x.lignes||[]).map((l,i)=>'<p><b>Produit '+(i+1)+'</b></p>'+dl(l,x.lignes_libelles)).join('')+'</details>'+
      '<p><b>Pièces</b></p>'+(x.pieces.map(y=>'<div>'+esc(x.pieces_libelles[y.cle]||y.cle)+' : <button class="sm alt" data-pj="'+y.id+'">'+esc(y.nom)+'</button></div>').join('')||'<div class="note">Aucune pièce.</div>')+
      '<p><b>Frais</b> : '+paie+'</p>'+x.paiements_en_ligne.map(y=>'<p><a class="btn alt" href="'+esc(y.recu)+'" target="_blank" rel="noopener">🧾 Reçu en ligne '+esc(y.ref)+' ('+(y.mode==='payrus'?'bac à sable PayRus':'simulation')+') ↗</a></p>').join('')+(x.versements.length?'<div class="note">Versements déclarés par le demandeur, à rapprocher du relevé bancaire :<br>'+x.versements.map(y=>jj(y.jour)+' · '+esc(y.banque)+' '+esc(y.ref_bancaire)+' · '+y.montant+' '+esc(y.devise)).join('<br>')+'</div>':'')+
      (upd&&suite.length?'<hr>'+(suite.includes('recevable')&&x.module!=='imports'&&!x.paiement.numero&&x.paiement.mode!=='note'&&x.paiement.mode!=='exonere'?'<label>Acte à taxer à la recevabilité</label><select id="dm_a"><option value="">Aucun frais</option>'+tarifs.map(a=>'<option value="'+a.code+'"'+(a.code===x.acte?' selected':'')+'>'+esc(a.libelle)+(a.montant!=null?' — '+a.montant+' USD':a.montant_min!=null?' — '+a.montant_min+' à '+a.montant_max+' USD':'')+'</option>').join('')+'</select><label>Montant (USD, si le barème donne une fourchette)</label><input id="dm_m" type="number" step="any">'+(x.exoneration&&dec?'<label>Exonération (motif) — '+esc(x.exoneration)+'</label><input id="dm_x" maxlength="300">':''):'')+
        '<label>Motif ou observation (lu par le demandeur ; obligatoire pour un complément ou un refus)</label><textarea id="dm_n" rows="2"></textarea><div class="row" style="flex-wrap:wrap;justify-content:flex-start">'+suite.map(s=>'<button class="sm'+(s==='rejete'?' red':'')+'" style="flex:0 0 auto" data-st="'+s+'">'+LIB[s]+'</button>').join('')+'</div>':'')+
      (x.titre_delivre?'<p>Titre <b>'+esc(x.titre_delivre.numero)+'</b> <a class="btn alt" href="'+esc(x.titre_delivre.lien)+'" target="_blank" rel="noopener">📄 Ouvrir le titre ↗</a></p>':'')+
      '<hr><p><b>Échanges avec le demandeur</b></p>'+x.messages.map(m=>'<div><b>'+(m.de==='acorep'?'ACOREP':'Demandeur')+'</b> <small>'+new Date(m.ts).toLocaleString('fr-FR')+'</small> : '+esc(m.texte)+'</div>').join('')+(upd?'<textarea id="dm_t" rows="2"></textarea><button class="sm alt" id="dm_env">Envoyer au demandeur</button>':'')+
      '<p><b>Historique</b></p><table>'+x.historique.map(h=>'<tr><td>'+new Date(h.ts).toLocaleString('fr-FR')+'</td><td>'+esc(h.statut)+'</td><td>'+esc(h.note)+'</td><td><small>'+esc(h.qui)+'</small></td></tr>').join('')+'</table>');
    document.querySelectorAll('#mbody [data-aller]').forEach(b=>b.onclick=()=>{closeM();navTo(b.dataset.aller==='recouvrement'?'recettes':b.dataset.aller)});
    document.querySelectorAll('[data-pj]').forEach(b=>b.onclick=async()=>{try{const f=await api('GET','/api/demarches/'+id+'/pieces/'+b.dataset.pj);
      const bin=atob(f.data),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u],{type:f.mime}));a.download=f.nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}catch(e){fail(e)}});
    document.querySelectorAll('[data-st]').forEach(b=>b.onclick=async()=>{const s=b.dataset.st,a=$('#dm_a'),exo=$('#dm_x');
      const corps={statut:s,motif:$('#dm_n').value};
      if(s==='recevable'&&a){if(exo&&exo.value.trim())corps.exonere=exo.value.trim();else if(a.value){corps.acte=a.value;if($('#dm_m').value)corps.montant=+$('#dm_m').value}else corps.sans_frais=true}
      if(['accorde','rejete','classe'].includes(s)&&!confirm(LIB[s]+' la demande '+x.ref+' ? La décision est définitive.'))return;
      try{await api('POST','/api/demarches/'+id+'/statut',corps);closeM();await refresh();go();detail(id)}catch(e){fail(e)}});
    const assigner=async agent=>{try{await api('POST','/api/demarches/'+id+'/assigner',{agent});closeM();go();detail(id)}catch(e){fail(e)}};
    if($('#dm_as'))$('#dm_as').onchange=e=>assigner(e.target.value);
    if($('#dm_prendre'))$('#dm_prendre').onclick=()=>assigner(PID);
    const env=$('#dm_env');if(env)env.onclick=async()=>{try{await api('POST','/api/demarches/'+id+'/message',{texte:$('#dm_t').value});detail(id)}catch(e){fail(e)}};
  }catch(e){fail(e)}}

window.ajouterReglage&&window.ajouterReglage({id:'demarches',titre:'Démarches en ligne',desc:'Ouverture des démarches, acte taxé, délai, validité, pièces facultatives',roles:['admin','dg','dga'],voir:()=>can('demarches','config'),
  async render(el){
    const c=await api('GET','/api/demarches-config');
    el.innerHTML='<div class="card"><label>Paiement en ligne PayRus</label><select id="dm_pl"><option value="off">Désactivé (banque uniquement)</option><option value="simulation">Simulation (aucun argent débité)</option><option value="payrus">PayRus — bac à sable (aucun argent réel)</option></select><div class="sub">Le paiement en argent réel n’est pas raccordé.</div></div><div class="card"><p class="note">Les rubriques et les pièces reprennent les arrêtés publiés par l’ACOREP. Adaptez ici ce qui change avec la réglementation.</p>'+c.procedures.map(p=>'<details data-proc="'+p.code+'"><summary><b>'+esc(p.titre)+'</b> '+(p.actif?'':tag('Fermée','grey'))+'</summary><div class="sub">'+esc(p.base)+'</div>'+
      '<label><input type="checkbox" data-r="actif"'+(p.actif?' checked':'')+'> Ouverte en ligne</label>'+
      (p.module==='imports'?'<div class="note">Liquidée par le module Importations.</div>':'<label>Acte taxé par défaut</label><select data-r="acte"><option value="">À choisir à la recevabilité</option>'+c.actes.map(a=>'<option value="'+a.code+'"'+(a.code===p.acte?' selected':'')+'>'+esc(a.libelle)+'</option>').join('')+'</select>')+
      '<label>Délai d’examen (jours, vide : sans délai)</label><input type="number" data-r="delai_jours" value="'+(p.delai_jours??'')+'">'+
      '<label>Validité du titre (mois, 0 : sans échéance)</label><input type="number" data-r="validite_mois" value="'+(p.validite_mois||0)+'">'+
      '<p><b>Pièces exigées par le texte</b> (décocher rend la pièce facultative)</p>'+p.pieces.filter(x=>x.req_texte).map(x=>'<label><input type="checkbox" data-piece="'+x.k+'"'+(x.req?' checked':'')+'> '+esc(x.l)+'</label>').join('')+
      '<button class="sm" data-ok>Enregistrer</button></details>').join('')+'</div>';
    const pl=el.querySelector('#dm_pl');pl.value=c.paiement_en_ligne;if(!c.payrus_disponible)pl.querySelector('[value=payrus]').disabled=true;pl.onchange=()=>api('PUT','/api/demarches-paiement',{mode:pl.value}).catch(fail);
    el.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{const d=b.closest('[data-proc]'),r=n=>d.querySelector('[data-r="'+n+'"]');
      const corps={actif:r('actif').checked,delai_jours:r('delai_jours').value,validite_mois:r('validite_mois').value,facultatives:[...d.querySelectorAll('[data-piece]')].filter(i=>!i.checked).map(i=>i.dataset.piece)};
      if(r('acte'))corps.acte=r('acte').value;
      try{await api('PUT','/api/demarches-config/'+d.dataset.proc,corps);b.textContent='Enregistré ✔';setTimeout(()=>b.textContent='Enregistrer',2000)}catch(e){fail(e)}})}});
})();

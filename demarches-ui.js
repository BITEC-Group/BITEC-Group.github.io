/* Module « Démarches en ligne » de la console web : instruction des demandes et réglages (chargé après le script principal). */
(function(){
'use strict';
MODS.demarches=['Démarches en ligne'];MICON.demarches='📨';MDESC.demarches='AMM, ouvertures, importations : recevabilité, frais, évaluation, décision';
['admin','dg','dga','dp','manager','insp'].forEach(r=>{if(ROLES[r]&&!ROLES[r].m.includes('demarches')){const i=ROLES[r].m.indexOf('reg');ROLES[r].m.splice(i<0?ROLES[r].m.length:i+1,0,'demarches')}});
const COUL={depose:'info',complement:'warn',recevable:'info',evaluation:'warn',inspection:'warn',accorde:'ok',rejete:'bad',retire:'grey'};
const LIB={recevable:'Déclarer recevable',complement:'Demander un complément',evaluation:'Mettre en évaluation',inspection:'Passer en inspection',accorde:'Accorder',rejete:'Refuser'};
const jj=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'—';
const F={statut:''};
window.vDemarches=async function(v){
  let L=[];try{L=await api('GET','/api/demarches')}catch(e){v.innerHTML=head('Démarches en ligne','')+msg(esc(e.message),'err');return}
  const n=s=>L.filter(x=>x.statut===s).length;
  v.innerHTML=head('Démarches en ligne','Demandes déposées sur <a href="/demarches.html" target="_blank" rel="noopener">/demarches.html</a> : mise sur le marché, ouverture d’établissement, importation et exportation')+
    '<div class="grid g4">'+[['depose','À examiner'],['complement','En attente du demandeur'],['evaluation','En évaluation'],['accorde','Accordées']].map(([k,l])=>'<div class="card kpi"><div class="v">'+n(k)+'</div><div class="l">'+l+'</div></div>').join('')+'</div>'+
    '<div class="card" style="margin-top:14px"><label>Statut</label><select id="dm_st"><option value="">Tous</option>'+[...new Set(L.map(x=>x.statut))].map(s=>'<option value="'+s+'">'+esc(L.find(x=>x.statut===s).statut_lbl)+'</option>').join('')+'</select><div id="dm_l"></div></div>';
  const draw=()=>{const R=L.filter(x=>!F.statut||x.statut===F.statut);
    $('#dm_l').innerHTML=R.length?'<div class="scroll"><table><tr><th>Référence</th><th>Démarche</th><th>Demandeur</th><th>Province</th><th>Déposé</th><th>Statut</th><th></th></tr>'+R.map(x=>'<tr><td>'+esc(x.ref)+'</td><td>'+esc(x.titre)+'</td><td>'+esc(x.demandeur)+'</td><td>'+esc(x.prov)+'</td><td>'+jj(x.depose)+(x.retard?' '+tag('Délai dépassé','bad'):'')+'</td><td>'+tag(x.statut_lbl,COUL[x.statut]||'grey')+'</td><td><button class="sm" data-dm="'+x.id+'">Ouvrir</button></td></tr>').join('')+'</table></div>':'<div class="note">Aucune demande.</div>';
    document.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>detail(+b.dataset.dm))};
  $('#dm_st').value=F.statut;if($('#dm_st').value!==F.statut)F.statut='';$('#dm_st').onchange=e=>{F.statut=e.target.value;draw()};draw()};

const dl=(o,libelles)=>'<table>'+Object.entries(o||{}).filter(([,v])=>v!==''&&v!==false).map(([k,v])=>'<tr><td><b>'+esc((libelles||{})[k]||k)+'</b></td><td>'+(v===true?'Oui':esc(v))+'</td></tr>').join('')+'</table>';
async function detail(id){
  try{const x=await api('GET','/api/demarches/'+id),upd=can('demarches','U'),dec=can('demarches','decide');
    const suite=x.suite.filter(s=>(dec||!['accorde','rejete'].includes(s))&&(s!=='inspection'||x.inspection)&&!(s==='accorde'&&x.inspection&&x.statut!=='inspection'));
    const p=x.paiement,paie=p.mode==='note'?'Note '+esc(p.numero||p.note)+' : '+p.montant+' USD — '+esc(p.statut)+' <button class="sm alt" data-aller="recouvrement">Recouvrement</button>':p.mode==='importation'?(p.dossier?'Dossier '+esc(p.dossier)+' — '+esc(p.statut)+' <button class="sm alt" data-aller="imports">Importations</button>':esc(p.etape)):p.mode==='exonere'?'Aucun montant : '+esc(p.motif):esc(p.etape||'');
    const tarifs=x.actes||[];
    openM('<h3>'+esc(x.ref)+' — '+esc(x.titre)+'</h3><div>'+tag(x.statut_lbl,COUL[x.statut]||'grey')+' <small>'+esc(x.base)+(x.echeance?' · à traiter avant le '+jj(x.echeance):'')+'</small></div>'+
      '<p><b>'+esc(x.demandeur)+'</b> — '+esc(x.contact)+' — '+esc(x.prov)+'</p>'+
      x.controles.map(c=>'<div class="note">⚠ '+esc(c.msg)+'</div>').join('')+
      '<details open><summary><b>Renseignements</b></summary>'+dl(x.champs,x.champs_libelles)+(x.lignes||[]).map((l,i)=>'<p><b>Produit '+(i+1)+'</b></p>'+dl(l,x.lignes_libelles)).join('')+'</details>'+
      '<p><b>Pièces</b></p>'+(x.pieces.map(y=>'<div>'+esc(x.pieces_libelles[y.cle]||y.cle)+' : <button class="sm alt" data-pj="'+y.id+'">'+esc(y.nom)+'</button></div>').join('')||'<div class="note">Aucune pièce.</div>')+
      '<p><b>Frais</b> : '+paie+'</p>'+(x.versements.length?'<div class="note">Versements déclarés par le demandeur, à rapprocher du relevé bancaire :<br>'+x.versements.map(y=>jj(y.jour)+' · '+esc(y.banque)+' '+esc(y.ref_bancaire)+' · '+y.montant+' '+esc(y.devise)).join('<br>')+'</div>':'')+
      (upd&&suite.length?'<hr>'+(suite.includes('recevable')&&x.module!=='imports'&&!x.paiement.numero&&x.paiement.mode!=='note'&&x.paiement.mode!=='exonere'?'<label>Acte à taxer à la recevabilité</label><select id="dm_a"><option value="">Aucun frais</option>'+tarifs.map(a=>'<option value="'+a.code+'"'+(a.code===x.acte?' selected':'')+'>'+esc(a.libelle)+(a.montant!=null?' — '+a.montant+' USD':a.montant_min!=null?' — '+a.montant_min+' à '+a.montant_max+' USD':'')+'</option>').join('')+'</select><label>Montant (USD, si le barème donne une fourchette)</label><input id="dm_m" type="number" step="any">'+(x.exoneration&&dec?'<label>Exonération (motif) — '+esc(x.exoneration)+'</label><input id="dm_x" maxlength="300">':''):'')+
        '<label>Motif ou observation (lu par le demandeur ; obligatoire pour un complément ou un refus)</label><textarea id="dm_n" rows="2"></textarea><div class="row" style="flex-wrap:wrap;justify-content:flex-start">'+suite.map(s=>'<button class="sm'+(s==='rejete'?' red':'')+'" style="flex:0 0 auto" data-st="'+s+'">'+LIB[s]+'</button>').join('')+'</div>':'')+
      (x.titre_delivre?'<p>Titre <b>'+esc(x.titre_delivre.numero)+'</b> — <a href="'+esc(x.titre_delivre.lien)+'" target="_blank" rel="noopener">voir</a></p>':'')+
      '<hr><p><b>Échanges avec le demandeur</b></p>'+x.messages.map(m=>'<div><b>'+(m.de==='acorep'?'ACOREP':'Demandeur')+'</b> <small>'+new Date(m.ts).toLocaleString('fr-FR')+'</small> : '+esc(m.texte)+'</div>').join('')+(upd?'<textarea id="dm_t" rows="2"></textarea><button class="sm alt" id="dm_env">Envoyer au demandeur</button>':'')+
      '<p><b>Historique</b></p><table>'+x.historique.map(h=>'<tr><td>'+new Date(h.ts).toLocaleString('fr-FR')+'</td><td>'+esc(h.statut)+'</td><td>'+esc(h.note)+'</td><td><small>'+esc(h.qui)+'</small></td></tr>').join('')+'</table>');
    document.querySelectorAll('#mbody [data-aller]').forEach(b=>b.onclick=()=>{closeM();navTo(b.dataset.aller==='recouvrement'?'recettes':b.dataset.aller)});
    document.querySelectorAll('[data-pj]').forEach(b=>b.onclick=async()=>{try{const f=await api('GET','/api/demarches/'+id+'/pieces/'+b.dataset.pj);
      const bin=atob(f.data),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u],{type:f.mime}));a.download=f.nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}catch(e){fail(e)}});
    document.querySelectorAll('[data-st]').forEach(b=>b.onclick=async()=>{const s=b.dataset.st,a=$('#dm_a'),exo=$('#dm_x');
      const corps={statut:s,motif:$('#dm_n').value};
      if(s==='recevable'&&a){if(exo&&exo.value.trim())corps.exonere=exo.value.trim();else if(a.value){corps.acte=a.value;if($('#dm_m').value)corps.montant=+$('#dm_m').value}else corps.sans_frais=true}
      if(['accorde','rejete'].includes(s)&&!confirm(LIB[s]+' la demande '+x.ref+' ? La décision est définitive.'))return;
      try{await api('POST','/api/demarches/'+id+'/statut',corps);closeM();await refresh();go();detail(id)}catch(e){fail(e)}});
    const env=$('#dm_env');if(env)env.onclick=async()=>{try{await api('POST','/api/demarches/'+id+'/message',{texte:$('#dm_t').value});detail(id)}catch(e){fail(e)}};
  }catch(e){fail(e)}}

window.ajouterReglage&&window.ajouterReglage({id:'demarches',titre:'Démarches en ligne',desc:'Ouverture des démarches, acte taxé, délai, validité, pièces facultatives',roles:['admin','dg','dga'],voir:()=>can('demarches','config'),
  async render(el){
    const c=await api('GET','/api/demarches-config');
    el.innerHTML='<div class="card"><p class="note">Les rubriques et les pièces reprennent les arrêtés publiés par l’ACOREP. Adaptez ici ce qui change avec la réglementation.</p>'+c.procedures.map(p=>'<details data-proc="'+p.code+'"><summary><b>'+esc(p.titre)+'</b> '+(p.actif?'':tag('Fermée','grey'))+'</summary><div class="sub">'+esc(p.base)+'</div>'+
      '<label><input type="checkbox" data-r="actif"'+(p.actif?' checked':'')+'> Ouverte en ligne</label>'+
      (p.module==='imports'?'<div class="note">Liquidée par le module Importations.</div>':'<label>Acte taxé par défaut</label><select data-r="acte"><option value="">À choisir à la recevabilité</option>'+c.actes.map(a=>'<option value="'+a.code+'"'+(a.code===p.acte?' selected':'')+'>'+esc(a.libelle)+'</option>').join('')+'</select>')+
      '<label>Délai d’examen (jours, vide : sans délai)</label><input type="number" data-r="delai_jours" value="'+(p.delai_jours??'')+'">'+
      '<label>Validité du titre (mois, 0 : sans échéance)</label><input type="number" data-r="validite_mois" value="'+(p.validite_mois||0)+'">'+
      '<p><b>Pièces exigées par le texte</b> (décocher rend la pièce facultative)</p>'+p.pieces.filter(x=>x.req_texte).map(x=>'<label><input type="checkbox" data-piece="'+x.k+'"'+(x.req?' checked':'')+'> '+esc(x.l)+'</label>').join('')+
      '<button class="sm" data-ok>Enregistrer</button></details>').join('')+'</div>';
    el.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{const d=b.closest('[data-proc]'),r=n=>d.querySelector('[data-r="'+n+'"]');
      const corps={actif:r('actif').checked,delai_jours:r('delai_jours').value,validite_mois:r('validite_mois').value,facultatives:[...d.querySelectorAll('[data-piece]')].filter(i=>!i.checked).map(i=>i.dataset.piece)};
      if(r('acte'))corps.acte=r('acte').value;
      try{await api('PUT','/api/demarches-config/'+d.dataset.proc,corps);b.textContent='Enregistré ✔';setTimeout(()=>b.textContent='Enregistrer',2000)}catch(e){fail(e)}})}});
})();

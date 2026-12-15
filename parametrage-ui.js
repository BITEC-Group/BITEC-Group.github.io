/* Console : menu « Paramétrage ». Point d'entrée unique des règles de gestion (voir docs/PARAMETRAGE.md).
   Chaque module déclare ses réglages avec ajouterReglage({id, titre, desc, roles, voir(), render(element)}).
   Les droits sont toujours contrôlés par le serveur : voir() ne sert qu'à l'affichage. */
(function(){
'use strict';
const SECTIONS=[];let CHOIX=null;
/* Écrans de réglage antérieurs à ce menu */
const AILLEURS=[['imports','Importations : positions SH, taux et délais'],['tarifs','Barèmes & simulateur'],['roles','Rôles & droits'],['connecteurs','Connecteurs et interfaces'],['securite','Sécurité'],['sources','Sources de données']];

window.ajouterReglage=function(s){
  if(SECTIONS.some(x=>x.id===s.id))return;
  SECTIONS.push(s);
  MODS.parametrage=['Paramétrage'];MICON.parametrage='⚙️';MDESC.parametrage='Règles de gestion : recettes, clés, tarifs';
  for(const r of s.roles)if(ROLES[r]&&!ROLES[r].m.includes('parametrage'))ROLES[r].m.push('parametrage')};

window.vParametrage=async function(v){
  const L=SECTIONS.filter(s=>!s.voir||s.voir()),cur=L.find(s=>s.id===CHOIX)||L[0];
  const autres=AILLEURS.filter(([m])=>MODS[m]&&ROLES[ROLE].m.includes(m));
  v.innerHTML=head('Paramétrage','Règles de gestion modifiables en cas de changement de la législation ou de clarification. Chaque modification est journalisée.')+
    (L.length?'<div class="row" style="flex-wrap:wrap;gap:6px;justify-content:flex-start" role="tablist">'+L.map(s=>'<button role="tab" aria-selected="'+(s===cur)+'" class="sm'+(s===cur?'':' alt')+'" style="flex:0 0 auto" data-reg-id="'+esc(s.id)+'">'+esc(s.titre)+'</button>').join('')+'</div><div class="sub">'+esc(cur.desc||'')+'</div><div id="regBody"></div>':msg('Aucun réglage n’est ouvert à votre profil.','err'))+
    (autres.length?'<div class="card" style="margin-top:14px"><h3>Autres réglages</h3>'+autres.map(([m,l])=>'<button class="sm alt" data-aller="'+m+'">'+esc(l)+'</button> ').join('')+'</div>':'');
  v.querySelectorAll('[data-reg-id]').forEach(b=>b.onclick=()=>{CHOIX=b.dataset.regId;go()});
  v.querySelectorAll('[data-aller]').forEach(b=>b.onclick=()=>navTo(b.dataset.aller));
  if(!cur)return;
  const body=v.querySelector('#regBody');
  try{await cur.render(body)}catch(e){body.innerHTML=msg(esc(e.message),'err')}};
})();

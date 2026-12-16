/* Commandes, ventes, stock et traçabilité : écran des officines, grossistes, fabricants et importateurs, et vue de l'ACOREP. */
(()=>{
  const PRO=['pharma','grossiste','industriel'];
  let ONG='',CTX=null;
  const sel=(s,v)=>document.querySelector(s,v),tous=s=>[...document.querySelectorAll(s)];
  const couleur={envoyee:'warn',acceptee:'info',refusee:'bad',expediee:'info',recue:'ok',annulee:'bad'};
  const boites=id=>String((sel('#'+id)||{}).value||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const champBoites=id=>'<label>Boîtes lues (un code DataMatrix par ligne, facultatif)</label><textarea id="'+id+'" rows="2" placeholder="(01)09506000134352(21)SERIE(10)LOT"></textarea>';
  const dire=(t,k)=>{const e=sel('#dx_m');if(e){e.innerHTML=msg(esc(t),k||'okmsg');e.scrollIntoView({block:'nearest'})}};
  const essayer=async f=>{try{await f()}catch(e){const m=sel('#modal').classList.contains('on')&&sel('#dx_mm');m?m.innerHTML=msg(esc(e.message),'err'):dire(e.message,'err')}};
  const table=(t,l,vide)=>l.length?'<div class="scroll"><table><tr>'+t.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+l.join('')+'</table></div>':'<div class="note">'+vide+'</div>';
  const envoi=async(u,b,ok)=>{const r=await api('POST',u,b);if(r&&r.queued)return dire(r.message);closeM();await dessiner(sel('#view'));dire(typeof ok==='function'?ok(r):ok);return r};

  function onglets(){
    if(!PRO.includes(ROLE))return[['commandes','Commandes'],['ventes','Ventes'],['trace','Traçabilité']];
    const c=CTX.moi.caps,L=[];
    if(c.includes('officine'))L.push(['vendre','Vendre'],['commander','Commander'],['achats','Mes commandes']);
    if(c.includes('grossiste'))L.push(['recues','Commandes reçues'],['commander','Commander'],['achats','Mes commandes']);
    if(!c.includes('officine')&&!c.includes('grossiste'))L.push(['recues','Commandes reçues']);
    L.push(['stock','Stock'],['ventes',c.includes('officine')?'Ventes':''],['trace','Traçabilité'],['demarches','Mes démarches']);
    return L.filter(x=>x[1])}

  window.vDistribution=v=>{ONG='';essayer(()=>dessiner(v))};
  async function dessiner(v){
    CTX=PRO.includes(ROLE)?await api('GET','/api/distribution/contexte'):null;
    const L=onglets();if(!L.some(x=>x[0]===ONG))ONG=L[0][0];
    v.innerHTML=head('Commandes & distribution',CTX?esc(CTX.moi.nom)+' — '+esc(CTX.moi.categorie)+(CTX.moi.actif?'':' · <b>autorisation non valide</b>'):'Du fabricant ou de l’importateur au consommateur : commandes, ventes et suivi des lots et des boîtes')+
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">'+L.map(x=>'<button class="'+(x[0]===ONG?'':'alt')+'" data-on="'+x[0]+'">'+x[1]+'</button>').join('')+'</div><div id="dx_m"></div><div id="dx"></div>';
    tous('[data-on]').forEach(b=>b.onclick=()=>{ONG=b.dataset.on;essayer(()=>dessiner(v))});
    await({vendre,commander,achats:()=>commandes('acheteur'),recues:()=>commandes('fournisseur'),commandes:()=>commandes(),stock,ventes,trace,demarches})[ONG]()}

  /* ---- saisie de lignes (commande ou vente) ---- */
  function lignes(produits,prix){
    const zone=sel('#dx_l'),ajouter=()=>{const d=document.createElement('div');d.className='row';d.style.margin='4px 0';
      d.innerHTML='<div><select data-p>'+produits.map(p=>'<option value="'+p.id+'">'+esc(p.nom)+'</option>').join('')+'</select></div><div style="flex:0;min-width:90px"><input data-q type="number" min="1" value="1" aria-label="Quantité"></div>'+(prix?'<div style="flex:0;min-width:120px"><input data-x type="number" min="0" placeholder="Prix unitaire"></div>':'')+'<div style="flex:0"><button class="alt" data-r aria-label="Retirer la ligne">✕</button></div>';
      zone.appendChild(d);d.querySelector('[data-r]').onclick=()=>{if(zone.children.length>1)d.remove()}};
    ajouter();sel('#dx_plus').onclick=ajouter;
    return()=>[...zone.children].map(d=>({pid:d.querySelector('[data-p]').value,qte:+d.querySelector('[data-q]').value,prix:+((d.querySelector('[data-x]')||{}).value||0)}))}

  async function commander(){
    const F=CTX.fournisseurs;
    if(!F.length){sel('#dx').innerHTML='<div class="note">Aucun fournisseur autorisé pour votre catégorie.</div>';return}
    sel('#dx').innerHTML='<div class="card"><h3>Nouvelle commande</h3><label>Fournisseur</label><select id="dx_f">'+F.map(f=>'<option value="'+f.id+'">'+esc(f.nom)+(f.prov?' — '+esc(f.prov):'')+(f.en_stock?' · stock disponible':'')+'</option>').join('')+'</select>'+
      '<label>Médicaments (produits autorisés)</label><div id="dx_l"></div><button class="alt" id="dx_plus">Ajouter une ligne</button><label>Note au fournisseur</label><input id="dx_n" maxlength="300"><button id="dx_ok" style="margin-top:8px">Envoyer la commande</button></div>';
    const lire=lignes(CTX.produits);
    sel('#dx_ok').onclick=()=>essayer(async()=>{const fournisseur=sel('#dx_f').value,corps={fournisseur,note:sel('#dx_n').value,lignes:lire()};
      const r=await api('POST','/api/distribution/commandes',corps);if(r.queued)return dire(r.message);ONG='achats';await dessiner(sel('#view'));dire('Commande '+r.ref+' envoyée à '+r.fournisseur_nom)})}

  async function commandes(cote){
    let L=await api('GET','/api/distribution/commandes');if(cote)L=L.filter(c=>c[cote]===CTX.moi.id);
    sel('#dx').innerHTML='<div class="card">'+table(['Référence','Date',cote==='acheteur'?'Fournisseur':'Acheteur',cote?'':'Fournisseur','Statut',''].filter((x,i)=>i!==3||!cote),
      L.map(c=>'<tr><td>'+esc(c.ref)+'</td><td>'+c.date+'</td><td>'+esc(cote==='acheteur'?c.fournisseur_nom:c.acheteur_nom)+'</td>'+(cote?'':'<td>'+esc(c.fournisseur_nom)+'</td>')+'<td>'+tag(c.statut_lbl,couleur[c.statut])+(c.ecarts.length?' '+tag(c.ecarts.length+' écart(s)','bad'):'')+'</td><td><button class="alt" data-c="'+c.id+'">Ouvrir</button></td></tr>'),'Aucune commande.')+'</div>';
    tous('[data-c]').forEach(b=>b.onclick=()=>essayer(()=>fiche(+b.dataset.c)))}

  async function fiche(id){
    const c=await api('GET','/api/distribution/commandes/'+id),moiId=CTX&&CTX.moi.id,vend=c.fournisseur===moiId,achete=c.acheteur===moiId,u='/api/distribution/commandes/'+id;
    const repondre=vend&&c.statut==='envoyee',expedier=vend&&c.statut==='acceptee',recevoir=achete&&c.statut==='expediee';
    openM('<h3>'+esc(c.ref)+' — '+tag(c.statut_lbl,couleur[c.statut])+'</h3><div class="sub">'+esc(c.fournisseur_nom)+' → '+esc(c.acheteur_nom)+(c.note?' · « '+esc(c.note)+' »':'')+(c.motif?' · Motif : '+esc(c.motif):'')+'</div>'+
      table(['Médicament','Commandé','Accepté'],c.lignes.map(l=>'<tr><td>'+esc(l.nom)+'</td><td>'+l.qte+'</td><td>'+(repondre?'<input type="number" style="width:80px" min="0" max="'+l.qte+'" value="'+l.qte+'" data-l="'+l.id+'">':l.qte_acceptee??'—')+'</td></tr>'),'')+
      (c.lots.length?'<h4>Lots expédiés</h4>'+table(['Médicament','Lot','Péremption','Expédié','Reçu'],c.lots.map(l=>'<tr><td>'+esc(l.nom)+'</td><td>'+esc(l.lot)+'</td><td>'+l.exp+'</td><td>'+l.qte+'</td><td>'+(recevoir?'<input type="number" style="width:80px" min="0" max="'+l.qte+'" value="'+l.qte+'" data-lot="'+l.id+'">':l.recu??'—')+'</td></tr>'),''):'')+
      (c.ecarts.length?msg(c.ecarts.map(esc).join('<br>'),'err'):'')+
      (repondre?'<label>Motif (obligatoire pour refuser : mettez toutes les quantités à 0)</label><input id="dx_motif">':'')+
      (expedier||recevoir?champBoites('dx_b'):'')+
      (c.boites.length?'<div class="note">Boîtes suivies : '+[...new Set(c.boites.map(b=>b.serial))].map(esc).join(', ')+'</div>':'')+
      '<div id="dx_mm"></div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">'+(repondre?'<button id="dx_rep">Répondre à la commande</button>':'')+(expedier?'<button id="dx_exp">Expédier</button>':'')+(recevoir?'<button id="dx_rec">Confirmer la réception</button>':'')+
      (achete&&['envoyee','acceptee'].includes(c.statut)?'<button class="alt" id="dx_ann">Annuler la commande</button>':'')+'<button class="alt" onclick="closeM()">Fermer</button></div>');
    const clic=(s,f)=>{const b=sel(s);if(b)b.onclick=()=>essayer(async()=>{b.disabled=true;try{await f()}finally{b.disabled=false}})};
    clic('#dx_rep',()=>envoi(u+'/repondre',{motif:sel('#dx_motif').value,lignes:tous('[data-l]').map(i=>({id:+i.dataset.l,qte:+i.value}))},r=>'Commande '+r.ref+' : '+r.statut_lbl.toLowerCase()));
    clic('#dx_exp',()=>envoi(u+'/expedier',{scans:boites('dx_b')},r=>'Commande '+r.ref+' expédiée'+(r.manque&&r.manque.length?' partiellement : '+r.manque.join(', '):'')));
    clic('#dx_rec',()=>envoi(u+'/recevoir',{scans:boites('dx_b'),lots:tous('[data-lot]').map(i=>({id:+i.dataset.lot,qte:+i.value}))},r=>'Réception enregistrée'+(r.ecarts.length?' avec '+r.ecarts.length+' écart(s)':', conforme')));
    clic('#dx_ann',()=>envoi(u+'/annuler',{},'Commande annulée'))}

  async function vendre(){
    const stock=new Map();for(const s of CTX.stock)if(!s.perime&&!s.quarantaine)stock.set(s.pid,(stock.get(s.pid)||0)+s.qty);
    const libres=CTX.produits.filter(p=>!p.ordonnance&&stock.has(p.id)).map(p=>({id:p.id,nom:p.nom+' ('+stock.get(p.id)+' en stock)'}));
    sel('#dx').innerHTML='<div class="card"><h3>Vente au comptoir</h3>'+(libres.length?'<div id="dx_l"></div><button class="alt" id="dx_plus">Ajouter une ligne</button>'+champBoites('dx_b')+'<button id="dx_ok" style="margin-top:8px">Enregistrer la vente</button>':'<div class="note">Aucun médicament en stock pouvant être vendu sans ordonnance.</div>')+
      '<div class="note">Les médicaments sur ordonnance se délivrent à partir de l’ordonnance électronique. L’encaissement reste à la caisse de l’officine.</div><button class="alt" id="dx_ord">Délivrer une ordonnance</button></div>';
    sel('#dx_ord').onclick=()=>navTo('pharma');if(!libres.length)return;const lire=lignes(libres,true);
    sel('#dx_ok').onclick=()=>essayer(async()=>{const b=sel('#dx_ok');b.disabled=true;
      try{await envoi('/api/distribution/ventes',{lignes:lire(),scans:boites('dx_b')},r=>'Vente '+r.ref+' enregistrée'+(r.total?' — '+fmt(r.total)+' '+r.devise:''))}finally{b.disabled=false}})}

  async function stock(){
    const c=CTX.moi.caps,entree=CTX.moi.role==='industriel';
    sel('#dx').innerHTML=(entree?'<div class="card"><h3>Entrée en stock</h3><div class="row"><div><label>Médicament</label><select id="dx_p">'+CTX.produits.map(p=>'<option value="'+p.id+'">'+esc(p.nom)+'</option>').join('')+'</select></div><div><label>Origine</label><select id="dx_o">'+(c.includes('importateur')?'<option value="importation">Importation</option>':'')+(c.includes('fabricant_local')?'<option value="production">Production locale</option>':'')+'</select></div></div>'+
      '<div class="row"><div><label>Lot</label><input id="dx_lot"></div><div><label>Péremption</label><input id="dx_e" type="date"></div><div><label>Quantité</label><input id="dx_q" type="number" min="1"></div><div><label>N° du dossier d’importation</label><input id="dx_r" placeholder="IMP-…"></div></div><button id="dx_ok" style="margin-top:8px">Ajouter</button></div>':'')+
      '<div class="card"><h3>Stock</h3>'+table(['Médicament','Lot','Péremption','Quantité'],CTX.stock.map(s=>'<tr><td>'+esc(s.nom)+'</td><td>'+esc(s.lot)+'</td><td>'+s.exp+(s.perime?' '+tag('périmé','bad'):'')+(s.quarantaine?' '+tag('rappel '+s.quarantaine,'bad'):'')+'</td><td>'+s.qty+'</td></tr>'),'Stock vide : il se remplit à la réception des commandes.')+'</div>';
    if(entree)sel('#dx_ok').onclick=()=>essayer(()=>envoi('/api/distribution/stock',{product_id:sel('#dx_p').value,origine:sel('#dx_o').value,lot:sel('#dx_lot').value,exp:sel('#dx_e').value,qte:+sel('#dx_q').value,reference:sel('#dx_r').value},'Entrée enregistrée'))}

  async function ventes(){
    const L=await api('GET','/api/distribution/ventes');
    sel('#dx').innerHTML='<div class="card">'+table(['Date','Référence','Officine','Mode','Médicaments','Montant'],L.map(x=>'<tr><td>'+x.date+'</td><td>'+esc(x.ref)+'</td><td>'+esc(x.officine)+'</td><td>'+(x.type==='comptoir'?'Comptoir':'Ordonnance')+'</td><td>'+x.lignes.map(l=>esc(l.nom)+' × '+l.qte+(l.lot?' <small>lot '+esc(l.lot)+'</small>':'')).join('<br>')+'</td><td>'+(x.total?fmt(x.total)+' '+x.devise:'—')+'</td></tr>'),'Aucune vente.')+'</div>'}

  async function trace(){
    sel('#dx').innerHTML='<div class="card"><h3>Suivre un lot ou une boîte</h3><div class="row"><div><label>Numéro de lot ou de série</label><input id="dx_t"></div><div style="flex:0"><button id="dx_ok">Chercher</button></div></div><div id="dx_r"></div></div>';
    const noms={importation:'Importation',production:'Production',expedition:'Expédition',reception:'Réception',vente:'Vente',ordonnance:'Délivrance sur ordonnance'};
    const go_=()=>essayer(async()=>{const r=await api('GET','/api/distribution/tracabilite?q='+encodeURIComponent(sel('#dx_t').value));
      sel('#dx_r').innerHTML=(r.rappel?msg('Lot visé par le rappel '+esc(r.rappel),'err'):'')+table(['Date','Étape','Médicament','Lot','Série','Qté','De','Vers','Référence'],r.mouvements.map(m=>'<tr><td>'+new Date(m.ts).toLocaleString('fr-FR')+'</td><td>'+(noms[m.etape]||m.etape)+'</td><td>'+esc(m.produit)+'</td><td>'+esc(m.lot)+'</td><td>'+esc(m.serie)+'</td><td>'+m.qte+'</td><td>'+esc(m.de)+'</td><td>'+esc(m.vers)+'</td><td>'+esc(m.ref)+'</td></tr>'),'Aucun mouvement enregistré pour ce numéro.')});
    sel('#dx_ok').onclick=go_;sel('#dx_t').onkeydown=e=>{if(e.key==='Enter')go_()}}

  async function demarches(){
    const r=await api('GET','/api/mes-demarches');
    const ouvrir=a=>{sessionStorage.setItem('demarche',JSON.stringify(a));location.href='/demarches.html'};
    sel('#dx').innerHTML='<div class="card"><h3>Nouvelle démarche</h3><div class="sub">Déposez, suivez, payez et recevez votre titre en ligne.</div>'+(r.procedures.length?'<label>Démarche</label><select id="dx_pr">'+r.procedures.map(p=>'<option value="'+p.code+'">'+esc(p.groupe)+' — '+esc(p.titre)+'</option>').join('')+'</select><label>Téléphone ou e-mail de contact</label><input id="dx_ct"><button id="dx_ok" style="margin-top:8px">Commencer le dossier</button>':'<div class="note">Aucune démarche proposée à votre catégorie.</div>')+'</div>'+
      '<div class="card"><h3>Mes dossiers</h3>'+table(['Référence','Démarche','Date','Statut','Prochaine action',''],r.dossiers.map((d,i)=>'<tr><td>'+esc(d.ref)+'</td><td>'+esc(d.titre)+'</td><td>'+d.date+'</td><td>'+esc(d.statut_lbl)+(d.num_titre?'<br><small>'+esc(d.num_titre)+'</small>':'')+'</td><td>'+esc(d.action)+'</td><td><button class="alt" data-d="'+i+'">Suivre / continuer</button></td></tr>'),'Aucun dossier.')+'</div>';
    tous('[data-d]').forEach(b=>b.onclick=()=>ouvrir({ref:r.dossiers[+b.dataset.d].ref,code:r.dossiers[+b.dataset.d].code}));
    if(sel('#dx_ok'))sel('#dx_ok').onclick=()=>essayer(async()=>{const d=await api('POST','/api/mes-demarches',{proc:sel('#dx_pr').value,contact:sel('#dx_ct').value});ouvrir({ref:d.ref,code:d.code})})}

  MODS.distribution=['Commandes & distribution'];MICON.distribution='📦';MDESC.distribution='Commandes, ventes, stock et suivi des lots et des boîtes';

  window.ajouterReglage&&window.ajouterReglage({id:'distribution',titre:'Distribution et ventes',desc:'Niveaux de la chaîne, fournisseurs admis, produits sur ordonnance',roles:['admin','dg','dga'],voir:()=>['admin','dg','dga'].includes(ROLE),async render(el){
    const g=await api('GET','/api/distribution-config'),N=g.niveaux,cases=(n,L)=>['grossiste','importateur','fabricant_local'].map(k=>'<label><input type="checkbox" style="width:auto" data-'+n+'="'+k+'"'+(L.includes(k)?' checked':'')+'> '+esc(N[k])+'</label>').join('');
    el.innerHTML='<div class="card"><h3>Niveau de chaque type d’établissement</h3>'+g.types.map(t=>'<div class="row"><div>'+esc(t.libelle)+'</div><div><select data-ets="'+t.code+'">'+Object.entries(N).map(([k,l])=>'<option value="'+k+'"'+((g.niveaux_ets[t.code]||'officine')===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></div></div>').join('')+'</div>'+
      '<div class="card"><h3>Qui fournit qui</h3><b>Une officine commande à :</b>'+cases('fo',g.fournisseurs_officine)+'<b>Un grossiste commande à :</b>'+cases('fg',g.fournisseurs_grossiste)+'</div>'+
      '<div class="card"><h3>Vente et importation</h3><label><input type="checkbox" style="width:auto" id="dc_c"'+(g.ordonnance_controles?' checked':'')+'> Les produits contrôlés exigent une ordonnance</label><label>Classes sur ordonnance (une par ligne)</label><textarea id="dc_cl" rows="4">'+esc(g.ordonnance_classes.join('\n'))+'</textarea>'+
      '<label>Autres produits sur ordonnance (identifiants, un par ligne)</label><textarea id="dc_pr" rows="2">'+esc(g.ordonnance_produits.join('\n'))+'</textarea><label><input type="checkbox" style="width:auto" id="dc_i"'+(g.import_exige?' checked':'')+'> Une entrée « importation » exige un dossier d’importation autorisé</label>'+
      '<label>Devise des ventes</label><select id="dc_d">'+['CDF','USD'].map(x=>'<option'+(x===g.devise?' selected':'')+'>'+x+'</option>').join('')+'</select><button id="dc_ok" style="margin-top:8px">Enregistrer</button><div id="dc_m"></div></div>';
    const coches=n=>[...el.querySelectorAll('[data-'+n+']:checked')].map(x=>x.getAttribute('data-'+n)),lignesDe=s=>el.querySelector(s).value.split('\n').map(x=>x.trim()).filter(Boolean);
    el.querySelector('#dc_ok').onclick=async()=>{try{await api('PUT','/api/distribution-config',{niveaux_ets:Object.fromEntries([...el.querySelectorAll('[data-ets]')].map(s=>[s.dataset.ets,s.value])),fournisseurs_officine:coches('fo'),fournisseurs_grossiste:coches('fg'),
      ordonnance_controles:el.querySelector('#dc_c').checked,ordonnance_classes:lignesDe('#dc_cl'),ordonnance_produits:lignesDe('#dc_pr'),import_exige:el.querySelector('#dc_i').checked,devise:el.querySelector('#dc_d').value});el.querySelector('#dc_m').innerHTML=msg('Enregistré')}catch(e){el.querySelector('#dc_m').innerHTML=msg(esc(e.message),'err')}}}});
})();

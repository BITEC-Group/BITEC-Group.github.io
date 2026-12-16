/* Console : navigation. Trois présentations selon la largeur — menu complet, rail d'icônes avec panneaux
   latéraux, tiroir + barre du bas sur téléphone — recherche rapide (Ctrl+K), favoris et récents.
   Chargé après tous les modules : remplace buildNav() et s'appuie sur ROLES, MODS, MDESC, CUR, navTo. */
(function(){
'use strict';

/* Catégories et sous-catégories : une entrée inconnue (nouveau module) reste visible sous « Autres ». */
const GROUPS=[
  {id:'pilotage',titre:'Pilotage',ico:'dash',subs:[['',['dash','map','reports']]]},
  {id:'registre',titre:'Registre et autorisations',ico:'reg',subs:[['',['reg','demarches','titles']]]},
  {id:'medicaments',titre:'Médicaments et circuit',ico:'products',subs:[['Produits',['products']],['Approvisionnement',['supply','imports','distribution']],['Officine',['pharma','rx']]]},
  {id:'controle',titre:'Contrôle et vigilance',ico:'securite',subs:[['Terrain',['insp','collecte','ptps']],['Vigilance',['signalements','pharmaco','rappels']]]},
  {id:'recettes',titre:'Recettes',ico:'recettes',subs:[['',['recettes','tarifs','licences']]]},
  {id:'admin',titre:'Administration',ico:'parametrage',subs:[['Règles et accès',['parametrage','roles','securite']],['Données',['connecteurs','sources']]]}];
const TOP=['home','messages'];
const FLAT=12;   // un profil avec peu d'écrans voit tout, sans rubriques à ouvrir

/* Icônes au trait (24×24), de même épaisseur pour toutes les entrées */
const P={
  home:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  messages:'M3 5h18v14H3zM3 7l9 6 9-6',
  dash:'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  map:'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  reports:'M4 20h16M7 17v-5M12 17V5M17 17v-8',
  reg:'M3 5h18v14H3zM8 11a2 2 0 100-.1M5.5 16c.5-2 4.5-2 5 0M14 10h4M14 14h4',
  demarches:'M21 3L3 10l7 3 3 7zM10 13l11-10',
  titles:'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  products:'M10.5 3.5a4.95 4.95 0 017 7l-7 7a4.95 4.95 0 01-7-7zM7 7l7 7',
  supply:'M2 6h11v10H2zM13 10h5l3 3v3h-8M6 19a2 2 0 100-.1M17 19a2 2 0 100-.1',
  imports:'M4 8h13l-4-4M20 16H7l4 4',
  distribution:'M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10',
  pharma:'M4 4h16v16H4zM12 8v8M8 12h8',
  rx:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  insp:'M9 4h6v3H9zM9 5H5v16h14V5h-4M8 14l3 3 5-6',
  signalements:'M12 3l10 18H2zM12 10v5M12 18v.1',
  pharmaco:'M3 12h4l3-8 4 16 3-8h4',
  rappels:'M12 3a9 9 0 100 18 9 9 0 000-18M5.6 5.6l12.8 12.8',
  ptps:'M9 3h6v4H9zM5 11h14v10H5zM12 7v4M9 16h6',
  collecte:'M12 21s7-6.3 7-12a7 7 0 00-14 0c0 5.7 7 12 7 12M12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5',
  recettes:'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  tarifs:'M6 3h12v18H6zM9 7h6M9 12h.1M12 12h.1M15 12h.1M9 16h.1M12 16h.1M15 16h.1',
  licences:'M3 6h18v12H3zM3 10h18M7 15h4',
  parametrage:'M4 7h9M17 7h3M4 17h3M11 17h9M15 7a2 2 0 104 0 2 2 0 10-4 0M7 17a2 2 0 104 0 2 2 0 10-4 0',
  roles:'M9 11a4 4 0 100-8 4 4 0 000 8M2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7.5M18 15.5c2.5.7 4 2.5 4 5.5',
  securite:'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  connecteurs:'M9 15l6-6M10 6l2-2a4 4 0 016 6l-2 2M14 18l-2 2a4 4 0 01-6-6l2-2',
  sources:'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  search:'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13M15.5 15.5L21 21',
  menu:'M4 6h16M4 12h16M4 18h16',
  star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
  chev:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6'};
const svg=(k,cls='ic')=>'<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+(P[k]||P.rx)+'"/></svg>';

const store={get(k,d){try{const v=localStorage.getItem('ep_nav_'+k);return v===null?d:JSON.parse(v)}catch{return d}},
  set(k,v){try{localStorage.setItem('ep_nav_'+k,JSON.stringify(v))}catch{}}};
const phone=matchMedia('(max-width:860px)'),narrow=matchMedia('(max-width:1200px)');
let pref=store.get('mode',null),            // null = automatique selon la largeur ; 'rail' ou 'full' si l'utilisateur a choisi
  openId=null,lastCur=null,unread=0;
const isRail=()=>!phone.matches&&(pref?pref==='rail':narrow.matches);
const plain=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

const nav=$('#nav'),menuBtn=$('#menuBtn'),scrim=$('#navScrim'),fly=$('#navFly'),pal=$('#palette'),bar=$('#tabbar');

/* ---------- Ce que le profil connecté peut voir ---------- */
const mine=()=>ROLES[ROLE].m.filter(k=>MODS[k]);
function groups(){
  const m=mine(),known=new Set([...TOP,...GROUPS.flatMap(g=>g.subs.flatMap(s=>s[1]))]);
  const G=GROUPS.map(g=>{const subs=g.subs.map(([t,l])=>[t,l.filter(k=>m.includes(k))]).filter(s=>s[1].length);
    return{...g,subs,items:subs.flatMap(s=>s[1])}}).filter(g=>g.items.length);
  const autres=m.filter(k=>!known.has(k));
  if(autres.length)G.push({id:'autres',titre:'Autres',ico:'sources',subs:[['',autres]],items:autres});
  return G}
const groupOf=k=>groups().find(g=>g.items.includes(k));
const favs=()=>store.get('fav_'+ROLE,[]).filter(k=>mine().includes(k));
const recents=()=>store.get('rec_'+ROLE,[]).filter(k=>mine().includes(k)&&k!==CUR);

/* ---------- Menu latéral ---------- */
const badge=n=>n?'<span class="badge">'+(n>99?'99+':n)+'<span class="sr"> non lus</span></span>':'';
const link=(k,tip)=>{const on=k===CUR,n=MODS[k][0];
  return '<li><a href="#'+k+'" data-k="'+k+'"'+(tip?' title="'+esc(n)+'"':'')+(on?' class="on" aria-current="page"':'')+'>'+svg(k)+'<span class="txt">'+esc(n)+'</span>'+(k==='messages'?badge(unread):'')+'</a></li>'};
/* les sous-titres ne servent que s'il y a au moins deux sous-catégories à distinguer */
const body=g=>g.subs.map(([t,l])=>(t&&g.subs.length>1&&g.items.length>2?'<h4>'+esc(t)+'</h4>':'')+'<ul>'+l.map(k=>link(k)).join('')+'</ul>').join('');

function draw(){
  const G=groups(),rail=isRail(),top=TOP.filter(k=>mine().includes(k)),F=favs().filter(k=>!TOP.includes(k));
  let h='<ul>'+top.map(k=>link(k,rail)).join('')+'</ul>';
  if(F.length)h+='<div class="navsec"><h3>'+(rail?'<span class="sr">Favoris</span>':'Favoris')+'</h3><ul class="favs">'+F.map(k=>link(k,rail)).join('')+'</ul></div>';
  if(rail)h+='<div class="navsec"><ul>'+G.map(g=>'<li><button type="button" class="railg'+(g.items.includes(CUR)?' on':'')+'" data-fly="'+g.id+'" aria-haspopup="true" aria-expanded="false" title="'+esc(g.titre)+'">'+svg(g.ico)+'<span class="sr">'+esc(g.titre)+'</span></button></li>').join('')+'</ul></div>';
  else if(mine().length<=FLAT)h+=G.map(g=>'<div class="navsec"><h3>'+esc(g.titre)+'</h3><ul>'+g.items.map(k=>link(k)).join('')+'</ul></div>').join('');
  else h+='<div class="navsec">'+G.map(g=>{const open=g.id===openId;
    return '<div class="navg'+(open?' open':'')+'"><button type="button" class="navh'+(g.items.includes(CUR)?' cur':'')+'" data-g="'+g.id+'" aria-expanded="'+open+'" aria-controls="navg_'+g.id+'">'+svg(g.ico)+'<span class="txt">'+esc(g.titre)+'</span><span class="count">'+g.items.length+'</span>'+svg('chev','ic chev')+'</button><div class="navsub" id="navg_'+g.id+'">'+body(g)+'</div></div>'}).join('')+'</div>';
  $('#navList').innerHTML=h;
  const b=$('#navRail'),t=rail?'Agrandir le menu':'Réduire le menu';
  b.innerHTML=svg(rail?'right':'left')+'<span class="txt">'+t+'</span>';b.title=t;
  document.body.classList.toggle('rail',rail)}

/* ---------- Panneau latéral d'une catégorie (menu réduit) ---------- */
let flyId=null,flyTimer=0;
function closeFly(focus){
  clearTimeout(flyTimer);if(!flyId)return;const b=nav.querySelector('[data-fly="'+flyId+'"]');flyId=null;fly.hidden=true;
  if(b){b.setAttribute('aria-expanded','false');if(focus)b.focus()}}
function openFly(b,focus){
  const g=groups().find(x=>x.id===b.dataset.fly);if(!g)return;
  closeFly();flyId=g.id;b.setAttribute('aria-expanded','true');
  fly.innerHTML='<h3>'+esc(g.titre)+'</h3>'+body(g);fly.setAttribute('aria-label',g.titre);fly.hidden=false;
  const r=b.getBoundingClientRect();
  fly.style.left=(nav.getBoundingClientRect().right+6)+'px';
  fly.style.top=Math.max(8,Math.min(r.top-8,innerHeight-fly.offsetHeight-8))+'px';
  if(focus)(fly.querySelector('[aria-current]')||fly.querySelector('a')).focus()}

/* ---------- Tiroir (téléphone) ---------- */
function drawer(open,focus){
  nav.classList.toggle('open',open);scrim.hidden=!open;document.body.classList.toggle('drawer',open);
  menuBtn.setAttribute('aria-expanded',open);const t=bar.querySelector('[data-t="menu"]');if(t)t.setAttribute('aria-expanded',open);
  nav.inert=phone.matches&&!open;
  if(open&&focus){const c=nav.querySelector('[aria-current],a,button');if(c)c.focus()}
  else if(!open&&focus){const b=menuBtn.offsetParent?menuBtn:t;if(b)b.focus()}}

function drawBar(){
  const m=mine();
  bar.innerHTML=TOP.filter(k=>m.includes(k)).map(k=>'<a href="#'+k+'"'+(k===CUR?' class="on" aria-current="page"':'')+'>'+svg(k)+'<span>'+esc(MODS[k][0])+'</span>'+(k==='messages'?badge(unread):'')+'</a>').join('')+
    '<button type="button" data-t="search">'+svg('search')+'<span>Rechercher</span></button>'+
    '<button type="button" data-t="menu" aria-controls="nav" aria-expanded="'+nav.classList.contains('open')+'">'+svg('menu')+'<span>Menu</span></button>'}

/* ---------- Recherche rapide ---------- */
let hits=[],sel=0,palFrom=null;
const palQ=$('#palQ'),palList=$('#palList');
function search(){
  const n=plain(palQ.value.trim()),G=groups(),where=k=>{const g=G.find(x=>x.items.includes(k));if(!g)return '';
    const s=g.subs.find(s=>s[1].includes(k));return g.titre+(s&&s[0]?' · '+s[0]:'')};
  const item=(k,sec)=>({k,sec,path:where(k)});
  if(!n){const F=favs(),R=recents().filter(k=>!F.includes(k)).slice(0,4),rest=mine().filter(k=>!F.includes(k)&&!R.includes(k));
    hits=[...F.map(k=>item(k,'Favoris')),...R.map(k=>item(k,'Récents')),...rest.map(k=>item(k,'Tous les écrans'))]}
  else{const words=n.split(/\s+/);
    hits=mine().map(k=>{const name=plain(MODS[k][0]),all=plain(MODS[k][0]+' '+where(k)+' '+(MDESC[k]||''));
      return words.every(w=>all.includes(w))?{k,score:name.startsWith(n)?0:name.includes(n)?1:2}:null}).filter(Boolean).sort((a,b)=>a.score-b.score).map(x=>item(x.k,'Résultats'))}
  sel=0;let last='';
  palList.innerHTML=hits.map((x,i)=>(x.sec!==last?'<div class="palsec" role="presentation">'+(last=x.sec)+'</div>':'')+
    '<div class="palit" role="option" id="pal'+i+'" data-i="'+i+'">'+svg(x.k)+'<span><b>'+esc(MODS[x.k][0])+'</b><small>'+esc(x.path?x.path+' — ':'')+esc(MDESC[x.k]||'')+'</small></span></div>').join('')||'<p class="palempty">Aucun écran ne correspond.</p>';
  mark()}
function mark(){
  palList.querySelectorAll('.palit').forEach(e=>e.setAttribute('aria-selected',+e.dataset.i===sel));
  const e=$('#pal'+sel);if(e){palQ.setAttribute('aria-activedescendant',e.id);e.scrollIntoView({block:'nearest'})}else palQ.removeAttribute('aria-activedescendant')}
function openPal(){
  if($('#modal').classList.contains('on'))return;
  closeFly();drawer(false,false);palFrom=document.activeElement;pal.hidden=false;palQ.value='';search();palQ.focus()}
function closePal(restore){
  if(pal.hidden)return;pal.hidden=true;if(restore&&palFrom&&palFrom.isConnected)palFrom.focus({preventScroll:true})}
function choose(i){const x=hits[i];if(!x)return;closePal();navTo(x.k)}
palQ.addEventListener('input',search);
palQ.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(hits.length){sel=(sel+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;mark()}}
  else if(e.key==='Enter'){e.preventDefault();choose(sel)}
  else if(e.key==='Tab'){e.preventDefault()}});
palList.addEventListener('click',e=>{const it=e.target.closest('.palit');if(it)choose(+it.dataset.i)});
pal.addEventListener('mousedown',e=>{if(e.target===pal)closePal(true)});
$('#searchBtn').onclick=openPal;

/* ---------- Services au reste de la console ---------- */
window.EPNAV={
  groupOf:k=>{const g=groupOf(k);return g?g.titre:''},
  /* raccourcis de l'accueil, rangés comme le menu */
  tiles:()=>groups().map(g=>'<h2 class="sect">'+esc(g.titre)+'</h2><div class="grid tiles">'+g.items.map(k=>'<a class="card tile" href="#'+k+'"><div class="ico">'+svg(k)+'</div><div><b>'+esc(MODS[k][0])+'</b><small>'+esc(MDESC[k]||'')+'</small></div></a>').join('')+'</div>').join(''),
  /* étoile du fil d'Ariane : ajoute ou retire la page des favoris */
  star:el=>{if(TOP.includes(CUR))return;const b=document.createElement('button');b.type='button';b.id='favBtn';
    const paint=()=>{const on=favs().includes(CUR);b.setAttribute('aria-pressed',on);b.innerHTML=svg('star')+'<span>'+(on?'Favori':'Ajouter aux favoris')+'</span>'};
    b.onclick=()=>{const F=store.get('fav_'+ROLE,[]);store.set('fav_'+ROLE,F.includes(CUR)?F.filter(k=>k!==CUR):[...F,CUR]);paint();draw()};
    paint();el.appendChild(b)}};

/* Chaque libellé de formulaire est relié à son champ (clic sur le libellé, lecteurs d'écran) */
let nl=0;
const relier=root=>root.querySelectorAll('label:not([for])').forEach(l=>{if(l.querySelector('input,select,textarea'))return;
  const c=l.nextElementSibling;if(c&&c.matches('input,select,textarea')){if(!c.id)c.id='fld'+(++nl);l.htmlFor=c.id}});
for(const id of ['view','mbody']){const el=document.getElementById(id);new MutationObserver(()=>relier(el)).observe(el,{childList:true,subtree:true});relier(el)}

window.buildNav=function(){
  if(CUR!==lastCur){const g=groupOf(CUR);openId=g?g.id:(lastCur===null?(groups()[0]||{}).id:openId);lastCur=CUR;
    if(!TOP.includes(CUR)&&mine().includes(CUR))store.set('rec_'+ROLE,[CUR,...store.get('rec_'+ROLE,[]).filter(k=>k!==CUR)].slice(0,6))}
  closeFly();closePal();draw();drawer(false,false);drawBar();
  const on=nav.querySelector('[aria-current]'),list=$('#navList');
  if(on&&!phone.matches){const r=on.getBoundingClientRect(),n=list.getBoundingClientRect();if(r.top<n.top||r.bottom>n.bottom)on.scrollIntoView({block:'center'})}
  document.title=(CUR!=='home'&&MODS[CUR]?MODS[CUR][0]+' · ':'')+'E-Pharma'};

/* ---------- Évènements ---------- */
const same=e=>{const a=e.target.closest('a[href^="#"]');if(a&&a.getAttribute('href')==='#'+CUR){e.preventDefault();closeFly();drawer(false,false)}};
nav.addEventListener('click',e=>{
  const h=e.target.closest('.navh');
  if(h){openId=openId===h.dataset.g?null:h.dataset.g;draw();const n=nav.querySelector('[data-g="'+h.dataset.g+'"]');if(n)n.focus({preventScroll:true});return}
  const f=e.target.closest('[data-fly]');
  if(f){if(flyId===f.dataset.fly&&!e.detail)closeFly(true);else openFly(f,!e.detail);return}
  same(e)});
fly.addEventListener('click',same);bar.addEventListener('click',e=>{
  const t=e.target.closest('[data-t]');
  if(t){if(t.dataset.t==='search')openPal();else drawer(!nav.classList.contains('open'),true);return}
  same(e)});
/* à la souris : le panneau suit le survol, avec un court délai pour ne pas clignoter */
const later=(f,ms)=>{clearTimeout(flyTimer);flyTimer=setTimeout(f,ms)};
nav.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const f=e.target.closest('[data-fly]');
  if(f)later(()=>{if(flyId!==f.dataset.fly)openFly(f)},flyId?80:180)});
nav.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')later(closeFly,250)});
fly.addEventListener('pointerenter',()=>clearTimeout(flyTimer));
fly.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')later(closeFly,250)});
document.addEventListener('pointerdown',e=>{if(flyId&&!fly.contains(e.target)&&!e.target.closest('[data-fly]'))closeFly()});
/* flèches haut / bas dans le menu et le panneau */
for(const box of [nav,fly])box.addEventListener('keydown',e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const L=[...box.querySelectorAll('a,button')].filter(x=>x.offsetParent),i=L.indexOf(document.activeElement);
  if(i<0)return;e.preventDefault();const t=L[i+(e.key==='ArrowDown'?1:-1)];if(t)t.focus()});
fly.addEventListener('focusout',e=>{if(flyId&&e.relatedTarget&&!fly.contains(e.relatedTarget))closeFly()});

$('#navRail').onclick=()=>{pref=isRail()?'full':'rail';store.set('mode',pref);closeFly();draw();window.dispatchEvent(new Event('resize'))};
menuBtn.onclick=()=>drawer(!nav.classList.contains('open'),true);
scrim.onclick=()=>drawer(false,true);
for(const m of [phone,narrow])m.addEventListener('change',()=>{closeFly();draw();drawer(false,false)});

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!pal.hidden)closePal(true);
    else if($('#modal').classList.contains('on'))closeM();
    else if(flyId)closeFly(true);
    else if(nav.classList.contains('open'))drawer(false,true);
    return}
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
  if((e.key==='/'&&!typing)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();pal.hidden?openPal():closePal(true)}});

/* Pastille des messages non lus, reprise de la cloche de l'en-tête */
const bell=$('#bellN');
if(bell)new MutationObserver(()=>{const n=+bell.textContent||0;if(n!==unread){unread=n;draw();drawBar()}}).observe(bell,{childList:true,characterData:true,subtree:true});

/* Lien d'évitement : le contenu, sans passer par le menu (l'ancre « # » sert à la navigation) */
$('#skip').onclick=e=>{e.preventDefault();$('#main').focus()};

draw();drawer(false,false);
})();

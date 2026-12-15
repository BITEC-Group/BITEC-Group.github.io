/* Standards GS1 (partagé serveur / navigateur) : clés de contrôle GTIN / GLN, lecture des codes Data Matrix / QR
   (chaîne d'éléments avec identifiants d'application, forme entre parenthèses, lien GS1 Digital Link, GTIN seul).
   E-Pharma lit et vérifie les identifiants ; il n'en génère aucun (GS1 les attribue, la PTPS-RDC émet les codes). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GS1=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const GS=String.fromCharCode(29);
/* Clé de contrôle modulo 10 : pondération 3,1,3… à partir du chiffre précédant la clé */
function checkDigit(body){let s=0;const d=String(body).split('').reverse();for(let i=0;i<d.length;i++)s+=(+d[i])*(i%2?1:3);return (10-(s%10))%10}
const checkOk=x=>/^\d+$/.test(x)&&checkDigit(x.slice(0,-1))===+x.slice(-1);
const validGtin=x=>{x=String(x||'').trim();return [8,12,13,14].includes(x.length)&&checkOk(x)&&!/^0+$/.test(x)};
const validGln=x=>{x=String(x||'').trim();return x.length===13&&checkOk(x)&&!/^0+$/.test(x)};
const gtin14=x=>String(x||'').padStart(14,'0');
/* Identifiants d'application utilisés pour les médicaments : [longueur fixe | 0 = variable, champ] */
const AI={'00':[18,'sscc'],'01':[14,'gtin'],'02':[14,'gtin_contenu'],'10':[0,'lot'],'11':[6,'fabrication'],'13':[6,'emballage'],'15':[6,'ddm'],'17':[6,'expiry'],'21':[0,'serial'],'30':[0,'quantite'],'37':[0,'quantite_contenu'],'240':[0,'ref_additionnelle'],'414':[13,'gln'],'710':[0,'nhrn'],'714':[0,'nhrn']};
function date6(v){if(!/^\d{6}$/.test(v))return null;const y=2000+(+v.slice(0,2)),m=+v.slice(2,4);let d=+v.slice(4,6);if(m<1||m>12)return null;
  const last=new Date(Date.UTC(y,m,0)).getUTCDate();if(!d)d=last;if(d>last)return null;return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function elements(s,out){
  let i=0;
  while(i<s.length){
    if(s[i]===GS){i++;continue}
    const k=AI[s.substr(i,2)]?s.substr(i,2):AI[s.substr(i,3)]?s.substr(i,3):null;
    if(!k){out.errors.push('Identifiant d’application non reconnu à la position '+(i+1));break}
    const [len,name]=AI[k];i+=k.length;let v;
    if(len){v=s.substr(i,len);i+=len;if(v.length<len){out.errors.push('Champ ('+k+') incomplet');break}}
    else{let j=s.indexOf(GS,i);if(j<0)j=s.length;v=s.slice(i,j);i=j}
    out[name]=v}
  return out}
function parse(input){
  const raw=String(input==null?'':input).trim().slice(0,500),out={raw,format:'inconnu',errors:[]};
  if(!raw){out.errors.push('Code vide');return out}
  let m;
  if(/^https?:\/\//i.test(raw)||/^\/01\//.test(raw)){
    out.format='digital_link';let path=raw,query='';
    try{const u=new URL(raw,'https://id.gs1.org');path=u.pathname;query=u.search;
      new URLSearchParams(query).forEach((v,k)=>{if(AI[k])out[AI[k][1]]=v})}catch{out.errors.push('Lien invalide');return out}
    const seg=path.split('/').filter(Boolean);const i=seg.indexOf('01');
    if(i<0){out.format='autre';out.errors.push('Ce lien ne contient pas d’identifiant GS1 (/01/…)');return out}
    for(let j=i;j+1<seg.length;j+=2){const a=AI[seg[j]];if(a)try{out[a[1]]=decodeURIComponent(seg[j+1])}catch{out[a[1]]=seg[j+1]}}}
  else if(/^\(\d{2,3}\)/.test(raw)){
    out.format='element_string';const re=/\((\d{2,3})\)([^(]*)/g;while((m=re.exec(raw))){const a=AI[m[1]];if(a)out[a[1]]=m[2].replace(new RegExp(GS,'g'),'').trim()}}
  else if(/^\d{8}$|^\d{12,14}$/.test(raw)){out.format='gtin';out.gtin=raw}
  else{
    const s=raw.replace(/^\]([dQCe])\d/,'').replace(/<GS>|\{GS\}/gi,GS);
    if(/^(01|02|00|414)\d/.test(s.replace(new RegExp('^'+GS),''))){out.format='element_string';elements(s,out)}
    else{out.errors.push('Code non reconnu : un code GS1 commence par (01) suivi du GTIN');return out}}
  if(out.gtin!==undefined){if(!validGtin(out.gtin))out.errors.push('GTIN invalide (clé de contrôle)');out.gtin=gtin14(out.gtin)}
  if(out.gln!==undefined&&!validGln(out.gln))out.errors.push('GLN invalide (clé de contrôle)');
  if(out.expiry!==undefined){const d=date6(out.expiry);if(!d)out.errors.push('Date de péremption invalide');out.expiry=d}
  for(const k of ['lot','serial'])if(out[k]!==undefined){out[k]=String(out[k]).slice(0,20);if(!out[k])delete out[k]}
  out.valid=!!out.gtin&&!out.errors.length;
  return out}
return{GS,checkDigit,validGtin,validGln,gtin14,parse,date6};
});

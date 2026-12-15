/* Langues des écrans publics de vérification (NFR-USE-3) : français, lingala, kiswahili, kikongo, tshiluba.
   ⚠ Les traductions en langues nationales sont une PREMIÈRE VERSION à faire valider par des locuteurs et par l'ACOREP avant mise en service.
   Les messages rédigés par l'ACOREP (rappels, alertes) restent dans leur langue d'origine. */
(function(){
const L={
fr:{nom:'Français',h:'Vérifier une boîte de médicament',intro:'Scannez le code carré imprimé sur la boîte, ou saisissez les chiffres écrits à côté.',placeholder:'Code de la boîte',scan:'📷 Scanner',photo:'🖼 Photo',check:'Vérifier',stop:'Arrêter la caméra',
 titre:{ok:'Code reconnu',attention:'À contrôler',danger:'Alerte : ne pas utiliser',inconnu:'Non vérifié',simulation:'Résultat simulé'},
 msg:{ok:'La PTPS reconnaît ce code.',attention:'Code reconnu, mais demandez conseil à votre pharmacien.',danger:'N’utilisez pas ce médicament. Signalez-le à l’ACOREP.',inconnu:'Cette boîte n’a pas pu être vérifiée. Demandez conseil à votre pharmacien.',simulation:'Démonstration uniquement : ce résultat ne prouve pas que le médicament est authentique.'},
 produit:'Produit',lot:'Lot',peremption:'Péremption',serie:'N° de série',statut:'Réponse de la PTPS',amm:'Autorisation de mise sur le marché',absent:'Absent du registre',horsligne:'Hors ligne : ancienne réponse, à revérifier.',
 signaler:'🚨 Signaler ce produit',effet:'⚕️ Déclarer un effet indésirable',pharmacie:'📍 Trouver une pharmacie agréée',langue:'Langue',avis:''},
ln:{nom:'Lingála',h:'Talela boite ya nkisi',intro:'Salela scan na code ya carré oyo ekomami na boite, to koma banimero oyo ezali pembeni.',placeholder:'Code ya boite',scan:'📷 Scanner',photo:'🖼 Foto',check:'Talela',stop:'Kanga caméra',
 titre:{ok:'Code eyebani',attention:'Esengeli kotalela',danger:'Likama : kosalela yango te',inconnu:'Etalelami te',simulation:'Resultat ya komeka'},
 msg:{ok:'PTPS endimi code oyo.',attention:'Code eyebani, kasi tuna pharmacien.',danger:'Kosalela nkisi oyo te. Yebisa ACOREP.',inconnu:'Boite oyo etalelami te. Tuna pharmacien.',simulation:'Ezali kaka komeka : emonisi te soki nkisi ezali ya solo.'},
 produit:'Nkisi',lot:'Lot',peremption:'Mokolo ya nsuka',serie:'Nimero',statut:'Eyano ya PTPS',amm:'Ndingisa ya koteka',absent:'Ezali te na registre',horsligne:'Internet ezali te : eyano ya kala, talela lisusu.',
 signaler:'🚨 Funda nkisi oyo',effet:'⚕️ Yebisa mpasi oyo nkisi epesi',pharmacie:'📍 Luka pharmacie endimami',langue:'Lokota',avis:'Traduction à valider.'},
sw:{nom:'Kiswahili',h:'Kagua sanduku la dawa',intro:'Skani msimbo wa mraba uliochapishwa kwenye sanduku, au andika nambari zilizo kando yake.',placeholder:'Msimbo wa sanduku',scan:'📷 Skani',photo:'🖼 Picha',check:'Kagua',stop:'Zima kamera',
 titre:{ok:'Msimbo unatambulika',attention:'Inahitaji kukaguliwa',danger:'Hatari: usitumie',inconnu:'Haijathibitishwa',simulation:'Matokeo ya majaribio'},
 msg:{ok:'PTPS inautambua msimbo huu.',attention:'Msimbo unatambulika, lakini muulize mfamasia.',danger:'Usitumie dawa hii. Toa taarifa kwa ACOREP.',inconnu:'Sanduku hili halikuweza kukaguliwa. Muulize mfamasia.',simulation:'Haya ni majaribio tu: hayathibitishi kama dawa ni halisi.'},
 produit:'Dawa',lot:'Lot',peremption:'Tarehe ya mwisho',serie:'Nambari',statut:'Jibu la PTPS',amm:'Idhini ya kuuzwa',absent:'Haimo kwenye sajili',horsligne:'Hakuna mtandao: jibu la zamani, kagua tena.',
 signaler:'🚨 Ripoti dawa hii',effet:'⚕️ Ripoti madhara ya dawa',pharmacie:'📍 Tafuta duka la dawa lililoidhinishwa',langue:'Lugha',avis:'Traduction à valider.'},
kg:{nom:'Kikongo',h:'Tala boite ya nkisi',intro:'Sala scan ya code ya kare yina kele na boite, to sonika banumero yina kele pene-pene.',placeholder:'Code ya boite',scan:'📷 Scanner',photo:'🖼 Foto',check:'Tala',stop:'Kanga caméra',
 titre:{ok:'Code me zabana',attention:'Fwete tala diaka',danger:'Kigonsa : kusadila yo ve',inconnu:'Bo me tala yo ve',simulation:'Mvutu ya kumeka'},
 msg:{ok:'PTPS me ndima code yai.',attention:'Code me zabana, kansi yula pharmacien.',danger:'Kusadila nkisi yai ve. Zabisa ACOREP.',inconnu:'Bo me tala boite yai ve. Yula pharmacien.',simulation:'Yai kele kaka kumeka : yo ke monisa ve kana nkisi kele ya kyeleka.'},
 produit:'Nkisi',lot:'Lot',peremption:'Kilumbu ya nsuka',serie:'Numero',statut:'Mvutu ya PTPS',amm:'Nswa ya kuteka',absent:'Kele ve na registre',horsligne:'Internet kele ve : mvutu ya ntama, tala diaka.',
 signaler:'🚨 Funda nkisi yai',effet:'⚕️ Zabisa mpasi yina nkisi me pesa',pharmacie:'📍 Sosa pharmacie ya bo me ndima',langue:'Ndinga',avis:'Traduction à valider.'},
lua:{nom:'Tshiluba',h:'Tangila kabuta ka buanga',intro:'Enza scan wa tshimanyinu tshia kare tshidi pa kabuta, anyi funda nomba idi pabuipi.',placeholder:'Tshimanyinu tshia kabuta',scan:'📷 Scanner',photo:'🖼 Foto',check:'Tangila',stop:'Jika caméra',
 titre:{ok:'Tshimanyinu tshidi tshimanyike',attention:'Bidi bikengela kutangila',danger:'Njiwu : kanutumikishi',inconnu:'Katshiena tshitangidibue',simulation:'Diandamuna dia diteta'},
 msg:{ok:'PTPS udi witaba tshimanyinu etshi.',attention:'Tshimanyinu tshidi tshimanyike, kadi ebeja pharmacien.',danger:'Kutumikishi buanga ebu to. Manyisha ACOREP.',inconnu:'Kabuta aka kakena katangidibue to. Ebeja pharmacien.',simulation:'Edi nditeta patupu : kadiena dileja ne buanga mbua bushuwa to.'},
 produit:'Buanga',lot:'Lot',peremption:'Dituku dia ku nshikidilu',serie:'Nomba',statut:'Diandamuna dia PTPS',amm:'Dianyisha dia kupanyisha',absent:'Kakuena mu registre to',horsligne:'Kakuena internet to : diandamuna dia kale, tangila kabidi.',
 signaler:'🚨 Funda buanga ebu',effet:'⚕️ Manyisha bibi bidi buanga bufila',pharmacie:'📍 Keba pharmacie witabibue',langue:'Muakulu',avis:'Traduction à valider.'}};
const saved=()=>{try{return localStorage.getItem('ep_lang')}catch{return null}};
let cur=L[saved()]?saved():'fr';
window.EPI18N={LANGS:Object.entries(L).map(([k,v])=>[k,v.nom]),get lang(){return cur},set(k){if(L[k]){cur=k;try{localStorage.setItem('ep_lang',k)}catch{}}},t:()=>L[cur],
  /* Options pour EPScan.widget et EPScan.resultHtml */
  scanLabels(){const t=L[cur];return{placeholder:t.placeholder,scan:t.scan,photo:t.photo,check:t.check,stop:t.stop}},
  result(r,stale){const t=L[cur];return EPScan.resultHtml(r,{stale,ecarts:false,message:cur==='fr'?r.verdict.message:t.msg[r.verdict.niveau],labels:{titre:t.titre,produit:t.produit,lot:t.lot,peremption:t.peremption,serie:t.serie,statut:t.statut,amm:t.amm,absent:t.absent,horsligne:t.horsligne}})}};
})();

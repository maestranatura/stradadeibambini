'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAX_HTTPS_URL=500;
const EMAIL_RE=/^[A-Z0-9._%+'’-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
function emailValida(v){
  const e=String(v??'').trim();
  if(e.length<5||e.length>160||/\s/.test(e)||!EMAIL_RE.test(e)) return '';
  return e;
}
function parseHttpsUrl(raw, max=MAX_HTTPS_URL){
  const t=String(raw??'').trim();
  if(!t) return {ok:true,url:''};
  if(t.length>max) return {ok:false,url:'',error:'troppo lungo'};
  if(/[\s<>"']/.test(t)) return {ok:false,url:'',error:'caratteri non validi'};
  if(/^(javascript|data|blob|file|vbscript|about|mailto|intent):/i.test(t)) return {ok:false,url:'',error:'schema non consentito'};
  let candidate=t;
  if(candidate.startsWith('//')) candidate='https://'+candidate.replace(/^\/+/, '');
  else if(!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) candidate='https://'+candidate;
  let u; try{ u=new URL(candidate); }catch{ return {ok:false,url:'',error:'url non valido'}; }
  if(u.protocol!=='https:') return {ok:false,url:'',error:'solo https'};
  if(u.username||u.password) return {ok:false,url:'',error:'credenziali non ammesse'};
  const host=u.hostname.replace(/\.$/, '').toLowerCase();
  if(!host||!host.includes('.')||host.startsWith('.')||host.includes('..')) return {ok:false,url:'',error:'host non valido'};
  if(/^(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|\[::1\])$/i.test(host)) return {ok:false,url:'',error:'host non consentito'};
  if(/^(10\.|192\.168\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return {ok:false,url:'',error:'host non consentito'};
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return {ok:false,url:'',error:'indirizzo ip non consentito'};
  if(!/^[a-z0-9.-]+$/i.test(host)) return {ok:false,url:'',error:'host non valido'};
  if(u.port&&u.port!=='443') return {ok:false,url:'',error:'porta non consentita'};
  u.hostname=host;
  const href=u.href;
  if(href.length>max||!href.startsWith('https://')) return {ok:false,url:'',error:'solo https'};
  return {ok:true,url:href};
}
function extLink(href, label){
  const p=parseHttpsUrl(href);
  if(!p.ok||!p.url) return esc(label);
  return `<a href="${esc(p.url)}" rel="nofollow noopener ugc" target="_blank">${esc(label)}</a>`;
}
function raccontatoDaHtml(e){
  if(!e||!e.contributo) return '';
  const nome=e.autore||'—';
  const chi=parseHttpsUrl(e.profilo).url?extLink(e.profilo,nome):esc(nome);
  const scuolaNome=e.scuola||'';
  const sito=parseHttpsUrl(e.sito_scuola).url;
  let scuola='';
  if(sito&&scuolaNome) scuola=extLink(e.sito_scuola,scuolaNome);
  else if(sito) scuola=extLink(e.sito_scuola,'Sito della scuola');
  else if(scuolaNome) scuola=esc(scuolaNome);
  const bits=[`Raccontato da ${chi}`];
  const resto=[e.classe?esc(e.classe):'', scuola].filter(Boolean).join(' · ');
  if(resto) bits.push(resto);
  return `<p class="provenance raccontato-da">${bits.join(' · ')}</p>`;
}
const ages=['infanzia','primaria I-II','primaria III-V','secondaria'];
const groups=['piccolo gruppo fino a 10','classe','più classi'];
const groupLabels={'piccolo gruppo fino a 10':'Piccolo gruppo (fino a 10)','classe':'Una classe','più classi':'Più classi'};
function options(values, selected='', blank=''){
  return (blank?`<option value="">${esc(blank)}</option>`:'')+values.map(v=>`<option value="${esc(v)}"${v===selected?' selected':''}>${esc(groupLabels[v]||v)}</option>`).join('');
}

function videoBlocks(videos){
  if(!videos || !videos.length) return '';
  return `<div class="video-stack">${videos.map(v=>{
    const src = (v.embed || '').replace('youtube.com/embed/','youtube-nocookie.com/embed/');
    const title = v.titolo || 'Video';
    const meta = [v.canale, v.url ? `<a target="_blank" rel="noopener" href="${esc(v.url)}">Apri su YouTube ↗</a>` : ''].filter(Boolean).join(' · ');
    return `<figure class="video-card"><div class="embed"><iframe src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><figcaption><strong>${esc(title)}</strong>${meta?`<br><span class="muted">${meta}</span>`:''}</figcaption></figure>`;
  }).join('')}</div>`;
}
// --- Cantiere: le formule «da completare / da validare con i docenti» restano nei dati
// ma non si mostrano. Al pubblico basta un segno per scheda: «Scheda in lavorazione». ---
const CANTIERE_RE=/(\bda (validare|completare|verificare|confermare|recuperare|raccogliere|indicare|integrare|definire|ricostruire|trascrivere)\b|\bnon (ancora )?documentat[oaie]\b|\bin verifica\b)/i;
// Frasi oneste da tenere: dicono che una cosa NON è avvenuta, non che manca un dato.
const CANTIERE_OK_RE=/\bnon (ancora )?documentat[oaie] come (svolt|realizzat)[oaie]/gi;
function cantiereIn(s){ return CANTIERE_RE.test(String(s??'').replace(CANTIERE_OK_RE,'')); }
function spezzaFrasi(t){
  const out=[]; let depth=0, cur='';
  for(let i=0;i<t.length;i++){
    const c=t[i]; cur+=c;
    if(c==='('||c==='«') depth++;
    else if((c===')'||c==='»')&&depth>0) depth--;
    if(depth) continue;
    if(c===';'){ out.push([cur.slice(0,-1).trim(),';']); cur=''; }
    else if(/[.!?]/.test(c) && /\s/.test(t[i+1]||'')){
      const rest=t.slice(i+1).trimStart();
      if(/^[A-ZÀ-ÖØ-Ý«“"(]/.test(rest) || /^proposta di raccordo/i.test(rest)){ out.push([cur.trim(),'.']); cur=''; }
    }
  }
  if(cur.trim()) out.push([cur.trim(),'']);
  return out;
}
// Toglie il segnaposto: se la frase è fatta solo di cantiere sparisce, se è una parte si toglie quella parte.
function pulisciCantiere(s, nota){
  let t=String(s??'').trim();
  if(!t||!cantiereIn(t)) return {t, cambiato:false};
  const orig=t;
  t=t.replace(/(raccordo\s+)?(proposta di raccordo)\s*,\s*da validare con (i|le) (docenti|maestre)\s*:/gi,(m,a,p)=>p+':');
  t=t.replace(/,\s*da validare\s*:/gi,':');
  t=t.replace(/(proposta di raccordo)\s*,\s*da (validare|definire) con (i|le) (docenti|maestre)\s*,\s*/gi,'$1 ');
  t=t.replace(/\s*,\s*da (validare|definire|verificare|completare|confermare)(\s+con\s+(i|le)\s+(docenti|maestre|scuole)|\s+con una classe)?(?=\s*[,.;)]|\s*$)/gi,'');
  t=t.replace(/\s*\(([^()]*)\)/g,(m,inner)=>cantiereIn(inner)?'':m);
  const out=[];
  for(const [q0,sep] of spezzaFrasi(t)){
    const q=q0.trim(); if(!q) continue;
    if(cantiereIn(q) || (!nota && /^(raccordo\s+)?proposta di raccordo[.;]?$/i.test(q))){
      if(out.length){ const last=out[out.length-1]; if(/[.!?]$/.test(q) && !/[.!?»)]$/.test(last.q)) last.q+='.'; last.sep=sep; }
      continue;
    }
    out.push({q,sep});
  }
  let r=out.map((o,i)=>o.q+(i<out.length-1?(o.sep===';'?'; ':' '):'')).join('').trim();
  r=r.replace(/^[\s,;:]+/,'').replace(/[\s,;]+$/,'');
  if(/:$/.test(r) && !/:$/.test(orig)) r=r.replace(/[\s:]+$/,'');
  if(r && /[.]$/.test(orig) && !/[.!?»):]$/.test(r)) r+='.';
  if(r && /^[A-ZÀ-Ý«]/.test(orig)) r=r.charAt(0).toUpperCase()+r.slice(1);
  if(r.replace(/[^a-zà-ù]/gi,'').length<3) r='';
  return {t:r, cambiato:r!==orig};
}
let CANTIERE_SEGNO=false; // si accende durante il render di una scheda quando qualcosa viene nascosto
function P(s, nota){ const r=pulisciCantiere(s, nota); if(r.cambiato) CANTIERE_SEGNO=true; return r.t; }
function segnoLavorazione(){ return `<p class="scheda-lavorazione" role="note"><span class="badge lavorazione">Scheda in lavorazione</span> <span class="muted">Alcune parti aspettano ancora la conferma delle scuole: le aggiungiamo quando arrivano.</span></p>`; }

// --- Tipi di scheda: UDA (percorso o scheda completa), Tappa (sosta di un percorso), Proposta (non ancora provata) ---
function tipoScheda(e){ if(e.contributo) return 'contributo'; if(e.percorso_uda) return 'tappa'; return 'uda'; }
function etichettaScheda(e){
  const t=tipoScheda(e), prop=e.stato==='proposta';
  if(t==='contributo') return `<span class="badge vissuta">Contributo</span>`;
  if(t==='tappa') return `<span class="badge tappa${prop?' proposta':''}">${prop?'Tappa · proposta':'Tappa'}</span>`;
  return prop?`<span class="badge proposta">Proposta</span>`:`<span class="badge vissuta">UDA</span>`;
}
function metaPercorso(e){ const n=(e.tappe||[]).length; return n?` <span class="perc-meta">Percorso · ${n} tappe</span>`:''; }
// Conteggi veri, calcolati dai dati (comunità nascoste già tolte)
function contaSchede(data){
  const c={schede:data.length, uda:0, percorsi:0, tappe:0, tappe_video:0, proposte:0, proposte_tappe:0, proposte_schede:0, percorsi_proposti:0, contributi:0};
  for(const e of data){
    const t=tipoScheda(e);
    if(t==='contributo'){ c.contributi++; continue; }
    if(e.stato==='proposta'){ c.proposte++; if(t==='tappa') c.proposte_tappe++; else c.proposte_schede++; if((e.tappe||[]).length) c.percorsi_proposti++; continue; }
    if(t==='tappa'){ c.tappe++; if((e.videos||[]).length) c.tappe_video++; }
    else { c.uda++; if((e.tappe||[]).length) c.percorsi++; }
  }
  return c;
}
function frasiConteggi(c){
  const bits=[`${c.uda} UDA vissute`];
  if(c.tappe) bits.push(`${c.tappe} tappe dei percorsi${c.tappe_video?`, ${c.tappe_video} con video`:''}`);
  bits.push(`${c.proposte} proposte${c.proposte_tappe?` (di cui ${c.proposte_tappe} tappe)`:''}`);
  if(c.contributi) bits.push(`${c.contributi} contributi approvati`);
  return bits;
}

function urlEsperienza(e, id){
  const ident = id || (e && e.id) || '';
  const contributo = (e && typeof e === 'object' && e.contributo) || String(ident).startsWith('contrib-');
  if(contributo) return '/esperienza.html?id=' + encodeURIComponent(ident);
  return '/esperienze/' + encodeURIComponent(ident) + '/';
}
function card(e, note=''){
  const vNote = (e.videos&&e.videos.length) ? `<p class="match-note">Video documentato · ${(e.videos||[]).length} clip</p>` : '';
  const desc=P(e.descrizione);
  return `<article class="experience">${etichettaScheda(e)}${metaPercorso(e)}${e.codice?` <span class="provenance">${esc(e.codice)}</span>`:''}<h3><a href="${urlEsperienza(e)}">${esc(e.titolo)}</a></h3><p>${esc(e.aula)} · ${esc(e.community)}</p>${note?`<p class="match-note">${esc(note)}</p>`:''}${vNote}${desc?`<p>${esc(desc)}</p>`:''}<p class="tags">${esc((e.eta||[]).join(' · '))} / ${esc((e.gruppo||[]).map(g=>groupLabels[g]||g).join(' · '))}<br>${esc((e.discipline||[]).join(' · '))}</p>${e.contributo?raccontatoDaHtml(e):`<p class="provenance">${esc(P(e.provenienza||''))}</p>`}<p><a href="${urlEsperienza(e)}">Apri la scheda →</a>${aulaEsiste(e.aula_id)?` · <a href="aula.html?id=${encodeURIComponent(e.aula_id)}">Vai all’aula →</a>`:''}</p></article>`;
}

// --- Contributi approvati (da /api/pubblicati: solo approvati, senza audio né contatti) ---
async function fetchApproved(){
  try{ const r=await fetch('/api/pubblicati',{cache:'no-store'}); if(!r.ok) return []; const d=await r.json(); return Array.isArray(d)?d:[]; }catch{ return []; }
}
function ytEmbed(u){ const m=String(u||'').match(/(?:embed\/|watch\?v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{6,})/); return m?`https://www.youtube.com/embed/${m[1]}`:''; }
function mergeApproved(list, data, geo, communities){
  const byId=Object.fromEntries(geo.features.filter(f=>f.geometry.type==='Point').map(f=>[f.properties.id,f]));
  for(const c of list){
    let aulaId=c.aula_id, f=aulaId&&byId[aulaId];
    if(!f && c.lat!=null && c.lon!=null){
      aulaId='contrib-'+c.id;
      const com=(communities||[]).find(x=>x.name===c.community);
      f={type:'Feature',geometry:{type:'Point',coordinates:[Number(c.lon),Number(c.lat)]},properties:{id:aulaId,name:c.luogo_nome||'Luogo nuovo',community:c.community||'Altre comunità',color:(com&&com.color)||'#2F5D3A',foto:c.foto||[],nuovo:true,tipo_aula:'Da classificare',breve:'Luogo aggiunto da un contributo approvato.'}};
      geo.features.push(f); byId[aulaId]=f;
    }
    if(!f) continue;
    const p=f.properties;
    if(p.nuovo===undefined && (c.foto||[]).length) p.foto=[...(p.foto||[]), ...c.foto];
    data.push({id:'contrib-'+c.id, titolo:c.titolo||p.name, aula:p.name, aula_id:aulaId, community:p.community, percorso:'', stato:'vissuta',
      eta:[], gruppo:[], discipline:[], tipo_aula:p.tipo_aula||'Da classificare',
      descrizione:(c.racconto||'').replace(/\s+/g,' ').slice(0,220)+((c.racconto||'').length>220?'…':''),
      racconto:c.racconto||'', voci_bambini:String(c.voci||'').split(/\n+/).map(x=>x.trim()).filter(Boolean),
      videos:(c.video||[]).map(u=>({url:u, embed:ytEmbed(u), titolo:'Video del contributo'})).filter(v=>v.embed),
      provenienza:`Raccontato da ${c.autore||'—'}${[c.classe,c.scuola].filter(Boolean).length?` · ${[c.classe,c.scuola].filter(Boolean).join(', ')}`:''} · approvato`,
      foto:c.foto||[], contributo:true, quando:c.quando, autore:c.autore||'', classe:c.classe||'', scuola:c.scuola||'',
      sito_scuola:parseHttpsUrl(c.sito_scuola).url, profilo:parseHttpsUrl(c.profilo).url,
      scheda_uda:{}, da_completare:[]});
  }
}
// Pagina di ogni comunità (sezione «Comunità»): nome come in comunita.json → file in /comunita/
const COM_SLUG={'Siracusa':'siracusa','Salento':'salento','Salento · Il paesaggio che sono io':'salento','Valdobbiadene':'valdobbiadene','Druento':'druento','Via Francigena · Salento':'salento','Grado':'grado'};
const comLink=(name,label)=>COM_SLUG[name]?`<a href="/comunita/${COM_SLUG[name]}.html">${esc(label)}</a>`:esc(label);
// Comunità non ancora attivate: restano nei dati ma non si mostrano sul sito
const COMUNITA_NASCOSTE=[];
// Comunità unite (t377u-t378u): «Il paesaggio che sono io» e «Via Francigena» sono progetti complementari dell'unica comunità Salento.
// I dati restano con i nomi originali; sul sito (mappa, archivio, schede) si mostra una sola comunità.
const COMUNITA_UNITE=[{id:'02-salento',name:'Salento',parti:['Salento · Il paesaggio che sono io','Via Francigena · Salento']}];
function unisciComunita(data, geo, communities){
  for(const u of COMUNITA_UNITE){
    const parte=x=>u.parti.includes(x);
    const prime=(communities||[]).filter(c=>parte(c.name));
    if(!prime.length) continue;
    const base=prime[0];
    const unita={...base, id:u.id, name:u.name, alias:prime.map(c=>c.id),
      manager:prime.map(c=>c.manager).filter(Boolean).join(' · '),
      has_routes:prime.some(c=>c.has_routes), route_count:prime.reduce((n,c)=>n+(c.route_count||0),0)};
    const i=communities.indexOf(base);
    for(let k=communities.length-1;k>=0;k--) if(parte(communities[k].name)) communities.splice(k,1);
    communities.splice(i,0,unita);
    data.forEach(e=>{ if(parte(e.community)) e.community=u.name; });
    if(geo&&geo.features) geo.features.forEach(f=>{ const p=f.properties||{}; if(parte(p.community)){ p.community=u.name; p.color=unita.color; } });
  }
}
function nascondiComunita(data, geo, communities){
  unisciComunita(data, geo, communities);
  const via=x=>COMUNITA_NASCOSTE.includes(x);
  for(let i=data.length-1;i>=0;i--) if(via(data[i].community)) data.splice(i,1);
  if(geo&&geo.features) geo.features=geo.features.filter(f=>!via(f.properties&&f.properties.community));
  if(communities) for(let i=communities.length-1;i>=0;i--) if(via(communities[i].name)) communities.splice(i,1);
}
// --- Voci dei filtri normalizzate (solo in visualizzazione e nei filtri; esperienze.json non cambia) ---
// Competenze europee: le otto della Raccomandazione del Consiglio UE del 22 maggio 2018. Le varianti dei dati
// («Consapevolezza ed espressione culturali», «Competenza in scienze», «Competenza matematica»…) si riportano alla voce ufficiale.
const UE_2018=['Competenza alfabetica funzionale','Competenza multilinguistica','Competenza matematica e competenza in scienze, tecnologie e ingegneria','Competenza digitale','Competenza personale, sociale e capacità di imparare a imparare','Competenza in materia di cittadinanza','Competenza imprenditoriale','Competenza in materia di consapevolezza ed espressione culturali'];
function normUE(v){
  const s=String(v||'').toLowerCase();
  const i=/alfabetic/.test(s)?0:/multilingu/.test(s)?1:/matematic|scienz/.test(s)?2:/digital/.test(s)?3:/personale|imparare/.test(s)?4:/cittadinanza/.test(s)?5:/imprendit/.test(s)?6:/cultural/.test(s)?7:-1;
  return i<0?String(v||''):UE_2018[i];
}
// «motoria» ed «educazione motoria» sono la stessa disciplina
function normDisc(v){ return /^\s*motoria\s*$/i.test(String(v||''))?(/^\s*M/.test(v)?'Educazione motoria':'educazione motoria'):v; }
// Documentazione: quattro voci al posto delle nove descrizioni dei dati
const DOC_TIPI=['volume','video','racconto di un docente','progetto scritto'];
function docTipi(e){
  if(e.contributo) return ['racconto di un docente'];
  const d=String(e.documentazione||'').toLowerCase(), o=[];
  if(/volume/.test(d)) o.push('volume');
  if(/video/.test(d)) o.push('video');
  if(/progetto/.test(d)) o.push('progetto scritto');
  return o;
}
function normalizzaVoci(data){
  const uniq=a=>[...new Set(a)];
  for(const e of data){
    if(Array.isArray(e.competenze_ue)) e.competenze_ue=uniq(e.competenze_ue.map(normUE));
    if(Array.isArray(e.discipline)) e.discipline=uniq(e.discipline.map(normDisc));
    const s=e.uda_sintesi;
    if(s){
      if(Array.isArray(s.competenze_chiave)) s.competenze_chiave=uniq(s.competenze_chiave.map(normUE));
      if(Array.isArray(s.discipline)) s.discipline=uniq(s.discipline.map(normDisc));
    }
    for(const f of ((e.progettazione||{}).fasi||[])) if(Array.isArray(f.discipline)) f.discipline=uniq(f.discipline.map(normDisc));
  }
}
async function init(){
  if(!$('#map') && !$('#archive-filters') && !$('#story-form')) return;
  const [data, geo, communities, approvati] = await Promise.all([...['/esperienze.json','/luoghi.geojson','/comunita.json'].map(x=>fetch(x).then(r=>{if(!r.ok) throw Error(x); return r.json();})), $('#story-form')?Promise.resolve([]):fetchApproved()]);
  mergeApproved(approvati, data, geo, communities);
  nascondiComunita(data, geo, communities);
  normalizzaVoci(data);
  const disciplines=[...new Set(data.flatMap(e=>e.discipline))].sort();

  if($('#archive-filters')){
    data.forEach(e=>{ e._tipo=tipoScheda(e); });
    const byId=Object.fromEntries(data.map(e=>[e.id,e]));
    // Legame tappa → percorso dai dati: percorso_uda.id e, all'inverso, percorso.tappe[].esperienza_id
    const tappeDi=Object.fromEntries(data.filter(e=>(e.tappe||[]).length).map(p=>[p.id, p.tappe.map(t=>byId[t.esperienza_id]).filter(x=>x && x.percorso_uda && x.percorso_uda.id===p.id)]));
    const inPercorso=new Set(Object.values(tappeDi).flat().map(x=>x.id));
    const tipoLabels={uda:'UDA vissuta', tappa:'Tappa', proposta:'Proposta', contributo:'Contributo'};
    // Tipo per il filtro: una tappa di un percorso proposto è sia «Tappa» sia «Proposta»
    data.forEach(e=>{ e._tipi=e._tipo==='contributo'?['contributo']:e.stato==='proposta'?(e._tipo==='tappa'?['tappa','proposta']:['proposta']):[e._tipo]; e._doc=docTipi(e); });
    const tipi=['uda','tappa','proposta',...(data.some(e=>e._tipo==='contributo')?['contributo']:[])];
    // In vista: ricerca, comunità, età, tipo. Gli altri sotto «Altri filtri».
    const fields=[
      ['community','Comunità',[...new Set(data.map(e=>e.community))],1],
      ['eta','Età',ages,1],
      ['_tipi','Tipo',tipi,1],
      ['discipline','Disciplina',disciplines,0],
      ['tipo_aula','Tipo di aula',[...new Set(data.map(e=>e.tipo_aula))],0],
      ['gruppo','Gruppo',groups,0],
      ['competenze_ue','Competenza europea',UE_2018,0],
      ['_doc','Documentazione',DOC_TIPI,0],
      ['stato','Stato',['vissuta','proposta'],0]
    ];
    const optLabel=(id,v)=>id==='_tipi'?tipoLabels[v]:id==='stato'?(v==='vissuta'?'Vissuta':'Proposta'):id==='_doc'?(v.charAt(0).toUpperCase()+v.slice(1)):(groupLabels[v]||v);
    const sel=([id,label,vals])=>`<div class="field"><label for="f-${id}">${esc(label)}</label><select id="f-${id}"><option value="">Tutti</option>${vals.map(v=>`<option value="${esc(v)}">${esc(optLabel(id,v))}</option>`).join('')}</select></div>`;
    $('#archive-filters').innerHTML = `<div class="filter-row filtri-vista"><div class="field grow"><label for="search">Cerca</label><input id="search" type="search" placeholder="albero, ascolto, piazza…"></div>${fields.filter(f=>f[3]).map(sel).join('')}<div class="field field-altri"><button type="button" class="altri-btn" id="altri-btn" aria-expanded="false" aria-controls="altri-filtri">Altri filtri <span class="altri-n" id="altri-n"></span><span class="acc-i" aria-hidden="true"></span></button></div></div><div class="filter-row filtri-altri" id="altri-filtri" hidden>${fields.filter(f=>!f[3]).map(sel).join('')}</div>`;
    $('#altri-btn').addEventListener('click', ()=>{ const b=$('#altri-btn'), on=b.getAttribute('aria-expanded')!=='true'; b.setAttribute('aria-expanded', String(on)); $('#altri-filtri').hidden=!on; });
    const aperti=new Map(); // scelta esplicita di chi legge: id percorso → aperto sì/no
    const cells=(e,extra='')=>`<td class="c-tipo">${etichettaScheda(e)}</td><td class="c-titolo"><strong><a href="${urlEsperienza(e)}">${esc(e.titolo)}</a></strong>${metaPercorso(e)}${extra}<div class="provenance">${esc(P(e.descrizione||''))}</div></td><td class="c-aula">${esc(e.aula||'')}</td><td class="c-com">${esc(e.community||'')}</td><td class="c-eta">${esc((e.eta||[]).join(', '))}</td><td class="c-disc">${esc((e.discipline||[]).join(', '))}</td><td class="c-prov provenance">${e.contributo?raccontatoDaHtml(e):esc(P(e.provenienza||''))}</td>`;
    const row=e=>`<tr>${cells(e)}</tr>`;
    const render=()=>{
      const q=$('#search').value.toLocaleLowerCase().trim();
      const attivi=!!q || fields.some(([id])=>$(`#f-${id}`).value);
      const nAltri=fields.filter(f=>!f[3] && $(`#f-${f[0]}`).value).length;
      $('#altri-n').textContent=nAltri?`(${nAltri})`:'';
      const ok=new Set(data.filter(e=>fields.every(([id])=>{const v=$(`#f-${id}`).value; return !v || (Array.isArray(e[id])?e[id].includes(v):e[id]===v);}))
        .filter(e=>!q || JSON.stringify(e).toLocaleLowerCase().includes(q)).map(e=>e.id));
      const filtered=data.filter(e=>ok.has(e.id));
      $('#result-count').textContent = `${filtered.length} schede · ${frasiConteggi(contaSchede(filtered)).join(' · ')}`;
      const blocco=e=>{
        const tutte=tappeDi[e.id];
        if(!tutte) return ok.has(e.id)?row(e):'';
        const tm=tutte.filter(x=>ok.has(x.id));
        if(!ok.has(e.id) && !tm.length) return '';
        const lista=(attivi && tm.length) ? tm : (ok.has(e.id)?tutte:tm);
        const open=aperti.has(e.id) ? aperti.get(e.id) : (attivi && tm.length>0); // con ricerca o filtri attivi le tappe che corrispondono si vedono subito
        const quante=lista.length===tutte.length?`le ${tutte.length} tappe`:`${lista.length} di ${tutte.length} tappe`;
        const btn=`<button type="button" class="tappe-toggle" data-percorso="${esc(e.id)}" aria-expanded="${open}" aria-controls="${lista.map(x=>'r-'+esc(x.id)).join(' ')}"><span class="tt-icon" aria-hidden="true">${open?'▾':'▸'}</span> <span class="tt-label">${open?'Chiudi':'Mostra'} ${quante}</span></button>`;
        return `<tr class="percorso-row${ok.has(e.id)?'':' solo-tappe'}">${cells(e, btn)}</tr>` +
          lista.map(x=>`<tr class="tappa-row" id="r-${esc(x.id)}" data-percorso="${esc(e.id)}"${open?'':' hidden'}>${cells(x, `<span class="perc-meta">Tappa ${esc(x.percorso_uda.tappa||'')} di ${tutte.length}</span>`)}</tr>`).join('');
      };
      const top=filtered.filter(e=>!inPercorso.has(e.id)).concat(data.filter(e=>tappeDi[e.id] && !ok.has(e.id) && tappeDi[e.id].some(x=>ok.has(x.id))));
      const ordine=data.filter(e=>top.includes(e));
      const gruppi=[
        ['vissuta', e=>e.stato==='vissuta' && e._tipo!=='contributo', `<strong>UDA vissute</strong> · con i bambini, documentate (volume del Salento, uscite di Valdobbiadene in video). I percorsi si aprono sulle loro tappe.`],
        ['contributo', e=>e._tipo==='contributo', `<strong>Contributi</strong> · racconti approvati di chi ha vissuto un’aula`],
        ['proposta', e=>e.stato==='proposta' && e._tipo!=='contributo', `<strong>Proposte · cosa si può fare qui</strong> · non ancora provate con una classe (progetti scritti, sopralluoghi degli adulti)`]
      ];
      let html='';
      for(const [,test,titolo] of gruppi){
        const g=ordine.filter(test).map(blocco).join('');
        if(g) html+=`<tr class="group-row"><td colspan="7">${titolo}</td></tr>`+g;
      }
      $('#archive-results').innerHTML = html || `<tr><td colspan="7">Nessuna scheda con questi filtri.</td></tr>`;
    };
    $('#archive-results').addEventListener('click', ev=>{
      const b=ev.target.closest('.tappe-toggle'); if(!b) return;
      const id=b.dataset.percorso, open=b.getAttribute('aria-expanded')!=='true';
      aperti.set(id, open);
      b.setAttribute('aria-expanded', String(open));
      b.querySelector('.tt-icon').textContent=open?'▾':'▸';
      const l=b.querySelector('.tt-label'); l.textContent=l.textContent.replace(/^(Mostra|Chiudi)/, open?'Chiudi':'Mostra');
      document.querySelectorAll(`tr.tappa-row[data-percorso="${CSS.escape(id)}"]`).forEach(tr=>{ tr.hidden=!open; });
    });
    $('#archive-filters').addEventListener('input', render); render();
  }

  if($('#story-form')){
    const dove=window.initDove?window.initDove(geo, communities):null;
    window.dove=dove;
    const voice=window.initVoiceInputs?window.initVoiceInputs():null;
    { const q=$('#quando'); if(q){ const n=new Date(); q.value=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`; const lab=q.parentElement.querySelector('span.muted'); if(lab) lab.textContent='Oggi · '+n.toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'}); } }

    { const cons=$('#consenso-privacy');
      if(cons){ const msg='Per inviare il contributo serve questa dichiarazione (privacy, minori e foto).';
        const sync=()=>cons.setCustomValidity(cons.checked?'':msg);
        sync(); cons.addEventListener('change',sync); } }
    $('#story-form').addEventListener('submit', async ev=>{
      ev.preventDefault();
      const v=dove?dove.value():{};
      if(!v.mode){ alert('Dove? Tocca «Sono qui», scrivi il nome del luogo oppure tocca la mappa.'); document.getElementById('dove').scrollIntoView({behavior:'smooth',block:'center'}); return; }
      const text=$('#racconto').value.trim(); if(voice) voice.sync(); const hasVoice=!!$('#f-audio-racconto').value;
      if(!text && !hasVoice){ alert('Scrivi cosa è successo oppure registra un messaggio vocale.'); return; }
      const links=$('#video').value.trim().split(/\n/).filter(Boolean);
      if(links.some(x=>{ try{ const u=new URL(x); return !['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(u.hostname)||u.protocol!=='https:'; }catch{return true;} })){
        alert('Inserisci link YouTube validi, uno per riga.'); return;
      }
      const sitoOk=parseHttpsUrl(($('#sito_scuola')||{}).value||'');
      if(!sitoOk.ok){ alert('«Sito o pagina della scuola»: inserisci un indirizzo https:// valido, oppure lascia il campo vuoto. Non inserire link a profili o foto di bambini.'); $('#sito_scuola').focus(); return; }
      const profOk=parseHttpsUrl(($('#profilo')||{}).value||'');
      if(!profOk.ok){ alert('«Il tuo profilo»: inserisci un indirizzo https:// valido, oppure lascia il campo vuoto. Non inserire link a profili o foto di bambini.'); $('#profilo').focus(); return; }
      if($('#sito_scuola')) $('#sito_scuola').value=sitoOk.url;
      if($('#profilo')) $('#profilo').value=profOk.url;
      const emailEl=$('#email');
      const email=emailValida(emailEl&&emailEl.value);
      if(!email){
        if(emailEl){ emailEl.setCustomValidity('Inserisci un’email valida. Non viene pubblicata: serve solo per ricontattarti.'); emailEl.reportValidity(); emailEl.focus(); emailEl.addEventListener('input',()=>emailEl.setCustomValidity(''),{once:true}); }
        else alert('Inserisci un’email valida. Non viene pubblicata: serve solo per ricontattarti.');
        return;
      }
      emailEl.value=email;
      if($('#autore') && !$('#autore').value.trim()){ $('#autore').reportValidity(); $('#autore').focus(); return; }
      const cons=$('#consenso-privacy');
      if(!cons || !cons.checked){ if(cons){ cons.focus(); cons.reportValidity(); } else alert('Per inviare serve la dichiarazione su privacy, minori e foto.'); return; }
      const quandoEl=$('#f-consenso-quando'); if(quandoEl) quandoEl.value=new Date().toISOString();
      const g=$('#f-consenso-genitori'); if(g) g.value='si';
      const voltiEl=$('#f-consenso-volti'); if(voltiEl) voltiEl.value='si';
      if(window.fotoPending && window.fotoPending()>0){ alert('Aspetta un attimo: le foto si stanno ancora caricando.'); return; }
      if(document.querySelector('.rec-box[data-state="recording"]')){ alert('Ferma prima la registrazione in corso.'); return; }
      const audioKeys=voice?voice.keys():[];
      const aulaName = v.luogo_nome || 'Luogo nuovo';
      $('#f-comunita').value = v.community || '';
      { const np=$('#f-new-place'); if(np) np.value = (v.mode==='aula' && v.aula_id) ? '' : aulaName; } // compatibile con le submission precedenti
      $('#f-n-audio').value = String(audioKeys.length);
      $('#f-subject').value = `Nuovo contributo da approvare · ${aulaName}${$('#autore').value.trim()?` · ${$('#autore').value.trim()}`:''}`;
      const btn=$('#submit-btn'), st=$('#submit-status');
      btn.disabled=true; btn.textContent='Invio in corso…'; st.textContent='Sto inviando il contributo in privato…';
      try{
        const fd=new FormData($('#story-form'));
        const res=await fetch('/', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(fd).toString()});
        if(!res.ok) throw new Error('HTTP '+res.status);
      }catch(err){
        console.error(err); btn.disabled=false; btn.textContent='Invia il contributo →';
        st.textContent='Invio non riuscito. Controlla la connessione e riprova.'; return;
      }
      const link = v.aula_id ? `mappa.html?aula=${encodeURIComponent(v.aula_id)}` : 'mappa.html';
      const nFoto=Number($('#f-n-foto').value||0);
      $('#story-form').hidden=true; $('#thanks').hidden=false;
      $('#thanks-msg').textContent = `Il tuo racconto per ${v.aula_id?'l’aula ':''}${aulaName} è arrivato ed è in attesa di approvazione.`;
      $('#thanks-link').textContent = [aulaName, v.community, `${nFoto} foto`, `${audioKeys.length} audio`].filter(Boolean).join(' · ');
      $('#thanks-aula').href = link;
      $('#thanks').scrollIntoView({behavior:'smooth'});
    });
  }

  if($('#map')){
    if(!window.L){ $('#map').innerHTML='<p class="notice">La mappa richiede la connessione per caricare Leaflet.</p>'; return; }
    const ITALY=[42.1,12.5], ITALY_Z=innerWidth<700?5:5.5;
    const map=window.prototypeMap=L.map('map',{scrollWheelZoom:true, zoomControl:true, zoomSnap:0.5, tap:true, maxZoom:22}).setView(ITALY,ITALY_Z);
    const otm=L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17, maxNativeZoom:17, attribution:'© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'});
    otm.addTo(map);
    L.control.scale({imperial:false}).addTo(map);
    if (window.initMapTilerBasemap) window.initMapTilerBasemap(map, otm);

    const routes=L.layerGroup(); // toggled
    const shortName=n=>n.replace(' · Il paesaggio che sono io','').replace('Via Francigena · Salento','Francigena');
    const managerByName=Object.fromEntries(communities.map(c=>[c.name, c.manager||'']));
    const colorByName=Object.fromEntries(communities.map(c=>[c.name, c.color]));
    const byAula={};
    const addToAula=(id, e)=>{
      if(!id) return;
      const b=byAula[id]||(byAula[id]={vissute:[],proposte:[]});
      const bucket=e.stato==='vissuta'?'vissute':'proposte';
      if(!b[bucket].some(x=>x.id===e.id)) b[bucket].push(e);
    };
    data.forEach(e=>{
      addToAula(e.aula_id, e);
      (e.aule_collegate||[]).forEach(a=>addToAula((a&&a.id)||a, e));
      (e.tappe||[]).forEach(t=>addToAula(t&&t.aula_id, e));
    });
    const kindOf=p=>{
      const b=byAula[p.id]||{vissute:[],proposte:[]};
      if(b.vissute.length) return 'vissuta';
      if(b.proposte.length) return 'proposta';
      return 'neutra';
    };

    // Aule layer: clustered at low zoom (if Leaflet.markercluster loaded), always visible.
    const hasCluster=typeof L.markerClusterGroup==='function';
    // One cluster group per community: bubbles never mix communities (e.g. Grado and Valdobbiadene).
    const makeGroup = () => hasCluster ? L.markerClusterGroup({
      showCoverageOnHover:false, spiderfyOnMaxZoom:true, maxClusterRadius:z=>z<9?70:z<12?40:28,
      disableClusteringAtZoom:14, chunkedLoading:true,
      iconCreateFunction:cl=>{
        const ms=cl.getAllChildMarkers(); const cnt={};
        ms.forEach(m=>{ cnt[m.options._com]=(cnt[m.options._com]||0)+1; });
        const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
        const col=(top&&colorByName[top[0]])||'#4f6127';
        const n=cl.getChildCount(); const s=n<10?34:n<100?40:46;
        return L.divIcon({className:'aula-cluster', html:`<span style="background:${esc(col)}">${n}</span>`, iconSize:[s,s]});
      }
    }) : L.layerGroup();
    const groups={};
    const groupOf=m=>{ const k=m.options._com||''; return groups[k]||(groups[k]=makeGroup().addTo(map)); };
    const points={
      addTo(){ return points; },
      clearLayers(){ Object.values(groups).forEach(g=>g.clearLayers()); },
      addLayers(ms){ const by={}; ms.forEach(m=>{ const k=m.options._com||''; (by[k]||(by[k]=[])).push(m); }); Object.values(by).forEach(arr=>{ const g=groupOf(arr[0]); g.addLayers?g.addLayers(arr):arr.forEach(m=>g.addLayer(m)); }); },
      zoomToShowLayer:hasCluster?((m,cb)=>groupOf(m).zoomToShowLayer(m,cb)):null
    };
    points.addTo(map);

    // Community chips (small, only at Italy-wide zoom) + community filter options
    const fCom=$('#f-community');
    const comBounds={};
    geo.features.forEach(f=>{ if(f.geometry.type!=='Point') return; const c=f.geometry.coordinates; (comBounds[f.properties.community]||(comBounds[f.properties.community]=L.latLngBounds([]))).extend([c[1],c[0]]); });
    const goCommunity=(name)=>{
      const c=communities.find(x=>x.name===name);
      const b=comBounds[name];
      if(b && b.isValid()) map.fitBounds(b.pad(0.08),{maxZoom:14});
      else if(c) map.setView(c.center,12);
      $('#crumbs').innerHTML=`<a href="mappa.html">Italia</a><span>›</span><strong>${esc(name)}</strong>`;
    };
    communities.forEach(c=>{
      const b=document.createElement('button'); b.type='button'; b.className='community-chip';
      b.innerHTML=`<i style="background:${esc(c.color)}"></i><span>${esc(shortName(c.name))}</span><small>${c.has_routes?`${c.route_count} percorsi`:'senza percorso tracciato'}${c.manager?` · ${esc(c.manager)}`:''}</small>`;
      b.onclick=()=>{ if(fCom) fCom.value=c.name; applyFilters(); goCommunity(c.name); };
      $('#community-bar').appendChild(b);
      if(fCom){
        const o=document.createElement('option'); o.value=c.name; o.textContent=shortName(c.name); fCom.appendChild(o);
      }
    });
    $('#zoom-italy').onclick=()=>{ map.setView(ITALY,ITALY_Z); $('#crumbs').innerHTML='<a href="mappa.html">Italia</a>'; if(fCom) fCom.value=''; applyFilters(); closePanelHome(); };

    const defaultPanelHTML = $('#place-panel').innerHTML;
    const closePanelHome=()=>{
      $('#place-panel').innerHTML = defaultPanelHTML;
      $('#place-panel').classList.remove('open');
      const note=$('#zoom-note'); if(note) note.textContent = zoomNoteText();
      const close=$('#panel-close'); if(close) close.hidden=true;
    };

    const zoomNoteText=()=>{
      const z=map.getZoom();
      return z<11 ? 'Punto pieno = esperienza vissuta · vuoto = solo proposte · piccolo = ancora senza schede.' : 'Tocca un’aula. Punto pieno = vissuta · vuoto = proposte · piccolo = ancora senza schede.';
    };

    const ytIdFrom=u=>{
      if(!u) return '';
      const m=String(u).match(/(?:embed\/|watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
      return m?m[1]:'';
    };
    const panelVideos=(vids)=>{
      if(!vids.length) return '';
      return `<div class="panel-videos">${vids.slice(0,3).map(v=>{
        const id=v.id||ytIdFrom(v.embed||v.url);
        const thumb=id?`https://i.ytimg.com/vi/${id}/hqdefault.jpg`:'';
        const href=v.url||(id?`https://www.youtube.com/watch?v=${id}`:(v.embed||'#'));
        const title=v.titolo||'Video';
        return `<a class="panel-video" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(title)}">
          ${thumb?`<img src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="play">▶</span>`:`<span class="play">▶</span>`}
          <span class="panel-video-title">${esc(title)}</span>
        </a>`;
      }).join('')}${vids.length>3?`<p class="muted">+${vids.length-3} altri video nella scheda</p>`:''}</div>`;
    };

    const openPlace=(f)=>{
      const p=f.properties; window.selectedPlace=p.id;
      const bag=byAula[p.id]||{vissute:[],proposte:[]};
      const com=communities.find(c=>c.name===p.community);
      $('#crumbs').innerHTML=`<a href="mappa.html">Italia</a><span>›</span>${COM_SLUG[p.community]?comLink(p.community,shortName(p.community)):`<span>${esc(shortName(p.community))}</span>`}<span>›</span><strong>${esc(p.name)}</strong>`;
      const fotos=(p.foto||[]).map((u,i)=>{ const did=(p.foto_didascalie||[])[i]; const img=`<img src="${esc(u)}" alt="${did?esc(did):`${esc(p.name)}${i?` · foto ${i+1}`:''}`}" loading="lazy" referrerpolicy="no-referrer">`; return did?`<figure class="panel-disegno">${img}<figcaption>${esc(did)}</figcaption></figure>`:img; }).join('');
      const vids=[...bag.vissute.flatMap(e=>e.videos||[])];
      if(!vids.length && (p.video||[]).length){
        (p.video||[]).forEach(u=>{ const id=ytIdFrom(u); vids.push({id, embed:u, url:id?`https://www.youtube.com/watch?v=${id}`:u, titolo:'Video del luogo'}); });
      }
      const list=(arr, label)=> arr.length ? `<section class="panel-group"><h3>${esc(label)}</h3><ul class="panel-esp">${arr.map(e=>`<li><a href="${urlEsperienza(e)}">${etichettaScheda(e)} ${esc(e.titolo)}</a></li>`).join('')}</ul></section>` : '';
      $('#place-panel').innerHTML = `
        <button type="button" class="panel-close" id="panel-close" aria-label="Chiudi">×</button>
        <div><p class="kicker">${esc(p.community)} · aula all’aperto</p><h2>${esc(p.name)}</h2></div>
        <div class="panel-photos">${fotos || `<div class="photo-empty"><span>Foto dell’aula ancora da caricare</span></div>`}</div>
        ${vids.length?`<section class="panel-group"><h3>Video</h3>${panelVideos(vids)}</section>`:''}
        <section class="panel-meta">
          <p><strong>Custodi dell’aula</strong><br><span class="muted">Da indicare · i nomi compaiono solo con consenso</span></p>
          <p><strong>Community manager</strong><br>${esc((com&&com.manager)||managerByName[p.community]||'Da indicare')}</p>
        </section>
        ${list(bag.vissute, 'Vissute con i bambini')}
        ${list(bag.proposte, 'Proposte · cosa si può fare qui')}
        <p><a class="btn" href="aula.html?id=${encodeURIComponent(p.id)}">Apri la scheda completa</a></p>`;
      $('#place-panel').classList.add('open');
      const closeBtn=$('#panel-close');
      if(closeBtn) closeBtn.onclick=()=>closePanelHome();
    };

    // Build markers (aule only) and routes from real geometries.
    // Each aula is a divIcon with a 28px tap area; the visible dot inside shows the kind.
    const aulaMarkers=[]; // {feature, marker, kind, community}
    geo.features.forEach(f=>{
      const p=f.properties, g=f.geometry;
      if(g.type==='Point'){
        const kind=kindOf(p);
        const col=p.color||colorByName[p.community]||'#4f6127';
        const icon=L.divIcon({className:'aula-pin aula-'+kind, html:`<span style="--c:${esc(col)}"></span>`, iconSize:[28,28], iconAnchor:[14,14]});
        const m=L.marker([g.coordinates[1], g.coordinates[0]], {icon, title:p.name, keyboard:true, riseOnHover:true, _com:p.community})
          .bindTooltip(esc(p.name),{className:'community-tip', direction:'top', offset:[0,-10]})
          .on('click',()=>openPlace(f));
        aulaMarkers.push({feature:f, marker:m, kind, community:p.community});
      } else {
        // Only real route geometries already in luoghi.geojson (from My Maps/umap)
        const layer=L.geoJSON(f,{style:{color:p.color, weight:4, opacity:.7, dashArray: null}});
        layer.bindTooltip(esc(p.name||'Percorso'));
        layer._protoCommunity=p.community;
        routes.addLayer(layer);
      }
    });

    let showRoutes=true;
    const fAule=$('#f-aule');
    const applyFilters=()=>{
      const mode=fAule?.value||'';           // '' = tutte le aule (default)
      const com=fCom?.value||'';
      showRoutes=!!$('#f-percorsi')?.checked;
      const visible=aulaMarkers.filter(({kind, community})=>{
        if(com && community!==com) return false;
        if(mode==='vissuta' && kind!=='vissuta') return false;
        if(mode==='proposta' && kind!=='proposta') return false;
        return true;
      }).map(x=>x.marker);
      points.clearLayers();
      if(points.addLayers) points.addLayers(visible); else visible.forEach(m=>points.addLayer(m));
      const cnt=$('#aule-count'); if(cnt) cnt.textContent=`${visible.length} aule`;
      if(showRoutes){
        if(!map.hasLayer(routes)) map.addLayer(routes);
        routes.eachLayer(layer=>{
          const ok=!com || layer._protoCommunity===com;
          layer.setStyle({opacity: ok?0.7:0, weight: ok?4:0});
        });
      } else if(map.hasLayer(routes)){
        map.removeLayer(routes);
      }
      updateZoomChrome();
    };

    if(fCom) fCom.addEventListener('change', ()=>{ applyFilters(); if(fCom.value) goCommunity(fCom.value); });
    ['f-aule','f-percorsi'].forEach(id=>{
      const el=document.getElementById(id); if(el) el.addEventListener('change', applyFilters);
    });

    // Community chips only at the Italy-wide view and when no community is chosen: never over a zoomed map.
    function updateZoomChrome(){
      const z=map.getZoom();
      const show = z<7 && !(fCom&&fCom.value);
      const bar=$('#community-bar');
      if(bar.hidden===show){ bar.hidden=!show; setTimeout(()=>map.invalidateSize({pan:false}),0); }
      const note=$('#zoom-note'); if(note && !$('#place-panel').classList.contains('open')) note.textContent=zoomNoteText();
    }
    map.on('zoomend', updateZoomChrome);
    applyFilters();

    const params=new URLSearchParams(location.search);
    const id=params.get('aula');
    const focus=(f)=>{
      const m=aulaMarkers.find(x=>x.feature===f)?.marker;
      const ll=[f.geometry.coordinates[1], f.geometry.coordinates[0]];
      if(m && points.zoomToShowLayer) points.zoomToShowLayer(m, ()=>map.setView(ll, Math.max(map.getZoom(),15)));
      else map.setView(ll, 15);
      openPlace(f);
    };
    if(id){
      const f=geo.features.find(f=>f.properties.id===id && f.geometry.type==='Point');
      if(f) focus(f);
    } else if(params.get('comunita')){
      const q=params.get('comunita'); const name=communities.find(c=>c.id===q||c.name===q||(c.alias||[]).includes(q)||(COMUNITA_UNITE.find(u=>u.name===c.name)?.parti||[]).includes(q))?.name;
      if(name){ if(fCom) fCom.value=name; applyFilters(); goCommunity(name); }
    }
    window.openPrototypePlace=(id)=>{
      const f=geo.features.find(f=>f.properties.id===id && f.geometry.type==='Point');
      if(f) focus(f);
    };
  }
}
init().catch(err=>{ console.error(err); const t=$('#place-panel')||$('#archive-results')||$('#file-count'); if(t) t.innerHTML='<p class="notice">Non è stato possibile caricare i dati del prototipo.</p>'; });



let AULE_NOTE = null;
function aulaEsiste(id){
  if(!id || !AULE_NOTE) return false;
  return AULE_NOTE.has(String(id));
}
function segnaNoindex(){
  let m = document.querySelector('meta[name="robots"]');
  if(!m){
    m = document.createElement('meta');
    m.setAttribute('name', 'robots');
    document.head.appendChild(m);
  }
  m.setAttribute('content', 'noindex');
}

async function loadProtoData(){
  const [data, geo, communities, approvati] = await Promise.all([...['/esperienze.json','/luoghi.geojson','/comunita.json'].map(x=>fetch(x).then(r=>{if(!r.ok) throw Error(x); return r.json();})), fetchApproved()]);
  mergeApproved(approvati, data, geo, communities);
  nascondiComunita(data, geo, communities);
  normalizzaVoci(data);
  AULE_NOTE = new Set((geo.features||[]).filter(f=>f.geometry && f.geometry.type==='Point').map(f=>String(f.properties.id)));
  return {data, geo, communities};
}

window.initAulaPage = async function(){
  const root = $('#aula-root'); if(!root) return;
  const id = new URLSearchParams(location.search).get('id');
  if(!id){ segnaNoindex(); root.innerHTML = '<p class="notice">Manca l’identificativo dell’aula.</p>'; return; }
  try{
    const {data, geo, communities} = await loadProtoData();
    const f = geo.features.find(x => x.properties.id === id && x.geometry.type === 'Point');
    if(!f){ segnaNoindex(); root.innerHTML = '<p class="notice">Aula non trovata in questo prototipo.</p>'; return; }
    const p = f.properties;
    document.title = `${p.name} · La Strada dei Bambini`;
    const related = data.filter(e => e.aula_id === id);
    const relatedUda = data.filter(e => e.aula_id !== id && ((e.tappe||[]).some(t=>t.aula_id===id) || (e.aule_collegate||[]).some(a=>(a.id||a)===id)));
    const matBimbi = related.flatMap(e => (e.materiali_bambini||[]).filter(m=>m.immagine).map(m=>({...m, esp:e})));
    const sameTipo = data.filter(e => e.aula_id !== id && p.tipo_aula && e.tipo_aula === p.tipo_aula && p.tipo_aula !== 'Da classificare');
    const com = (communities||[]).find(c => c.name === p.community || c.id === (p.community||'').slice(0,2));
    const comSlug = COM_SLUG[p.community] || '';
    // foto_didascalie (facoltativo, parallelo a foto): per esempio i disegni dei bambini accanto alle foto del luogo
    const fotos = (p.foto||[]).map((u,i)=>{ const did=(p.foto_didascalie||[])[i]; return `<figure class="detail-photo"><img src="${esc(u)}" alt="${did?esc(did):`${esc(p.name)}${i?` · ${i+1}`:''}`}" loading="lazy" referrerpolicy="no-referrer">${did?`<figcaption class="provenance">${esc(did)}</figcaption>`:''}</figure>`; }).join('');
    const genius = ((p.tipo_aula && p.tipo_aula!=='Da classificare') ? p.tipo_aula : '') || ((p.categoria && p.categoria!=='Da classificare') ? p.categoria : '') || '';
    const bozza = p.bozza ? `<p class="bozza-banner" role="status">Bozza da correggere</p>` : '';
    const coords = f.geometry.coordinates;
    const vociList = (p.voci || []).map(v => {
      if (typeof v === 'string') return `<blockquote class="voce"><p>«${esc(v)}»</p></blockquote>`;
      return `<blockquote class="voce"><p>«${esc(v.testo || '')}»</p><cite>${esc(v.autore || '')}${v.nota ? ' · ' + esc(v.nota) : ''}</cite></blockquote>`;
    }).join('');
    const daComp = (p.da_completare || []).length > 0; // resta nei dati, in pagina solo il segno «Scheda in lavorazione»
    const attivita = p.attivita_testo || (p.scheda && p.scheda.attivita) || '';
    const luogo = P((p.scheda && p.scheda.luogo) || p.breve || '');
    root.innerHTML = `
      <nav class="crumbs" aria-label="Percorso"><a href="mappa.html">Mappa</a><span>›</span>${comSlug?`<a href="/comunita/${comSlug}.html">${esc(p.community)}</a>`:`<span>${esc(p.community)}</span>`}<span>›</span><strong>${esc(p.name)}</strong></nav>
      ${bozza}
      <div class="page-head">
        <p class="kicker">${esc(p.community)} · aula all’aperto</p>
        <h1 class="page-title" style="font-weight:400;font-size:clamp(28px,4vw,42px)">${esc(p.name)}</h1>
        ${genius ? `<p>${esc(genius)}</p>` : ''}
        ${p.percorso ? `<p class="muted">${esc(p.percorso)}</p>` : ''}
        ${(daComp || !luogo) ? segnoLavorazione() : ''}
      </div>
      <div class="detail-gallery">${fotos || '<div class="photo-empty"><span>Foto dell’aula ancora da caricare</span></div>'}</div>
      ${(()=>{ const vids=related.flatMap(e=>e.videos||[]); if(vids.length) return `<section class="detail-block"><h2>Video dell’esperienza</h2>${videoBlocks(vids)}</section>`; if((p.video||[]).length){ const fallback=p.video.map((u,i)=>({embed:u,url:u.replace('/embed/','/watch?v='),titolo:`Video ${i+1}`})); return `<section class="detail-block"><h2>Video</h2>${videoBlocks(fallback)}</section>`; } return ''; })()}
      ${luogo ? `<section class="detail-block">
        <h2>Il luogo</h2>
        <p class="racconto">${esc(luogo)}</p>
      </section>` : ''}
      <section class="detail-block" id="cosa">
        <h2>Cosa si può fare qui</h2>
        ${P(attivita) ? `<p class="racconto">${esc(P(attivita))}</p>` : '<p class="muted">Nelle fonti non risultano ancora attività descritte per questa aula.</p>'}
        <p><a href="mappa.html?aula=${encodeURIComponent(id)}">Vedi il luogo sulla mappa →</a></p>
      </section>
      <section class="detail-block">
        <h2>Voci</h2>
        ${vociList || '<p class="muted">Nessuna voce raccolta ancora per questa aula.</p>'}
      </section>
      <section class="detail-block">
        <h2>Esperienze e UDA di questa aula</h2>
        ${related.length ? related.map(e=>card(e)).join('') : '<p class="muted">Non ci sono ancora esperienze documentate proprio in questa aula.</p>'}
      </section>
      ${relatedUda.length ? `<section class="detail-block"><h2>Percorsi che passano di qui</h2>${relatedUda.map(e=>card(e, (e.tappe||[]).some(t=>t.aula_id===id)?'Questa aula è una tappa del percorso':'Aula collegata all’esperienza')).join('')}</section>` : ''}
      ${matBimbi.length ? `<section class="detail-block"><h2>I materiali dei bambini</h2><div class="uda-gallery">${matBimbi.slice(0,8).map(m=>`<figure class="uda-mat"><a href="${urlEsperienza(m.esp)}#materiali-bambini"><img src="${esc(m.immagine)}" alt="${esc(m.titolo||'')}" loading="lazy"></a><figcaption><strong>${esc(m.titolo||'')}</strong><br><span class="provenance">${esc(m.esp.titolo)}</span></figcaption></figure>`).join('')}</div></section>` : ''}
      ${sameTipo.length ? `<section class="detail-block"><h2>Esperienze dello stesso tipo di aula</h2><p class="match-note">Spunti da altri luoghi dello stesso tipo: da adattare, non esperienze già svolte qui.</p>${sameTipo.slice(0,6).map(e=>card(e, 'Stesso tipo di aula')).join('')}</section>` : ''}
      <section class="detail-block">
        <h2>Contribuisci</h2>
        <p>Hai vissuto qualcosa in questa aula? Raccontalo: verrà pubblicato solo dopo approvazione.</p>
        <p><a href="racconta.html">Contribuisci →</a></p>
      </section>`;
  }catch(err){
    console.error(err);
    root.innerHTML = '<p class="notice">Non è stato possibile caricare i dati dell’aula.</p>';
  }
};



// --- Modello UDA integrato (Salento + curriculum mapping) · v1, 10 novembre 2026 ---
// v2, 11 novembre 2026: tipi UDA / Tappa / Proposta, cantiere nascosto, tre voci del manifesto.
// Tre voci del manifesto, facoltative: compaiono solo se compilate (campi in cima alla scheda in esperienze.json)
const MANIFESTO_VOCI=[
  ['ferita_cura','Ferita e cura'],
  ['stare_bene','Cosa fa stare bene qui'],
  ['strato_digitale','Strato digitale']
];
function udaVal(v){
  if(Array.isArray(v)) v=v.map(x=>P(x)).filter(Boolean).join(' · ');
  else v=P(v);
  if(!v){ CANTIERE_SEGNO=true; return ''; }
  return esc(v);
}
function udaNote(t){ const x=P(t,true); return x?`<span class="uda-stato">${esc(x)}</span>`:''; }
function udaList(a){ const xs=(a||[]).map(x=>P(x)).filter(Boolean); return xs.length?`<ul class="uda-ul">${xs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''; }
function udaParagrafi(t, cls='racconto'){ return String(t||'').split(/\n\n+/).map(x=>P(x)).filter(Boolean).map(x=>`<p class="${cls}">${esc(x)}</p>`).join(''); }
// --- Scheda a voci a comparsa · v3, 11 novembre 2026 ---
// In alto, fissi: breadcrumb, etichetta, titolo, foto e sintesi. Sotto, una colonna di voci che si aprono
// (veri <button> con aria-expanded, indirizzo #racconto, #tappe, #luogo, #voci, #compiti, #valutazione, #lettura, #fonti).
// Solo presentazione dei dati esistenti: nessun contenuto nuovo. Le sezioni vuote non compaiono.
const SUGG_TITLE='Proposta della redazione, non ancora provata';
function suggBadge(){ return `<span class="sugg" title="${SUGG_TITLE}">Suggerito</span>`; }
const RACCORDO_RE=/proposta di raccordo/i;
// Testo pulito dal cantiere. Dove i dati marcano un raccordo come «proposta di raccordo», la formula
// lascia il posto all'etichetta «Suggerito» (sugg=true), uguale in tutto il sito.
function SG(raw){
  const orig=String(raw??'').trim();
  const sugg=RACCORDO_RE.test(orig);
  let t=P(orig, true);
  if(sugg){
    t=t.replace(/\s*in forma di proposta di raccordo/gi,' suggeriti')
      .replace(/(^|[.;:]\s*)(raccordo\s+)?proposta di raccordo(\s+(relativa a questa tappa|ricavata dai gesti documentati nel video|ricavata[^,.;:]*))?\s*[:,.;]?\s*/gi,'$1')
      .replace(/\s*[;:,]\s*(\.)?\s*$/,(m,p)=>p?'.':'')
      .replace(/^[\s.;:,]+/,'').trim();
    if(t && /^[a-zà-ù]/.test(t)) t=t.charAt(0).toUpperCase()+t.slice(1);
    if(t.replace(/[^a-zà-ù]/gi,'').length<3) t='';
  }
  return {t, sugg};
}
const SEZ_ALIAS={apparato:'fonti', progettazione:'luogo', osservazioni:'valutazione', 'materiali-adulti':'materiali-adulti'};
function acc(id, titolo, anteprima, corpo){
  if(!corpo) return '';
  return `<section class="acc" id="${id}"><h2 class="acc-h"><button type="button" class="acc-btn" id="${id}-btn" aria-expanded="false" aria-controls="${id}-corpo"><span class="acc-t">${esc(titolo)}</span>${anteprima?`<span class="acc-p">${esc(anteprima)}</span>`:'<span class="acc-p"></span>'}<span class="acc-i" aria-hidden="true"></span></button></h2><div class="acc-corpo" id="${id}-corpo" role="region" aria-labelledby="${id}-btn" hidden>${corpo}</div></section>`;
}
const plur=(n,uno,tanti)=>`${n} ${n===1?uno:tanti}`;
function origineDi(e){
  if(e.contributo) return `raccontato da ${e.autore||'—'}`;
  const d=String(e.documentazione||'').toLowerCase();
  if(/volume/.test(d)) return 'dal volume';
  if(/video/.test(d)) return 'dal video';
  if(/progetto/.test(d)) return 'dalla scheda di progetto';
  return '';
}
function origineFonti(list, e){
  const f=list.map(x=>String(x||'').toLowerCase());
  if(f.some(x=>/volume/.test(x))) return 'dal volume';
  if(f.some(x=>/video/.test(x))) return 'dal video';
  if(f.some(x=>/progetto|scheda dell/.test(x))) return 'dalla scheda di progetto';
  return origineDi(e);
}
function quandoBreve(q){ const t=P(q); if(!t) return ''; const first=t.split(/\s*(?:[:;(]|\s·\s)\s*/)[0].trim(); return first.length<=40?first:''; }
function etichettaTesta(e){
  const t=tipoScheda(e), prop=e.stato==='proposta';
  if(t==='contributo') return `<span class="badge vissuta">Contributo</span>`;
  if(t==='tappa') return `<span class="badge tappa${prop?' proposta':''}">${prop?'Tappa · proposta':'Tappa'}</span>`;
  return prop?`<span class="badge proposta">Proposta</span>`:`<span class="badge vissuta">UDA vissuta</span>`;
}
function segnoScheda(){ return `<p class="scheda-lavorazione" role="note">Scheda in lavorazione: <a href="racconta.html">se c’eri, raccontala</a></p>`; }
function udaVocePubblicabile(x){
  return !!(x && x.verificata===true && x.testo);
}
function udaVoce(x){
  if(!udaVocePubblicabile(x)) return '';
  return `<blockquote class="voce${x.chi==='adulto'?' voce-adulto':''}"><p>${x.citazione===false?esc(x.testo):'«'+esc(x.testo)+'»'}</p>${(x.contesto||x.fonte)?`<cite>${esc([x.contesto,x.fonte].filter(Boolean).join(' · '))}</cite>`:''}</blockquote>`;
}
function udaImmaginiPiazzate(e){
  const u=new Set();
  for(const x of (e.movimenti||[])) for(const im of (x.immagini||[])) if(im&&im.immagine) u.add(im.immagine);
  return u;
}
function udaEDisegno(x){ return /^disegn/i.test(String(x&&x.tipo||'')); }
function udaFig(m){
  return `${m.map(x=>{ const did=P(x.didascalia), fonte=P(x.fonte); return `<figure class="uda-mat${udaEDisegno(x)?' uda-disegno':''}">${x.immagine?`<a href="${esc(x.immagine)}" target="_blank" rel="noopener"><img src="${esc(x.immagine)}" alt="${esc(x.titolo||did||'Materiale')}" loading="lazy"></a>`:''}<figcaption><strong>${esc(x.titolo||'')}</strong>${x.tipo?` <span class="uda-tag">${esc(x.tipo)}</span>`:''}${did?`<br>${esc(did)}`:''}${fonte?`<br><span class="provenance">${esc(fonte)}</span>`:''}</figcaption></figure>`; }).join('')}`;
}
function udaManifesto(e){
  const voci=MANIFESTO_VOCI.map(([k,l])=>[l,String(e[k]||'').trim()]).filter(([,t])=>t);
  if(!voci.length) return '';
  return `<div class="uda-manifesto"><p class="kicker">Con il manifesto della Strada</p>${voci.map(([l,t])=>`<h3 class="uda-sub">${esc(l)}</h3>${udaParagrafi(t)}`).join('')}</div>`;
}
function linkTappa(t, data){ const x=data.find(d=>d.id===t.esperienza_id); return x?urlEsperienza(x):`aula.html?id=${encodeURIComponent(t.aula_id)}`; }
// Rimando chiaro dalla tappa al suo percorso (UDA o proposta), con tappa precedente e successiva
function udaTappaNav(e, data){
  if(!e.percorso_uda) return '';
  const u=data.find(d=>d.id===e.percorso_uda.id);
  if(!u) return '';
  const tl=u.tappe||[]; const i=tl.findIndex(t=>t.esperienza_id===e.id);
  const n=e.percorso_uda.tappa||(i>=0?i+1:'');
  const prev=i>0?tl[i-1]:null, next=(i>=0&&i<tl.length-1)?tl[i+1]:null;
  const uUrl=urlEsperienza(u);
  return `<nav class="tappa-nav" aria-label="Il percorso di questa tappa">
    <p class="kicker">Tappa ${esc(n)} di ${tl.length}</p>
    <p>Questa scheda è una sosta del percorso <a href="${uUrl}"><strong>${esc(u.titolo)}</strong></a> ${etichettaScheda(u)}. Domanda, discipline, valutazione e lettura dell’uscita intera sono nella scheda del percorso.</p>
    <p class="tappa-nav-links">${prev?`<a href="${linkTappa(prev,data)}" rel="prev">← ${esc(prev.titolo)}</a>`:'<span></span>'}<a class="tappa-nav-all" href="${uUrl}#tappe">Tutte le tappe</a>${next?`<a href="${linkTappa(next,data)}" rel="next">${esc(next.titolo)} →</a>`:'<span></span>'}</p>
  </nav>`;
}

// In sintesi: sempre visibile. Dove, Chi e Domanda generativa (solo se presente).
function sezSintesi(e, k){
  const s=e.uda_sintesi||{};
  const descr=P(e.descrizione||'');
  const righe=[];
  const dove=udaVal(s.dove); if(dove) righe.push(['Dove',dove]);
  if(!k.tappa){ const chi=udaVal(s.chi); if(chi) righe.push(['Chi',chi]); }
  if(!k.tappa){
    const dg=(e.progettazione||{}).domanda_generativa;
    const t=dg?P(typeof dg==='string'?dg:dg.testo):'';
    if(t){ const st=SG(dg&&dg.stato||''); righe.push(['Domanda',`${/^[«“"]/.test(t)?esc(t):'«'+esc(t)+'»'}${st.sugg?' '+suggBadge():''}`]); }
  }
  return `<section class="sintesi" id="sintesi" aria-labelledby="sintesi-h"><h2 class="sintesi-h" id="sintesi-h">In sintesi</h2>${descr?`<p class="sintesi-testo">${esc(descr)}</p>`:''}${righe.length?`<dl class="sintesi-dl">${righe.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`:''}
    ${aulaEsiste(e.aula_id)?`<p class="sintesi-azioni"><a class="btn" href="mappa.html?aula=${encodeURIComponent(e.aula_id)}">Vedi sulla mappa</a><a class="btn btn-alt" href="aula.html?id=${encodeURIComponent(e.aula_id)}">Scheda dell’aula</a></p>`:''}</section>`;
}
// Il racconto: movimenti in colonna stretta, foto accanto al movimento, voci rientrate; i video si incorporano qui.
function sezRacconto(e, k){
  if(k.proposta) return '';
  const m=e.movimenti||[];
  const cover=new Set(e.foto||[]);
  let nMov=0; const fonti=[];
  let corpo='';
  if(m.length){
    corpo=m.map((x,i)=>{
      const imgs=(x.immagini||[]).filter(im=>{const u=im&&im.immagine; return !(i===0 && u && cover.has(u));});
      const testo=udaParagrafi(x.testo);
      const voci=(x.voci||[]).filter(udaVocePubblicabile).map(udaVoce).join('');
      const fonte=P(x.fonte); if(fonte) fonti.push(fonte);
      if(!testo && !voci && !imgs.length) return '';
      nMov++;
      // Una sola immagine: colonna laterale accanto al testo. Due o più: griglia a tutta larghezza sotto il testo,
      // così la colonna delle immagini non diventa più lunga del testo e non lascia buchi.
      // I disegni dei bambini vanno sempre sotto il testo, in una griglia propria a due colonne (su computer
      // sono così leggibili); foto e altri materiali restano come prima.
      const dis=imgs.filter(udaEDisegno), alt=imgs.filter(im=>!udaEDisegno(im));
      const lay=dis.length?' con-galleria':alt.length===1?' con-foto':alt.length>1?' con-galleria':'';
      const altHtml=!alt.length?'':(alt.length===1&&!dis.length)?`<div class="mov-foto">${udaFig(alt)}</div>`:`<div class="mov-galleria">${udaFig(alt)}</div>`;
      const disHtml=dis.length?`<div class="mov-disegni${dis.length===1?' uno':''}">${udaFig(dis)}</div>`:'';
      return `<article class="uda-movimento${lay}"><div class="mov-testo">${x.titolo?`<h3>${esc(x.titolo)}</h3>`:''}${testo}${voci?`<div class="uda-voci-in-mov">${voci}</div>`:''}${fonte?`<p class="provenance">${esc(fonte)}</p>`:''}</div>${altHtml}${disHtml}</article>`;
    }).join('');
  } else {
    corpo=udaParagrafi(e.racconto);
  }
  if(!corpo && !k.contributo) CANTIERE_SEGNO=true;
  const vids=(e.videos||[]);
  const vNota=P(e.videos_nota);
  const nota=P(e.racconto_nota);
  if(!corpo && !vids.length) return '';
  const html=`${nota?`<p class="muted">${esc(nota)}</p>`:''}${vids.length?`${vNota?`<p class="muted">${esc(vNota)}</p>`:''}${videoBlocks(vids)}`:''}<div class="racconto-col">${corpo}</div>`;
  const prev=[nMov?plur(nMov,'movimento','movimenti'):(corpo?'racconto':''), vids.length?plur(vids.length,'video','video'):'', origineFonti(fonti,e)].filter(Boolean).join(' · ');
  return acc('racconto','Il racconto',prev,html);
}
// Le tappe: elenco verticale numerato con un filo. Percorsi: le soste con la loro scheda. Altrimenti le fasi
// della progettazione; nelle proposte i passi scritti della proposta. Compare con almeno due tappe.
function sezTappe(e, data, k){
  if(k.tappa && !k.proposta) return ''; // le tappe vissute rimandano alla loro UDA; una tappa proposta mostra i suoi passi
  const p=e.progettazione||{};
  const fasi=(p.fasi||[]).map((f,i)=>({nome:P(f.titolo)||('Fase '+(i+1)), riga:P(f.attivita), tempi:P(f.tempi), disc:f.discipline||[], fonte:P(f.fonte)}));
  const lista=items=>`<ol class="filo">${items.map(x=>`<li><p class="filo-nome">${x.href?`<a href="${x.href}">${esc(x.nome)}</a>`:esc(x.nome)}${x.tempi?` <span class="muted">· ${esc(x.tempi)}</span>`:''}</p>${x.riga?`<p class="filo-riga">${esc(x.riga)}</p>`:''}${x.extra||''}${(x.disc||[]).length?`<p class="uda-chips">${x.disc.map(d=>`<span>${esc(d)}</span>`).join('')}</p>`:''}${x.fonte?`<p class="provenance">${esc(x.fonte)}</p>`:''}</li>`).join('')}</ol>`;
  const gantt=(()=>{ const fs=(p.fasi||[]).filter(f=>(f.discipline||[]).length); if(fs.length<2) return ''; const ds=[...new Set(fs.flatMap(f=>f.discipline))]; return `<details class="uda-gantt"><summary>Vista sinottica: discipline per fase</summary><div class="table-scroll"><table><thead><tr><th>Disciplina</th>${fs.map((f,i)=>`<th title="${esc(P(f.titolo)||'')}">${i+1}</th>`).join('')}</tr></thead><tbody>${ds.map(d=>`<tr><td>${esc(d)}</td>${fs.map(f=>`<td>${f.discipline.includes(d)?'<span class="dot" aria-label="sì">●</span>':''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`; })();
  const fasiStato=SG(p.fasi_stato||'');
  let items=[], dopo='', prev='';
  if((e.tappe||[]).length){
    items=e.tappe.map(t=>{ const x=data.find(d=>d.id===t.esperienza_id); const nome=t.titolo||(x&&x.titolo)||t.aula_id; const nota=P(t.nota); return {nome, href:linkTappa(t,data), extra:`<p class="filo-riga muted">${nota&&nota.trim()!==String(nome).trim()?`${esc(nota.trim())} · `:''}<a class="muted" href="aula.html?id=${encodeURIComponent(t.aula_id)}">scheda dell’aula</a></p>`}; });
    if(fasi.length) dopo=`<h3 class="uda-sub">Come è organizzata l’uscita</h3>${lista(fasi)}${gantt}`;
    prev=plur(items.length,'tappa','tappe')+' · ognuna con la sua scheda';
  } else if(k.proposta){
    const mov=(e.movimenti||[]).map(x=>({nome:P(x.titolo), riga:P(x.testo), fonte:P(x.fonte)})).filter(x=>x.nome||x.riga);
    if(mov.length>=2){ items=mov; if(fasi.length) dopo=`<details class="uda-det"><summary>La scheda di progetto, passo per passo</summary>${lista(fasi)}${gantt}</details>`; }
    else if(fasi.length>=2) items=fasi;
    prev=items.length?`${plur(items.length,'tappa','tappe')} · ${origineFonti(items.map(x=>x.fonte).concat(fasi.map(f=>f.fonte)),e)}`.replace(/ · $/,''):'';
  } else if(fasi.length>=2){
    items=fasi; dopo=gantt;
    prev=`${plur(items.length,'tappa','tappe')} · ${origineFonti(fasi.map(f=>f.fonte),e)}`.replace(/ · $/,'');
  }
  if(items.length<2) return '';
  const html=`${fasiStato.t||fasiStato.sugg?`<p class="provenance">${esc(fasiStato.t)}${fasiStato.sugg?' '+suggBadge():''}</p>`:''}${lista(items)}${dopo}`;
  return acc('tappe','Le tappe',prev,html);
}
// Il luogo e le discipline: aule collegate, competenze → abilità, conoscenze, traguardi (dove esistono nei dati),
// in fondo i link per approfondire.
function sezLuogo(e, k){
  if(k.tappa) return '';
  const s=e.uda_sintesi||{}, p=e.progettazione||{};
  const disc=(Array.isArray(s.discipline)?s.discipline:[]).map(x=>P(x)).filter(Boolean);
  const stato=SG(p.competenze_stato||'');
  let sugg=stato.sugg;
  const righe=(p.competenze||[]).map(c=>{
    const L=a=>(a||[]).map(x=>{ const r=SG(x); if(r.sugg) sugg=true; return r.t; }).filter(Boolean);
    const ab=L(c.abilita), co=L(c.conoscenze), tr=L(c.traguardi);
    const nome=SG(c.competenza||''); if(nome.sugg) sugg=true;
    if(!nome.t && !ab.length && !co.length && !tr.length) return '';
    const ul=(t,a)=>a.length?`<p class="disc-l">${t}</p><ul class="uda-ul">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
    const dx=ul('Abilità',ab)+ul('Conoscenze',co)+ul('Traguardi',tr);
    return dx?`<div class="disc-riga"><p class="disc-nome">${esc(nome.t)}</p><div class="disc-dx">${dx}</div></div>`:`<div class="disc-riga solo"><p class="disc-nome">${esc(nome.t)}</p></div>`;
  }).join('');
  const auleCollegate=(e.aule_collegate||[]).filter(a=>aulaEsiste(a.id||a));
  const aule=(!(e.tappe||[]).length && auleCollegate.length)?`<p><strong>Aule collegate</strong> · ${auleCollegate.map(a=>`<a href="aula.html?id=${encodeURIComponent(a.id||a)}">${esc(String(a.nome||a).trim())}</a>`).join(' · ')}</p>`:'';
  const links=(e.links||[]).filter(l=>l&&l.url);
  const appro=links.length?`<h3 class="uda-sub">Per approfondire</h3><ul class="uda-ul">${links.map(l=>`<li>${extLink(l.url, (l.label||l.url)+' ↗')}</li>`).join('')}</ul>`:'';
  if(!aule && !disc.length && !righe && !appro) return '';
  const html=`${aule}${disc.length?`<p class="disc-elenco"><strong>Discipline</strong> · ${disc.map(esc).join(' · ')}</p>`:''}${righe?`<h3 class="uda-sub">Competenze, abilità e traguardi ${sugg?suggBadge():''}</h3>${stato.t?`<p class="provenance">${esc(stato.t)}</p>`:''}<div class="disc-tab">${righe}</div>`:''}${appro}`;
  const nComp=(p.competenze||[]).length;
  const prev=[disc.length?plur(disc.length,'disciplina','discipline'):'', righe?plur(nComp,'competenza','competenze'):'', links.length?plur(links.length,'link','link'):''].filter(Boolean).join(' · ');
  return acc('luogo','Il luogo e le discipline',prev,html);
}
// Voci della comunità: una per riquadro; le voci già nel racconto non si ripetono, si rimanda al racconto.
function sezVoci(e, k){
  if(k.proposta) return '';
  const v=e.voci||[];
  const nv=t=>String(t||'').toLowerCase().replace(/[^a-zàèéìòù]/g,'');
  const inMov=(e.movimenti||[]).flatMap(x=>(x.voci||[]).filter(udaVocePubblicabile));
  const giaNelRacconto=new Set(inMov.map(y=>nv(y.testo)));
  const pubb=v.filter(udaVocePubblicabile);
  const resto=pubb.filter(x=>!giaNelRacconto.has(nv(x.testo)));
  const pend=!!(e.voci_in_verifica || (e.movimenti||[]).some(x=>x.voci_in_verifica) || v.some(x=>x&&!udaVocePubblicabile(x)));
  if(pend) CANTIERE_SEGNO=true; // le trascrizioni in verifica non si mostrano: resta «Scheda in lavorazione»
  const tutte=[...inMov, ...resto];
  const nb=tutte.filter(x=>x.chi!=='adulto').length, na=tutte.filter(x=>x.chi==='adulto').length;
  const bB=resto.filter(x=>x.chi!=='adulto'), bA=resto.filter(x=>x.chi==='adulto');
  const nota=(e.voci_nota && e.voci_nota!=='Trascrizioni in verifica.') ? P(e.voci_nota) : '';
  let corpo='';
  if(inMov.length){ const kb=inMov.some(x=>x.chi!=='adulto'), ka=inMov.some(x=>x.chi==='adulto'); corpo+=`<p class="muted">${resto.length?'Altre parole':'Le parole'} ${kb&&ka?'dei bambini e degli adulti':kb?'dei bambini':'degli adulti'} sono nel <a href="#racconto">racconto</a>, accanto al momento in cui sono nate.</p>`; }
  if(bB.length && bA.length) corpo+=`<p class="voci-filtri" role="group" aria-label="Filtra le voci"><button type="button" data-f="" aria-pressed="true">Tutti</button><button type="button" data-f="b" aria-pressed="false">Bambini</button><button type="button" data-f="a" aria-pressed="false">Adulti</button></p>`;
  if(resto.length) corpo+=`<div class="voci-griglia">${resto.map(x=>`<div class="voce-box" data-r="${x.chi==='adulto'?'a':'b'}"><p class="voce-ruolo">${x.chi==='adulto'?'Adulto':'Bambino o bambina'}</p>${udaVoce(x)}</div>`).join('')}</div>`;
  if(corpo && nota) corpo+=`<p class="provenance">${esc(nota)}</p>`;
  if(!corpo){ CANTIERE_SEGNO=true; return ''; }
  const prev=[nb?plur(nb,'voce di bambini','voci di bambini'):'', na?`${na} di adulti`:''].filter(Boolean).join(' · ').replace(/^(\d+) di adulti$/,(m,n)=>plur(+n,'voce di adulti','voci di adulti'))+(inMov.length&&!resto.length?' · nel racconto':'');
  return acc('voci','Voci della comunità',prev,corpo);
}
// Compiti: solo se i dati li hanno (oggi nessuna scheda). Tre gruppi: dati alla classe, suggeriti, per il luogo.
function sezCompiti(e, k){
  const c=e.compiti; if(!c||k.tappa) return '';
  const g=(t,a,s)=>{ const xs=(a||[]).map(x=>P(typeof x==='string'?x:x&&x.testo)).filter(Boolean); return xs.length?`<h3 class="uda-sub">${t}${s?' '+suggBadge():''}</h3><ul class="uda-ul">${xs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''; };
  const html=g('Dati alla classe',c.dati)+g('Suggeriti',c.suggeriti,true)+g('Per il luogo',c.luogo);
  const n=a=>(a||[]).length;
  return acc('compiti','Compiti',[n(c.dati)?`${n(c.dati)} dati`:'', n(c.suggeriti)?`${n(c.suggeriti)} suggeriti`:'', n(c.luogo)?`${n(c.luogo)} per il luogo`:''].filter(Boolean).join(' · '),html);
}
// Valutazione partecipata: blocchi di testo descrittivi, senza tabella né scala a livelli. Le rubriche restano nei dati, non in pagina.
function sezValutazione(e, k){
  if(k.proposta || k.tappa) return '';
  const v=e.valutazione||{};
  const righe=[['Prodotto',P(v.prodotto)],['Processo',P(v.processo)],['Metacognizione e autovalutazione',P(v.metacognizione)]];
  if(righe.some(([,t])=>!t)) CANTIERE_SEGNO=true;
  const vis=righe.filter(([,t])=>t);
  const ev=udaList(v.evidenze);
  const o=(e.osservazioni_docenti||[]).map(x=>({tipo:P(x.tipo), testo:P(x.testo), fonte:P(x.fonte)})).filter(x=>x.testo);
  if(!o.length) CANTIERE_SEGNO=true;
  const stato=SG(v.stato||'');
  if(!vis.length && !ev && !o.length) return '';
  const html=`${stato.t||stato.sugg?`<p class="provenance">${esc(stato.t)}${stato.sugg?' '+suggBadge():''}</p>`:''}${vis.map(([kk,t])=>`<div class="val-blocco"><h3 class="uda-sub">${kk}</h3><p>${esc(t)}</p></div>`).join('')}${ev?`<div class="val-blocco"><h3 class="uda-sub">Evidenze raccolte</h3>${ev}</div>`:''}${o.length?`<div class="val-blocco"><h3 class="uda-sub">Osservazioni dei docenti</h3><ul class="uda-oss">${o.map(x=>`<li>${x.tipo?`<span class="uda-tag">${esc(x.tipo)}</span> `:''}${esc(x.testo)}${x.fonte?` <span class="provenance">${esc(x.fonte)}</span>`:''}</li>`).join('')}</ul></div>`:''}`;
  const prev=[...vis.map(([kk])=>kk==='Metacognizione e autovalutazione'?'autovalutazione':kk.toLowerCase()), o.length?plur(o.length,'osservazione dei docenti','osservazioni dei docenti'):''].filter(Boolean).join(' · ');
  return acc('valutazione','Valutazione partecipata',prev,html);
}
// Lettura pedagogica: testo, cornici (Kolb, Gardner, Play Motifs, Indicazioni), competenze chiave europee, tre voci del manifesto.
function sezLettura(e, k){
  if(k.tappa || k.proposta) return '';
  const l=e.lettura||{}, s=e.uda_sintesi||{};
  let sugg=false;
  const paras=String(l.testo||e.lettura_pedagogica||'').split(/\n\n+/).map(x=>{ const r=SG(x); if(r.sugg) sugg=true; return r.t; }).filter(Boolean).map(x=>`<p class="racconto">${esc(x)}</p>`).join('');
  const parts=[['Ciclo di Kolb',l.kolb,'Kolb'],['Intelligenze multiple (Gardner)',l.gardner,'Gardner'],['Play Motifs',l.play_motifs,'Play Motifs'],['Indicazioni nazionali',l.indicazioni,'Indicazioni']].map(([kk,v,c])=>{ const r=SG(v||''); return [kk,r.t,r.sugg,c]; }).filter(x=>x[1]);
  // Competenze chiave europee (2018): elenco normalizzato dai dati + nota della lettura
  const cc=(Array.isArray(s.competenze_chiave)?s.competenze_chiave:[]).map(x=>P(x)).filter(Boolean);
  const ccNota=SG((s.note||{}).competenze_chiave||''), ue=SG(l.ue||'');
  let ueHtml='';
  if(cc.length || ue.t){
    ueHtml=`<div><dt>Competenze chiave europee (2018)</dt><dd>${cc.length?`<ul class="uda-ul">${cc.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${ue.t?`<p>${esc(ue.t)}</p>`:''}${(ccNota.sugg||ue.sugg)?suggBadge():''}</dd></div>`;
  }
  const man=udaManifesto(e);
  if(!paras && !parts.length && !ueHtml && !man){ CANTIERE_SEGNO=true; return ''; }
  const st=SG(l.stato||'');
  const html=`${(st.t||st.sugg||sugg)?`<p class="provenance">${esc(st.t)}${(st.sugg||sugg)?' '+suggBadge():''}</p>`:''}${paras}${(parts.length||ueHtml)?`<dl class="scheda">${parts.map(([kk,v,sg])=>`<div><dt>${esc(kk)}</dt><dd>${esc(v)}${sg?' '+suggBadge():''}</dd></div>`).join('')}${ueHtml}</dl>`:''}${man}`;
  const prev=[...parts.map(x=>x[3]), ueHtml?'competenze UE':'', man?'manifesto':''].filter(Boolean).join(' · ');
  return acc('lettura','Lettura pedagogica',prev,html);
}
// Rilanci per il futuro (facoltativi): cosa fare in classe e come preparare la prossima uscita.
// Dati: rilanci = {intro, in_classe:[{titolo, testo, citazioni?, citazioni_fonte?, aggancio, valutazione}], prossima_uscita:[{titolo, punti:[]}]}
function sezRilanci(e, k){
  const r=e.rilanci; if(!r || k.tappa) return '';
  const cl=(r.in_classe||[]).filter(x=>x&&(P(x.titolo)||P(x.testo)));
  const us=(r.prossima_uscita||[]).filter(x=>x&&(x.punti||[]).length);
  if(!cl.length && !us.length) return '';
  const cit=x=>{ const c=(x.citazioni||[]).filter(y=>y&&(y.gradese||y.italiano)); if(!c.length) return ''; return `<div class="rilancio-versi">${c.map(y=>`<blockquote class="verso">${y.tema?`<p class="verso-tema">${esc(y.tema)}</p>`:''}${y.gradese?`<p class="verso-orig">«${esc(y.gradese)}»</p>`:''}${y.italiano?`<p class="verso-it">«${esc(y.italiano)}»</p>`:''}${y.fonte?`<cite>${esc(y.fonte)}</cite>`:''}</blockquote>`).join('')}${x.citazioni_fonte?`<p class="provenance">${esc(x.citazioni_fonte)}</p>`:''}</div>`; };
  const html=`${P(r.intro)?`<p class="muted">${esc(P(r.intro))}</p>`:''}${cl.length?`<h3 class="uda-sub">Cosa fare in classe</h3><ol class="filo rilanci">${cl.map(x=>`<li><p class="filo-nome">${esc(P(x.titolo))}</p>${udaParagrafi(x.testo,'filo-riga')}${cit(x)}${P(x.aggancio)?`<p class="filo-riga"><strong>Aggancio</strong> · ${esc(P(x.aggancio))}</p>`:''}${P(x.valutazione)?`<p class="filo-riga"><strong>Come osservare</strong> · ${esc(P(x.valutazione))}</p>`:''}</li>`).join('')}</ol>`:''}${us.length?`<h3 class="uda-sub">Come preparare la prossima uscita</h3>${us.map(x=>`<p class="disc-l">${esc(P(x.titolo))}</p><ul class="uda-ul">${x.punti.map(t=>P(t)).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`).join('')}`:''}`;
  const prev=[cl.length?plur(cl.length,'idea per la classe','idee per la classe'):'', us.length?'prossima uscita':''].filter(Boolean).join(' · ');
  return acc('rilanci','Rilanci per il futuro',prev,html);
}
// Fonti e materiali: codice e dati della scheda, video delle proposte, fonti, materiali, come rifarla, registro chiuso in fondo.
function sezFonti(e, k){
  const s=e.uda_sintesi||{}, a=e.apparato||{}, p=e.progettazione||{}, n=s.note||{};
  const docenti=(s.docenti||[]).map(d=>{ const nome=P(d.nome), ruolo=P(d.ruolo); return nome?esc(nome)+(ruolo?` <span class="muted">(${esc(ruolo)})</span>`:''):''; }).filter(Boolean).join('; ');
  const nn=t=>{ const r=SG(t||''); return (r.t?` <span class="uda-stato">${esc(r.t)}</span>`:'')+(r.sugg?' '+suggBadge():''); };
  const dati=[['Codice',e.codice?esc(e.codice):'' ,'']];
  dati.push(['Quando',udaVal(s.quando),n.quando]);
  if(!k.tappa){
    dati.push(['Docenti e discipline',docenti,n.docenti]);
    (s.extra||[]).forEach(([kk,v])=>dati.push([kk,udaVal(v),'']));
    dati.push(['Risorse esterne',udaVal(s.risorse_esterne),n.risorse_esterne],['Tipologia',udaVal(s.tipologia),n.tipologia],['Prodotti intermedi',udaVal(s.prodotti_intermedi),n.prodotti_intermedi],['Prodotto finale',udaVal(s.prodotto_finale),n.prodotto_finale]);
  } else dati.push(['Risorse esterne',udaVal(s.risorse_esterne),n.risorse_esterne]);
  if(!docenti && !k.tappa) CANTIERE_SEGNO=true;
  const docum=P(e.documentazione), provv=P(e.provenienza||'');
  dati.push(['Documentazione',docum?esc(docum):'',''],['Provenienza',provv?esc(provv):'',''],['Versione',e.versione?esc(e.versione):'','']);
  const datiVis=dati.filter(([,v])=>v);
  const fonti=udaList(a.fonti), mat=udaList(a.materiali), repl=P(a.replicare);
  const risorse=k.tappa?'':udaList(p.risorse), sic=k.tappa?'':P(p.sicurezza);
  // Nelle proposte un solo passo scritto, senza tappe: è il «come si può fare»
  const movProp=(k.proposta && !k.tappa)?(e.movimenti||[]).filter(x=>P(x.testo)):[];
  const passoUnico=(movProp.length===1 && !((p.fasi||[]).length>=2))?`<h3 class="uda-sub">${esc(P(movProp[0].titolo)||'Come si può fare')}</h3>${udaParagrafi(movProp[0].testo)}`:'';
  const vidProp=(k.proposta && (e.videos||[]).length)?`<h3 class="uda-sub">Video</h3>${P(e.videos_nota)?`<p class="muted">${esc(P(e.videos_nota))}</p>`:''}${videoBlocks(e.videos)}`:'';
  // Le rubriche/scale a livelli restano in esperienze.json e non si mostrano in pagina.
  const rifarla=(repl||risorse||sic||passoUnico)?`<h3 class="uda-sub">Per rifarla</h3>${passoUnico}${repl?`<p class="racconto">${esc(repl)}</p>`:''}${risorse?`<p class="disc-l">Risorse e materiali</p>${risorse}`:''}${sic?`<p class="disc-l">Accessibilità, sicurezza, permessi</p><p>${esc(sic)}</p>`:''}`:'';
  const placed=udaImmaginiPiazzate(e);
  const rest=list=>(list||[]).filter(x=>!x.immagine||!placed.has(x.immagine));
  const mb=rest(e.materiali_bambini), ma=rest(e.materiali_adulti);
  const gal=(m,id,h,nota)=>m.length?`<div id="${id}"><h3 class="uda-sub">${h}</h3>${nota?`<p class="provenance">${nota}</p>`:''}<div class="uda-gallery${m.some(udaEDisegno)?' con-disegni':''}">${udaFig(m)}</div></div>`:'';
  const reg=(a.registro||[]).map(x=>{ const t=P(x.nota); return `<li><strong>${esc(x.versione||'')}</strong> · ${esc(x.data||'')}${t?` — ${esc(t)}`:''}</li>`; }).join('');
  const raccontato=e.contributo?raccontatoDaHtml(e):'';
  const html=`${raccontato}${datiVis.length?`<dl class="scheda">${datiVis.map(([kk,v,nt])=>`<div><dt>${esc(kk)}</dt><dd>${v}${nt?nn(nt):''}</dd></div>`).join('')}</dl>`:''}${vidProp}${fonti?`<h3 class="uda-sub">Fonti</h3>${fonti}`:''}${mat?`<h3 class="uda-sub">Materiali</h3>${mat}`:''}${rifarla}${gal(mb,'materiali-bambini','I materiali dei bambini','')}${gal(ma,'materiali-adulti','Materiali preparati dagli adulti','Non sono prodotti dei bambini: servono a capire come è stata condotta l’esperienza.')}${reg?`<details class="uda-det registro"><summary>Registro delle revisioni</summary><ul class="uda-ul">${reg}</ul></details>`:''}`;
  const nFonti=(a.fonti||[]).filter(x=>P(x)).length, nMat=mb.length+ma.length;
  const prev=[e.contributo?origineDi(e):'', e.codice||'', nFonti?plur(nFonti,'fonte','fonti'):'', nMat?plur(nMat,'materiale','materiali'):''].filter(Boolean).join(' · ');
  return acc('fonti','Fonti e materiali',prev,html);
}
function testaScheda(e, data, k, sintesi){
  const u=e.percorso_uda&&data.find(d=>d.id===e.percorso_uda.id);
  const s=e.uda_sintesi||{};
  const qb=quandoBreve(s.quando||e.quando||'');
  const comNome=String(e.community||'').replace(' · Il paesaggio che sono io','');
  const meta=[comNome?comLink(e.community,comNome):'', ...[(e.eta||[]).join(', '), qb, (e.tappe||[]).length?`percorso · ${e.tappe.length} tappe`:''].map(esc)].filter(Boolean).join(' · ');
  const foto=(e.foto||[]).filter(Boolean);
  return `<nav class="crumbs" aria-label="Percorso"><a href="archivio.html">Archivio</a><span>›</span>${u?`<a href="${urlEsperienza(u)}">${esc(u.titolo)}</a><span>›</span>`:''}<strong>${esc(e.titolo)}</strong></nav>
    <header class="scheda-testa">
      <p class="scheda-etichetta">${etichettaTesta(e)}${meta?`<span class="scheda-meta">${meta}</span>`:''}</p>
      <h1 class="page-title scheda-titolo">${esc(e.titolo)}</h1>
      ${e.sottotitolo?`<p class="uda-sottotitolo">${esc(e.sottotitolo)}</p>`:''}
      ${udaTappaNav(e,data)}
      ${foto.length?`<div class="detail-gallery scheda-foto">${foto.map((x,i)=>`<figure class="detail-photo"><img src="${esc(x)}" alt="${esc(e.titolo)} · foto ${i+1}" loading="${i?'lazy':'eager'}"></figure>`).join('')}</div>`:''}
      ${sintesi}
      ${CANTIERE_SEGNO?segnoScheda():''}
    </header>`;
}
function renderUda(e, data){
  CANTIERE_SEGNO=!!((e.da_completare||[]).length || e.voci_in_verifica);
  const k={tappa:tipoScheda(e)==='tappa', proposta:e.stato==='proposta' && !e.contributo, contributo:!!e.contributo};
  const sintesi=sezSintesi(e,k);
  const voci=[sezRacconto(e,k), sezTappe(e,data,k), sezLuogo(e,k), sezVoci(e,k), sezCompiti(e,k), sezValutazione(e,k), sezLettura(e,k), sezRilanci(e,k), sezFonti(e,k)].join('');
  return `${testaScheda(e,data,k,sintesi)}<div class="acc-lista">${voci}</div><p class="scheda-cta"><a class="btn" href="racconta.html">Racconta anche tu questa esperienza</a></p>`;
}
// Contributi approvati (fuori dal modello): stessa pagina. Voci nel formato «Nome, ruolo: «frase»» scritto dal modulo.
const RUOLI_VOCE={'bambino o bambina':'b','bambino':'b','bambina':'b','docente':'a','abitante':'a','custode':'a'};
function voceContributo(riga){
  const m=String(riga).match(/^\s*([^:«»]{1,90}?)\s*:\s*(.+)$/);
  let chi='', ruolo='', testo=String(riga).trim();
  if(m){ const parti=m[1].split(/\s*,\s*/); const last=(parti[parti.length-1]||'').toLowerCase(); if(RUOLI_VOCE[last]){ ruolo=last; parti.pop(); } chi=parti.join(', '); testo=m[2].trim(); }
  testo=testo.replace(/^«\s*/,'').replace(/\s*»$/,'');
  return {chi, ruolo, testo, adulto:RUOLI_VOCE[ruolo]==='a'};
}
function renderContributo(e, data){
  CANTIERE_SEGNO=!!(e.da_completare||[]).length;
  const k={tappa:false, proposta:false, contributo:true};
  const descr=P(e.descrizione);
  const righe=[['Dove',esc(e.aula||'')],['Chi',esc([e.classe,e.scuola].filter(Boolean).join(' · '))]].filter(([,v])=>v);
  const sintesi=`<section class="sintesi" id="sintesi" aria-labelledby="sintesi-h"><h2 class="sintesi-h" id="sintesi-h">In sintesi</h2>${descr?`<p class="sintesi-testo">${esc(descr)}</p>`:''}${righe.length?`<dl class="sintesi-dl">${righe.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`:''}${aulaEsiste(e.aula_id)?`<p class="sintesi-azioni"><a class="btn" href="mappa.html?aula=${encodeURIComponent(e.aula_id)}">Vedi sulla mappa</a><a class="btn btn-alt" href="aula.html?id=${encodeURIComponent(e.aula_id)}">Scheda dell’aula</a></p>`:''}</section>`;
  const racconto=sezRacconto(e,k);
  const vv=(e.voci_bambini||[]).map(voceContributo).filter(x=>x.testo);
  let voci='';
  if(vv.length){
    const hasB=vv.some(x=>!x.adulto), hasA=vv.some(x=>x.adulto);
    const corpo=`${hasB&&hasA?`<p class="voci-filtri" role="group" aria-label="Filtra le voci"><button type="button" data-f="" aria-pressed="true">Tutti</button><button type="button" data-f="b" aria-pressed="false">Bambini</button><button type="button" data-f="a" aria-pressed="false">Adulti</button></p>`:''}<div class="voci-griglia">${vv.map(x=>`<div class="voce-box" data-r="${x.adulto?'a':'b'}"><p class="voce-ruolo">${esc((t=>t.charAt(0).toUpperCase()+t.slice(1))([x.chi, x.ruolo].filter(Boolean).join(' · ')||'Voce'))}</p><blockquote class="voce${x.adulto?' voce-adulto':''}"><p>«${esc(x.testo)}»</p></blockquote></div>`).join('')}</div>`;
    const nb=vv.filter(x=>!x.adulto).length, na=vv.length-nb;
    voci=acc('voci','Voci della comunità',[nb?plur(nb,'voce di bambini','voci di bambini'):'', na?plur(na,'voce di adulti','voci di adulti'):''].filter(Boolean).join(' · '),corpo);
  }
  const lett=P(e.lettura_pedagogica), man=udaManifesto(e);
  const lettura=(lett||man)?acc('lettura','Lettura pedagogica','',`${lett?`<p class="racconto">${esc(lett)}</p>`:''}${man}`):'';
  const materiali=P(e.materiali);
  const fontiHtml=`${raccontatoDaHtml(e)}${e.quando?`<dl class="scheda"><div><dt>Quando</dt><dd>${esc(e.quando)}</dd></div></dl>`:''}${materiali?`<p class="racconto">${esc(materiali)}</p>`:''}${e.fonte_volume?`<p class="source">${esc(P(e.fonte_volume))}</p>`:''}${(e.links||[]).map(l=>`<p>${extLink(l.url,(l.label||l.url)+' ↗')}</p>`).join('')}${e.estratto_scheda?`<details class="uda-det"><summary>Estratto dalla scheda pubblicata</summary><p class="racconto">${esc(e.estratto_scheda)}</p></details>`:''}`;
  const fonti=acc('fonti','Fonti e materiali',origineDi(e),fontiHtml);
  return `${testaScheda(e,data,k,sintesi)}<div class="acc-lista">${racconto}${voci}${lettura}${fonti}</div><p class="scheda-cta"><a class="btn" href="racconta.html">Racconta anche tu questa esperienza</a></p>`;
}
// Apertura e chiusura delle voci; indirizzo #sezione → arriva già aperta; filtri delle voci; stampa tutta aperta.
function apriVoce(s, on){
  const b=s.querySelector(':scope > .acc-h > .acc-btn'), c=s.querySelector(':scope > .acc-corpo');
  if(!b||!c) return;
  b.setAttribute('aria-expanded', String(on)); c.hidden=!on; s.classList.toggle('aperta', on);
}
function attivaScheda(root){
  root.addEventListener('click', ev=>{
    const b=ev.target.closest('.acc-btn');
    if(b){ const s=b.closest('.acc'); apriVoce(s, b.getAttribute('aria-expanded')!=='true'); return; }
    const l=ev.target.closest('a[href^="#"]');
    if(l){ const el=document.getElementById(l.getAttribute('href').slice(1)); const s=el&&el.closest('.acc'); if(s) apriVoce(s, true); }
    const f=ev.target.closest('.voci-filtri button');
    if(f){ const box=f.closest('.acc-corpo'); const v=f.dataset.f; box.querySelectorAll('.voci-filtri button').forEach(x=>x.setAttribute('aria-pressed', String(x===f))); box.querySelectorAll('.voce-box').forEach(x=>{ x.hidden=!!v && x.dataset.r!==v; }); }
  });
  const daIndirizzo=()=>{
    let h=''; try{ h=decodeURIComponent(location.hash.slice(1)); }catch{ return; }
    if(!h) return;
    const el=document.getElementById(SEZ_ALIAS[h]||h);
    if(!el || !root.contains(el)) return;
    const s=el.closest('.acc'); if(s) apriVoce(s, true);
    requestAnimationFrame(()=>el.scrollIntoView({block:'start'}));
  };
  window.addEventListener('hashchange', daIndirizzo);
  daIndirizzo();
  let chiusi=[];
  window.addEventListener('beforeprint', ()=>{ chiusi=[...root.querySelectorAll('details:not([open])')]; chiusi.forEach(d=>d.open=true); });
  window.addEventListener('afterprint', ()=>{ chiusi.forEach(d=>d.open=false); chiusi=[]; });
}

window.initEspPage = async function(){
  const root = $('#esp-root'); if(!root) return;
  const id = new URLSearchParams(location.search).get('id') || root.getAttribute('data-esperienza-id');
  if(!id){ segnaNoindex(); root.innerHTML = '<p class="notice">Manca l’identificativo dell’esperienza.</p>'; return; }
  if((location.pathname.endsWith('/esperienza.html') || location.pathname.endsWith('/esperienza')) && new URLSearchParams(location.search).get('genera') !== '1'){
    const statica = root.getAttribute('data-esperienza-id');
    if(!statica && id && !String(id).startsWith('contrib-')){
      try{
        const {data} = await loadProtoData();
        const trovata = data.find(x => x.id === id);
        if(trovata && !trovata.contributo){
          location.replace('/esperienze/' + encodeURIComponent(id) + '/' + location.hash);
          return;
        }
      }catch(err){ console.error(err); }
    }
  }
  try{
    const {data} = await loadProtoData();
    const e = data.find(x => x.id === id);
    if(!e){ segnaNoindex(); root.innerHTML = '<p class="notice">Esperienza non trovata in archivio.</p>'; return; }
    document.title = `${e.titolo} · La Strada dei Bambini`;
    const giaStatica = root.getAttribute('data-esperienza-id') === id && root.querySelector('h1');
    if(!giaStatica){
      root.innerHTML = e.modello ? renderUda(e, data) : renderContributo(e, data);
    }
    root.classList.add('scheda-pagina');
    attivaScheda(root);
  }catch(err){
    console.error(err);
    root.innerHTML = '<p class="notice">Non è stato possibile caricare i dati dell’esperienza.</p>';
  }
};
/* MapTiler Satellite/Hybrid.
   Config pubblica client: maptiler-config.json (solo key origin-restricted + style).
   Sorgente privata fuori dalla root di publish; eventuale override locale maptiler.local.json solo su localhost.
   Senza config valida il selettore non compare. Se i tile falliscono (origin, quota, errore) si torna a Topografica.
   Con L.tileLayer il traffico conta come richieste API, non come sessioni (docs MapTiler). */
window.initMapTilerBasemap = function(map, otm){
  const PLACEHOLDER=/^(INSERISCI_QUI_LA_TUA_CHIAVE|YOUR_MAPTILER_API_KEY|YOUR_API_KEY|changeme|example)?$/i;
  const parseCfg=j=>{
    if(!j || typeof j!=='object') return null;
    const key=String(j.key||j.apiKey||j.api_key||'').trim();
    if(!key || PLACEHOLDER.test(key)) return null;
    const style=String(j.style||'hybrid-v4').trim()||'hybrid-v4';
    if(!/^[a-z0-9-]+$/i.test(style)) return null;
    return {key, style};
  };
  const loadCfg=()=>{
    const host=location.hostname;
    const local=/^(localhost|127\.0\.0\.1)$/.test(host);
    const urls=local?['maptiler.local.json','maptiler-config.json']:['maptiler-config.json'];
    const tryUrl=i=>{
      if(i>=urls.length) return Promise.resolve(null);
      return fetch(urls[i],{cache:'no-store'}).then(r=>{
        if(!r.ok) return tryUrl(i+1);
        return r.json().then(parseCfg).then(cfg=>cfg||tryUrl(i+1));
      }).catch(()=>tryUrl(i+1));
    };
    return tryUrl(0);
  };

  const attach=cfg=>{
    if(!cfg || !map || !otm) return;
    const filters=$('#map-filters');
    if(!filters || filters.querySelector('.basemap-switch')) return;
    const attr='<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">© MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
    const sat=L.tileLayer('https://api.maptiler.com/maps/'+cfg.style+'/256/{z}/{x}/{y}.jpg?key='+encodeURIComponent(cfg.key),{
      tileSize:256, minZoom:1, maxZoom:22, maxNativeZoom:22, attribution:attr, crossOrigin:true
    });
    const wrap=document.createElement('div');
    wrap.className='basemap-switch';
    wrap.setAttribute('role','group');
    wrap.setAttribute('aria-label','Sfondo della mappa');
    wrap.innerHTML='<button type="button" class="is-on" data-base="topo" aria-pressed="true">Topografica</button><button type="button" data-base="sat" aria-pressed="false">Satellite</button>';
    filters.appendChild(wrap);
    let note=filters.querySelector('.basemap-note');
    if(!note){
      note=document.createElement('p');
      note.className='basemap-note';
      note.setAttribute('role','status');
      note.hidden=true;
      filters.appendChild(note);
    }
    const showNote=msg=>{
      if(!msg){ note.hidden=true; note.textContent=''; return; }
      note.textContent=msg;
      note.hidden=false;
    };
    let logo=null;
    const showLogo=on=>{
      if(on){
        if(!logo){
          logo=document.createElement('a');
          logo.className='maptiler-logo';
          logo.href='https://www.maptiler.com/';
          logo.target='_blank';
          logo.rel='noopener';
          logo.title='MapTiler';
          logo.innerHTML='<img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler" width="68" height="16">';
          const box=document.getElementById('map');
          if(box) box.appendChild(logo);
        }
        logo.hidden=false;
      } else if(logo) logo.hidden=true;
    };
    let satOk=false, errCount=0, current='topo';
    const setBase=which=>{
      const wantSat=which==='sat';
      if(wantSat){
        errCount=0;
        satOk=false;
        showNote('');
        if(map.hasLayer(otm)) map.removeLayer(otm);
        if(!map.hasLayer(sat)) sat.addTo(map);
        sat.bringToBack();
        if(map.getZoom()>22) map.setZoom(22);
      } else {
        if(map.hasLayer(sat)) map.removeLayer(sat);
        if(!map.hasLayer(otm)) otm.addTo(map);
        otm.bringToBack();
        if(map.getZoom()>17) map.setZoom(17);
      }
      current=wantSat?'sat':'topo';
      showLogo(wantSat);
      wrap.querySelectorAll('button').forEach(b=>{
        const on=b.getAttribute('data-base')===(wantSat?'sat':'topo');
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on?'true':'false');
      });
    };
    const fallbackTopo=()=>{
      if(current!=='sat') return;
      setBase('topo');
      showNote('Satellite non disponibile (errore o quota). Resto su Topografica.');
    };
    sat.on('tileload', ()=>{ satOk=true; errCount=0; });
    sat.on('tileerror', ()=>{
      if(current!=='sat') return;
      errCount++;
      const limit=satOk?12:6;
      if(errCount>=limit) fallbackTopo();
    });
    wrap.addEventListener('click', ev=>{
      const b=ev.target.closest('button[data-base]');
      if(b) setBase(b.getAttribute('data-base'));
    });
    setBase('sat'); // default: satellite; Topografica a scelta (se i tile falliscono si torna a Topografica)
  };
  loadCfg().then(attach);
};

// --- Numeri veri, calcolati da esperienze.json (comunità nascoste escluse): <span data-num="uda" data-comunita="…">15</span>
// Chiavi: schede, uda, percorsi, tappe, tappe_video, proposte, proposte_tappe, proposte_schede, percorsi_proposti.
// Il numero scritto nell'HTML resta come riserva se il file non si carica.
(async function initNumeri(){
  const els=document.querySelectorAll('[data-num]'); if(!els.length) return;
  try{
    const r=await fetch('/esperienze.json'); if(!r.ok) return;
    const data=await r.json();
    nascondiComunita(data);
    const cache={};
    els.forEach(el=>{
      const com=el.dataset.comunita||'';
      const c=cache[com]||(cache[com]=contaSchede(com?data.filter(e=>e.community===com):data));
      const v=c[el.dataset.num];
      if(v!=null) el.textContent=String(v);
    });
  }catch(err){ console.error(err); }
})();

// Ingrandimento delle immagini delle schede su computer: un clic apre l’immagine grande sopra la pagina.
// Su telefono il link resta com’era (apre l’immagine).
(function(){
  if(typeof document==='undefined') return;
  const largo=()=>window.matchMedia&&window.matchMedia('(min-width:851px)').matches;
  document.addEventListener('click',ev=>{
    const a=ev.target.closest&&ev.target.closest('.uda-mat a');
    if(!a||!largo()||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button) return;
    const img=a.querySelector('img'); if(!img||typeof HTMLDialogElement==='undefined') return;
    ev.preventDefault();
    let d=document.getElementById('uda-lb');
    if(!d){
      d=document.createElement('dialog'); d.id='uda-lb'; d.className='uda-lb';
      d.innerHTML='<form method="dialog"><button type="submit">Chiudi ✕</button></form><img alt=""><p class="uda-lb-cap"></p>';
      d.addEventListener('click',e=>{ if(e.target===d) d.close(); });
      document.body.appendChild(d);
    }
    const big=d.querySelector('img'); big.src=a.getAttribute('href'); big.alt=img.alt||'';
    const cap=a.closest('figure').querySelector('figcaption');
    // Didascalia: una riga per ogni parte della figcaption (titolo, testo, fonte), senza l'etichetta del tipo e senza testi attaccati.
    const out=d.querySelector('.uda-lb-cap'); out.textContent='';
    if(cap){
      const righe=[]; let cur='';
      cap.childNodes.forEach(n=>{
        if(n.nodeName==='BR'){ righe.push(cur); cur=''; return; }
        if(n.nodeType===1 && n.classList.contains('uda-tag')) return;
        cur+=' '+n.textContent;
      });
      righe.push(cur);
      righe.map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).forEach((t,i)=>{ if(i) out.appendChild(document.createElement('br')); out.appendChild(document.createTextNode(t)); });
    }
    d.showModal();
  });
})();

// Pagine statiche con voci a scomparsa (es. Libro di testo km0): stesso comportamento delle voci UDA,
// compresa l'apertura da indirizzo #capitolo e dai link interni.
(function(){
  if(typeof document==='undefined') return;
  const r=document.querySelector('[data-acc-root]');
  if(r) attivaScheda(document.querySelector('main')||r);
})();

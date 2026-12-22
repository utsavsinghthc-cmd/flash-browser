'use strict';
const $=id=>document.getElementById(id), q=$('q'),mode=document.documentElement.dataset.mode;
const api=mode==='api',offline=mode==='offline';
const root=api?'/assets/':'/';
let rows=[],weights=[],ready=false,page=1,version=0,book=[],timer,suggestToken=0;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const ignore=new Set('what is a an the of and to how do does i for in are why explain define about kya hai ka ki ke kaise where'.split(' '));
function tokens(s){let v=[...new Set(norm(s).split(' ').filter(Boolean))].slice(0,12),use=v.filter(t=>!ignore.has(t));return use.length?use:v}
function address(s){
 try{
 if(/\s|\\/.test(s)||(!/^https:\/\//i.test(s)&&!/^([a-z0-9-]+\.)+[a-z]{2,63}([/?#]|$)/i.test(s)))return null;
 const u=new URL(/^https:\/\//i.test(s)?s:'https://'+s);
 return u.protocol==='https:'&&u.hostname.includes('.')&&!u.username&&!u.password?u.href:null
 }catch{return null}
}
function node(p,t,txt){const e=document.createElement(t);e.textContent=txt;p.append(e);return e}
function link(p,name,url){
 const e=node(p,'a',name);if(!offline&&address(url)){e.href=url;e.rel='noopener noreferrer';e.target='_blank'}return e
}
function store(k,v){try{localStorage.setItem(k,v)}catch{}}
try{
 document.documentElement.classList.toggle('light',localStorage.flashTheme==='light');
 book=JSON.parse(localStorage.flashBookmarks||'[]').map(x=>Array.isArray(x)?{title:x[0],url:x[1]}:x).filter(x=>address(x.url))
}catch{}
$('theme').onclick=()=>store('flashTheme',document.documentElement.classList.toggle('light')?'light':'dark');
const about=api?'Search uses this server’s SQLite index of successfully crawled pages. Only that index is searched.':offline?'Offline legacy test. External links and network searches are disabled.':'Local index of selected websites, developer docs and places. This is a snapshot, not the whole internet. Searches are processed on this device.';
$('about').textContent=about;
$('credit').hidden=api;
$('help').onclick=()=>{$('guideText').textContent=about+' Tap the star to save a link. The answer selector is extractive and may make mistakes.';$('guide').showModal()};
$('close').onclick=()=>$('guide').close();
$('install').hidden=api||offline||matchMedia('(display-mode: standalone)').matches;
$('install').onclick=()=>{$('guideText').textContent='iPhone or iPad: open this page in Safari, tap Share → Add to Home Screen. Enable Open as Web App if shown, then Add. Android: select Install app in your browser menu. External links open in your browser.';$('guide').showModal()};
if(offline){document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'));$('download').hidden=true}
function hideSuggest(){suggestToken++;clearTimeout(timer);$('suggest').hidden=true}
function go(text,p=1){
 hideSuggest();q.blur();
 const params=new URLSearchParams({q:text.trim(),page:String(p)});
 if(api){history.pushState(null,'',text?'/search?'+params:'/');render()}
 else{const hash=text?'#'+params:'';if(location.hash===hash)render();else location.hash=hash}
}
$('form').onsubmit=e=>{e.preventDefault();go(q.value)};
$('all').onclick=()=>go(q.value);
$('home').onclick=()=>go('');
$('saved').onclick=()=>render(true);
document.addEventListener('click',e=>{if(e.target!==q)hideSuggest()});
q.onkeydown=e=>{if(e.key==='Escape')hideSuggest()};
q.oninput=()=>{
 hideSuggest();const text=q.value.trim().slice(0,100);if(!text||!ready)return;
 const n=suggestToken;
 timer=setTimeout(async()=>{
 try{
 let titles=[];
 if(api)titles=await (await fetch('/suggest?q='+encodeURIComponent(text))).json();
 else{const t=norm(text);for(const r of rows){if(r.key.startsWith(t)&&!titles.includes(r.title))titles.push(r.title);if(titles.length>=5)break}}
 if(n!==suggestToken)return;
 const s=$('suggest');s.replaceChildren();s.hidden=!titles.length;
 titles.forEach(t=>{node(s,'button',t).onclick=()=>go(t)})
 }catch{hideSuggest()}
 },170)
};
function local(text,p){
 const words=tokens(text),phrase=words.join(' '),direct=address(text),hits=[];
 if(direct&&!offline)hits.push({title:direct,url:direct,snippet:'Open HTTPS address',score:9999});
 if(!direct&&words.length)for(const r of rows){
 if(r.url===direct||!words.every(w=>r.full.includes(w)))continue;
 const score=(r.key===phrase?300:r.key.startsWith(phrase)?90:r.key.includes(phrase)?50:0)+
 words.reduce((n,w)=>n+((' '+r.key+' ').includes(' '+w+' ')?42:r.key.includes(w)?10:0),0)+
 (r.kind===0?15:0)+(r.snippet?12:0)+(r.snippet&&norm(r.snippet).startsWith(phrase+' ')?160:0)+Math.log1p(r.authority)*3+
 (r.time?3*Math.exp(-Math.max(0,Date.now()/1000-r.time)/5184000):0)-r.key.length/60;
 hits.push({...r,score})
 }
 hits.sort((a,b)=>b.score-a.score);
 return {total:hits.length,results:hits.slice((p-1)*10,p*10)}
}
function extract(text,results){
 const words=tokens(text);if(!words.length||!weights.length||/^(why|when|how|who|which|can|should) /i.test(text))return;
 let best=null,highest=.75;
 for(const r of results.slice(0,6)){
 if(!r.snippet||r.snippet==='Open HTTPS address')continue;
 for(const s of r.snippet.split(/(?<=[.!?])\s+/)){
 if(s.length<16||s.endsWith('…'))continue;
 const t=norm(s),coverage=words.filter(w=>(' '+t+' ').includes(' '+w+' ')).length/words.length;
 if(coverage<.95||s.endsWith('...'))continue;
 const x=[1,coverage,+/\b(is|are|defines|provides|stores|describes|indicate|enables|collects|organizes|connects|finds)\b/.test(t),Math.min(1,s.length/65),+s.endsWith('.'),+/sign in|navigation|see also|cookies|subscribe/.test(t)];
 const score=1/(1+Math.exp(-x.reduce((n,v,i)=>n+v*weights[i],0)))+(.04*Number(t.startsWith(words.join(' '))));
 if(score>highest){highest=score;best={text:s,sources:[r]}}
 }}
 return best
}
function answer(a,generated=false){
 if(!a)return;
 const panel=$('answer');panel.replaceChildren();panel.hidden=false;
 node(panel,'strong',generated?'Local AI summary · check sources':'Source excerpt');
 node(panel,'p',a.text);
 a.sources.forEach((r,i)=>link(panel,'['+(i+1)+'] '+new URL(r.url).hostname+'  ',r.url))
}
function draw(r,saved){
 if(!address(r.url))return;
 const card=node($('list'),'article',''),line=node(card,'div','');
 link(line,r.title,r.url);
 const has=()=>book.some(y=>y.url===r.url),b=node(line,'button',has()?'★':'☆');
 b.setAttribute('aria-label','Toggle bookmark for '+r.title);
 b.onclick=()=>{book=has()?book.filter(y=>y.url!==r.url):[{title:r.title,url:r.url},...book];store('flashBookmarks',JSON.stringify(book));b.textContent=has()?'★':'☆';if(saved)render(true)};
 node(card,'small',r.url);
 if(r.snippet)node(card,'p',r.snippet)
}
async function render(saved=false){
 if(!ready)return;
 const id=++version;hideSuggest();
 const params=new URLSearchParams(api?location.search:(location.hash.slice(1)||location.search));
 const text=(params.get('q')||'').trim().slice(0,200);
 page=Math.min(api?100:10000,Math.max(1,parseInt(params.get('page'),10)||1));
 q.value=saved?'':text;
 const home=!text&&!saved;
 $('intro').hidden=!home;$('shortcuts').hidden=!home;
 $('saved').classList.toggle('active',saved);$('all').classList.toggle('active',!saved);
 $('answer').hidden=true;$('list').replaceChildren();$('pages').replaceChildren();
 const info=$('info');
 if(home){info.textContent=api?about:rows.length.toLocaleString('en-US')+' indexed links · '+(offline?'Offline testing only':'Websites, documentation & places');return}
 if(saved){info.textContent=book.length+' saved links';book.forEach(r=>draw(r,true));return}
 info.textContent='Searching…';
 try{
 const data=api?await (await fetch('/search?'+new URLSearchParams({q:text,page}),{headers:{Accept:'application/json'}})).json():local(text,page);
 if(id!==version)return;
 info.textContent=data.total?(data.total+(api&&data.total===1000?'+':'')+' results · Page '+page+(data.relaxed?' · Partial matches':'')):'No matches in this index. Try fewer words.';
 data.results.forEach(r=>draw(r,false));
 if(page===1&&!data.relaxed){
 answer(extract(text,data.results));
 if(api&&text.length>1&&data.total)fetch('/answer?q='+encodeURIComponent(text)).then(r=>r.json()).then(a=>{if(id===version&&a.available)answer(a,true)}).catch(()=>{})
 }
 if(page>1)node($('pages'),'button','← Previous').onclick=()=>go(text,page-1);
 if(page*10<data.total)node($('pages'),'button','Next →').onclick=()=>go(text,page+1);
 window.scrollTo(0,0);
 }catch{info.textContent='Search unavailable. Check the server and retry.'}
}
for(const t of ['Python','JavaScript','SQLite','HTML','CSS','GitHub'])node($('shortcuts'),'button',t).onclick=()=>go(t);
window.addEventListener(api?'popstate':'hashchange',()=>render());
async function init(){
 try{
 const data=offline?window.FLASH_DATA:await Promise.all([fetch(root+'model.json').then(r=>r.json()),api?[]:fetch(root+'snapshot.json').then(r=>r.json())]);
 weights=data[0];rows=data[1].map(([title,url,tags,kind,snippet='',authority=0,time=0])=>({title,url,kind,snippet,authority,time,key:norm(title),full:norm([title,url,tags,snippet].join(' '))}));
 ready=true;render()
 }catch{$('info').textContent='Index could not load. Reconnect and reload.'}
}
if(mode==='static'&&'serviceWorker' in navigator)navigator.serviceWorker.register('/flash-sw.js',{scope:'/flash.html'}).catch(()=>{});
init();

function refreshClock(){
 const now=new Date();
 document.getElementById('clock').textContent=now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false});
 const dateLabel=document.getElementById('date');
 if(dateLabel)dateLabel.textContent=now.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'});
}
refreshClock();
setInterval(refreshClock,10000);

for(const [i,b] of Array.from(document.querySelectorAll('#shortcuts button')).entries()){
 b.dataset.icon=['Py','JS','DB','</>','#','GH'][i];
}
document.addEventListener('keydown',event=>{
 if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&document.activeElement.tagName!=='INPUT'&&!document.querySelector('dialog[open]')){
 event.preventDefault();document.getElementById('q').focus();
 }
});

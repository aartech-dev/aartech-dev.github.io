// Collect the English strings of a page, as i18n.js will look them up.
// node extract.mjs <url> <out.json> [hash,hash,...] [setup.js]
// Visits the page at each #hash (after running setup.js, if given, in the page), walks the DOM with
// the same rules as i18n.js, and writes a sorted list of keys. Merges with an existing out.json.
import {spawn} from 'child_process';import fs from 'fs';
const [url,out,hashes='',setup]=process.argv.slice(2);
const port=9390+Math.floor(Math.random()*50);
const c=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/claude-501/s/574024415688/scratchpad/chromeprof-x'+port,'--no-first-run','--use-angle=swiftshader','--enable-unsafe-swiftshader','about:blank'],{stdio:'ignore'});
const z=ms=>new Promise(r=>setTimeout(r,ms));
let t;for(let i=0;i<40&&!t;i++){await z(300);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type=='page')}catch{}}
const w=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>w.onopen=r);
let id=0,p={},errs=[];w.onmessage=m=>{m=JSON.parse(m.data);if(m.id)p[m.id](m);if(m.method=='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description)};
const send=(method,params={})=>new Promise(r=>{p[++id]=r;w.send(JSON.stringify({id,method,params}))});
const ev=async e=>{const r=(await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result;return r.exceptionDetails?{err:JSON.stringify(r.exceptionDetails).slice(0,400)}:r.result.value};
await send('Runtime.enable');await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("aart-lang","en")}catch(e){}'});
const COLLECT=`(()=>{const norm=s=>s.replace(/\\s+/g," ").trim();
const BLOCK=new Set("P,LI,TD,TH,DT,DD,H1,H2,H3,H4,H5,H6,FIGCAPTION,CAPTION,LABEL,BUTTON,A,OPTION,SUMMARY,LEGEND,SPAN,DIV,EM,STRONG,B,SMALL,TEXT,TSPAN,TITLE".split(","));
const LAYOUT=new Set("DIV,P,UL,OL,LI,TABLE,TR,TD,SECTION,ARTICLE,H1,H2,H3,H4,H5,H6,SELECT,INPUT,TEXTAREA,BUTTON,SVG,CANVAS,IMG,FORM,FIELDSET,DL,DT,DD,DETAILS,SUMMARY,HEADER,FOOTER,NAV,MAIN,ASIDE,FIGURE,BR,HR,LABEL,IFRAME,VIDEO,PRE,BLOCKQUOTE".split(","));
const out=new Set();const skip=el=>el.closest&&el.closest('[translate="no"],.notranslate,script,style,code,pre,textarea,noscript,[contenteditable="true"]');
const has=s=>/[A-Za-z]{2}/.test(s);
function walk(n){if(n.nodeType===3){const k=norm(n.nodeValue);if(k&&has(k))out.add(k);return}
if(n.nodeType!==1||skip(n))return;
for(const a of["placeholder","title","aria-label","alt"]){const v=n.getAttribute(a);if(v&&has(v))out.add(norm(v))}
if(n.tagName==="INPUT"&&/^(button|submit|reset)$/.test(n.type)&&n.value)out.add(norm(n.value));
if(BLOCK.has(n.tagName.toUpperCase())&&n.children.length&&[...n.childNodes].some(c=>c.nodeType===3&&/[A-Za-z]/.test(c.nodeValue))&&has(n.textContent)&&![...n.querySelectorAll("*")].some(d=>LAYOUT.has(d.tagName.toUpperCase()))&&!n.querySelector('[translate="no"],.notranslate')){out.add(norm(n.innerHTML));return}
for(const c of n.childNodes)walk(c)}
walk(document.body);if(document.title)out.add(norm(document.title));return[...out]})()`;
const all=new Set(fs.existsSync(out)?JSON.parse(fs.readFileSync(out,'utf8')):[]);
const setupSrc=setup?fs.readFileSync(setup,'utf8'):null;
for(const h of (hashes?hashes.split(','):[''])){
  await send('Page.navigate',{url:url+(h?'#'+h:'')});await z(3500);
  if(h)await ev(`location.hash=${JSON.stringify('#'+h)};dispatchEvent(new HashChangeEvent('hashchange'))`);await z(1200);
  if(setupSrc){const r=await ev(setupSrc);if(r&&r.err)console.error('setup',h,r.err);await z(1500)}
  const ks=await ev(COLLECT);if(ks.err){console.error(ks.err);continue}
  ks.forEach(k=>all.add(k));console.error((h||'(start)')+': '+ks.length);
}
fs.writeFileSync(out,JSON.stringify([...all].sort(),null,1));
console.error('total',all.size,'errors',errs.slice(0,5));c.kill();process.exit(0);

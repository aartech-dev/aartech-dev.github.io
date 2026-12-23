// List the English text written in a site's scripts and HTML, as i18n.js keys.
// node scan.mjs <out.json> <file>...
// Takes quoted and template strings that read like words for people (two or more words, or one
// capitalised word), turns ${...} into {0}, {1}..., and drops code-looking strings. Review the result.
import fs from 'fs';
const [out,...files]=process.argv.slice(2);
const keys=new Set();
const norm=s=>s.replace(/\s+/g,' ').trim();
const codey=s=>/^(https?:|mailto:|\/|\.\/|#|\.|data:|application\/|text\/|image\/)/.test(s)||/[;{}=]|=>|\(\)|\bvar\(|^[\w-]+:[\w-]+$|\.(js|json|css|svg|png|html|dxf|zip)\b/.test(s.replace(/\$\{[^}]*\}/g,''))||/^[a-z0-9_-]+$/.test(s)||/^[A-Z0-9_]+$/.test(s)||/^[\w.-]+\.[\w.-]+$/.test(s);
const human=s=>{const t=s.replace(/\{\d\}/g,'').trim();if(!/[A-Za-z]{2}/.test(t))return false;
  const words=t.split(/\s+/).filter(w=>/[A-Za-z]{2}/.test(w));return words.length>=2||/^[A-Z][a-z]+[a-z.!?:…]*$/.test(t)};
for(const f of files){
  let src=fs.readFileSync(f,'utf8');
  if(f.endsWith('.html')){src=src.replace(/<script[\s\S]*?<\/script>/g,'')}
  else{src=src.replace(/^\s*\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'')}
  if(f.endsWith('.html'))continue; // HTML text is collected from the running page instead
  const re=/(["'`])((?:\\.|(?!\1)[^\\\n]|\n(?=[^]*?\1))*?)\1/g;let m;
  while((m=re.exec(src))){let s=m[2];if(m[1]!=='`'&&s.includes('\n'))continue;
    let i=0;s=s.replace(/\$\{[^}]*\}/g,()=>'{'+(i++)+'}');
    s=s.replace(/\\n/g,' ').replace(/\\(["'`\\])/g,'$1');
    if(/<\/?[a-z][^>]*>/i.test(s))continue; // HTML templates: their text is collected when shown
    const k=norm(s);if(!k||codey(k)||!human(k))continue;keys.add(k)}
}
fs.writeFileSync(out,JSON.stringify([...keys].sort(),null,1));console.error(files.length,'files,',keys.size,'strings');

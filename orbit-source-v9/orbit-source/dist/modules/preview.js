function safeScript(value) { return value.replace(/<\/script/gi, '<\\/script'); }
function safeStyle(value) { return value.replace(/<\/style/gi, '<\\/style'); }
function localFile(files,path) {
  const normalized = path.replace(/^\.\//, '').split(/[?#]/)[0];
  return Object.hasOwn(files, normalized) ? files[normalized] : null;
}
export function buildPreview(html, files) {
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i); const rel = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
    if (!href || !rel || !rel[1].toLowerCase().split(/\s+/).includes('stylesheet')) return tag;
    const content = localFile(files,href[1]); return content === null ? tag : `<style>${safeStyle(content)}</style>`;
  });
  html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script\s*>/gi, (tag, before, src) => {
    const content = localFile(files,src); return content === null ? tag : `<script>${safeScript(content)}<\/script>`;
  });
  const navigation = JSON.stringify(Object.keys(files).filter(n=>/\.html$/i.test(n))).replace(/</g,"\\u003c");
  const bridge = `<script>addEventListener("click",e=>{const name=e.target.closest?.("button[data-orbit-page]")?.dataset.orbitPage;if(name&&${navigation}.includes(name)){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({orbitPage:name},"*");}},true);addEventListener("click",e=>{const a=e.target.closest?.("a[href]");if(!a)return;const path=a.getAttribute("href").replace(/^\\.\\//,"");if(${navigation}.includes(path)){e.preventDefault();parent.postMessage({orbitPage:path},"*");}});(()=>{const send=(type,args)=>{try{parent.postMessage({orbitConsole:true,type,args:Array.from(args).map(x=>{if(typeof x==='string')return x;try{return JSON.stringify(x)??String(x)}catch(e){return String(x)}})},'*')}catch(e){}};['log','info','warn','error'].forEach(type=>{const original=console[type];console[type]=function(...args){send(type,args);original.apply(console,args)}});addEventListener('error',e=>send('error',[e.message+' (줄 '+e.lineno+')']));addEventListener('unhandledrejection',e=>send('error',[String(e.reason)]));})();<\/script>`;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + bridge) : bridge + html;
  return html;
}

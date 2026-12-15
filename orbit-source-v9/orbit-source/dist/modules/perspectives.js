import {setupEnvironment} from './environment.js';
export function setupWorkbench({files,active,render,open}) {
  const $=id=>document.getElementById(id), selector=$('perspective'),pages=$('page');

  let current='',lastActive,design=false,ready=false,modeInitialized=false;
  let trail=[];
  const back=$('previewBack');
  function remember(name){
    if(ready && name && Object.hasOwn(files(),name))trail.push(name);
    updateBack();
  }
  function updateBack(){
    trail=trail.filter(name=>Object.hasOwn(files(),name));
    while(trail.length && trail.at(-1)===current)trail.pop();
    back.disabled=!trail.length;
    back.title=trail.length?trail.at(-1)+'로 돌아가기':'이전 페이지가 없습니다.';
  }
  function visit(name){
    if(name===current)return;
    const before=current;current=name;remember(before);pages.value=name;
  }
  back.onclick=()=>{
    if(!trail.length)return;
    current=trail.pop();pages.value=current;updateBack();render();
  };
  function mode(on){
    if(modeInitialized && design===on)return;
    modeInitialized=true;
    design=on;$('designBar').hidden=!on;$('canvas').hidden=!on;$('preview').hidden=on;
    $('editMode').setAttribute('aria-pressed',String(on));$('editMode').textContent=on?'실행 미리보기':'시각 편집';
    if(ready)render();
  }
  function layout(value){environment.layout(value);}
  function syncPages(){
    const names=Object.keys(files()).filter(n=>/\.html$/i.test(n)),before=current;
    if(active()!==lastActive&&names.includes(active()))current=active();
    lastActive=active();
    if(!names.includes(current))current=names.includes('index.html')?'index.html':names[0]||'';
    pages.replaceChildren(...names.map(n=>new Option(n,n)));
    $('pagesList').replaceChildren(...names.map(n=>new Option(n,n)));pages.value=current;
    if(before!==current){remember(before);if(ready)render();}else updateBack();
  }
  pages.onchange=()=>{visit(pages.value);open(current);render();};
  selector.onchange=()=>layout(selector.value);
  $('editMode').onclick=()=>mode(!design);
  window.addEventListener('message',e=>{
    if(e.source!==$('preview').contentWindow||design||typeof e.data?.orbitPage!=='string')return;
    const name=e.data.orbitPage;if(!/\.html$/i.test(name)||!Object.hasOwn(files(),name))return;
    visit(name);render();
  });
  const environment=setupEnvironment({onMode:mode});
  return {page:()=>current,editing:()=>design,syncPages,layout,fastView:environment.fastView,manager:environment.manager,start(){ready=true;environment.start();}};
}

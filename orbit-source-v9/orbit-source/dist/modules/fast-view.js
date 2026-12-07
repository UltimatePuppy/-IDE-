// Temporary overlays do not change the saved docking tree or reparent live views.
export function setupFastView({workspace,manager,labels,safe}) {
 const icons={sidebar:'▤',editorPane:'⌘',consolePanel:'›_',previewPanel:'▣'};
 const rail=document.createElement('nav');rail.className='fast-view-rail';rail.setAttribute('aria-label','최소화된 뷰');workspace.parentElement.insertBefore(rail,workspace);
 let opened=null,environment=manager.state.active;
 function close({focus=false}={}){const previous=opened;opened=null;paint();if(focus&&previous)rail.querySelector(`[data-view-id="${previous}"]`)?.focus();}
 function paint(){
  const l=manager.current();
  if(environment!==manager.state.active||opened&&!l.hidden.includes(opened)){opened=null;environment=manager.state.active;}
  for(const id of Object.keys(labels)){const p=document.getElementById(id);p.classList.remove('fast-overlay');if(l.hidden.includes(id))p.classList.add('view-hidden');p.querySelector('.fast-pin').hidden=opened!==id;}
  rail.replaceChildren();rail.hidden=!l.hidden.length;
  for(const id of l.hidden){const b=document.createElement('button');b.type='button';b.dataset.viewId=id;b.textContent=icons[id];b.title=labels[id]+' 빠르게 열기';b.setAttribute('aria-label',b.title);b.setAttribute('aria-controls',id);b.setAttribute('aria-expanded',String(opened===id));b.onclick=()=>toggle(id);rail.append(b);}
  document.getElementById('fastFiles')?.setAttribute('aria-expanded',String(opened==='sidebar'));
  if(!opened)return;
  const p=document.getElementById(opened),w=workspace.clientWidth,h=workspace.clientHeight;
  p.classList.remove('view-hidden');p.classList.add('fast-overlay');
  const bottom=opened==='consolePanel';const width=bottom?w:Math.min(w,opened==='sidebar'?330:700),height=bottom?Math.min(h,320):h;
  Object.assign(p.style,{left:'0px',top:(bottom?h-height:0)+'px'});p.style.setProperty('width',width+'px','important');p.style.setProperty('height',height+'px','important');
 }
 function toggle(id){if(opened===id){close();return;}safe(()=>{if(!manager.current().hidden.includes(id))manager.toggle(id);opened=id;paint();document.getElementById(id).querySelector('.fast-pin').focus({preventScroll:true});});}
 for(const id of Object.keys(labels)){const p=document.getElementById(id),pin=document.createElement('button');pin.className='view-control fast-pin';pin.textContent='고정';pin.title=labels[id]+' 원래 위치에 고정';pin.setAttribute('aria-label',pin.title);pin.hidden=true;pin.onclick=()=>safe(()=>{opened=null;manager.toggle(id);});p.querySelector('.view-actions').prepend(pin);}
 document.addEventListener('pointerdown',e=>{if(opened&&!document.getElementById(opened).contains(e.target)&&!rail.contains(e.target)&&!e.target.closest('#fastFiles'))close();},true);
 document.addEventListener('focusin',e=>{if(opened&&!document.getElementById(opened).contains(e.target)&&!rail.contains(e.target)&&!e.target.closest('#fastFiles'))close();});
 // An iframe click does not bubble to the parent document.
 window.addEventListener('blur',()=>{setTimeout(()=>{if(opened&&document.activeElement?.tagName==='IFRAME'&&!document.getElementById(opened).contains(document.activeElement))close();},0);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();e.stopImmediatePropagation();close({focus:true});}},true);
 return {paint,toggle,close,isOpen:id=>opened===id};
}

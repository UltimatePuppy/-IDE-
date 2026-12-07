// Panels stay mounted: changing layout never detaches the editor or its iframes.
export function setupDocking({workspace,manager,labels,safe,afterRender=()=>{}}){
 const overlay=document.createElement('div');overlay.className='dock-controls';workspace.append(overlay);
 let dragging=null;
 workspace.addEventListener('dragstart',e=>{const panel=e.target.closest('.view-toolbar')?.parentElement;if(panel){dragging=panel.id;workspace.classList.add('is-docking');}});
 workspace.addEventListener('dragend',()=>{dragging=null;workspace.classList.remove('is-docking');});
 let draft=null;
 function render(){const l=draft||manager.current();overlay.replaceChildren();workspace.classList.add('nested-workspace');
 const width=workspace.clientWidth,height=workspace.clientHeight;
 const visible=n=>n.type==='tabs'?n.views.some(v=>!l.hidden.includes(v)):n.children.some(visible);
 for(const id of Object.keys(labels)){const p=document.getElementById(id);p.classList.add('view-hidden');p.style.gridArea='auto';}
 function place(id,x,y,w,h){const p=document.getElementById(id);p.classList.remove('view-hidden');Object.assign(p.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});p.style.setProperty('width',w+'px','important');p.style.setProperty('height',h+'px','important');}
 function walk(n,x,y,w,h,path=[]){if(!visible(n))return;if(n.type==='tabs'){
 const views=n.views.filter(v=>!l.hidden.includes(v)),active=views.includes(n.active)?n.active:views[0];const tabHeight=views.length>1?32:0;place(active,x,y+tabHeight,w,h-tabHeight);
 if(tabHeight){const bar=document.createElement('div');bar.className='dock-tabs';Object.assign(bar.style,{left:x+'px',top:y+'px',width:w+'px'});bar.setAttribute('role','tablist');bar.setAttribute('aria-label','뷰 탭');for(const id of views){const b=document.createElement('button');b.textContent=labels[id];b.setAttribute('role','tab');b.setAttribute('aria-selected',String(id===active));b.onclick=()=>safe(()=>manager.selectTab(id));bar.append(b);}overlay.append(bar);}
 const zones=document.createElement('div');zones.className='dock-zones';Object.assign(zones.style,{left:x+'px',top:(y+tabHeight+40)+'px',width:w+'px',height:Math.max(40,h-tabHeight-40)+'px'});
 for(const [pos,title] of [['left','왼쪽'],['right','오른쪽'],['top','위'],['bottom','아래'],['center','탭으로 합치기']]){const z=document.createElement('div');z.className='dock-zone dock-'+pos;z.textContent=title;z.ondragover=e=>{if(dragging){e.preventDefault();e.dataTransfer.dropEffect='move';}};z.ondrop=e=>{e.preventDefault();e.stopPropagation();const source=dragging;dragging=null;workspace.classList.remove('is-docking');if(source)safe(()=>manager.dock(source,active,pos));};zones.append(z);}overlay.append(zones);return;}
 const a=visible(n.children[0]),b=visible(n.children[1]);if(!a||!b){walk(n.children[a?0:1],x,y,w,h,[...path,a?0:1]);return;}
 const horizontal=n.axis==='x',total=(horizontal?w:h)-8,first=total*n.ratio/100;
 walk(n.children[0],x,y,horizontal?first:w,horizontal?h:first,[...path,0]);walk(n.children[1],horizontal?x+first+8:x,horizontal?y:y+first+8,horizontal?total-first:w,horizontal?h:total-first,[...path,1]);
 const handle=document.createElement('div');handle.className='dock-divider '+(horizontal?'vertical':'horizontal');handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-label','분할 크기 조절');handle.setAttribute('aria-orientation',horizontal?'vertical':'horizontal');handle.setAttribute('aria-valuemin','20');handle.setAttribute('aria-valuemax','80');handle.setAttribute('aria-valuenow',String(Math.round(n.ratio)));Object.assign(handle.style,{left:(horizontal?x+first:x)+'px',top:(horizontal?y:y+first)+'px',width:(horizontal?8:w)+'px',height:(horizontal?h:8)+'px'});
 handle.onkeydown=e=>{const delta=['ArrowRight','ArrowDown'].includes(e.key)?5:['ArrowLeft','ArrowUp'].includes(e.key)?-5:0;if(delta){e.preventDefault();safe(()=>manager.resize(path,Math.max(20,Math.min(80,n.ratio+delta))));const replacement=[...overlay.querySelectorAll('.dock-divider')].find(el=>el.dataset.path===path.join('.'));replacement?.focus();}};handle.dataset.path=path.join('.');
 handle.onpointerdown=e=>{e.preventDefault();const start=horizontal?e.clientX:e.clientY;let ratio=n.ratio;const capture=document.createElement('div');capture.className='resize-capture';capture.style.cursor=horizontal?'col-resize':'row-resize';document.body.append(capture);capture.setPointerCapture(e.pointerId);const finish=commit=>{capture.remove();draft=null;if(commit)safe(()=>manager.resize(path,ratio));else render();document.removeEventListener('keydown',cancel);};const cancel=event=>{if(event.key==='Escape'){event.preventDefault();finish(false);}};document.addEventListener('keydown',cancel);capture.onpointermove=event=>{ratio=Math.max(20,Math.min(80,n.ratio+((horizontal?event.clientX:event.clientY)-start)/total*100));draft=manager.current();let branch=draft.tree;for(const i of path)branch=branch.children[i];branch.ratio=ratio;render();};capture.onpointerup=()=>finish(true);capture.onpointercancel=()=>finish(false);};overlay.append(handle);
 }
 if(l.maximized)place(l.maximized,0,0,width,height);else walk(l.tree,0,0,width,height);afterRender();
 }
 new ResizeObserver(render).observe(workspace);
 return render;
}

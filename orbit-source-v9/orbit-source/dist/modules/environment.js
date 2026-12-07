import {setupFastView} from './fast-view.js';
import {setupDocking} from './docking.js';
import {PerspectiveManager,presets,viewIds} from '../core/perspective.js';
const labels={sidebar:'솔루션 탐색기',editorPane:'코드 편집기',consolePanel:'콘솔 · 로그 · 스레드',previewPanel:'미리보기'};
export function setupEnvironment({onMode}){
 const $=id=>document.getElementById(id);let storage;try{storage=localStorage;}catch{}
 const manager=new PerspectiveManager(storage),workspace=$('workspace');
 $('perspective').replaceChildren(...Object.entries(presets).map(([id,p])=>new Option(p.name,id)));
 const toolbar=document.createElement('div');toolbar.className='environment-toolbar';toolbar.innerHTML='<div><span class="environment-label">WORKBENCH</span><strong id="environmentName"></strong></div><div class="environment-actions"><button id="environmentSettings" class="studio-button">화면 환경 설정</button><button id="restoreLayout" class="studio-button">기본 배치</button></div>';
 document.querySelector('.body-shell').before(toolbar);
 const trim=document.createElement('nav');trim.className='trim-bar';trim.hidden=true;trim.setAttribute('aria-label','숨긴 뷰 복원');document.querySelector('.statusbar').before(trim);
 let focused='editorPane';
 for(const id of viewIds){const panel=$(id);workspace.append(panel);const header=document.createElement('div');header.className='view-toolbar';header.draggable=true;header.innerHTML='<span class="view-grip" aria-hidden="true">⠿</span><strong>'+labels[id]+'</strong><span class="view-actions"></span>';
  for(const [label,action] of [['최대화 · 복원',()=>manager.maximize(id)],['최소화',()=>{if(fastView.isOpen(id))fastView.close();else manager.toggle(id);}]]){const b=document.createElement('button');b.className='view-control';b.textContent=label==='최소화'?'−':'□';b.title=labels[id]+' '+label;b.setAttribute('aria-label',b.title);b.onclick=()=>safe(action);header.lastChild.append(b);}
  header.ondblclick=e=>{if(!e.target.closest('button'))safe(()=>manager.maximize(id));};header.ondragstart=e=>e.dataTransfer.setData('text/orbit-panel',id);header.ondragover=e=>{if(e.dataTransfer.types.includes('text/orbit-panel'))e.preventDefault();};header.ondrop=e=>{e.preventDefault();safe(()=>manager.dock(e.dataTransfer.getData('text/orbit-panel'),id,'center'));};panel.prepend(header);panel.addEventListener('focusin',()=>focused=id);panel.addEventListener('pointerdown',()=>focused=id);
 }
 function safe(fn){try{fn();}catch(e){draw();$('environmentMessage').textContent=e.message;if(!$('environmentDialog').open)$('environmentDialog').showModal();}}
 function draw(){const l=manager.current(),active=manager.state.active;document.body.dataset.layout=active;document.body.classList.add('managed-workbench');$('perspective').value=active;$('environmentName').textContent=presets[active].name;workspace.dataset.maximized=l.maximized||'';workspace.style.setProperty('--editor-ratio',l.ratio+'fr');workspace.style.setProperty('--preview-ratio',(100-l.ratio)+'fr');trim.replaceChildren();
  l.order.forEach((id,i)=>{const p=$(id);p.classList.toggle('view-hidden',l.hidden.includes(id)||!!l.maximized&&l.maximized!==id);p.style.order=i;p.style.gridArea=['explorer','editor','console','preview'][i];p.classList.remove('collapsed');});
  renderDocking();
  $('viewPosition').replaceChildren(...l.order.map(id=>{const row=document.createElement('div');row.className='position-row';const title=document.createElement('span');title.textContent=labels[id];const target=document.createElement('select');target.setAttribute('aria-label',labels[id]+' 도킹 대상');for(const other of viewIds.filter(v=>v!==id))target.add(new Option(labels[other],other));const position=document.createElement('select');position.setAttribute('aria-label',labels[id]+' 도킹 위치');for(const [value,text] of [['left','왼쪽'],['right','오른쪽'],['top','위'],['bottom','아래'],['center','탭으로 합치기']])position.add(new Option(text,value));const button=document.createElement('button');button.textContent='배치';button.onclick=()=>safe(()=>manager.dock(id,target.value,position.value));row.append(title,target,position,button);return row;}));
  $('viewVisibility').replaceChildren(...viewIds.map(id=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=!l.hidden.includes(id);input.onchange=()=>safe(()=>manager.toggle(id));label.append(input,labels[id]);return label;}));
  $('layoutRatio').value=l.ratio;$('ratioValue').textContent=l.ratio+'%';$('environmentMessage').textContent=manager.warning;
 }
 const fastView=setupFastView({workspace,manager,labels,safe});
 const renderDocking=setupDocking({workspace,manager,labels,safe,afterRender:()=>fastView.paint()});
 $('fastFiles').onclick=()=>fastView.toggle('sidebar');
 manager.subscribe(draw);$('perspective').onchange=()=>{manager.activate($('perspective').value);onMode(manager.state.active==='design');};
 $('environmentSettings').onclick=()=>$('environmentDialog').showModal();$('closeEnvironment').onclick=()=>$('environmentDialog').close();$('restoreLayout').onclick=()=>manager.reset();$('layoutRatio').closest('label')?.setAttribute('hidden','');$('layoutRatio').hidden=true;$('ratioValue').hidden=true;
 $('exportEnvironment').onclick=()=>{const url=URL.createObjectURL(new Blob([manager.export()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='orbit-screen-environments.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('importEnvironment').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('100KB 이하 JSON 파일을 선택하세요.');manager.import(await file.text());onMode(manager.state.active==='design');}catch(error){$('environmentMessage').textContent='가져오기 실패: '+error.message;}finally{e.target.value='';}};
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='m'&&!document.querySelector('dialog[open]')){e.preventDefault();safe(()=>manager.maximize(focused));}if(e.key==='Escape'&&manager.current().maximized&&!document.querySelector('dialog[open]'))manager.update({maximized:null});});
 draw();return {manager,start(){draw();onMode(manager.state.active==='design');},layout(id){manager.activate(id);onMode(id==='design');}};
}

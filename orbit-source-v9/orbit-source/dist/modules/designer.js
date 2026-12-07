import {startStroke} from './drawing.js';
import {setupPalette} from './palette.js';
import {setupObjectActions} from './object-actions.js';
import {inspectSource, attributes, escaped} from './source.js';

export function createDesigner({files,page,write,notify}) {
  const el = id=>document.getElementById(id), frame = el('canvas'), inspector = el('inspector');
  let snapshot, file, nodes=[], selected=null, gesture, handle, asset='', colorChanged=false;
  const history=new Map(), future=new Map();
  let toolMode='select',pendingImage=null;
  const correction=el('drawCorrection');
  try{correction.checked=localStorage.getItem('orbit-draw-correction')!=='off';}catch{}
  correction.onchange=()=>{try{localStorage.setItem('orbit-draw-correction',correction.checked?'on':'off');}catch{}};
  const markTool=setupPalette(frame,activate,drop);
  function setTool(kind){toolMode=kind;markTool(kind);}
  el('selectTool').onclick=()=>setTool('select');
  function activate(kind){
    setTool(kind);
    if(kind==='image')pickImage(null);
    if(kind==='hint'||kind==='navigate')notify('기능을 적용할 객체를 선택하세요.');
  }
  function applyAction(kind,target){
    choose(target);if(!selected)return notify('기능을 적용할 객체를 선택하세요.');
    setTool('select');actions.configure(kind==='navigate'?'link':'hint');
  }
  function drop(kind,x,y){
    if(!file)return notify('HTML 파일을 먼저 여세요.');
    const doc=getDoc(),win=doc.defaultView;
    if(kind==='hint'||kind==='navigate')return applyAction(kind,doc.elementFromPoint(x,y));
    if(kind==='pen'){activate(kind);return notify('캔버스를 드래그해 그림을 그리세요.');}
    x=Math.round(x+win.scrollX);y=Math.round(y+win.scrollY);
    if(kind==='image'){setTool(kind);pickImage({file,x,y});return;}
    insert(kind,x,y,100,kind==='ellipse'?72:48);
  }
  function pickImage(point){
    pendingImage=point;asset='';el('imageFile').value='';el('imageFile').click();
  }
  const getDoc=()=>frame.contentDocument;
  function commit(next, created) {
    if (files()[file] !== snapshot) {render(); notify('파일이 변경되어 캔버스를 새로 열었습니다.');return;}
    if (next===snapshot && !created) return;
    const past=history.get(file)||[];
    past.push([snapshot,next]); if(past.length>30) past.shift();
    history.set(file,past);future.delete(file);
    write(file,next,created);render();
  }
  function replay(from,to,back) {
    const pair=from.get(file)?.at(-1);
    if (!pair || files()[file]!==pair[back?1:0]) return notify('적용할 디자인 변경이 없습니다.');
    from.get(file).pop();const list=to.get(file)||[];list.push(pair);to.set(file,list);
    write(file,pair[back?0:1]);render();
  }
  el('undoDesign').onclick=()=>replay(history,future,true);
  el('redoDesign').onclick=()=>replay(future,history,false);
  function render() {
    actions.close();
    file=page();snapshot=files()[file];selected=null;gesture=null;
    if(inspector.open) inspector.close('cancel');
    const result=inspectSource(snapshot||''); nodes=result.nodes;
    const doc=new DOMParser().parseFromString(result.marked,'text/html');
    doc.querySelectorAll('script,iframe,frame,object,embed,base,meta[http-equiv],noscript').forEach(e=>e.remove());
    doc.querySelectorAll('link').forEach(link=>{
      const css=files()[(link.getAttribute('href')||'').replace(/^\.\//,'')];
      if(link.rel==='stylesheet' && typeof css==='string'){const style=doc.createElement('style');style.textContent=css;link.replaceWith(style);}else link.remove();
    });
    const meta=doc.createElement('meta');meta.httpEquiv='Content-Security-Policy';meta.content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; form-action 'none'; base-uri 'none'";doc.head.prepend(meta);
    const style=doc.createElement('style');style.textContent='html,body{min-height:100%;touch-action:none} [data-orbit-selected]{outline:2px solid #617dff!important;outline-offset:2px} *{user-select:none!important}';doc.head.append(style);
    frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;
  }
  function choose(target) {
    getDoc().querySelector('[data-orbit-selected]')?.removeAttribute('data-orbit-selected');
    selected=target?.closest('[data-orbit-source]')||null;
    if(selected && ['BODY','HTML','HEAD'].includes(selected.tagName)) selected=null;
    selected?.setAttribute('data-orbit-selected','');
    handle?.remove();handle=null;
    if(selected){
      const doc=getDoc();handle=doc.createElement('button');handle.type='button';
      handle.title='끌어서 크기 조절';handle.setAttribute('aria-label',handle.title);
      handle.style.cssText='position:absolute;z-index:2147483647;width:14px;height:14px;padding:0;margin:0;background:#657fff;border:2px solid white;border-radius:3px;cursor:nwse-resize;transform:translate(-50%,-50%)';
      doc.documentElement.append(handle);alignHandle();
    }
  }
  function alignHandle(){
    if(!handle||!selected)return;
    const box=selected.getBoundingClientRect(),win=getDoc().defaultView;
    handle.style.left=box.right+win.scrollX+'px';handle.style.top=box.bottom+win.scrollY+'px';
  }
  function removeSelected(){
    if(!selected)return notify('삭제할 객체를 선택하세요.');
    const n=reference(selected);
    if(!n.complete&&n.end===n.openEnd)return notify('닫는 태그를 먼저 작성하세요.');
    commit(snapshot.slice(0,n.start)+snapshot.slice(n.end));
  }
  el('deleteObject').onclick=removeSelected;
  const reference=target=>nodes[Number(target?.dataset.orbitSource)];
  function editOpen(target,changes) {
    const n=reference(target);
    return snapshot.slice(0,n.start)+attributes(snapshot.slice(n.start,n.openEnd),changes)+snapshot.slice(n.openEnd);
  }
  function properties() {
    if(!selected) return notify('캔버스에서 객체를 먼저 선택하세요.');
    const {width,height}=selected.getBoundingClientRect();
    el('objectTag').textContent='<'+selected.localName+'>';
    el('objText').disabled=selected.children.length>0 || reference(selected).close===reference(selected).openEnd && reference(selected).end===reference(selected).openEnd;
    el('objText').value=el('objText').disabled?'':selected.textContent;
    el('objSrc').disabled=selected.localName!=='img';el('objSrc').value=selected.getAttribute('src')||'';
    el('objHref').value=selected.closest('a')?.getAttribute('href')||'';
    el('objW').value=Math.round(width);el('objH').value=Math.round(height);
    const rgb=getDoc().defaultView.getComputedStyle(selected).backgroundColor.match(/\d+/g);
    el('objColor').value=rgb?'#'+rgb.slice(0,3).map(x=>Number(x).toString(16).padStart(2,'0')).join(''):'#ffffff';
    colorChanged=false;inspector.showModal();
  }
  el('objColor').oninput=()=>{colorChanged=true;};
  el('inspect').onclick=properties;
  inspector.querySelector('form').onsubmit=event=>{
    if(event.submitter?.value!=='apply'||!selected)return;
    event.preventDefault();
    const target=selected,n=reference(target),href=el('objHref').value.trim(),anchor=target.closest('a');
    if(href && !/^(https?:\/\/|#|\.?\/?[\w가-힣.-]+(?:[?#].*)?$)/i.test(href))return notify('프로젝트 페이지 또는 HTTP(S) 주소를 입력하세요.');
    if(href&&!anchor&&!n.complete&&n.end===n.openEnd)return notify('요소의 닫는 태그를 먼저 작성하세요.');
    const changes={},rect=target.getBoundingClientRect(),copy=target.cloneNode(false);
    for(const [key,id] of [['width','objW'],['height','objH']]){
      const value=Number(el(id).value);
      if(value>0&&value!==Math.round(rect[key])) copy.style[key]=value+'px';
    }
    if(colorChanged)copy.style.backgroundColor=el('objColor').value;
    if(copy.style.cssText!==target.style.cssText)changes.style=copy.getAttribute('style');
    if(!el('objSrc').disabled && el('objSrc').value!==target.getAttribute('src'))changes.src=el('objSrc').value;
    if(anchor===target)changes.href=href||null;
    const open=attributes(snapshot.slice(n.start,n.openEnd),changes);
    const inner=!el('objText').disabled && el('objText').value!==target.textContent?escaped(el('objText').value):snapshot.slice(n.openEnd,n.close);
    let piece=open+inner+snapshot.slice(n.close,n.end);
    if(href&&!anchor)piece='<a href="'+escaped(href)+'">'+piece+'</a>';
    let next=snapshot.slice(0,n.start)+piece+snapshot.slice(n.end);
    if(anchor && anchor!==target){const a=reference(anchor);next=next.slice(0,a.start)+attributes(next.slice(a.start,a.openEnd),{href:href||null})+next.slice(a.openEnd);}
    inspector.close('apply');commit(next);
  };
  const actions=setupObjectActions({
    files, page, frame, selected:()=>selected, source:()=>snapshot, reference,
    commit, properties, removeSelected, notify
  });
  el('imageFile').oncancel=()=>{pendingImage=null;setTool('select');};
  el('imageFile').onchange=()=>{
    const image=el('imageFile').files[0],point=pendingImage,origin=file;pendingImage=null;
    if(!image)return;
    if(image.size>1500000){setTool('select');return notify('1.5 MB 이하 이미지를 선택하세요.');}
    const reader=new FileReader();
    reader.onload=()=>{
      if(frame.hidden||origin!==file||toolMode!=='image')return;
      asset=reader.result;
      if(point)insert('image',point.x,point.y,120,90);
      else notify('캔버스를 드래그해 이미지를 배치하세요.');
    };
    reader.readAsDataURL(image);
  };
  function insert(tool,x,y,w,h,imageUrl=asset) {
    let style='position:absolute;box-sizing:border-box;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;';
    const paint={rect:'background:#7189ff;',ellipse:'border-radius:50%;background:#a18aff;',link:'display:grid;place-items:center;border-radius:8px;background:#5269df;color:white;',text:'color:#232b42;background:#ffffff;',image:'object-fit:contain;'}[tool];
    style+=paint;
    const tag={rect:'div',ellipse:'div',text:'span',link:'a',image:'img'}[tool];
    const extra=tool==='link'?' href="#"':tool==='image'?' src="'+escaped(imageUrl)+'" alt="이미지"':'';
    const markup='\n<'+tag+extra+' style="'+style+'">'+(tool==='image'?'':({text:'텍스트',link:'버튼'}[tool]||'')+'</'+tag+'>')+'\n';
    const body=nodes.find(n=>n.tag==='body'&&n.end>n.openEnd);
    const pos=body?.close??snapshot.length;
    setTool('select');commit(snapshot.slice(0,pos)+markup+snapshot.slice(pos));
  }
  frame.onload=()=>{
    if(frame.hidden)return;
    const doc=getDoc();if(!doc?.body)return;
    doc.addEventListener('keydown',e=>{if(e.key==='Delete'&&selected){e.preventDefault();removeSelected();}});
    doc.addEventListener('click',e=>e.preventDefault(),true);
    doc.addEventListener('contextmenu',e=>{e.preventDefault();choose(e.target);actions.show(e);});
    doc.addEventListener('dblclick',e=>{choose(e.target);properties();});
    doc.addEventListener('pointerdown',e=>{
      if(e.button!==0||!file)return;
      if(!e.isPrimary||gesture)return;
      const tool=toolMode;
      if(tool==='hint'||tool==='navigate'){e.preventDefault();applyAction(tool,e.target);return;}
      if(tool==='pen'){
        e.preventDefault();choose(null);doc.documentElement.setPointerCapture(e.pointerId);
        gesture={tool,stroke:startStroke(doc,e)};return;
      }
      if(tool==='image'&&!asset){el('imageFile').click();return;}
      if(e.target===handle&&selected){
        const rect=selected.getBoundingClientRect();gesture={tool:'resize',x:e.pageX,y:e.pageY,w:rect.width,h:rect.height};
        e.preventDefault();doc.documentElement.setPointerCapture(e.pointerId);return;
      }
      choose(e.target);if(tool==='select'&&!selected)return;
      e.preventDefault();doc.documentElement.setPointerCapture(e.pointerId);
      const translate=selected?doc.defaultView.getComputedStyle(selected).translate.split(' '):[];
      const t=selected?.getBoundingClientRect();
      const pixels=(val,length)=>val?.endsWith('%')?parseFloat(val)*length/100:parseFloat(val)||0;
      gesture={x:e.pageX,y:e.pageY,tool,dx:pixels(translate[0],t?.width),dy:pixels(translate[1],t?.height)};
      if(tool!=='select'){const box=doc.createElement('div');box.style.cssText='position:absolute;pointer-events:none;border:1px dashed #5678ff;background:#6789ff33;z-index:2147483647';doc.documentElement.append(box);gesture.box=box;}
    });
    doc.addEventListener('pointermove',e=>{
      if(!gesture)return;
      const g=gesture,dx=e.pageX-g.x,dy=e.pageY-g.y;
      if(g.tool==='pen'){
        for(const point of e.getCoalescedEvents?.()||[])g.stroke.sample(point);
        g.stroke.sample(e);return;
      }
      if(g.tool==='resize'){
        Object.assign(selected.style,{boxSizing:'border-box',width:Math.max(1,g.w+dx)+'px',height:Math.max(1,g.h+dy)+'px'});
        if(doc.defaultView.getComputedStyle(selected).display==='inline')selected.style.display='inline-block';
        alignHandle();return;
      }
      if(g.box)Object.assign(g.box.style,{left:Math.min(g.x,e.pageX)+'px',top:Math.min(g.y,e.pageY)+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'});
      else {selected.style.translate=(g.dx+dx)+'px '+(g.dy+dy)+'px';alignHandle();}
    });
    doc.addEventListener('pointercancel',()=>{if(gesture)render();});
    doc.addEventListener('pointerup',e=>{
      if(!gesture)return;
      const g=gesture;gesture=null;g.box?.remove();
      if(g.tool==='pen'){
        g.stroke.sample(e);const ink=g.stroke.finish(correction.checked);
        insert('image',ink.x,ink.y,ink.width,ink.height,ink.url);setTool('pen');return;
      }
      const dx=Math.round(e.pageX-g.x),dy=Math.round(e.pageY-g.y);
      if(g.tool==='resize'){commit(editOpen(selected,{style:selected.getAttribute('style')}));return;}
      if(g.tool==='select'){
        if(!dx&&!dy)return;
        selected.style.translate=(g.dx+dx)+'px '+(g.dy+dy)+'px';commit(editOpen(selected,{style:selected.getAttribute('style')}));
      }else {
        let w=Math.abs(dx)||100,h=Math.abs(dy)||48;
        if(correction.checked && ['rect','ellipse'].includes(g.tool) && Math.abs(w-h)<=Math.max(w,h)*.12)w=h=Math.max(w,h);
        insert(g.tool,Math.round(dx<0?g.x-w:g.x),Math.round(dy<0?g.y-h:g.y),w,h);
      }
    });
  };
  return {render};
}

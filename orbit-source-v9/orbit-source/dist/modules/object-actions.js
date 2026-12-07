import {attributes, escaped} from './source.js';

export function newPage(name) {
  const title=escaped(name.replace(/\.html$/i,''));
  return '<!doctype html>\n<html lang="ko">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>'+title+'</title>\n</head>\n<body>\n  <h1>'+title+'</h1>\n</body>\n</html>\n';
}

export function setupObjectActions({files,page,frame,selected,source,reference,commit,properties,removeSelected,notify}) {
  const $=id=>document.getElementById(id);
  const menu=$('objectMenu'), dialog=$('objectActionDialog'), form=$('objectActionForm');
  const targetPage=$('targetPage'), targetName=$('targetName'), error=$('actionError');
  let action;
  function close(){if(menu.open)menu.close();if(dialog.open)dialog.close();}
  function show(event){
    if(!selected())return notify('캔버스에서 객체를 먼저 선택하세요.');
    const rect=frame.getBoundingClientRect(), button=$('objectActions').getBoundingClientRect();
    const x=event?rect.left+event.clientX:button.left;
    const y=event?rect.top+event.clientY:button.bottom;
    menu.showModal();
    menu.style.left=Math.max(4,Math.min(x,innerWidth-menu.offsetWidth-4))+'px';
    menu.style.top=Math.max(4,Math.min(y,innerHeight-menu.offsetHeight-4))+'px';
  }
  function modeChanged(){
    const creating=form.elements.linkMode.value==='new';
    $('existingLabel').hidden=creating;$('newLabel').hidden=!creating;
    $('actionApply').textContent=creating?'만들고 연결':'연결';
    error.textContent='';
  }
  form.elements.linkMode.forEach(radio=>radio.addEventListener('change',modeChanged));
  function configure(kind){
    action=kind;error.textContent='';
    const obj=selected(), link=kind==='link';
    $('linkFields').hidden=!link;$('hintLabel').hidden=link;
    $('actionTitle').textContent=link?'페이지 이동':'객체 도움말';
    if(link){
      const pages=Object.keys(files()).filter(name=>/\.html$/i.test(name));
      targetPage.replaceChildren(...pages.map(name=>new Option(name,name)));
      const current=obj.closest('a')?.getAttribute('href')||obj.closest('[data-orbit-page]')?.getAttribute('data-orbit-page');
      targetPage.value=pages.includes(current)?current:pages.find(name=>name!==page())||page();
      form.elements.linkMode.value=pages.length===1&&!current?'new':'existing';
      targetName.value='';modeChanged();
    }else{
      $('objectHint').value=obj.getAttribute('title')||'';$('actionApply').textContent='적용';
    }
    dialog.showModal();
  }
  $('objectActions').onclick=()=>show();
  menu.onclick=e=>{
    if(e.target===menu){menu.close();return;}
    const item=e.target.closest('button');if(!item)return;
    menu.close();
    if(item.value==='properties')properties();
    else if(item.value==='delete')removeSelected();
    else configure(item.value);
  };
  function changeAttributes(target, changes){
    const html=source(),node=reference(target);
    return html.slice(0,node.start)+attributes(html.slice(node.start,node.openEnd),changes)+html.slice(node.openEnd);
  }
  function linkObject(obj,name){
    const anchor=obj.closest('a');
    if(anchor)return changeAttributes(anchor,{href:name});
    const button=obj.closest('button');
    if(button){
      if(button.hasAttribute('onclick')&&!button.hasAttribute('data-orbit-page'))throw Error('기존 클릭 코드가 있는 버튼입니다. 코드 편집기에서 이동 동작을 수정하세요.');
      return changeAttributes(button,{'data-orbit-page':name,onclick:'event.preventDefault(); location.assign('+JSON.stringify(name)+')'});
    }
    if(obj.querySelector('a,button,input,select,textarea')||obj.matches('input,select,textarea'))throw Error('내부의 링크나 버튼을 선택해 연결하세요.');
    const node=reference(obj);
    if(!node.complete && node.end===node.openEnd)throw Error('객체의 닫는 태그를 먼저 작성하세요.');
    const html=source();
    return html.slice(0,node.start)+'<a href="'+escaped(name)+'">'+html.slice(node.start,node.end)+'</a>'+html.slice(node.end);
  }
  form.onsubmit=e=>{
    if(e.submitter?.value==='cancel')return;
    e.preventDefault();
    try{
      if(!selected()||files()[page()]!==source())throw Error('페이지가 변경됐습니다. 객체를 다시 선택하세요.');
      let next,created;
      if(action==='hint')next=changeAttributes(selected(),{title:$('objectHint').value.trim()||null});
      else {
        const creating=form.elements.linkMode.value==='new';
        let name=creating?targetName.value.trim():targetPage.value;
        if(creating){
          if(!name)throw Error('새 HTML 파일 이름을 입력하세요.');
          if(!name.includes('.'))name+='.html';
          if(!/^[\w가-힣-][\w가-힣.-]*\.html$/i.test(name))throw Error('문자, 숫자, 밑줄, 하이픈을 사용한 HTML 파일 이름을 입력하세요.');
          if(Object.keys(files()).some(f=>f.toLowerCase()===name.toLowerCase()))throw Error('같은 이름의 파일이 있습니다. 기존 파일 연결을 선택하세요.');
          created={name,source:newPage(name)};
        }else if(!Object.hasOwn(files(),name)||!(/\.html$/i).test(name))throw Error('기존 HTML 파일을 선택하세요.');
        next=linkObject(selected(),name);
      }
      commit(next,created);dialog.close();
    }catch(err){error.textContent=err.message;}
  };
  return {close,show,configure};
}

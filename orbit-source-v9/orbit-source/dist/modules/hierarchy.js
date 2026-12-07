const views=[
  ['sidebar','솔루션 탐색기'],['editorPane','코드 편집기'],
  ['consolePanel','디버깅'],['previewPanel','미리보기 편집기']
];
const defaults=views.map(([id])=>id);
const labels=new Map(views);
const key='orbit-perspective-hierarchy-v1';
const $=id=>document.getElementById(id);

export function setupHierarchy() {
  let order=[...defaults],draft;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved)&&saved.length===defaults.length&&defaults.every(id=>saved.includes(id)))order=saved;
  }catch{}
  const dialog=$('hierarchyDialog'),list=$('viewOrder'),workspace=$('workspace');
  function apply(){
    for(const [i,id] of order.entries())$(id).style.setProperty('--view-order',i+1);
    const jump=$('viewJump');
    jump.replaceChildren(new Option('뷰로 이동',''),...order.map(id=>new Option(labels.get(id),id)));
  }
  function shift(from,to){
    if(to<0||to>=draft.length)return;
    const [id]=draft.splice(from,1);draft.splice(to,0,id);draw();
    list.children[to].focus();
  }
  function draw(){
    list.replaceChildren();
    draft.forEach((id,i)=>{
      const li=document.createElement('li');li.draggable=true;li.tabIndex=-1;
      const title=document.createElement('span');title.textContent=labels.get(id);li.append(title);
      for(const [step,text] of [[-1,'위로'],[1,'아래로']]){
        const btn=document.createElement('button');btn.type='button';btn.className='studio-button';
        btn.textContent=text;btn.setAttribute('aria-label',labels.get(id)+' '+text);btn.disabled=i+step<0||i+step>=draft.length;
        btn.onclick=()=>shift(i,i+step);li.append(btn);
      }
      li.ondragstart=e=>e.dataTransfer.setData('text/orbit-view',id);
      li.ondragover=e=>{if(e.dataTransfer.types.includes('text/orbit-view'))e.preventDefault();};
      li.ondrop=e=>{e.preventDefault();const from=draft.indexOf(e.dataTransfer.getData('text/orbit-view'));if(from>=0)shift(from,i);};
      list.append(li);
    });
  }
  $('orderSettings').onclick=()=>{draft=[...order];draw();dialog.showModal();};
  $('resetOrder').onclick=()=>{draft=[...defaults];draw();};
  $('applyOrder').onclick=()=>{order=[...draft];apply();try{localStorage.setItem(key,JSON.stringify(order));}catch{}dialog.close();workspace.scrollTop=0;};
  $('cancelOrder').onclick=()=>dialog.close();
  $('viewJump').onchange=e=>{
    const id=e.target.value;if(!labels.has(id))return;
    if(id==='sidebar')document.querySelector('[data-view=files]').click();
    $(id).scrollIntoView({block:'start'});e.target.value='';
  };
  apply();
  return function setHierarchy(enabled){
    if(enabled){
      workspace.prepend($('sidebar'));workspace.append($('consolePanel'));
      $('sidebar').classList.remove('collapsed');
    }else if($('sidebar').parentNode===workspace){
      workspace.before($('sidebar'));$('editorPane').append($('consolePanel'));
    }
  };
}

// Only the docked layout is persisted. A temporary view shares its original DOM.
export function setupFastView({workspace,manager,labels,safe}) {
  const panel = id => document.getElementById(id);
  const files = document.querySelector('[data-view="files"]');
  const status = panel('statusConsole');
  const compact = matchMedia('(max-width:650px)');
  const actions = new Map();
  let opened = null;
  let environment = manager.state.active;

  for (const [id, icon] of Object.entries({sidebar:'files',editorPane:'panel',previewPanel:'desktop'})) {
    const button = document.createElement('button');
    button.innerHTML = '<svg aria-hidden="true"><use href="#i-'+icon+'"/></svg>';
    button.onclick = () => toggle(id);
    status.after(button);
    actions.set(id,button);
  }
  actions.set('consolePanel',status);

  function trigger(id) {
    return id==='sidebar' && !compact.matches ? files : actions.get(id);
  }
  function describe(button,id,available) {
    button.classList.toggle('fast-trigger',available);
    button.setAttribute('aria-controls',id);
    button.title = available ? labels[id]+' 빠르게 열기' : id==='sidebar'?'탐색기':'콘솔 열기';
    button.setAttribute('aria-label',button.title);
    if (available) button.setAttribute('aria-expanded',String(opened===id));
    else button.removeAttribute('aria-expanded');
  }
  function paint() {
    const layout = manager.current();
    if (environment!==manager.state.active || !layout.hidden.includes(opened)) opened=null;
    environment=manager.state.active;
    describe(files,'sidebar',layout.hidden.includes('sidebar') && !compact.matches);
    for (const [id,button] of actions) {
      const hidden=layout.hidden.includes(id);
      const target=panel(id);
      if (button!==status) button.hidden=!hidden || trigger(id)!==button;
      describe(button,id,hidden);
      target.classList.toggle('fast-overlay',opened===id);
      if (hidden) target.classList.toggle('view-hidden',opened!==id);
      target.querySelector('.fast-pin').hidden=opened!==id;
      target.querySelector('.view-toolbar').draggable=opened!==id;
    }
    if (!opened) return;
    const target=panel(opened);
    const shell=workspace.parentElement;
    const clip=shell.getBoundingClientRect();
    const side=opened==='sidebar' && !compact.matches;
    const box=overlayBox(workspace.getBoundingClientRect(),{
      left:Math.max(0,clip.left),
      top:Math.max(0,clip.top),
      right:Math.min(innerWidth,clip.left+shell.clientWidth),
      bottom:Math.min(innerHeight,clip.top+shell.clientHeight,
        document.querySelector('.statusbar').getBoundingClientRect().top)
    },side,opened==='consolePanel');
    target.style.left=box.left+'px';
    target.style.top=box.top+'px';
    target.style.setProperty('width',box.width+'px','important');
    target.style.setProperty('height',box.height+'px','important');
    target.style.setProperty('--slide-x',side?'-12px':'0px');
    target.style.setProperty('--slide-y',side?'0px':'-12px');
  }
  function close(restoreFocus=false) {
    if (!opened) return;
    const previous=opened;
    opened=null;
    paint();
    if (restoreFocus) trigger(previous).focus({preventScroll:true});
  }
  function open(id) {
    if (!manager.current().hidden.includes(id)) return;
    opened=id;
    paint();
    panel(id).querySelector('.fast-pin').focus({preventScroll:true});
  }
  function toggle(id) {
    if (opened===id) close(true);
    else open(id);
  }
  for (const id of actions.keys()) {
    const pin=document.createElement('button');
    pin.className='view-control fast-pin';
    pin.textContent='고정';
    pin.title=labels[id]+' 원래 위치에 고정';
    pin.setAttribute('aria-label',pin.title);
    pin.onclick=()=>safe(()=>{
      manager.pin(id);
      panel(id).querySelector('.view-control:not(.fast-pin)').focus({preventScroll:true});
    });
    panel(id).querySelector('.view-actions').prepend(pin);
  }
  function dismiss(e) {
    if (!opened || panel(opened).contains(e.target) || trigger(opened).contains(e.target)) return;
    if (opened==='sidebar' && e.target.closest('.activity-button[data-view]')) return;
    close();
  }
  document.addEventListener('pointerdown',dismiss,true);
  document.addEventListener('focusin',dismiss);
  window.addEventListener('blur',()=>setTimeout(()=>{
    const active=document.activeElement;
    if (opened && active?.tagName==='IFRAME' && !panel(opened).contains(active)) close();
  },0));
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && opened && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      close(true);
    }
  },true);
  compact.addEventListener('change',paint);
  window.addEventListener('resize',paint);
  // The page and the compact workbench can scroll independently.
  const reposition=()=>{if(opened)paint();};
  workspace.parentElement.addEventListener('scroll',reposition);
  window.addEventListener('scroll',reposition);
  return {paint,open,toggle,close,isOpen:id=>opened===id};
}

// Convert the visible intersection to workspace-relative coordinates.
export function overlayBox(bounds,clip,side,consoleView) {
  const left=Math.max(bounds.left,clip.left);
  const top=Math.max(bounds.top,clip.top);
  const w=Math.max(0,Math.min(bounds.right,clip.right)-left);
  const h=Math.max(0,Math.min(bounds.bottom,clip.bottom)-top);
  const height=side?h:Math.min(h*.88,consoleView?320:620);
  return {
    left:left-bounds.left,
    top:top-bounds.top+(h-height),
    width:side?Math.min(w,330):w,
    height
  };
}

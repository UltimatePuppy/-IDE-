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
    const bounds=workspace.getBoundingClientRect();
    const x=Math.max(0,-bounds.left), y=Math.max(0,-bounds.top);
    const width=Math.max(0,Math.min(bounds.right,innerWidth)-bounds.left-x);
    const height=Math.max(0,Math.min(bounds.bottom,document.querySelector('.statusbar').getBoundingClientRect().top,innerHeight)-bounds.top-y);
    const side=opened==='sidebar' && !compact.matches;
    const h=side?height:Math.min(height*.88,opened==='consolePanel'?320:620);
    target.style.left=x+'px';
    target.style.top=(y+height-h)+'px';
    target.style.setProperty('width',(side?Math.min(width,330):width)+'px','important');
    target.style.setProperty('height',h+'px','important');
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
  workspace.parentElement.addEventListener('scroll',()=>{if(opened)paint();});
  return {paint,open,toggle,close,isOpen:id=>opened===id};
}

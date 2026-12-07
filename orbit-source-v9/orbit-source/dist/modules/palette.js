const items=[
  ['rect','사각형','▭'],['ellipse','타원','○'],['text','텍스트','T'],['link','버튼','▣'],
  ['image','이미지','▧'],['pen','펜','✎'],['navigate','페이지 이동','↗'],['hint','도움말','ⓘ']
];

export function setupPalette(frame,activate,drop){
  const palette=document.getElementById('palette');
  let drag;
  for(const [kind,name,icon] of items){
    const button=document.createElement('button');button.type='button';button.dataset.kind=kind;
    const symbol=document.createElement('span');symbol.setAttribute('aria-hidden','true');symbol.textContent=icon;
    button.append(symbol,document.createTextNode(name));button.title=name+' · 캔버스로 끌거나 선택';palette.append(button);
    button.onclick=e=>{if(e.detail===0)activate(kind);};
    button.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      button.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,kind};
    };
    button.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){
        drag.ghost=document.createElement('span');drag.ghost.className='palette-ghost';drag.ghost.textContent=name;document.body.append(drag.ghost);
      }
      if(drag.ghost){drag.ghost.style.left=e.clientX+12+'px';drag.ghost.style.top=e.clientY+10+'px';}
    };
    button.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const moved=!!drag.ghost;drag.ghost?.remove();drag=null;
      if(!moved)return activate(kind);
      const rect=frame.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      if(x>=0&&y>=0&&x<rect.width&&y<rect.height)drop(kind,x,y);
    };
    button.onlostpointercapture=()=>{drag?.ghost?.remove();drag=null;};
  }
  return kind=>{for(const button of palette.children)button.setAttribute('aria-pressed',String(button.dataset.kind===kind));};
}

export function strokePath(points, correct) {
  const xy=p=>p.join(' ');
  if(points.length===1)return 'M '+xy(points[0])+' l 0.01 0';
  if(!correct || points.length<3)return 'M '+points.map(xy).join(' L ');
  const first=points[0],last=points.at(-1);
  const dx=last[0]-first[0],dy=last[1]-first[1],len=Math.hypot(dx,dy);
  const straight=len>15 && points.every(([x,y])=>{
    const t=Math.max(0,Math.min(1,((x-first[0])*dx+(y-first[1])*dy)/(len*len)));
    return Math.hypot(x-first[0]-t*dx,y-first[1]-t*dy)<=Math.min(6,len*.035);
  });
  if(straight)return 'M '+xy(first)+' L '+xy(last);
  let d='M '+xy(first);
  for(let i=1;i<points.length-1;i++){
    const [x,y]=points[i],[nx,ny]=points[i+1];
    d+=' Q '+x+' '+y+' '+((x+nx)/2)+' '+((y+ny)/2);
  }
  return d+' L '+xy(last);
}

export function startStroke(doc,event) {
  const ns='http://www.w3.org/2000/svg',overlay=doc.createElementNS(ns,'svg'),line=doc.createElementNS(ns,'polyline');
  overlay.style.cssText='position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:2147483646';
  for(const [k,v] of Object.entries({fill:'none',stroke:'#4258c7','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}))line.setAttribute(k,v);
  overlay.append(line);doc.documentElement.append(overlay);
  const points=[];
  function sample(e){
    const x=Math.round(e.pageX*10)/10,y=Math.round(e.pageY*10)/10;
    if(points.at(-1)?.[0]===x&&points.at(-1)?.[1]===y)return;
    points.push([x,y]);
    const point=overlay.createSVGPoint();point.x=x;point.y=y;line.points.appendItem(point);
  }
  sample(event);
  return {sample,finish(correct){
    overlay.remove();
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const [x,y] of points){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
    left-=2;top-=2;
    const width=Math.ceil(right-left+2),height=Math.ceil(bottom-top+2);
    const d=strokePath(points.map(([x,y])=>[+(x-left).toFixed(1),+(y-top).toFixed(1)]),correct);
    const svg='<svg xmlns="'+ns+'" viewBox="0 0 '+width+' '+height+'"><path fill="none" stroke="#4258c7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/></svg>';
    return {x:left,y:top,width,height,url:'data:image/svg+xml,'+encodeURIComponent(svg)};
  }};
}

export const viewIds=['sidebar','editorPane','consolePanel','previewPanel'];
export const presets={
 hierarchy:{name:'계층형 작업',hidden:[],order:viewIds},
 split:{name:'기본 개발',hidden:[],order:viewIds},
 code:{name:'코드 집중',hidden:['previewPanel'],order:viewIds},
 debug:{name:'디버깅',hidden:['previewPanel'],order:viewIds},
 design:{name:'웹 디자인',hidden:['editorPane','consolePanel'],order:viewIds}
};
export const defaultTree=(order,ratio=55)=>({type:'split',axis:'x',ratio:25,children:[{type:'tabs',views:[order[0]],active:order[0]},{type:'split',axis:'y',ratio:70,children:[{type:'split',axis:'x',ratio,children:[{type:'tabs',views:[order[1]],active:order[1]},{type:'tabs',views:[order[3]],active:order[3]}]},{type:'tabs',views:[order[2]],active:order[2]}]}]});
function validateTree(tree){const seen=[];function visit(n,depth=0){if(!n||depth>7)throw Error('잘못된 분할 구조입니다.');if(n.type==='tabs'){if(!Array.isArray(n.views)||!n.views.length||!n.views.includes(n.active))throw Error('잘못된 탭입니다.');seen.push(...n.views);}else if(n.type==='split'){if(!['x','y'].includes(n.axis)||!Number.isFinite(n.ratio)||n.ratio<20||n.ratio>80||!Array.isArray(n.children)||n.children.length!==2)throw Error('잘못된 분할입니다.');n.children.forEach(c=>visit(c,depth+1));}else throw Error('잘못된 노드입니다.');}visit(tree);if(seen.length!==4||new Set(seen).size!==4||seen.some(x=>!viewIds.includes(x)))throw Error('뷰가 중복되거나 누락되었습니다.');}
const copy=x=>JSON.parse(JSON.stringify(x));
export class PerspectiveManager {
 constructor(storage){this.storage=storage;this.listeners=new Set();this.state={schemaVersion:2,active:'split',layouts:{}};this.warning='';try{const raw=storage?.getItem('orbit-perspectives-v1');if(raw)this.state=this.validate(JSON.parse(raw));else{const old=storage?.getItem('orbit-layout');if(presets[old])this.state.active=old;}}catch{this.warning='저장된 화면 환경을 읽지 못했습니다. 기본 배치로 복구했습니다.';}}
 validate(value){if(![1,2].includes(value?.schemaVersion)||!Object.hasOwn(presets,value.active)||!value.layouts||typeof value.layouts!=='object'||Array.isArray(value.layouts))throw Error('지원하지 않는 화면 환경입니다.');const result={schemaVersion:2,active:value.active,layouts:{}};for(const [id,l] of Object.entries(value.layouts)){if(!Object.hasOwn(presets,id))continue;if(!Array.isArray(l.order)||l.order.length!==4||new Set(l.order).size!==4||l.order.some(x=>!viewIds.includes(x))||!Array.isArray(l.hidden)||l.hidden.some(x=>!viewIds.includes(x))||new Set(l.hidden).size!==l.hidden.length||l.hidden.length>=4||!Number.isFinite(l.ratio)||l.ratio<25||l.ratio>75||!(l.maximized===null||viewIds.includes(l.maximized)))throw Error('배치 데이터가 올바르지 않습니다.');if(l.maximized&&l.hidden.includes(l.maximized))throw Error('최대화된 뷰는 숨길 수 없습니다.');const next=copy(l);if(value.schemaVersion===1)next.tree=defaultTree(l.order,l.ratio);validateTree(next.tree);result.layouts[id]=next;}return result;}
 current(){return copy(this.state.layouts[this.state.active]??{order:presets[this.state.active].order,hidden:presets[this.state.active].hidden,ratio:55,maximized:null,tree:defaultTree(presets[this.state.active].order)});}
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 commit(){try{this.storage?.setItem('orbit-perspectives-v1',JSON.stringify(this.state));this.warning='';}catch{this.warning='화면 환경을 저장할 수 없습니다. 현재 탭에서만 적용됩니다.';}for(const fn of this.listeners)fn(this.current());}
 activate(id){if(!Object.hasOwn(presets,id))throw Error('등록되지 않은 화면 환경입니다.');this.state.active=id;this.commit();}
 update(patch){const candidate=copy(this.state);candidate.layouts[candidate.active]={...this.current(),...patch};this.state=this.validate(candidate);this.commit();}
 toggle(id){if(!viewIds.includes(id))throw Error('등록되지 않은 뷰입니다.');const l=this.current();const hidden=l.hidden.includes(id)?l.hidden.filter(x=>x!==id):[...l.hidden,id];if(l.hidden.includes(id)){const select=n=>{if(n.type==='tabs'){if(n.views.includes(id))n.active=id;}else n.children.forEach(select);};select(l.tree);}this.update({tree:l.tree,hidden,maximized:l.maximized===id?null:l.maximized});}
 pin(id){
  const layout=this.current();
  if(!layout.hidden.includes(id))return;
  const activate=node=>{
   if(node.type==='split')node.children.forEach(activate);
   else if(node.views.includes(id))node.active=id;
  };
  activate(layout.tree);
  this.update({tree:layout.tree,hidden:layout.hidden.filter(view=>view!==id),maximized:null});
 }
 maximize(id){if(!viewIds.includes(id))throw Error('등록되지 않은 뷰입니다.');const l=this.current();this.update({maximized:l.maximized===id?null:id,hidden:l.hidden.filter(x=>x!==id)});}
 move(id,target){if(id===target)return;const l=this.current();if(!viewIds.includes(id)||!viewIds.includes(target))throw Error('등록되지 않은 뷰입니다.');const index=l.order.indexOf(target);l.order.splice(l.order.indexOf(id),1);l.order.splice(index,0,id);this.update({order:l.order,tree:defaultTree(l.order,l.ratio)});}
 dock(id,target,position){if(!viewIds.includes(id)||!viewIds.includes(target)||!['left','right','top','bottom','center'].includes(position))throw Error('잘못된 도킹 대상입니다.');if(id===target)return;const l=this.current();
 const remove=n=>{if(n.type==='tabs'){n.views=n.views.filter(v=>v!==id);if(!n.views.length)return null;if(n.active===id)n.active=n.views[0];return n;}const children=n.children.map(remove).filter(Boolean);return children.length===1?children[0]:{...n,children};};
 const insert=n=>{if(n.type==='tabs'){if(!n.views.includes(target))return n;if(position==='center')return {...n,views:[...n.views,id],active:id};const leaf={type:'tabs',views:[id],active:id};return {type:'split',axis:['left','right'].includes(position)?'x':'y',ratio:50,children:['left','top'].includes(position)?[leaf,n]:[n,leaf]};}return {...n,children:n.children.map(insert)};};
 this.update({tree:insert(remove(l.tree)),hidden:l.hidden.filter(v=>v!==id&&v!==target),maximized:null});
 }
 selectTab(id){const l=this.current();const visit=n=>{if(n.type==='tabs'){if(n.views.includes(id))n.active=id;}else n.children.forEach(visit);};visit(l.tree);this.update({tree:l.tree});}
 resize(path,ratio){const l=this.current();let n=l.tree;for(const i of path){if(n.type!=='split'||![0,1].includes(i))throw Error('잘못된 경계입니다.');n=n.children[i];}if(n.type!=='split')throw Error('분할 경계가 아닙니다.');n.ratio=ratio;this.update({tree:l.tree});}
 reset(){delete this.state.layouts[this.state.active];this.commit();}
 export(){return JSON.stringify(this.state,null,2);}
 import(raw){const next=this.validate(JSON.parse(raw));this.state=next;this.commit();}
}

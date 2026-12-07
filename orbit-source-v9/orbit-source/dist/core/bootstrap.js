import {OrbitCore} from './core.js';

export async function startCore({workspace,workbench,run,notify}) {
  const core=new OrbitCore();
  const manifest=(id,capabilities,dependencies=['orbit.core'])=>({id,version:'1.0.0',apiVersion:1,capabilities,dependencies});
  core.register({manifest:manifest('orbit.web',['services','commands']),activate(ctx){
    ctx.services.register('workspace',workspace);
    ctx.services.register('workbench',workbench);
    ctx.services.register('perspective',workbench.manager);
    ctx.commands.register('workbench.layout',value=>workbench.layout(value));
    ctx.commands.register('runtime.run',run);
  }});
  // A removable bundled module exercises lifecycle without dismantling legacy UI.
  const demo=()=>({manifest:manifest('orbit.demo',['commands','events']),activate(ctx){
    ctx.events.on('demo.ping',()=>notify('테스트 모듈이 정상 응답했습니다.'));
    ctx.commands.register('demo.ping',()=>ctx.events.emit('demo.ping'));
  }});
  await core.activate('orbit.web');
  const dialog=document.getElementById('moduleDialog');
  const list=document.getElementById('moduleList'),message=document.getElementById('moduleMessage');
  function draw(){
    list.replaceChildren(...core.list().map(m=>{
      const row=document.createElement('p');row.textContent=m.id+' · '+m.version+' · '+({active:'활성',inactive:'비활성',registered:'등록됨',failed:'실패'}[m.status]||m.status);return row;
    }));
    const demoState=core.list().find(m=>m.id==='orbit.demo');
    document.getElementById('moduleInstall').disabled=!!demoState;
    document.getElementById('moduleToggle').disabled=!demoState;
    document.getElementById('moduleToggle').textContent=demoState?.status==='active'?'테스트 모듈 비활성화':'테스트 모듈 활성화';
    document.getElementById('moduleRemove').disabled=!demoState;
    document.getElementById('modulePing').disabled=demoState?.status!=='active';
  }
  async function action(fn,success='작업을 완료했습니다.'){
    const buttons=[...dialog.querySelectorAll('button[data-action]')];buttons.forEach(b=>b.disabled=true);
    try{await fn();message.textContent=success;}catch(e){message.textContent=e.message;}finally{draw();}
  }
  document.getElementById('modules').onclick=()=>{draw();message.textContent='';dialog.showModal();};
  document.getElementById('closeModules').onclick=()=>dialog.close();
  document.getElementById('moduleInstall').onclick=()=>action(async()=>{core.register(demo());await core.activate('orbit.demo');});
  document.getElementById('moduleToggle').onclick=()=>action(()=>core.list().find(m=>m.id==='orbit.demo')?.status==='active'?core.deactivate('orbit.demo'):core.activate('orbit.demo'));
  document.getElementById('moduleRemove').onclick=()=>action(()=>core.remove('orbit.demo'));
  document.getElementById('modulePing').onclick=()=>action(()=>core.execute('demo.ping'),'테스트 모듈이 정상 응답했습니다.');
  return core;
}

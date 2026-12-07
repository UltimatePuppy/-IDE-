const $=id=>document.getElementById(id);
const defaults=[
  {name:'Python',ext:'py',engine:'pyodide',sample:'print("Hello, Orbit!")\n'},
  {name:'C',ext:'c',engine:'clang',sample:'#include <stdio.h>\n\nint main(void) {\n    puts("Hello, Orbit!");\n    return 0;\n}\n'}
];
const key='orbit-language-packs-v1';
function readPacks(){try{
  const value=JSON.parse(localStorage.getItem(key));
  if(!Array.isArray(value))return [];
  return value.filter(p=>p&&typeof p.name==='string'&&/^[a-z0-9]{1,16}$/.test(p.ext)&&!['py','c','html','css','js'].includes(p.ext)&&
    (typeof p.runner==='string'||(p.engine==='native'&&Array.isArray(p.run)&&p.run.length&&p.run.every(x=>typeof x==='string')&&(!p.build||(Array.isArray(p.build)&&p.build.every(x=>typeof x==='string'))))));
}catch{return [];}}
let packs=readPacks();
export const languageFor=name=>[...packs,...defaults].find(p=>p.ext===name?.split('.').pop().toLowerCase());
async function runtime(job) {
  const {name,src,files,stdin,pack}=job, print=(value,type='log')=>postMessage({type,text:String(value)});
  if(pack.engine==='pyodide'){
    const base='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
    importScripts(base+'pyodide.js');
    const py=await loadPyodide({indexURL:base,stdout:v=>print(v),stderr:v=>print(v,'error')});
    const lines=stdin.split('\n');py.setStdin({stdin:()=>lines.shift()});
    py.FS.mkdirTree('/workspace');py.FS.chdir('/workspace');
    for(const [path,data] of Object.entries(files))py.FS.writeFile(path,data);
    await py.runPythonAsync("import sys\nsys.path.insert(0, '/workspace')");
    await py.runPythonAsync(src,{filename:name});
  }else if(pack.engine==='clang'){
    const {compile}=await import('https://cdn.jsdelivr.net/npm/browsercc@0.1.1/dist/index.js');
    const shim=await import('https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@0.4.2/dist/index.js');
    const extraFiles=Object.fromEntries(Object.entries(files).filter(([f])=>f!==name&&f.endsWith('.h')));
    const result=await compile({source:src,fileName:name,flags:['--driver-mode=gcc','-std=c11'],extraFiles});
    if(result.compileOutput)print(result.compileOutput,result.module?'log':'error');
    if(!result.module)throw Error('C 컴파일에 실패했습니다.');
    const decoder=()=>{const d=new TextDecoder();return chunk=>print(d.decode(chunk,{stream:true}));};
    const wasi=new shim.WASI([name],[],[new shim.OpenFile(new shim.File(new TextEncoder().encode(stdin))),new shim.ConsoleStdout(decoder()),new shim.ConsoleStdout(decoder())]);
    const code=wasi.start(await WebAssembly.instantiate(result.module,{wasi_snapshot_preview1:wasi.wasiImport}));
    if(code)throw Error('종료 코드 '+code);
  }else {
    const module=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(pack.runner));
    await module.run({source:src,filename:name,files,stdin,print});
  }
}
function isolatedHost() {
  let worker;
  onmessage=e=>{
    if(e.source!==parent||worker)return;
    const url=URL.createObjectURL(new Blob([e.data.program],{type:'text/javascript'}));
    worker=new Worker(url);
    worker.onmessage=m=>parent.postMessage(m.data,'*');
    worker.onerror=m=>parent.postMessage({type:'failure',text:m.message||'실행기 로드 실패'},'*');
    parent.postMessage({type:'workerStarted'},'*');
    worker.postMessage(e.data.job);
  };
}
const native=location.hostname==='127.0.0.1'&&document.querySelector('meta[name="orbit-native"]')!==null;
async function local(action,body){
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Orbit-Local':'1'},body:JSON.stringify(body)});
  const result=await res.json();if(!res.ok)throw Error(result.error||'로컬 실행기 오류');return result;
}
export function setupLanguages({create,files,active,log,showConsole,clear,notify,refresh,threadState}) {
  let stopCurrent;
  const dialog=$('languageDialog'),msg=$('languageMessage');
  function persist(next){localStorage.setItem(key,JSON.stringify(next));packs=next;refresh();list();}
  function list(){
    $('languageList').replaceChildren();
    for(const pack of [...defaults,...packs]){
      const row=document.createElement('div');row.className='language-row';
      const label=document.createElement('span');label.textContent=pack.name+'  ·  .'+pack.ext;
      const sample=document.createElement('button');sample.className='studio-button';sample.textContent='예제 열기';
      sample.onclick=()=>{let name='main.'+pack.ext;if(!Object.hasOwn(files(),name))create(name,pack.sample||'');else create(name,files()[name]);dialog.close();};
      row.append(label,sample);
      if(packs.includes(pack)){const remove=document.createElement('button');remove.textContent='제거';remove.className='studio-button';remove.onclick=()=>persist(packs.filter(p=>p!==pack));row.append(remove);}
      $('languageList').append(row);
    }
  }
  $('languages').onclick=()=>{list();msg.textContent='';dialog.showModal();};$('closeLanguages').onclick=()=>dialog.close();
  $('installExample').onclick=async()=>{
    try{const res=await fetch('./example.orbit.json');if(!res.ok)throw Error('예제 팩을 열 수 없습니다.');
      const p=await res.json();persist([...packs.filter(x=>x.ext!==p.ext),p]);msg.textContent=p.name+' 설치 완료';
    }catch(err){msg.textContent=err.message;}
  };
  $('packFile').onchange=async e=>{
    try{
      const file=e.target.files[0];if(!file)return;
      const p=JSON.parse(await file.text());
      if(p.format!==1||typeof p.name!=='string'||!p.name.trim()||!/^[a-z0-9]{1,16}$/.test(p.ext)||typeof p.runner!=='string'||!p.runner.trim())throw Error('format, name, ext, runner 필드를 확인하세요.');
      if(['py','c','html','css','js'].includes(p.ext))throw Error('기본 언어의 확장자는 이미 사용 중입니다.');
      persist([...packs.filter(x=>x.ext!==p.ext),{name:p.name,ext:p.ext,runner:p.runner,sample:typeof p.sample==='string'?p.sample:''}]);msg.textContent=p.name+' 설치 완료';
    }catch(err){msg.textContent=err.message;}finally{e.target.value='';}
  };
  $('nativeSettings').hidden=!native;$('nativeDownload').hidden=native;
  $('nativeForm').onsubmit=async e=>{
    e.preventDefault();
    try {
      const ext=$('nativeExt').value.trim().toLowerCase(),name=$('nativeName').value.trim();
      if(!/^[a-z0-9]{1,16}$/.test(ext)||['py','c','js','html','css'].includes(ext))throw Error('사용 가능한 새 확장자를 입력하세요.');
      const build=JSON.parse($('buildArgs').value||'[]'),run=JSON.parse($('runArgs').value);
      if(![build,run].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'))||!run.length)throw Error('명령은 문자열 배열로 입력하세요.');
      persist([...packs.filter(p=>p.ext!==ext),{name,ext,engine:'native',build,run}]);msg.textContent='로컬 도구를 등록했습니다.';
    }catch(err){msg.textContent=err.message;}
  };
  $('installNative').onclick=async()=>{
    try{msg.textContent='설치 터미널을 여는 중…';await local('install',{manager:$('pkgManager').value,package:$('pkgName').value.trim()});msg.textContent='열린 터미널에서 설치 결과를 확인하세요.';}catch(err){msg.textContent=err.message;}
  };
  const stop=$('stopRun');
  stop.onclick=()=>stopCurrent?.('실행을 중지했습니다.');
  return async function run(fallback){
    const name=active(),pack=languageFor(name);
    if(!pack)return fallback();
    stopCurrent?.();clear();showConsole();log('info',name+' 실행 중…');
    const job={name,src:files()[name],files:{...files()},stdin:$('stdin').value,pack};
    if(native && !pack.runner){
      try{const res=await local('run',job);if(res.output)log(res.code?'error':'log',res.output);log('info','종료 코드 '+res.code);}
      catch(err){log('error',err.message);}return;
    }
    if(pack.engine==='native')return log('error','로컬 버전에서 실행할 수 있는 언어입니다.');
    const frame=document.createElement('iframe');frame.hidden=true;frame.sandbox='allow-scripts';
    const cdn=pack.runner?'':'https://cdn.jsdelivr.net';
    frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\' blob: data: '+cdn+'; worker-src blob:; connect-src '+(cdn||"'none'")+'"><script>('+isolatedHost.toString()+')()<\/script>';
    threadState(name,'시작 중');
    const finish=(message,status='중지됨')=>{clearTimeout(timer);window.removeEventListener('message',listen);frame.remove();stop.hidden=true;stopCurrent=null;threadState(name,status);if(message)log('info',message);};
    function listen(e){if(e.source!==frame.contentWindow)return;const {type,text}=e.data||{};
      if(type==='workerStarted')threadState(name,'실행 중');else if(type==='done')finish('실행 완료','완료');else if(type==='failure'){log('error',text);finish(null,'실패');}else if(['log','info','error'].includes(type))log(type,text);}
    const timer=setTimeout(()=>finish('실행 제한 시간을 초과했습니다.','시간 초과'),180000);
    window.addEventListener('message',listen);stopCurrent=finish;stop.hidden=false;
    const program='onmessage=async e=>{try{await ('+runtime.toString()+')(e.data);postMessage({type:"done"})}catch(e){postMessage({type:"failure",text:String(e.message||e)})}}';
    frame.onload=()=>frame.contentWindow.postMessage({job,program},'*');document.body.append(frame);
  };
}

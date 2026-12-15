import {buildPreview} from './modules/preview.js';
import {startCore} from './core/bootstrap.js';
import {state,cloneInitial,saveWorkspace} from './modules/workspace.js';
import {setupLanguages,languageFor} from './modules/languages.js';
import {createDesigner} from './modules/designer.js';
import {setupWorkbench} from './modules/perspectives.js';
const $ = (id) => document.getElementById(id);
const editor = $('editor');
const preview = $('preview');
const sidebar = $('sidebar');
let logCount = 0;
let autoRunTimer;
let toastTimer;
let quickIndex = 0;
let quickMatches = [];
let projectExpanded = true;

function persist() {
  try { saveWorkspace(); $('saveStatus').querySelector('span').textContent = '저장됨'; }
  catch (_) { $('saveStatus').querySelector('span').textContent = '저장할 수 없음'; }
}
function notify(message) {
  const toast = $('toast'); toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2300);
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function typeFor(name) {
  const ext = name.split('.').pop().toLowerCase();
  const lang=languageFor(name);
  if(lang)return [lang.name,'other',ext==='py'?'Py':ext==='c'?'C':'λ'];
  return ext === 'html' ? ['HTML', 'html', '◇'] : ext === 'css' ? ['CSS', 'css', '#'] : ext === 'js' ? ['JavaScript', 'js', 'JS'] : ['텍스트', 'other', '≡'];
}
function typeIcon(name) { const [, kind, icon] = typeFor(name); return `<span class="file-type type-${kind}" aria-hidden="true">${icon}</span>`; }
function openFile(name) {
  if (!Object.hasOwn(state.files, name)) return;
  if (!state.open.includes(name)) state.open.push(name);
  state.active = name; persist(); renderAll(); editor.focus();
}
function renderTree() {
  const tree = $('fileTree'); tree.replaceChildren(); tree.hidden = !projectExpanded;
  $('projectToggle').setAttribute('aria-expanded', String(projectExpanded));
  $('projectToggle').setAttribute('aria-label', projectExpanded ? '프로젝트 폴더 접기' : '프로젝트 폴더 펼치기');
  document.querySelector('.project-row').classList.toggle('closed', !projectExpanded);
  Object.keys(state.files).forEach((name) => {
    const row = document.createElement('div'); row.className = 'file-row' + (name === state.active ? ' active' : '');
    row.setAttribute('role', 'button'); row.setAttribute('tabindex', '0'); row.setAttribute('aria-label', name + ' 열기');
    row.innerHTML = `${typeIcon(name)}<span class="file-row-name"></span><button class="icon-button tiny file-delete" title="파일 삭제" aria-label="파일 삭제"><svg><use href="#i-trash"/></svg></button>`;
    row.querySelector('.file-row-name').textContent = name;
    row.addEventListener('click', () => openFile(name));
    row.addEventListener('keydown', (event) => { if (event.target === row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openFile(name); } });
    row.querySelector('button').addEventListener('click', (event) => { event.stopPropagation(); deleteFile(name); });
    tree.append(row);
  });
}
function deleteFile(name) {
  if (!confirm(`'${name}' 파일을 삭제할까요? 이 브라우저에 저장된 내용도 삭제됩니다.`)) return;
  delete state.files[name]; state.open = state.open.filter((file) => file !== name);
  if (state.active === name) state.active = state.open.at(-1) || null;
  persist(); renderAll(); if (state.autoRun) runPreview(); notify('파일을 삭제했습니다.');
}
function renderTabs() {
  const tabs = $('tabs'); tabs.replaceChildren();
  state.open.forEach((name) => {
    const tab = document.createElement('div'); tab.className = 'file-tab' + (name === state.active ? ' active' : '');
    tab.setAttribute('role', 'tab'); tab.setAttribute('tabindex', name === state.active ? '0' : '-1'); tab.setAttribute('aria-selected', String(name === state.active));
    tab.innerHTML = `${typeIcon(name)}<span class="tab-name"></span><button class="tab-close" aria-label="탭 닫기">×</button>`;
    tab.querySelector('.tab-name').textContent = name;
    tab.addEventListener('click', () => openFile(name));
    tab.addEventListener('keydown', (event) => { if (event.target === tab && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openFile(name); } });
    tab.querySelector('button').addEventListener('click', (event) => {
      event.stopPropagation(); const index = state.open.indexOf(name); state.open.splice(index, 1);
      if (state.active === name) state.active = state.open[Math.min(index, state.open.length - 1)] || null;
      persist(); renderAll();
    });
    tabs.append(tab);
  });
}
function tokenSpan(kind, text) { return `<span class="tok-${kind}">${escapeHtml(text)}</span>`; }
function colorTag(tag) {
  if (tag.startsWith('<!--')) return tokenSpan('comment', tag);
  const pattern = /(<\/?)([A-Za-z][\w:-]*)|([\w:-]+)(\s*=)|("[^"]*"|'[^']*')|(\/?>)/g;
  let result = '', last = 0, match;
  while ((match = pattern.exec(tag))) {
    result += escapeHtml(tag.slice(last, match.index));
    if (match[1]) result += tokenSpan('punct', match[1]) + tokenSpan('tag', match[2]);
    else if (match[3]) result += tokenSpan('attr', match[3]) + tokenSpan('punct', match[4]);
    else if (match[5]) result += tokenSpan('string', match[5]);
    else result += tokenSpan('punct', match[6]);
    last = pattern.lastIndex;
  }
  return result + escapeHtml(tag.slice(last));
}
function highlightCode(code, name) {
  const ext = name.split('.').pop().toLowerCase();
  if (ext === 'html') {
    const pattern = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[A-Za-z][^>]*>/gi;
    let out = '', last = 0, match;
    while ((match = pattern.exec(code))) { out += escapeHtml(code.slice(last, match.index)) + colorTag(match[0]); last = pattern.lastIndex; }
    return out + escapeHtml(code.slice(last));
  }
  if (!['py','c','css','js'].includes(ext)) return escapeHtml(code);
  const pattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:def|class|from|import|for|while|in|int|float|double|char|void|struct|include|printf|print|const|let|var|function|return|if|else|new|true|false|null|document|window|console|display|color|background|margin|padding|font|border)\b|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|vh|vw|%)?\b|\b[A-Za-z_$][\w$]*(?=\s*\())/g;
  let out = '', last = 0, match;
  while ((match = pattern.exec(code))) {
    const value = match[0]; let kind = 'keyword';
    if (value.startsWith('//') || value.startsWith('/*')) kind = 'comment';
    else if (/^["'`]/.test(value)) kind = 'string';
    else if (/^(#|\d)/.test(value)) kind = 'number';
    else if (/\($/.test(code.slice(pattern.lastIndex).trimStart().slice(0, 1))) kind = 'function';
    out += escapeHtml(code.slice(last, match.index)) + tokenSpan(kind, value); last = pattern.lastIndex;
  }
  return out + escapeHtml(code.slice(last));
}
function updateLines() {
  const count = editor.value.split('\n').length;
  $('lineNumbers').textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
  $('lineNumbers').style.whiteSpace = 'pre';
  const before = editor.value.slice(0, editor.selectionStart); const line = before.split('\n').length; const col = before.length - before.lastIndexOf('\n');
  $('cursorPosition').textContent = `Ln ${line}, Col ${col}`;
  $('currentLine').style.transform = `translateY(${(line - 1) * 24 - editor.scrollTop}px)`;
}
function renderHighlight() {
  $('highlight').querySelector('code').innerHTML = highlightCode(editor.value, state.active || '');
  syncScroll(); updateLines();
}
function syncScroll() {
  $('highlight').querySelector('code').style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
  $('lineNumbers').style.transform = `translateY(${-editor.scrollTop}px)`;
  updateLines();
}
function renderEditor() {
  const hasFile = !!state.active && Object.hasOwn(state.files, state.active);
  $('editorEmpty').classList.toggle('hidden', hasFile);
  editor.disabled = !hasFile;
  editor.value = hasFile ? state.files[state.active] : '';
  $('breadcrumbName').textContent = state.active || '파일 없음';
  $('languageStatus').textContent = hasFile ? typeFor(state.active)[0] : '텍스트';
  renderHighlight();
}
function renderAll() { renderTree(); renderTabs(); renderEditor(); workbench.syncPages(); }
function showView(view) {
  ['files', 'search', 'settings'].forEach((name) => { $(name + 'View').classList.toggle('hidden', name !== view); });
  document.querySelectorAll('.activity-button[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  $('sidebarTitle').textContent = ({ files: '솔루션 탐색기', search: '검색', settings: '설정' })[view];
  $('newFileButton').classList.toggle('hidden', view !== 'files');
  sidebar.classList.remove('collapsed'); sidebar.classList.add('mobile-open');
  if (view === 'search') $('projectSearch').focus();
}
const debugViews=[
  ['consoleToggle','consoleOutput'],['problemTab','problemOutput'],['threadTab','threadOutput']
];
function showDebug(tab){
  for(const [button,panel] of debugViews){
    $(panel).hidden=button!==tab;
    $(button).setAttribute('aria-pressed',String(button===tab));
  }
  toggleConsole(true);
}
for(const [button] of debugViews)$(button).onclick=()=>showDebug(button);
showDebug('consoleToggle');
function recordProblem(type,message){
  const output=$('problemOutput');
  if(!output.childElementCount)output.replaceChildren();
  const row=document.createElement('div');row.className=type;
  row.textContent=(type==='error'?'오류':'경고')+' · '+message;
  output.append(row);$('problemCount').textContent=output.childElementCount;
}
function threadState(name,status){
  $('threadOutput').textContent=name+' · Web Worker · '+status;
}
function addLog(type, args) {
  if (logCount === 0) $('consoleOutput').replaceChildren();
  logCount++; $('logCount').textContent = String(logCount); $('statusLog').textContent = `콘솔 ${logCount}`;
  const row = document.createElement('div'); row.className = 'log-entry ' + (['warn', 'error'].includes(type) ? type : '');
  if(type==='error'||type==='warn')recordProblem(type,Array.isArray(args)?args.join(' '):String(args));
  const icon = document.createElement('span'); icon.className = 'log-icon'; icon.textContent = type === 'error' ? '×' : type === 'warn' ? '!' : '›';
  const text = document.createElement('span'); text.textContent = Array.isArray(args) ? args.join(' ') : String(args); row.append(icon, text); $('consoleOutput').append(row); $('consoleOutput').scrollTop = $('consoleOutput').scrollHeight;
}
function clearLogs() {
  $('problemOutput').textContent='기록된 경고나 오류가 없습니다.';$('problemCount').textContent='0';
  logCount = 0; $('logCount').textContent = '0'; $('statusLog').textContent = '콘솔';
  $('consoleOutput').innerHTML = '<div class="console-empty"><span class="console-prompt">›</span><span>실행 결과가 여기에 표시됩니다.</span></div>';
}
function runPreview() {
  clearTimeout(autoRunTimer); clearLogs();
  if(workbench.editing()){designer.render();return;}
  let html=state.files[workbench.page()];
  if (typeof html !== 'string') {
    preview.srcdoc = '<!doctype html><html><body style="font-family:system-ui;padding:32px;color:#344054"><h3>index.html 파일이 없습니다.</h3><p>미리보기를 실행하려면 index.html을 만들어주세요.</p></body></html>';
    addLog('warn', ['미리볼 index.html 파일이 없습니다.']); return;
  }
  preview.srcdoc=buildPreview(html,state.files);

}
window.addEventListener('message', (event) => { if (event.source === preview.contentWindow && event.data?.orbitConsole && ['log', 'info', 'warn', 'error'].includes(event.data.type)) addLog(event.data.type, event.data.args); });
function scheduleRun() { if(languageFor(state.active))return; if (state.autoRun || workbench.editing()) { clearTimeout(autoRunTimer); autoRunTimer = setTimeout(runPreview, 700); } }
function toggleConsole(force) {
  const panel = $('consolePanel'); const collapsed = typeof force === 'boolean' ? !force : !panel.classList.contains('collapsed');
  panel.classList.toggle('collapsed', collapsed); $('consoleToggle').setAttribute('aria-expanded', String(!collapsed)); $('collapseConsole').setAttribute('aria-label', collapsed ? '콘솔 펼치기' : '콘솔 접기');
}
function openNewFile() { $('fileName').value = ''; $('fileError').textContent = ''; $('newFileDialog').showModal(); setTimeout(() => $('fileName').focus(), 0); }
function searchProject(query) {
  const results = $('searchResults'); results.replaceChildren();
  if (!query.trim()) { results.innerHTML = '<p class="side-empty">검색어를 입력하면 프로젝트의 파일을 찾아드립니다.</p>'; return; }
  const term = query.toLowerCase(); let count = 0;
  for (const [name, content] of Object.entries(state.files)) {
    const lines = content.split('\n'); const index = lines.findIndex((line) => line.toLowerCase().includes(term));
    if (index < 0 && !name.toLowerCase().includes(term)) continue;
    count++; const result = document.createElement('button'); result.className = 'search-result';
    const title = document.createElement('strong'); title.textContent = name; const snippet = document.createElement('small'); snippet.textContent = index >= 0 ? `${index + 1}: ${lines[index].trim()}` : '파일 이름 일치'; result.append(title, snippet);
    result.addEventListener('click', () => { openFile(name); if (index >= 0) { const pos = lines.slice(0, index).reduce((n, line) => n + line.length + 1, 0); editor.setSelectionRange(pos, pos + lines[index].length); editor.scrollTop = Math.max(0, index * 24 - 100); syncScroll(); } });
    results.append(result);
  }
  if (!count) results.innerHTML = '<p class="side-empty">일치하는 결과가 없습니다.</p>';
}
function renderQuick() {
  quickMatches = Object.keys(state.files).filter((name) => name.toLowerCase().includes($('quickInput').value.toLowerCase()));
  quickIndex = Math.max(0, Math.min(quickIndex, quickMatches.length - 1)); const list = $('quickResults'); list.replaceChildren();
  if (!quickMatches.length) { const empty = document.createElement('p'); empty.className = 'side-empty'; empty.textContent = '일치하는 파일이 없습니다.'; list.append(empty); return; }
  quickMatches.forEach((name, index) => { const item = document.createElement('button'); item.className = 'quick-result' + (index === quickIndex ? ' selected' : ''); item.innerHTML = `${typeIcon(name)}<span></span><small>orbit-starter</small>`; item.querySelector('span:not(.file-type)').textContent = name; item.addEventListener('click', () => { $('quickOpen').close(); openFile(name); }); list.append(item); });
}
function openQuick() { $('quickInput').value = ''; quickIndex = 0; renderQuick(); $('quickOpen').showModal(); setTimeout(() => $('quickInput').focus(), 0); }

$('autoRun').checked = state.autoRun;
$('autoRun').addEventListener('change', (event) => { state.autoRun = event.target.checked; persist(); if (state.autoRun) runPreview(); });
$('projectToggle').addEventListener('click', () => { projectExpanded = !projectExpanded; renderTree(); });
$('newFileButton').addEventListener('click', openNewFile); $('newFileInline').addEventListener('click', openNewFile); $('emptyNewFile').addEventListener('click', openNewFile);
$('newFileForm').addEventListener('submit', (event) => {
  if (event.submitter?.value === 'cancel') return;
  event.preventDefault(); const name = $('fileName').value.trim();
  if (!/^[a-zA-Z0-9가-힣_.-]+$/.test(name) || name === '.' || name === '..') { $('fileError').textContent = '문자, 숫자, 점, 하이픈, 밑줄로 파일 이름을 입력해주세요.'; return; }
  if (Object.hasOwn(state.files, name)) { $('fileError').textContent = '같은 이름의 파일이 이미 있습니다.'; return; }
  state.files[name] = languageFor(name)?.sample || ''; $('newFileDialog').close(); openFile(name); notify(`${name} 파일을 만들었습니다.`);
});
$('projectSearch').addEventListener('input', (event) => searchProject(event.target.value));
document.querySelectorAll('.activity-button[data-view]').forEach((button) => button.addEventListener('click', () => {
  const view = button.dataset.view;
  if (workbench.manager.current().hidden.includes('sidebar')) {
    const close = workbench.fastView.isOpen('sidebar') && button.classList.contains('active');
    if (close) return workbench.fastView.close();
    workbench.fastView.open('sidebar');
  }
  showView(view);
}));
$('toggleSidebar').addEventListener('click', () => {
  if(workbench.manager){workbench.manager.toggle('sidebar');return;}
  if (matchMedia('(max-width: 600px)').matches) { sidebar.classList.remove('collapsed'); sidebar.classList.toggle('mobile-open'); }
  else sidebar.classList.toggle('collapsed');
});
$('resetProject').addEventListener('click', () => { if (!confirm('현재 저장된 코드를 모두 지우고 예제 프로젝트로 초기화할까요?')) return; state.files = cloneInitial(); state.open = ['index.html', 'style.css', 'script.js']; state.active = 'index.html'; persist(); renderAll(); runPreview(); notify('예제 프로젝트를 불러왔습니다.'); });
editor.addEventListener('input', () => { if (!state.active) return; state.files[state.active] = editor.value; persist(); renderHighlight(); scheduleRun(); });
editor.addEventListener('scroll', syncScroll); ['click', 'keyup', 'select'].forEach((name) => editor.addEventListener(name, updateLines));
editor.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  event.preventDefault(); const start = editor.selectionStart, end = editor.selectionEnd;
  editor.setRangeText('  ', start, end, 'end'); editor.dispatchEvent(new Event('input', { bubbles: true }));
});
$('runButton').addEventListener('click', runSelection); $('refreshPreview').addEventListener('click', runPreview);
$('clearConsole').addEventListener('click', clearLogs); $('collapseConsole').addEventListener('click', () => toggleConsole()); $('statusConsole').addEventListener('click', () => {if(workbench.manager.current().hidden.includes('consolePanel')){
  workbench.fastView.toggle('consolePanel');
  return;
}showDebug('consoleToggle');$('consolePanel').scrollIntoView({block:'nearest'});});
$('copyCode').addEventListener('click', async () => { if (!state.active) return; try { await navigator.clipboard.writeText(editor.value); notify('코드를 복사했습니다.'); } catch (_) { editor.select(); notify('코드를 선택했습니다. 복사 단축키를 눌러주세요.'); } });
document.querySelectorAll('.device-button').forEach((button) => button.addEventListener('click', () => { document.querySelectorAll('.device-button').forEach((item) => { const selected = item === button; item.classList.toggle('active', selected); item.setAttribute('aria-pressed', String(selected)); }); $('previewStage').classList.toggle('mobile', button.dataset.device === 'mobile'); }));
$('commandTrigger').addEventListener('click', openQuick); $('quickInput').addEventListener('input', () => { quickIndex = 0; renderQuick(); });
$('quickInput').addEventListener('keydown', (event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); quickIndex = Math.max(0, Math.min(quickMatches.length - 1, quickIndex + (event.key === 'ArrowDown' ? 1 : -1))); renderQuick(); } else if (event.key === 'Enter' && quickMatches[quickIndex]) { event.preventDefault(); $('quickOpen').close(); openFile(quickMatches[quickIndex]); } });
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey)) return;
  if (event.key.toLowerCase() === 's') { event.preventDefault(); persist(); notify('현재 브라우저에 저장했습니다.'); }
  if (event.key.toLowerCase() === 'k') { event.preventDefault(); if (!$('quickOpen').open) openQuick(); }
  if (event.key.toLowerCase() === 'b') { event.preventDefault(); $('toggleSidebar').click(); }
  if (event.key === 'Enter') { event.preventDefault(); runSelection(); }
});
const splitter = $('splitter');
function resizePreview(clientX) {
  if (matchMedia('(max-width: 800px)').matches) return;
  const bounds = $('workspace').getBoundingClientRect(); const max = bounds.width - 300;
  $('previewPanel').style.width = `${Math.max(285, Math.min(max, bounds.right - clientX))}px`;
}
splitter.addEventListener('pointerdown', (event) => { if (matchMedia('(max-width: 800px)').matches) return; splitter.setPointerCapture(event.pointerId); resizePreview(event.clientX); });
splitter.addEventListener('pointermove', (event) => { if (splitter.hasPointerCapture(event.pointerId)) resizePreview(event.clientX); });
splitter.addEventListener('keydown', (event) => { if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return; event.preventDefault(); const rect = splitter.getBoundingClientRect(); resizePreview(rect.left + (event.key === 'ArrowLeft' ? -20 : 20)); });
const designer=createDesigner({files:()=>state.files,page:()=>workbench.page(),write:(name,source,created)=>{
  if(created) state.files[created.name]=created.source;
  state.files[name]=source;
  persist();
  if(created){renderTree();workbench.syncPages();}
  if(state.active===name)renderEditor();
},notify});
const workbench=setupWorkbench({files:()=>state.files,active:()=>state.active,render:runPreview,open:openFile});
const runActive=setupLanguages({create:(name,src)=>{state.files[name]=src;openFile(name);},files:()=>state.files,active:()=>state.active,log:addLog,threadState,showConsole:()=>{if(document.body.dataset.layout==='design')workbench.layout('code');toggleConsole(true);},clear:clearLogs,notify,refresh:renderAll});
function runSelection(){clearTimeout(autoRunTimer);runActive(runPreview);}
renderAll();workbench.start();
startCore({workspace:state,workbench,run:runSelection,notify}).catch(error=>{
  addLog('error','Core 초기화 실패: '+error.message);
  $('modules').disabled=true;
  notify('모듈 관리자를 시작하지 못했습니다. 기본 편집은 계속 사용할 수 있습니다.');
});

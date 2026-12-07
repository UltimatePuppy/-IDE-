import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={hostname:'test.invalid'};
let saved;
globalThis.localStorage={getItem:()=>saved,setItem:()=>assert.fail('Recovery must not overwrite storage')};
let sequence=0;
async function load(value){saved=value;return import('../dist/modules/languages.js?test='+sequence++);}
for(const [name,value] of [['invalid JSON','{'],['object','{}'],['null','null'],['mixed array','[null,3,{}, {"name":"bad","ext":"x","engine":"native","run":42}]']]){
 test('language restore tolerates '+name,async()=>{const m=await load(value);assert.equal(m.languageFor('main.py').engine,'pyodide');assert.equal(m.languageFor('main.c').engine,'clang');assert.equal(m.languageFor('main.x'),undefined);assert.equal(saved,value);});
}
test('valid custom runner survives restore',async()=>{const m=await load(JSON.stringify([{name:'Demo',ext:'demo',runner:'export function run() {}'}]));assert.equal(m.languageFor('file.demo').name,'Demo');});

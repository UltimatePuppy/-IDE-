import test from 'node:test';
import assert from 'node:assert/strict';
import {overlayBox} from '../dist/modules/fast-view.js';

const workspace={left:50,top:100,right:1330,bottom:900};
const viewport={left:0,top:0,right:1363,bottom:850};

test('desktop explorer respects the status bar and its width cap',()=>{
  assert.deepEqual(overlayBox(workspace,viewport,true,false),
    {left:0,top:0,width:330,height:750});
});

for(const width of [320,390,650]){
  test('bottom console stays inside scrolled shell at '+width+'px',()=>{
    const bounds={left:-120,top:-80,right:width+100,bottom:900};
    const clip={left:6,top:50,right:width-6,bottom:734};
    assert.deepEqual(overlayBox(bounds,clip,false,true),
      {left:126,top:494,width:width-12,height:320});
  });
}

test('short viewport reserves an outside click area above a bottom overlay',()=>{
  const box=overlayBox(workspace,{...viewport,bottom:350},false,false);
  assert.deepEqual(box,{left:0,top:30,width:1280,height:220});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

const css=postcss.parse(readFileSync(new URL('../src/advanced.css',import.meta.url),'utf8'));
// Check responsive rule contracts only. This is not a browser layout measurement.
function declarations(selector,width){
 const result={};
 css.walkRules(rule=>{
  if(!rule.selectors.includes(selector))return;
  for(let p=rule.parent;p;p=p.parent){
   if(p.type!=='atrule'||p.name!=='media')continue;
   const max=p.params.match(/max-width:\s*(\d+)px/),min=p.params.match(/min-width:\s*(\d+)px/);
   if(max&&width>Number(max[1])||min&&width<Number(min[1]))return;
  }
  rule.walkDecls(d=>{result[d.prop]=d.value;});
 });
 return result;
}
test('comparison grids shrink at 320, 360, 390 and 412px without overflow clipping',()=>{
 for(const width of [320,360,390,412]){
  assert.equal(declarations('.comparison-panel',width)['grid-template-columns'],'minmax(0,1fr)');
  assert.equal(declarations('.station-comparison',width)['grid-template-columns'],'minmax(0,1fr)');
  assert.equal(declarations('.station-comparison dl',width)['grid-template-columns'],'repeat(2,minmax(0,1fr))');
  assert.equal(declarations('.station-comparison h3',width)['min-width'],'0');
  assert.equal(declarations('.comparison-panel .personal-actions',width)['grid-template-columns'],width<=360?'minmax(0,1fr)':'repeat(2,minmax(0,1fr))');
  assert.equal(declarations('.comparison-panel>button',width).width,'100%');
  assert.equal(declarations('.station-comparison header>.icon-button',width).width,'44px');
  assert.equal(declarations('.comparison-panel',width).overflow,undefined);
 }
 assert.equal(declarations('.station-comparison',1280)['grid-template-columns'],'repeat(auto-fit,minmax(230px,1fr))');
 assert.equal(declarations('.comparison-panel .personal-actions',1280).display,undefined);
});

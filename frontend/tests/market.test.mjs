import test from 'node:test';
import assert from 'node:assert/strict';
import {sortGroups,distribution,series,difference} from '../src/market.ts';

test('market sorting is stable across views and preserves source groups',()=>{
  const groups=[{name:'B',count:4,average:130},{name:'A',count:5,average:130},{name:'C',count:10,average:150}];
  assert.deepEqual(sortGroups(groups,'average').map(g=>g.name),['A','B','C']);
  assert.deepEqual(sortGroups(groups,'count').map(g=>g.name),['C','A','B']);
  assert.deepEqual(sortGroups(groups,'name').map(g=>g.name),['A','B','C']);
  assert.equal(groups[0].name,'B');
  assert.equal(difference(-.527),'-0.53p');
});

test('distribution keeps outer reports and labels exclusive upper edges',()=>{
  const bins=distribution({first_band:130,bands:[1,2,3,4]});
  assert.deepEqual(bins.map(b=>b.label),['Below 130p','130–<132p','132–<134p','134p or more']);
  assert.equal(bins.reduce((n,b)=>n+b.count,0),10);
});

test('market chart restricts the range and preserves gaps across fuels',()=>{
  const point=(day,average)=>({observed_at:'2026-11-'+day+'T12:00:00Z',average});
  const data={last_success:point(30).observed_at,fuels:{
    E10:{history:[point(10,130),point(24,133),point(25,null),point(30,138)]},
    E5:{history:[point(24,150),point(25,151)]}}};
  assert.deepEqual(series(data,'E10',7,false).map(p=>p.E10),[133,null,138]);
  const compared=series(data,'E10',30,true);
  assert.deepEqual(compared.map(p=>p.E5),[undefined,150,151,undefined]);
  assert.equal(compared[2].E10,null);
});

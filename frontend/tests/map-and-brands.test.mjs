import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { retailerFor, logoPath } from '../src/brands.ts';
import { clusterPoints } from '../src/mapClusters.ts';
import { readColorMode, saveColorMode } from '../src/preferences.ts';

test('retailer aliases recognise punctuation, casing and forecourt suffixes', () => {
  for (const [input, id] of [['BP Connect','bp'], ['ASDA EXPRESS','asda'], ["J Sainsbury’s Petrol",'sainsburys'], ['TESCO PFS','tesco'], ['Wm Morrison Supermarkets','morrisons'], ['Apple Green','applegreen'], ['JET','jet'], ['Gulf Oil','gulf']]) assert.equal(retailerFor(input).id, id);
  assert.equal(retailerFor('Jetty Road Independent').id, 'independent');
  assert.equal(retailerFor('Shellfish Services').id, 'generic');
});
test('every mapped logo is locally available with a licence record', () => {
  const credits = JSON.parse(readFileSync(new URL('../public/assets/brands/credits.json', import.meta.url)));
  for (const name of ['BP','Shell','Esso','Tesco','Asda','Morrisons',"Sainsbury's",'Jet','Texaco','Gulf','Murco','Applegreen','Unknown']) {
    const brand = retailerFor(name), path = logoPath(brand);
    assert.ok(existsSync(new URL('../public' + path, import.meta.url)), name);
    if (brand.logo) assert.ok(credits.some(c => c.file === `${brand.logo}.svg` && c.licence === 'Public domain' && c.source.startsWith('https://commons.wikimedia.org/')));
  }
  assert.equal(logoPath(retailerFor('unrecognised')), '/assets/brands/fuel-pump.svg');
});
test('decluttering retains every station including coincident coordinates and cell boundaries', () => {
  const points = [{id:'a',x:103,y:55},{id:'b',x:105,y:57},{id:'c',x:105,y:57},{id:'d',x:600,y:400}];
  const snapshot = JSON.stringify(points), groups = clusterPoints(points);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.flatMap(g => g.points.map(p => p.id)).sort(), ['a','b','c','d']);
  assert.equal(JSON.stringify(points), snapshot);
});
test('dense maps have no overlapping marker boxes and never omit a station', () => {
  const points = Array.from({length:1000}, (_, i) => ({id:String(i),x:(i * 47) % 1600,y:(i * 83) % 1000}));
  const groups = clusterPoints(points);
  assert.equal(new Set(groups.flatMap(g => g.points.map(p => p.id))).size, 1000);
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) assert.ok(Math.abs(groups[i].x - groups[j].x) >= 104 || Math.abs(groups[i].y - groups[j].y) >= 56);
});
test('empty maps and isolated stations keep exact coordinates', () => {
  assert.deepEqual(clusterPoints([]), []);
  assert.deepEqual(clusterPoints([{id:'a',x:-20,y:4}]), [{x:-20,y:4,points:[{id:'a',x:-20,y:4}]}]);
});
test('light and dark preference persists and tolerates disabled storage', () => {
  let value = null;
  const store = {getItem:() => value, setItem:(_,v) => {value=v;}, removeItem:() => {value=null;}};
  saveColorMode('dark', store); assert.equal(readColorMode(store), 'dark');
  saveColorMode('light', store); assert.equal(readColorMode(store), 'light');
  value = 'invalid'; assert.equal(readColorMode(store), 'light');
  const blocked = { getItem(){throw Error('blocked');}, setItem(){throw Error('blocked');} };
  assert.equal(readColorMode(blocked), 'light'); assert.doesNotThrow(() => saveColorMode('dark', blocked));
});

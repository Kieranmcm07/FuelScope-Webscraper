import test from 'node:test';
import assert from 'node:assert/strict';
import {historyStats,readStationLink,stationLink} from '../src/stationInsights.ts';

test('station links contain only a station and fuel, never consent tokens or coordinates',()=>{
  const url=new URL(stationLink('https://fuel.example/?lat=56#email-unsubscribe=secret','AB+009/1','E5'));
  assert.equal(url.href,'https://fuel.example/?station=AB%2B009%2F1&fuel=E5');
  assert.deepEqual(readStationLink(url.search),{id:'AB+009/1',fuel:'E5'});
  assert.equal(readStationLink('?station=abc,xyz&fuel=E10'),null);
  assert.equal(readStationLink('?station=abc&fuel=unknown'),null);
});

test('history reports observed daily changes, never interpolates or counts outside the UTC window',()=>{
  const stats=historyStats([{date:'2026-09-01',price:99},{date:'2026-09-02',price:150},
    {date:'2026-09-04',price:145},{date:'2026-09-08',price:145}],7,Date.parse('2026-09-08T23:45:00Z'));
  assert.deepEqual(stats.chart.map(r=>r.price),[150,null,145,null,null,null,145]);
  assert.deepEqual([stats.high,stats.low,stats.count,stats.change,stats.changes],[150,145,3,-5,1]);
  assert.equal(historyStats([],7).low,null);
  assert.equal(historyStats([{date:'2026-09-08',price:145}],7,Date.parse('2026-09-08')).change,null);
});

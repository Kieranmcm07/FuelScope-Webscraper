import test from 'node:test';
import assert from 'node:assert/strict';
import {recordArea} from '../src/areaRecords.ts';
import {retailerFor,retailers} from '../src/brands.ts';
import {readFileSync,existsSync} from 'node:fs';
import {api} from '../src/types.ts';

test('monthly area records require identical scope, full coverage, no gaps and strict new minima',()=>{
 const now=Date.now(),day=86400000,points=Array.from({length:8640},(_,i)=>[now-30*day+i*300000,140,10]);
 const old={key:'area/E10',points},stamp=new Date(now).toISOString();
 assert.equal(recordArea(old,'area/E10',139,10,stamp).monthlyLow,true);
 assert.equal(recordArea(old,'area/E5',139,10,stamp).monthlyLow,false);
 assert.equal(recordArea(old,'area/E10',140,10,stamp).monthlyLow,false);
 assert.equal(recordArea({...old,points:points.filter((_,i)=>i<500||i>505)},'area/E10',139,10,stamp).monthlyLow,false);
 assert.equal(recordArea({...old,points:points.slice(20)},'area/E10',139,10,stamp).monthlyLow,false);
 const next=recordArea(old,'area/E10',139,10,stamp).record;assert.equal(recordArea(next,'area/E10',139,10,stamp).monthlyLow,false);
});

test('all advertised retailer assets exist and Co-op Group is not assigned to regional societies',()=>{
 for(const r of retailers)if(r.logo)assert.ok(existsSync(new URL(`../public/assets/brands/${r.logo}.svg`,import.meta.url)),r.name);
 assert.equal(retailerFor('THE CO-OPERATIVE GROUP').logo,'coop');
 assert.equal(retailerFor('Lincolnshire Co-op').logo,undefined);
 assert.equal(retailerFor('MFG').id,'generic');
});

test('email POST sends JSON in body without cookies, URL tokens or cached responses',async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/email/verify');assert.equal(options.method,'POST');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.deepEqual(JSON.parse(options.body),{token:'test-token'});return new Response('{"message":"ok"}',{headers:{'content-type':'application/json'}});};assert.equal((await api('/email/verify',undefined,{token:'test-token'})).message,'ok');}finally{globalThis.fetch=original;}
});

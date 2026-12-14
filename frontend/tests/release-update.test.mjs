import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {claimReleaseUpdate} from '../src/release.ts';
import config from '../vite.config.ts';

test('generated release notification rejects unchanged, stale and invalid manifests and deduplicates',()=>{
 const current={id:'one',builtAt:'2026-12-01T00:00:00Z',revision:'abc1234'},next={...current,id:'two',builtAt:'2026-12-02T00:00:00Z'};
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 assert.equal(claimReleaseUpdate(current,current,storage),false);
 assert.equal(claimReleaseUpdate({version:'old-static-manifest'},current,storage),false);
 assert.equal(claimReleaseUpdate({...next,builtAt:'2026-11-01T00:00:00Z'},current,storage),false);
 assert.equal(claimReleaseUpdate(next,current,storage),true);
 assert.equal(claimReleaseUpdate(next,current,storage),false);
 assert.equal(claimReleaseUpdate(next,current,{getItem(){throw Error('blocked')},setItem(){}}),false);
});

test('update polling uses the generated no-store manifest endpoint',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 const vite=readFileSync(new URL('../vite.config.ts',import.meta.url),'utf8');
 const headers=readFileSync(new URL('../public/_headers',import.meta.url),'utf8');
 assert.match(app,/fetch\('\/release.json',\{signal:ctrl.signal,cache:'no-store'\}/);
 assert.match(vite,/fileName:'release.json'/);
 assert.match(headers,/\/release.json\s+Cache-Control: no-store/);
});

test('frontend configuration rejects accidentally public secrets without printing them',()=>{
 const key='VITE_BREVO_API_KEY',old=process.env[key];
 try{process.env[key]='sentinel-private-test';assert.throws(()=>config({mode:'test',command:'build'}),error=>error.message.includes('backend-only')&&!error.message.includes('sentinel-private-test'));}
 finally{if(old===undefined)delete process.env[key];else process.env[key]=old;}
});

test('the public sitemap contains only the canonical home page and About uses the generated build',()=>{
 const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const home=source('index.html').match(/rel="canonical" href="([^"]+)"/)[1];
 assert.deepEqual([...source('public/sitemap.xml').matchAll(/<loc>([^<]+)/g)].map(m=>m[1]),[home]);
 assert.ok(source('public/robots.txt').includes('Sitemap: '+home+'sitemap.xml'));
 assert.match(source('src/components/About.tsx'),/release\.id/);
 assert.match(source('src/main.tsx'),/updateViaCache:'none'/);
});

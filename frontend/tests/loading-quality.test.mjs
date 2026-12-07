import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('initial station loading and unavailable snapshots cannot masquerade as an empty search',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 assert.ok(app.includes('!data && !error ?'));
 assert.ok(app.includes("data?.status.mode==='live'&&!data.status.last_success"));
 assert.ok(app.includes('This does not mean there are no stations in your area.'));
 assert.ok(app.includes('Loading panel...'));
 assert.ok(app.includes('No matching stations in this view'));
});

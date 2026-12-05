import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateScore,scoreTime,keyboardLayout,noteRange,visibleNotes,validLoop} from '../src/core.js';
const notes=validateScore(JSON.parse(fs.readFileSync(new URL('../songs/rolling-girl.json',import.meta.url))));
test('full song has valid notes beyond 3 minutes, both hands, no generated empty score',()=>{assert.equal(notes.length,2700);assert.ok(notes.at(-1).t>180);assert.deepEqual(new Set(notes.map(n=>n.h)),new Set(['L','R']));});
test('sync uses absolute video time; speed changes do not multiply it again',()=>{assert.equal(scoreTime(31,1,1.5),20);assert.equal(scoreTime(1,2,1),-1);assert.equal(scoreTime(0,0,1),0);});
test('notes retain sounding tails during pause and seek',()=>{const ns=[{n:60,t:1,d:3,h:'R'},{n:48,t:3,d:1,h:'L'}];assert.equal(visibleNotes(ns,2,4,'R').length,1);assert.equal(visibleNotes(ns,4,4,'both').length,0);});
test('black keys are aligned between matching white keys across all notes',()=>{const [lo,hi]=noteRange(notes);const {keys}=keyboardLayout(lo,hi,1000);for(const n of notes){const k=keys.get(n.n);assert.ok(k&&k.x>=0&&k.x+k.w<=1000.001);if(k.black){assert.ok(k.x>keys.get(n.n-1).x);assert.ok(k.x<keys.get(n.n+1).x);}}});
test('malformed scores and invalid loops cannot be used',()=>{assert.throws(()=>validateScore({notes:[]}));assert.throws(()=>validateScore({notes:[{n:999,t:0,d:1,h:'R'}]}));assert.equal(validLoop(10,9,190),false);assert.equal(validLoop(0,200,190),false);assert.equal(validLoop(5,10,190),true);});
test('all catalog entries resolve to valid full-length scores with distinct video IDs',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('../songs/catalog.json',import.meta.url)));
 assert.equal(new Set(catalog.map(s=>s.id)).size,catalog.length);
 assert.equal(new Set(catalog.map(s=>s.videoId)).size,catalog.length);
 for(const song of catalog){assert.match(song.videoId,/^[\w-]{11}$/);const ns=validateScore(JSON.parse(fs.readFileSync(new URL('../'+song.score,import.meta.url))));assert.ok(ns.at(-1).t>180);}
 const odoriko=catalog.find(s=>s.id==='odoriko');assert.equal(odoriko.videoId,'7HgJIAUtICU');
 const ns=validateScore(JSON.parse(fs.readFileSync(new URL('../'+odoriko.score,import.meta.url))));
 assert.equal(ns[0].h,'L');assert.ok(ns.find(n=>n.h==='R').t>10);assert.ok(ns.some(n=>n.h==='R'&&n.t>200));assert.ok(ns.some(n=>n.h==='L'&&n.t>200));
});

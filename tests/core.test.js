import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {keyboardLayout, noteRange, validateScore, validLoop, visibleNotes} from '../src/core.js';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(new URL('songs/catalog.json', root)));

test('lessons pair one performance with its own guide', () => {
  assert.equal(new Set(catalog.map(song => song.id)).size, catalog.length);
  assert.ok(catalog.some(song => song.kind === 'video'));
  assert.ok(['performance', 'paired'].includes(catalog[0].kind));
  for (const song of catalog) {
    if (song.kind === 'video') {
      assert.match(song.videoId, /^[\w-]{11}$/);
      assert.equal(song.score, undefined, song.title + ' uses the guide in its video');
      continue;
    }
    assert.ok(['recording', 'performance', 'paired'].includes(song.kind));
    const score = JSON.parse(fs.readFileSync(new URL(song.score, root)));
    assert.equal(score.recordingId, song.id);
    if (song.kind === 'paired') {
      assert.equal(score.videoId, song.videoId);
    } else {
      const media = new URL(song.media ?? song.audio, root);
      assert.equal(new URL(score.media, new URL(song.score, root)).href, media.href);
      assert.ok(fs.statSync(media).isFile());
    }
    const notes = validateScore(score);
    assert.deepEqual(new Set(notes.map(note => note.h)), new Set(['L', 'R']));
    const {keys} = keyboardLayout(...noteRange(notes), 900);
    for (const note of notes) {
      const key = keys.get(note.n);
      assert.ok(key && key.x >= 0 && key.x + key.w <= 900.001);
      if (key.black) {
        assert.ok(key.x > keys.get(note.n - 1).x && key.x < keys.get(note.n + 1).x);
      }
    }
  }
});

test('a sustain remains visible until its end; the selected hand filters the next notes', () => {
  const right = {n:60, t:1, d:3, h:'R'};
  const left = {n:48, t:3, d:1, h:'L'};
  assert.deepEqual(visibleNotes([right, left], 2, 2, 'both'), [right, left]);
  assert.deepEqual(visibleNotes([right, left], 2, 2, 'R'), [right]);
  assert.deepEqual(visibleNotes([right, left], 4, 2, 'both'), []);
});

test('unplayable pitches, empty scores and unusable loop bounds are rejected', () => {
  assert.throws(() => validateScore({notes:[]}));
  assert.throws(() => validateScore({notes:[{n:109,t:0,d:1,h:'R'}]}));
  assert.equal(validLoop(10, 9, 30), false);
  assert.equal(validLoop(0, 31, 30), false);
  assert.equal(validLoop(5, 10, 30), true);
});

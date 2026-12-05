import {test, expect} from '@playwright/test';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(new URL('songs/catalog.json', root)));
const video = catalog.find(song => song.kind === 'video');
const performance = catalog.find(song => song.kind === 'performance');

// Exercise YouTube's documented events offline. The recording tests below use
// the actual shipped audio, native decoder and media clock in Chromium.
async function mockVideo(page) {
  await page.route(/https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\//, route =>
    route.fulfill({contentType:'text/html', body:'<!doctype html><title>Practice clip</title>'}));
  await page.route('**/iframe_api', route => route.fulfill({contentType:'text/javascript', body:`
    window.videoPlayers = [];
    window.YT = {
      PlayerState: {UNSTARTED:-1, ENDED:0, PLAYING:1, PAUSED:2, BUFFERING:3, CUED:5},
      Player: class {
        constructor(frame, options) {
          this.frame = typeof frame === 'string' ? document.getElementById(frame) : frame;
          this.events = options.events;
          this.time = 0;
          this.state = 5;
          this.rate = 1;
          window.videoPlayers.push(this);
          setTimeout(() => this.events.onReady({target:this}), 0);
        }
        getIframe() { return this.frame; }
        getVideoData() { return {video_id:new URL(this.frame.src).pathname.split('/').pop()}; }
        getCurrentTime() { return this.time; }
        getDuration() { return 120; }
        getPlaybackRate() { return this.rate; }
        getAvailablePlaybackRates() { return [.25,.5,.75,1,1.25,1.5,2]; }
        getPlayerState() { return this.state; }
        changeState(state) { this.state = state; this.events.onStateChange({target:this,data:state}); }
        playVideo() { this.changeState(1); }
        pauseVideo() { this.changeState(2); }
        setPlaybackRate(rate) { this.rate = rate; this.events.onPlaybackRateChange?.({target:this,data:rate}); }
        seekTo(time) { this.time = time; }
        destroy() { this.frame.remove(); }
      }
    };
    window.onYouTubeIframeAPIReady();
  `}));
}

async function chooseLesson(page, item) {
  await page.locator('#library-open').click();
  await page.locator('#song-list button').filter({hasText:item.title}).click();
  await expect(page.locator('#song-title')).toHaveText(item.title);
}

test('video opens at its own embed; transport follows its pause, speed and repeat', async ({page}) => {
  await mockVideo(page);
  await page.goto('/?song=' + video.id);
  await expect(page.locator('#video-stage iframe')).toHaveAttribute('src', new RegExp('/embed/' + video.videoId));
  await expect(page.locator('#roll-stage')).toBeHidden();
  await page.locator('#play').click();
  await expect.poll(() => page.evaluate(() => window.videoPlayers[0].state)).toBe(1);
  await page.evaluate(() => window.videoPlayers[0].time = 18);
  await expect(page.locator('#time')).toHaveText('0:18');
  await page.locator('#step-back').click();
  await expect(page.locator('#time')).toHaveText('0:13');
  await page.locator('#speed').selectOption('0.5');
  expect(await page.evaluate(() => window.videoPlayers[0].rate)).toBe(0.5);
  await page.locator('#loop').click();
  const a = Number(await page.locator('#loop-a').inputValue());
  const b = Number(await page.locator('#loop-b').inputValue());
  await page.evaluate(end => window.videoPlayers[0].time = end + 0.2, b);
  await expect.poll(() => page.evaluate(() => window.videoPlayers[0].time)).toBeCloseTo(a, 1);
  await page.locator('#play').click();
  await expect.poll(() => page.evaluate(() => window.videoPlayers[0].state)).toBe(2);
});

test('filmed lesson decodes a real video while the note guide follows that media clock', async ({page}) => {
  await page.goto('/?song=' + performance.id);
  await expect(page.locator('#song-title')).toHaveText(performance.title);
  const clip = page.locator('#take-video');
  await expect(clip).toBeVisible();
  await expect(page.locator('#roll-stage')).toBeVisible();
  await expect(page.locator('#play')).toBeEnabled();
  await expect.poll(() => clip.evaluate(media => media.videoWidth)).toBeGreaterThan(100);
  const score = JSON.parse(fs.readFileSync(new URL(performance.score, root)));
  const onset = score.notes.find(note => note.t > 0.2).t;
  await expect.poll(async () => Number(await page.locator('#roll').getAttribute('data-visible-notes'))).toBeGreaterThan(0);
  const seekTime = Math.round(onset * 100) / 100;
  await page.locator('#seek').fill(String(seekTime));
  await expect.poll(async () => Math.abs(Number(await page.locator('#roll').getAttribute('data-time')) - seekTime)).toBeLessThan(0.01);
  await page.locator('#play').click();
  await expect.poll(() => clip.evaluate(media => media.currentTime)).toBeGreaterThan(onset + 0.1);
  expect(await clip.evaluate(media => media.duration)).toBeGreaterThanOrEqual(Math.max(...score.notes.map(n => n.t + n.d)) - 0.04);
  await page.locator('#play').click();
  const pausedAt = await clip.evaluate(media => media.currentTime);
  await expect.poll(async () => Math.abs(Number(await page.locator('#roll').getAttribute('data-time')) - pausedAt)).toBeLessThan(0.025);
  await page.locator('#speed').selectOption('0.5');
  expect(await clip.evaluate(media => media.playbackRate)).toBe(0.5);
  await page.locator('#reset').click();
  await expect(page.locator('#roll')).toHaveAttribute('data-time', '0.000');
});

test('embed failure offers the hands-on practice clip; old iframe events cannot corrupt the new lesson', async ({page}) => {
  await mockVideo(page);
  await page.goto('/?song=' + video.id);
  await expect(page.locator('#play')).toBeEnabled();
  await page.evaluate(() => {
    const player = window.videoPlayers[0];
    player.events.onError({target:player,data:153});
  });
  await expect(page.locator('#watch')).toHaveAttribute('href', new RegExp(video.videoId));
  await expect(page.locator('#play')).toBeDisabled();
  await page.locator('#fallback-lesson').click();
  await expect(page.locator('#play')).toBeEnabled();
  await page.evaluate(() => {
    const oldPlayer = window.videoPlayers[0];
    oldPlayer.events.onError({target:oldPlayer,data:100});
    oldPlayer.changeState(1);
  });
  await expect(page.locator('#roll-stage')).toBeVisible();
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#video-stage iframe')).toHaveCount(0);
  await chooseLesson(page, video);
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#roll-stage')).toBeHidden();
});

test('mismatched score cannot drive playback', async ({page}) => {
  const score = JSON.parse(fs.readFileSync(new URL(performance.score, root)));
  score.recordingId = 'different-performance';
  await page.route('**/' + performance.score, route => route.fulfill({json:score}));
  await page.goto('/?song=' + performance.id);
  await expect(page.locator('#score-status')).toContainText(/一致|読み込め|異な|対応していません|譜面.*エラー/);
  await expect(page.locator('#play')).toBeDisabled();
});

test('library and hand selection stay usable in portrait and short landscape', async ({page}) => {
  await mockVideo(page);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?song=' + video.id);
  await chooseLesson(page, performance);
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('[data-hand="R"]').click();
  await expect(page.locator('[data-hand="R"]')).toHaveAttribute('aria-pressed','true');
  for (const size of [{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    await expect(page.locator('#play')).toBeInViewport();
  }
});

for (const paired of catalog.filter(song => song.kind === 'paired')) {
  test(paired.title + ' uses its embedded performance clock at the beginning, middle and end', async ({page}) => {
    await mockVideo(page);
    await page.goto('/?song=' + paired.id);
    await expect(page.locator('#video-stage iframe')).toHaveAttribute('src', new RegExp('/embed/' + paired.videoId));
    await expect(page.locator('#roll-stage')).toBeVisible();
    await expect(page.locator('#play')).toBeEnabled();
    const score = JSON.parse(fs.readFileSync(new URL(paired.score, root)));
    const first = score.notes[0].t;
    const last = score.notes.at(-1).t;
    await page.evaluate(length => { window.videoPlayers[0].getDuration = () => length; }, score.duration);
    await page.locator('#play').click();
    await page.locator('#speed').selectOption('0.5');
    for (const point of [first, (first + last) / 2, last]) {
      await page.evaluate(time => window.videoPlayers[0].time = time, point);
      await expect.poll(async () => Math.abs(Number(await page.locator('#roll').getAttribute('data-time')) - point)).toBeLessThan(0.005);
    }
    await page.locator('#play').click();
    await page.locator('#step-back').click();
    await expect.poll(async () => Math.abs(Number(await page.locator('#roll').getAttribute('data-time')) - (last - 5))).toBeLessThan(0.005);
  });

  test(paired.title + ' rejects a score tied to a different YouTube take', async ({page}) => {
    await mockVideo(page);
    const score = JSON.parse(fs.readFileSync(new URL(paired.score, root)));
    score.videoId = 'anotherTake';
    await page.route('**/' + paired.score, route => route.fulfill({json:score}));
    await page.goto('/?song=' + paired.id);
    await expect(page.locator('#score-status')).toContainText('読み込めません');
    await expect(page.locator('#play')).toBeDisabled();
  });
}

for (const lesson of catalog.filter(song => song.exercise)) {
  test(lesson.title + ' phrase starts at half speed, repeats the selected part and clears on song change', async ({page}) => {
    await mockVideo(page);
    await page.goto('/?song=' + lesson.id);
    const {hand, start, end, speed} = lesson.exercise;
    await page.locator('#phrase').click();
    await expect(page.locator('[data-hand="' + hand + '"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#speed')).toHaveValue(String(speed));
    await expect(page.locator('#loop')).toHaveAttribute('aria-pressed', 'true');
    expect(Number(await page.locator('#loop-a').inputValue())).toBe(start);
    expect(Number(await page.locator('#loop-b').inputValue())).toBe(end);
    await expect(page.locator('#play-label')).toHaveText('一時停止');
    if (lesson.videoId) {
      await page.evaluate(time => window.videoPlayers[0].time = time, end + 0.05);
    } else {
      await page.locator('#take-video').evaluate((media, time) => { media.currentTime = time; }, end + 0.05);
    }
    await expect.poll(async () => Math.abs(Number(await page.locator('#roll').getAttribute('data-time')) - start)).toBeLessThan(0.35);
    await chooseLesson(page, video);
    await expect(page.locator('#loop')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#loop-panel')).toBeHidden();
    await expect(page.locator('#speed')).toHaveValue('1');
  });
}

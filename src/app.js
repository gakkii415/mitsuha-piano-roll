import { clamp, formatTime, validateScore, validLoop } from './core.js';
import { PianoRoll } from './roll.js';

const el = id => document.getElementById(id);
const roll = new PianoRoll(el('roll'), el('roll-scroll'));
let songs = [];
let song;
let generation = 0;
let player;
let media = el('take-video');
let ready = false;
let scoreReady = false;
let dragging = false;
let looping = false;
let loopSeekTime = -Infinity;
let apiPromise;
let otherVideo = false;

function status(message) {
  el('video-status').textContent = message;
}

function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      script.onerror = () => {
        script.remove();
        apiPromise = undefined;
        reject(new Error('YouTube に接続できませんでした。'));
      };
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.append(script);
    });
  }
  return apiPromise;
}

function playbackTime() {
  if (!ready) return 0;
  return (!song.videoId ? media.currentTime : player?.getCurrentTime()) || 0;
}
function duration() {
  if (!ready) return 0;
  const seconds = !song.videoId ? media.duration : player?.getDuration();
  return Number.isFinite(seconds) ? seconds : 0;
}
function playing() {
  return !song?.videoId ? !!media && !media.paused && !media.ended : player?.getPlayerState() === 1;
}
function transport() {
  const enabled = ready && !otherVideo && (!song?.score || scoreReady);
  el('phrase').disabled = !enabled;
  for (const id of ['play', 'reset', 'step-back', 'seek', 'loop', 'speed']) el(id).disabled = !enabled;
  el('play-label').textContent = playing() ? '一時停止' : '再生';
  if (el('play-icon')) el('play-icon').textContent = playing() ? 'Ⅱ' : '▶';
}

function updateTimeline() {
  const length = duration();
  const position = playbackTime();
  el('duration').textContent = length ? formatTime(length) : '—:—';
  if (!dragging) {
    el('seek').max = length || 1;
    el('seek').value = position;
    el('time').textContent = formatTime(position);
  }
}
function seek(seconds) {
  if (!ready || !Number.isFinite(seconds)) return;
  const target = clamp(seconds, 0, duration());
  if (!song.videoId) media.currentTime = target;
  else player.seekTo(target, true);
  if (scoreReady) { roll.draw(target); roll.center(); }
  updateTimeline();
}

function play() {
  if (!ready) return;
  if (!song.videoId) {
    const id = generation;
    media.play().catch(() => { if (generation === id) status('もう一度「再生」を押してください。'); });
  } else player.playVideo();
}
function togglePlay() {
  if (el('play').disabled) return;
  if (playing()) {
    if (!song.videoId) media.pause();
    else player.pauseVideo();
  } else {
    if (duration() && playbackTime() >= duration() - 0.02) seek(looping ? +el('loop-a').value : 0);
    play();
  }
}
function loopBounds() {
  const start = el('loop-a').valueAsNumber;
  const end = el('loop-b').valueAsNumber;
  return validLoop(start, end, duration()) ? { start, end } : null;
}
function updateLoop() {
  const bounds = loopBounds();
  el('loop-status').textContent = bounds
    ? formatTime(bounds.start) + ' → ' + formatTime(bounds.end)
    : '終了は開始より0.5秒以上後、曲の長さ以内に設定してください。';
}
function atEnd() {
  const bounds = looping && loopBounds();
  if (bounds) {
    seek(bounds.start);
    play();
  }
  transport();
}

function updateRates() {
  const rates = !song.videoId ? null : player.getAvailablePlaybackRates();
  for (const option of el('speed').options) option.disabled = !!rates?.length && !rates.includes(+option.value);
  el('speed').value = String(!song.videoId ? media.playbackRate : player.getPlaybackRate() || 1);
}
function failed(message) {
  ready = false;
  status(message);
  el('fallback-lesson').hidden = !song?.videoId || !songs.some(s => s.kind === 'performance');
  transport();
}

async function openVideo(item, current) {
  const frame = document.createElement('iframe');
  frame.id = 'youtube';
  frame.title = item.title + ' / ' + item.credit;
  const url = new URL('https://www.youtube.com/embed/' + item.videoId);
  url.search = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0', origin: location.origin });
  frame.src = url.href;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  el('video-stage').replaceChildren(frame);
  status('動画を読み込み中…');
  const delayed = setTimeout(() => {
    if (current() && !ready) failed('動画内の▶で再生できます。開けない場合は「YouTubeで開く」をお試しください。');
  }, 12000);
  try {
    const yt = await loadApi();
    if (!current()) { clearTimeout(delayed); return; }
    player = new yt.Player(frame, {
      events: {
        onReady(event) {
          clearTimeout(delayed);
          if (!current()) return;
          player = event.target;
          ready = true;
          el('fallback-lesson').hidden = true;
          status('再生して練習を始めましょう。');
          updateRates();
          transport();
          updateTimeline();
        },
        onStateChange(event) {
          if (!current() || !ready) return;
          const messages = { 1: '再生中', 2: '一時停止', 3: '読み込み中…', 0: '最後まで再生しました。' };
          if (messages[event.data]) status(messages[event.data]);
          if (event.data === 0) atEnd();
          transport();
          updateTimeline();
        },
        onPlaybackRateChange() { if (current() && ready) updateRates(); },
        onError(event) {
          clearTimeout(delayed);
          if (current()) failed('この動画を埋め込み再生できません（' + event.data + '）。「YouTubeで開く」から確認できます。');
        },
        onAutoplayBlocked() { if (current()) status('動画内の▶を押してください。'); }
      }
    });
  } catch {
    clearTimeout(delayed);
    if (current()) failed('動画内の▶で再生してください。開けない場合は「YouTubeで開く」をお試しください。');
  }
}

function openRecording(item, current) {
  // A new media element prevents late events from the previous recording reaching this lesson.
  const element = el('take-video');
  const next = element.cloneNode(false);
  next.removeAttribute('src');
  element.replaceWith(next);
  media = next;
  next.onloadedmetadata = () => {
    if (!current()) return;
    ready = true;
    updateRates();
    updateTimeline();
    transport();
  };
  next.onplay = () => { if (current()) { status('再生中'); transport(); } };
  next.onpause = () => { if (current()) { status('一時停止'); transport(); } };
  next.onended = () => { if (current()) atEnd(); };
  next.onerror = () => { if (current()) failed('録音を読み込めません。ページを再読み込みしてください。'); };
  next.poster = item.poster || '';
  next.src = item.media;
  next.load();
}

function library() {
  const list = el('song-list');
  list.replaceChildren();
  for (const item of songs) {
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const detail = document.createElement('small');
    name.textContent = item.title;
    detail.textContent = item.artist + ' · ' + item.label;
    button.setAttribute('aria-pressed', String(item.id === song?.id));
    button.append(name, detail);
    button.onclick = () => {
      el('library').close();
      if (item !== song) selectSong(item);
    };
    list.append(button);
  }
}

async function selectSong(item) {
  const ticket = ++generation;
  const current = () => ticket === generation;
  ready = scoreReady = dragging = looping = otherVideo = false;
  el('return-video').hidden = true;
  loopSeekTime = -Infinity;
  media?.pause();
  if (media) { media.removeAttribute('src'); media.load(); }
  player?.destroy?.();
  player = undefined;
  el('video-stage').replaceChildren();
  song = item;
  const page = new URL(location.href);
  page.searchParams.set('song', item.id);
  history.replaceState(null, '', page);
  const video = !!item.videoId;
  const hasRoll = !!item.score;
  document.body.dataset.practice = item.kind;
  document.querySelector('[data-hand=melody]').hidden = !item.melody;
  el('video-stage').hidden = !video;
  el('take-video').hidden = item.kind !== 'performance';
  el('roll-stage').hidden = !hasRoll;
  el('watch').hidden = !video;
  if (video) el('watch').href = 'https://www.youtube.com/watch?v=' + item.videoId;
  el('score-source').href = item.source;
  el('credits-link').hidden = !item.creditsUrl;
  if (item.creditsUrl) el('credits-link').href = item.creditsUrl;
  el('score-source').textContent = item.sourceLabel;
  el('score-description').textContent = item.description;
  el('lesson-credit').textContent = item.credit;
  el('song-title').textContent = item.title;
  el('artist').textContent = item.artist;
  el('mode-label').textContent = item.label;
  el('phrase').hidden = !item.exercise;
  if (item.exercise) el('phrase').textContent = item.exercise.label;
  el('score-status').textContent = hasRoll ? '譜面を読み込み中…' : '';
  document.title = item.title + ' — otoha';
  el('fallback-lesson').hidden = true;
  el('loop-panel').hidden = true;
  el('loop').setAttribute('aria-pressed', 'false');
  el('speed').value = '1';
  el('loop-status').textContent = '';
  status(hasRoll ? '録音を読み込み中…' : '');
  roll.draw(0);
  roll.configure({ notes: [], hand: 'both', camera: item.keyboard });
  for (const button of document.querySelectorAll('[data-hand]')) button.setAttribute('aria-pressed', String(button.dataset.hand === 'both'));
  library();
  transport();
  updateTimeline();
  if (video) openVideo(item, current);
  else openRecording(item, current);
  if (!hasRoll) return;
  try {
    const response = await fetch(item.score);
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!current()) return;
    if (data.recordingId !== item.id || (video ? data.videoId !== item.videoId : new URL(data.media, response.url).href !== new URL(item.media, location.href).href)) throw Error();
    const notes = validateScore(data);
    roll.configure({ notes });
    roll.center();
    scoreReady = true;
    el('score-status').textContent = item.partLabel || '青は左手、緑は右手';
    if (!video && !media.error) status('バーが鍵盤に届いたら弾きます。');
    transport();
  } catch {
    if (current()) {
      el('score-status').textContent = 'この演奏の譜面を読み込めません。ページを再読み込みしてください。';
      transport();
    }
  }
}

el('phrase').onclick = () => {
  const exercise = song.exercise;
  if (!exercise || !ready || !scoreReady) return;
  seek(exercise.start);
  document.querySelector('[data-hand="' + exercise.hand + '"]').click();
  if (song.videoId) player.setPlaybackRate(exercise.speed);
  else media.playbackRate = exercise.speed;
  updateRates();
  if (!looping) el('loop').click();
  el('loop-a').value = exercise.start;
  el('loop-b').value = exercise.end;
  updateLoop();
  play();
};
el('play').onclick = togglePlay;
el('reset').onclick = () => seek(0);
el('step-back').onclick = () => seek(playbackTime() - 5);
el('seek').oninput = () => { dragging = true; el('time').textContent = formatTime(+el('seek').value); };
el('seek').onchange = () => { dragging = false; seek(+el('seek').value); };
el('seek').onblur = el('seek').onpointercancel = () => { dragging = false; };
el('speed').onchange = () => {
  if (!song.videoId) media.playbackRate = +el('speed').value;
  else player.setPlaybackRate(+el('speed').value);
};
el('loop').onclick = () => {
  looping = !looping;
  el('loop').setAttribute('aria-pressed', String(looping));
  el('loop-panel').hidden = !looping;
  if (looping) {
    const end = Math.floor(duration() * 10) / 10;
    const start = clamp(playbackTime(), 0, Math.max(0, end - 0.5));
    el('loop-a').value = start.toFixed(1);
    el('loop-b').value = Math.min(start + 10, end).toFixed(1);
    updateLoop();
  }
};
for (const point of ['a', 'b']) {
  el('set-' + point).onclick = () => { el('loop-' + point).value = (Math.floor(playbackTime() * 10) / 10).toFixed(1); updateLoop(); };
  el('loop-' + point).oninput = updateLoop;
}
for (const button of document.querySelectorAll('[data-hand]')) button.onclick = () => {
  for (const other of document.querySelectorAll('[data-hand]')) other.setAttribute('aria-pressed', String(other === button));
  roll.configure({ hand: button.dataset.hand });
  roll.center();
};
for (const key of ['view', 'labels', 'ahead']) {
  const input = el(key);
  if (input) input.onchange = () => { roll.configure({ [key]: key === 'ahead' ? +input.value : input.value }); roll.center(); };
}
el('return-video').onclick = () => selectSong(song);
el('fallback-lesson').onclick = () => selectSong(songs.find(s => s.kind === 'performance'));
el('library-open').onclick = () => el('library').showModal();
el('library-close').onclick = () => el('library').close();
document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !event.repeat && !el('library').open && !event.target.closest('input,button,textarea,select,a,summary')) {
    event.preventDefault();
    togglePlay();
  }
});

let lastUi = 0;
function frame(now) {
  if (ready) {
    const actual = song.kind === 'paired' && player?.getVideoData?.()?.video_id;
    const different = Boolean(actual && actual !== song.videoId);
    if (otherVideo !== different) {
      otherVideo = different;
      el('return-video').hidden = !different;
      status(different ? '選んだ演奏が始まると譜面が動きます。' : '演奏に合わせて表示しています。');
      transport();
    }
    if (otherVideo) {
      requestAnimationFrame(frame);
      return;
    }
    const time = playbackTime();
    if (scoreReady && time !== roll.time) {
      roll.draw(time);
      if (playing()) roll.follow(time);
    }
    const bounds = looping && loopBounds();
    if (bounds && playing() && time >= bounds.end && now - loopSeekTime > 300) {
      loopSeekTime = now;
      seek(bounds.start);
    }
    if (now - lastUi > 100) { updateTimeline(); lastUi = now; }
  }
  requestAnimationFrame(frame);
}

try {
  const response = await fetch('songs/catalog.json');
  if (!response.ok) throw Error();
  songs = await response.json();
  const initial = new URL(location.href).searchParams.get('song');
  await selectSong(songs.find(s => s.id === initial) || songs[0]);
  requestAnimationFrame(frame);
} catch {
  status('曲を読み込めません。ページを再読み込みしてください。');
}

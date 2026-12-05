import {clamp,formatTime,scoreTime,validateScore,validLoop} from './core.js';
import {PianoRoll} from './roll.js';
const $=id=>document.getElementById(id);
const roll=new PianoRoll($('roll'),$('roll-scroll'));
let catalog=[],song,player,ready=false,failed=false,notesReady=false,videoTime=0,duration=0,state=-1,loop=false,seeking=false,lastUi=0,loadId=0,loopSeekAt=0;
let settings={offset:0,scale:1,ahead:2,labels:'ja',view:'readable'};
function status(id,message,error=false){$(id).textContent=message;$(id).classList.toggle('error',error);}
function save(){try{localStorage.setItem(`otoha:${song.id}`,JSON.stringify(settings));}catch{}}
function loadSettings(){
  const defaults={offset:song.offset||0,scale:song.timeScale||1,ahead:2,labels:'ja',view:'readable'};let stored={};
  try{stored=JSON.parse(localStorage.getItem(`otoha:${song.id}`))||{};}catch{}
  settings={...defaults};
  for(const key of ['offset','scale','ahead'])if(typeof stored[key]==='number'&&Number.isFinite(stored[key]))settings[key]=stored[key];
  settings.offset=clamp(settings.offset,-60,60);settings.scale=clamp(settings.scale,.5,2);
  if(![2,4,6,8].includes(settings.ahead))settings.ahead=2;
  if(['ja','en'].includes(stored.labels))settings.labels=stored.labels;
  if(['readable','fit'].includes(stored.view))settings.view=stored.view;
  applySettings();
}
function applySettings(){for(const id of ['offset','scale','ahead','labels','view'])$(id).value=settings[id];roll.configure({ahead:settings.ahead,labels:settings.labels,view:settings.view});}
function controls(){for(const id of ['play','reset','seek','speed','loop'])$(id).disabled=!ready||failed||!notesReady;}
function showState(s){state=s;const playing=s===1;$('play-icon').textContent=playing?'Ⅱ':'▶';$('play-label').textContent=playing?'一時停止':'再生する';
 const messages={1:'再生中 · 動画に同期しています',2:'一時停止中',3:'動画を読み込んでいます…',0:'再生が終了しました',5:'準備完了 · 再生すると譜面が流れます','-1':'準備完了 · 再生すると譜面が流れます'};
 if(!failed)status('video-status',messages[s]||'YouTubeに接続しました');
}
function playbackRates(){if(!ready)return;const rates=player.getAvailablePlaybackRates();for(const o of $('speed').options)o.disabled=!rates.includes(+o.value);$('speed').value=String(player.getPlaybackRate()||1);}
function errorVideo(code){failed=true;controls();showState(-1);status('video-status',`動画を再生できません（${code}）。ページを再読み込みするか、YouTubeで動画を確認してください。`,true);}
function initYouTube(){
 if(player||!window.YT?.Player||!song)return;
 player=new window.YT.Player('youtube',{videoId:song.videoId,width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,origin:location.origin},events:{
  onReady:()=>{ready=true;failed=false;controls();showState(5);playbackRates();},
  onStateChange:e=>{showState(e.data);if(e.data===1){failed=false;controls();duration=player.getDuration()||0;playbackRates();}if(e.data===0&&loop&&validLoop(+$('loop-a').value,+$('loop-b').value,duration)){seek(+$('loop-a').value);player.playVideo();}},
  onPlaybackRateChange:()=>playbackRates(),onError:e=>errorVideo(e.data),
  onAutoplayBlocked:()=>status('video-status','動画内の再生ボタンを押してください。')
 }});
}
window.onYouTubeIframeAPIReady=initYouTube;
function loadYouTube(){if(window.YT?.Player){initYouTube();return;}const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>errorVideo('接続エラー');document.head.append(s);setTimeout(()=>{if(!ready&&!failed)status('video-status','YouTubeへの接続に時間がかかっています。通信環境を確認して再読み込みしてください。',true);},15000);}
async function loadSong(selected){
 const id=++loadId;song=selected;
 const url=new URL(location.href);url.searchParams.set('song',song.id);history.replaceState(null,'',url);
 $('song-number').textContent=String(catalog.indexOf(song)+1).padStart(2,'0');renderLibrary();notesReady=false;loop=false;failed=false;controls();$('loop').setAttribute('aria-pressed','false');$('loop-panel').hidden=true;videoTime=0;duration=0;
 if(ready){player.pauseVideo();player.cueVideoById(song.videoId);}
 $('song-title').textContent=song.title;$('artist').textContent=song.artist;$('bpm').textContent=song.bpm;$('arrangement').textContent=song.arrangement;
 $('watch').href=`https://www.youtube.com/watch?v=${song.videoId}`;$('score-source').href=song.source;$('score-source').textContent=`${song.sourceLabel} ↗`;$('score-description').textContent=song.description;
 document.title=`${song.title} — otoha`;roll.configure({notes:[]});loadSettings();
 status('score-status','譜面を読み込んでいます…');
 try{
  const res=await fetch(song.score);if(!res.ok)throw Error(`HTTP ${res.status}`);const data=validateScore(await res.json());if(id!==loadId)return;
  roll.configure({notes:data});notesReady=true;roll.center();controls();status('score-status',`${data.length.toLocaleString()}音 · ${song.arrangement}`);
 }catch(e){if(id!==loadId)return;status('score-status',`譜面を読み込めませんでした。再読み込みしてください。 ${e.message}`,true);}
 initYouTube();
}
function renderLibrary(){const list=$('song-list');list.replaceChildren();for(const item of catalog){const b=document.createElement('button');b.textContent=item.title;b.setAttribute('aria-pressed',String(item.id===song?.id));const small=document.createElement('small');small.textContent=item.artist;b.append(small);b.onclick=()=>{if(song?.id!==item.id)loadSong(item);$('library').close();};list.append(b);}}
function seek(t){if(!ready||failed||!Number.isFinite(t))return;videoTime=clamp(t,0,duration||0);player.seekTo(videoTime,true);roll.draw(scoreTime(videoTime,settings.offset,settings.scale));updateTimeline();}
function toggle(){if(!ready||failed||!notesReady)return;if(player.getPlayerState()===1)player.pauseVideo();else{if(player.getPlayerState()===0)seek(loop?+$('loop-a').value:0);player.playVideo();}}
function updateTimeline(){if(!seeking){$('seek').max=duration||1;$('seek').value=videoTime;}$('time').textContent=formatTime(videoTime);$('duration').textContent=duration?formatTime(duration):'—:—';$('seek').setAttribute('aria-valuetext',`${formatTime(videoTime)} / ${formatTime(duration)}`);}
function frame(now){
 if(ready&&!failed){
  // The iframe clock is authoritative, including pauses, buffering, rate changes and native seeks.
  videoTime=Math.max(0,Number(player.getCurrentTime())||0);duration=Number(player.getDuration())||0;
  const a=+$('loop-a').value,b=+$('loop-b').value;
  if(loop&&state===1&&validLoop(a,b,duration)&&videoTime>=b&&now-loopSeekAt>600){loopSeekAt=now;seek(a);}
 }
 if(notesReady)roll.draw(scoreTime(videoTime,settings.offset,settings.scale));
 if(now-lastUi>100){updateTimeline();lastUi=now;}
 requestAnimationFrame(frame);
}
$('play').onclick=toggle;$('reset').onclick=()=>seek(0);
$('seek').onpointerdown=()=>{seeking=true;};$('seek').oninput=()=>{seeking=true;$('time').textContent=formatTime(+$('seek').value);};$('seek').onchange=()=>{seek(+$('seek').value);seeking=false;};$('seek').onblur=()=>{seeking=false;};window.addEventListener('pointerup',()=>{seeking=false;});
$('speed').onchange=()=>{if(ready)player.setPlaybackRate(+$('speed').value);};
for(const b of document.querySelectorAll('[data-hand]'))b.onclick=()=>{for(const other of document.querySelectorAll('[data-hand]'))other.setAttribute('aria-pressed',String(other===b));roll.configure({hand:b.dataset.hand});roll.center();};
for(const id of ['offset','scale','ahead','labels','view'])$(id).onchange=()=>{
 const el=$(id);if(['offset','scale','ahead'].includes(id)){if(!el.checkValidity()||!el.value.trim()){el.value=settings[id];return;}settings[id]=+el.value;}else settings[id]=el.value;
 applySettings();save();if(id==='view')roll.center();
};
$('settings-reset').onclick=()=>{try{localStorage.removeItem(`otoha:${song.id}`);}catch{}loadSettings();};
function checkLoop(){const a=+$('loop-a').value,b=+$('loop-b').value,ok=validLoop(a,b,duration);status('loop-status',ok?`${formatTime(a)} → ${formatTime(b)} を繰り返します`:'BはAより0.5秒以上後で、動画の長さ以内にしてください。',!ok);return ok;}
$('loop').onclick=()=>{loop=!loop;$('loop').setAttribute('aria-pressed',String(loop));$('loop-panel').hidden=!loop;if(loop){$('loop-a').value=videoTime.toFixed(1);$('loop-b').value=Math.min(duration,videoTime+10).toFixed(1);checkLoop();}};
$('set-a').onclick=()=>{$('loop-a').value=videoTime.toFixed(1);checkLoop();};$('set-b').onclick=()=>{$('loop-b').value=videoTime.toFixed(1);checkLoop();};$('loop-a').onchange=$('loop-b').onchange=checkLoop;
$('library-open').onclick=()=>$('library').showModal();$('library-close').onclick=()=>$('library').close();
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)&&!$('library').open){e.preventDefault();toggle();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready)showState(player.getPlayerState());});
try{const res=await fetch('songs/catalog.json');if(!res.ok)throw Error('曲リストの取得に失敗しました。');catalog=await res.json();if(!catalog.length)throw Error('曲がまだ登録されていません。');renderLibrary();await loadSong(catalog.find(item=>item.id===new URL(location.href).searchParams.get('song'))||catalog[0]);loadYouTube();}catch(e){status('score-status',e.message,true);status('video-status','曲の読み込み後に動画を表示します。');}
requestAnimationFrame(frame);

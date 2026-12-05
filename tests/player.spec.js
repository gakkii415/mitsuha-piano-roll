import {test,expect} from '@playwright/test';
async function mockYouTube(page) {
 await page.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:`
 window.YT={Player:class {
 constructor(id,opts){this.time=0;this.state=5;this.rate=1;this.videoId=opts.videoId;this.e=opts.events;window.testPlayer=this;setTimeout(()=>this.e.onReady({target:this}),0);}
 getCurrentTime(){return this.time} getDuration(){return this.videoId==='7HgJIAUtICU'?229:196} getPlayerState(){return this.state}
 getAvailablePlaybackRates(){return [.25,.5,.75,1,1.25,1.5]} getPlaybackRate(){return this.rate}
 setPlaybackRate(r){this.rate=r;this.e.onPlaybackRateChange({data:r})}
 playVideo(){this.state=1;this.e.onStateChange({data:1})} pauseVideo(){this.state=2;this.e.onStateChange({data:2})}
 seekTo(t){this.time=t} cueVideoById(id){this.videoId=id;this.time=0;this.state=5;this.e.onStateChange({data:5})}
 }};window.onYouTubeIframeAPIReady();` }));
}
test('YouTube transport, native seek, buffering, speed, loop and settings follow one clock',async({page})=>{
 await mockYouTube(page);await page.goto('/');await expect(page.locator('#play')).toBeEnabled();
 await expect(page.locator('#score-status')).toContainText('2,700');
 await page.locator('#play').click();await expect(page.locator('#play-label')).toHaveText('一時停止');
 await page.evaluate(()=>window.testPlayer.time=35);await expect(page.locator('#roll')).toHaveAttribute('data-time','35.000');
 await page.locator('#speed').selectOption('0.5');await expect(page.locator('#roll')).toHaveAttribute('data-time','35.000');
 await page.evaluate(()=>{testPlayer.state=3;testPlayer.e.onStateChange({data:3});});await page.waitForTimeout(200);await expect(page.locator('#roll')).toHaveAttribute('data-time','35.000');
 await page.locator('#play').click();await page.locator('#loop').click();await page.evaluate(()=>window.testPlayer.time=46);await expect(page.locator('#roll')).toHaveAttribute('data-time','35.000');
 await page.locator('#loop').click();
 await page.locator('#seek').fill('80');await page.locator('#seek').dispatchEvent('change');await expect(page.locator('#roll')).toHaveAttribute('data-time','80.000');
 await page.locator('#reset').click();await expect(page.locator('#time')).toHaveText('0:00');
 await page.locator('.settings summary').click();await page.locator('#offset').fill('1');await page.locator('#offset').dispatchEvent('change');
 await page.evaluate(()=>testPlayer.time=11);await expect(page.locator('#roll')).toHaveAttribute('data-time','10.000');
 await page.reload();await expect(page.locator('#offset')).toHaveValue('1');
 await page.locator('#library-open').click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('mobile stays inside viewport and scores remain legible with scroll or fit',async({page})=>{
 await mockYouTube(page);await page.goto('/');await expect(page.locator('#play')).toBeEnabled();
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(100);
 expect(await page.locator('#roll-scroll').evaluate(e=>e.scrollLeft)).toBeGreaterThan(100);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 expect(await page.locator('#roll-scroll').evaluate(e=>e.scrollWidth>e.clientWidth)).toBe(true);
 await page.locator('[data-hand="R"]').click();await page.locator('#view').selectOption('fit');
 expect(await page.locator('#roll-scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 await page.screenshot({path:'/tmp/piano-mobile-tested.png',fullPage:true});
});
test('embed errors disable custom controls and explain recovery',async({page})=>{
 await mockYouTube(page);await page.goto('/');await expect(page.locator('#play')).toBeEnabled();
 await page.evaluate(()=>testPlayer.e.onError({data:153}));await expect(page.locator('#play')).toBeDisabled();await expect(page.locator('#video-status')).toContainText('153');await expect(page.locator('#watch')).toHaveAttribute('href',/vnw8zURAxkU/);
});
test('score load failure does not show invented notes or allow playback',async({page})=>{
 await mockYouTube(page);await page.route('**/songs/rolling-girl.json',r=>r.fulfill({status:404,body:'not found'}));await page.goto('/');await expect(page.locator('#score-status')).toContainText('読み込めません');await expect(page.locator('#play')).toBeDisabled();
});
test('song links, library switching and per-song settings select the matching video and score',async({page})=>{
 await mockYouTube(page);await page.goto('/?song=odoriko');await expect(page.locator('#play')).toBeEnabled();
 await expect(page.locator('#song-title')).toHaveText('踊り子');await expect(page.locator('#song-number')).toHaveText('02');
 expect(await page.evaluate(()=>testPlayer.videoId)).toBe('7HgJIAUtICU');await expect(page.locator('#score-status')).toContainText('メロディ＋ベース');
 await page.locator('#play').click();await expect(page.locator('#play-label')).toHaveText('一時停止');
 await page.evaluate(()=>testPlayer.time=60);await expect(page.locator('#roll')).toHaveAttribute('data-time','60.000');
 await page.locator('.settings summary').click();await page.locator('#offset').fill('2');await page.locator('#offset').dispatchEvent('change');
 await page.locator('#library-open').click();await page.getByRole('button',{name:/ローリンガール/}).click();
 await expect(page.locator('#song-title')).toHaveText('ローリンガール');await expect(page.locator('#score-status')).toContainText('2,700');await expect(page.locator('#offset')).toHaveValue('0');
 expect(await page.evaluate(()=>testPlayer.videoId)).toBe('vnw8zURAxkU');await expect(page.locator('#play-label')).toHaveText('再生する');
 await page.locator('#library-open').click();await page.getByRole('button',{name:/踊り子/}).click();
 await expect(page.locator('#offset')).toHaveValue('2');await expect(page).toHaveURL(/song=odoriko/);
 await page.reload();await expect(page.locator('#song-title')).toHaveText('踊り子');
});

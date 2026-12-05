import {JA,EN,black,keyboardLayout,noteRange,visibleNotes,matchesPart} from './core.js';
const colors={L:'#91bdf0',R:'#bcdf85'};
export class PianoRoll {
  constructor(canvas,scroll) {
    this.canvas=canvas;this.scroll=scroll;this.ctx=canvas.getContext('2d');this.notes=[];
    this.hand='both';this.ahead=4;this.labels='ja';this.view='readable';this.time=0;
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(scroll);
  }
  configure(options){Object.assign(this,options);this.resize();}
  resize(){
    const viewportChanged=this.viewport!==this.scroll.clientWidth;this.viewport=this.scroll.clientWidth;
    const [lo,hi]=noteRange(this.notes,this.hand);this.lo=lo;this.hi=hi;
    const count=Array.from({length:hi-lo+1},(_,i)=>i+lo).filter(n=>!black(n)).length;
    const shortScreen = matchMedia("(max-height: 540px) and (orientation: landscape)").matches;
    const readableKey = shortScreen ? 16 : Math.min(27, Math.max(16, this.viewport / 21));
    this.width=this.view==='fit'?this.viewport:Math.max(this.viewport,count*readableKey);
    this.canvas.style.width=`${this.width}px`;this.height=this.canvas.getBoundingClientRect().height;
    const dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(this.width*dpr);this.canvas.height=Math.round(this.height*dpr);this.ctx.setTransform(dpr,0,0,dpr,0,0);
    this.layout=keyboardLayout(lo,hi,this.width);
    this.alignCamera();
    this.draw(this.time);
    if(viewportChanged&&this.notes.length)this.center();
    document.getElementById('range-hint').textContent=this.width>this.scroll.clientWidth+2?'横にスワイプして音域を移動':'バーの下端が線に届いたら弾く';
  }
  alignCamera() {
    const footage = document.getElementById('take-video');
    const frame = document.getElementById('hand-frame');
    if (!this.camera || !frame || !footage || !this.width) return;
    const { first, last, left, right, aspect } = this.camera;
    const physical = keyboardLayout(first, last, 1);
    const before = physical.whites.filter(pitch => pitch < this.lo).length;
    const pictureWidth = this.layout.kw * physical.whites.length / (right - left);
    const height = pictureWidth / aspect;
    frame.classList.add('aligned');
    frame.style.width = this.width + 'px';
    // Omit the lid and lower wrists while retaining the filmed keys.
    frame.style.height = Math.max(60, height * 0.73) + 'px';
    footage.style.width = pictureWidth + 'px';
    footage.style.left = -(before * this.layout.kw + left * pictureWidth) + 'px';
    footage.style.top = -height * 0.13 + 'px';
  }
  follow(time) {
    if (this.view === 'fit' || this.width <= this.viewport || !this.notes.length) return;
    if (this.followAt && time >= this.followAt && time - this.followAt < 0.3) return;
    this.followAt = time;
    const upcoming = visibleNotes(this.notes, time, 1, this.hand);
    if (!upcoming.length) return;
    const keys = upcoming.map(note => this.layout.keys.get(note.n));
    let left = Math.min(...keys.map(k => k.x));
    let right = Math.max(...keys.map(k => k.x + k.w));
    if (right - left > this.viewport - 10) {
      const lead = upcoming.find(note => note.h === 'R') || upcoming[0];
      const key = this.layout.keys.get(lead.n);
      left = key.x; right = key.x + key.w;
    }
    if (left < this.scroll.scrollLeft || right > this.scroll.scrollLeft + this.viewport) {
      this.scroll.scrollLeft = Math.max(0, (left + right - this.viewport) / 2);
    }
  }
  center(){
    const filtered=this.notes.filter(n=>matchesPart(n,this.hand));
    const first=filtered.find(n=>n.t+n.d>this.time);
    const upcoming=filtered.find(n=>n.h==='R'&&n.t+n.d>this.time&&n.t<=this.time+this.ahead)||first;
    const key=this.layout.keys.get(upcoming?.n||60);if(key)this.scroll.scrollLeft=Math.max(0,key.x-this.scroll.clientWidth*.6);
  }
  text(label,x,y,width,size=13){
    const ctx=this.ctx;ctx.font=`600 ${size}px -apple-system, "Noto Sans JP", sans-serif`;ctx.textAlign='center';ctx.textBaseline='bottom';
    // Vertical kana preserves legibility on black keys without shrinking the font.
    if(ctx.measureText(label).width>width-2&&label.length>1){
      [...label].reverse().forEach((ch,i)=>ctx.fillText(ch,x,y-i*(size+1)));
    }else ctx.fillText(label,x,y);
  }
  draw(time){
    this.time=time;const c=this.ctx,w=this.width,h=this.height;if(!w||!h||!this.layout)return;
    const kb=Math.min(88,Math.round(h*.28)),base=h-kb,scale=base/this.ahead,{keys,kw,whites}=this.layout;
    c.clearRect(0,0,w,h);c.fillStyle='#1b211e';c.fillRect(0,0,w,h);
    for(const n of whites){const k=keys.get(n);c.fillStyle=n%12===0?'#252e26':'#1d241f';c.fillRect(k.x,0,k.w,base);c.strokeStyle=n%12===0?'#475448':'#303a32';c.lineWidth=1;c.beginPath();c.moveTo(k.x,0);c.lineTo(k.x,base);c.stroke();}
    const start=Math.floor(time);for(let sec=start;sec<=time+this.ahead;sec++){
      const y=base-(sec-time)*scale;if(y<0||y>base)continue;
      c.strokeStyle='#303b32';c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();
    }
    const active=new Map();const notes=visibleNotes(this.notes,time,this.ahead,this.hand);
    c.save();c.beginPath();c.rect(0,0,w,base);c.clip();
    for(const n of notes){
      const k=keys.get(n.n);if(!k)continue;
      const bottom=base-(n.t-time)*scale,top=base-(n.t+n.d-time)*scale;
      const x=k.x+2,bw=k.w-4,barHeight=Math.max(15,bottom-top-1.5);const isActive=n.t<=time&&time<n.t+n.d;
      // Keep the onset edge exact. Very short notes get a compact labeled head.
      const visualTop=bottom-barHeight;
      c.fillStyle=colors[n.h];c.beginPath();c.roundRect(x,visualTop,bw,barHeight,Math.min(3,bw/3));c.fill();
      c.fillStyle=n.h==='L'?'#bdd8f7':'#e0efbf';c.fillRect(x+1,visualTop+3,2,Math.max(0,barHeight-6));
      const label=(this.labels==='ja'?JA:EN)[n.n%12];
      const size=this.view==='fit'?Math.max(8,Math.min(12,bw*.65)):12;
      c.font=`600 ${size}px -apple-system, "Noto Sans JP", sans-serif`;c.textAlign='center';c.textBaseline='bottom';
      const textY=Math.min(base-3,bottom-2);
      c.strokeStyle=colors[n.h];c.lineWidth=2.5;c.lineJoin='round';
      c.strokeText(label,x+bw/2,textY,Math.max(bw,17));
      c.fillStyle='#10200c';c.fillText(label,x+bw/2,textY,Math.max(bw,17));
      if(isActive)active.set(n.n,colors[n.h]);
    }
    c.restore();
    for(const n of whites){const k=keys.get(n),col=active.get(n);c.fillStyle=col||'#e8ece3';c.fillRect(k.x+1,base,k.w-2,kb-2);c.fillStyle=col||'#b3bcaf';c.fillRect(k.x+1,h-6,k.w-2,4);c.fillStyle='#334032';const label=(this.labels==='ja'?JA:EN)[n%12];this.text(label,k.x+kw/2,h-14,k.w,Math.min(12,kw*.65));if(n%12===0&&kw>20){c.fillStyle='#6e7b68';c.font='9px sans-serif';c.fillText(`C${Math.floor(n/12)-1}`,k.x+kw/2,h-32);}}
    for(const [n,k]of keys)if(k.black){c.fillStyle=active.get(n)||'#101612';c.fillRect(k.x,base,k.w,kb*.61);c.fillStyle=active.has(n)?'#172214':'#b5beb2';this.text((this.labels==='ja'?JA:EN)[n%12],k.x+k.w/2,base+kb*.56,k.w,Math.max(6, Math.min(10,k.w-2)));}
    c.fillStyle='#bcdf85';c.fillRect(0,base-2,w,2);
    for(const [n,col]of active){const k=keys.get(n);c.fillStyle=col;c.globalAlpha=.22;c.fillRect(k.x,base-12,k.w,12);c.globalAlpha=1;}
    this.canvas.dataset.time=time.toFixed(3);this.canvas.dataset.visibleNotes=String(notes.length);
  }
}

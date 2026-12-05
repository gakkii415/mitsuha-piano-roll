export const JA = ['ド','ド♯','レ','レ♯','ミ','ファ','ファ♯','ソ','ソ♯','ラ','ラ♯','シ'];
export const EN = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const black = n => [1,3,6,8,10].includes(n % 12);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const formatTime = s => `${Math.floor(Math.max(0,s)/60)}:${String(Math.floor(Math.max(0,s)%60)).padStart(2,'0')}`;
export function matchesPart(note, part) {
  return part === 'both' || note.h === part || (part === 'melody' && note.melody === true);
}
export function validateScore(data) {
  if (!Array.isArray(data.notes) || !data.notes.length || data.notes.length > 200000) throw Error('譜面の音符データがありません。');
  return data.notes.map(n => {
    if (!Number.isInteger(n.n) || n.n < 21 || n.n > 108 || !Number.isFinite(n.t) || n.t < 0 || !Number.isFinite(n.d) || n.d <= 0 || !['L','R'].includes(n.h)) throw Error('譜面の音符データが不正です。');
    return {...n};
  }).sort((a,b)=>a.t-b.t);
}
export function noteRange(notes, hand = 'both') {
  const filtered = notes.filter(n => matchesPart(n, hand));
  if (!filtered.length) return [48,83];
  let lo=108,hi=21;
  for(const n of filtered){lo=Math.min(lo,n.n);hi=Math.max(hi,n.n);}
  lo=Math.max(21,Math.floor(lo/12)*12);hi=Math.min(108,Math.ceil((hi+1)/12)*12-1);
  while(black(lo))lo--;while(black(hi))hi++;
  return [lo,hi];
}
export function keyboardLayout(lo,hi,width) {
  const whites=[]; for(let n=lo;n<=hi;n++)if(!black(n))whites.push(n);
  const kw=width/whites.length,keys=new Map();
  whites.forEach((n,i)=>keys.set(n,{x:i*kw,w:kw,black:false}));
  for(let n=lo;n<=hi;n++)if(black(n))keys.set(n,{x:keys.get(n-1).x+kw*.68,w:kw*.64,black:true});
  return {keys,kw,whites};
}
export function visibleNotes(notes,time,ahead,hand) {
  return notes.filter(n => n.t<=time+ahead && n.t+n.d>time && matchesPart(n, hand));
}
export function validLoop(a,b,duration) {return Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=duration&&b-a>=.5;}

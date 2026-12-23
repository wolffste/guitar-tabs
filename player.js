import {readSong,score,staff} from './music.js';

const $=id=>document.getElementById(id);
const $$=sel=>Array.from(document.querySelectorAll(sel));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const ink='#173a35', green='#006c56', gold='#ffca53';
const clips={"D2": [0, 3.5], "G2": [3.5, 3.5], "B0": [7.0, 3.5], "B1": [10.5, 3.5], "e0": [14.0, 3.5], "B3": [17.5, 3.5], "e1": [21.0, 3.5], "Am": [24.5, 5], "E": [29.5, 5], "Dm": [34.5, 5]};
const barName=k=>k?'Takt '+k:'Auftakt';
const songId=new URLSearchParams(location.search).get('song')||'';
readSong(songId).then(init).catch(error=>{
  console.error(error);
  $('player').hidden=true;
  $('status').hidden=false;
  $('status').textContent='Dieses Lied konnte nicht geladen werden. Wähle im Songbook ein Lied aus.';
});

function init(song){
  const {beats,barSize,shapes,fingers,prettyChord,lead,span,last,rounds,total,atBar,barOf,
    localTime,roundOf,beatAt,mel,acc,clicks,endNote,allNotes,allStrokes}=score(song);
  const hasChords=acc.length>0;
  document.title=song.title+' · Mein Songbook';
  document.querySelector('h1').textContent=song.title;
  $('subtitle').textContent=['Gitarre',song.key,song.meter.join('/')+'-Takt'].filter(Boolean).join(' · ');
  $('beat').replaceChildren(...Array.from({length:beats},()=>document.createElement('i')));
  $('ending').hidden=!endNote;
  if(endNote)$('ending').firstElementChild.textContent=endNote.n[1];
  $('strumming').textContent=song.strumming||'';
  $('intro').textContent=[song.intro,'Tippe auf eine Zahl, um einen Ton zu hören. Mit Play startest du das Lied.'].filter(Boolean).join(' ');
  $('tip').textContent=song.tip||'';
  $('tip').closest('section').hidden=!song.tip;
  if(song.pdf&&/^[a-zA-Z0-9_/-]+[.]pdf$/.test(song.pdf)){
    const pdf=document.querySelector('.pdf');
    pdf.href=song.pdf;pdf.hidden=false;
  }
  if(!hasChords){
    for(const node of $$('.chordPanel,#chordSheet,.modes,#guide section:nth-of-type(4)'))node.hidden=true;
  }
  $('status').hidden=true;
  $('player').hidden=false;
  function at(seq,t){return seq.find(e=>e.t<=t&&t<e.t+e.d)}
  const noteText=n=>n==='r'?'Pause':n[0]+'-Saite · '+(n[1]==='0'?'leer':n[1]+'. Bund');

  let position=0, bpm=song.bpm, mode=hasChords?'both':'mel', running=false, loopBar=null, metro=false, first=true, finished=false;

  let follow='mel', lastSystem=null, lastPaint='', raf=0, demo=null, demoTimer=0;

  const limits=()=>loopBar===null?[0,total]:[loopBar.start,loopBar.end];
  const unit=()=>30/bpm;
  const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const tag=(x,y,v,s,fill=ink,styles='')=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${s}" ${styles}>${v}</text>`;
  const rect=(x,y,w,h,fill,r=0,cls='')=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const line=(x,y,u,v,col=ink,w=1)=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${col}" stroke-width="${w}"/>`;
  const dot=(x,y,r,f,s='none',sw=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
  const svg=(w,h,src,extras='')=>`<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" ${extras}>${src}</svg>`;
  function createGrids(){
    $('grids').innerHTML=Object.entries(shapes).map(([name,pattern])=>{
      let g='';
      for(let i=0;i<4;i++)g+=line(10,17+i*17,76,17+i*17,ink,i===0?2.8:1);
      for(let i=0;i<6;i++){
        const x=10+i*13.2, f=pattern[i];
        g+=line(x,17,x,68,ink,1);
        if(f==='x')g+=line(x-2.8,4,x+2.8,10,ink,1.7)+line(x-2.8,10,x+2.8,4,ink,1.7);
        if(f==='0')g+=dot(x,7,3.3,'none',ink,1.3);
        if(+f>0){const y=17+(+f-.5)*17;
          g+=dot(x,y,6.6,green)+tag(x,y+3.45,fingers[name][i],10.1,'white')}
      }
      return `<button type="button" data-chord="${name}" title="${prettyChord[name]} anhören" aria-label="${prettyChord[name]} anhören">${name}${svg(86,72,g,'aria-hidden="true"')}</button>`;
    }).join('');
  }
  function drawNeck(n,sym){
    const chord=!!sym&&(demo?.type==='chord'||(!demo&&mode==='acc')), openX=35, frets=[51,131,207,279], ys=i=>32+i*20;
    const markers=chord?[...shapes[sym]].reverse():[...staff].map(s=>n[0]===s?n[1]:null);
    const c=(i)=>markers[i]!=null&&markers[i]!=='x';
    let g=`<defs><linearGradient id="wood" gradientTransform="rotate(90)"><stop stop-color="#f8d69c"/><stop offset="0.48" stop-color="#ffe4b2"/><stop offset="1" stop-color="#f3cc8c"/></linearGradient></defs>`;
    g+=rect(50,24,237,116,'url(#wood)',3);
    [35,91,169,243].forEach((x,i)=>g+=tag(x,14,i,13.5,'#4e7567'));
    frets.forEach((x,i)=>{
      g+=line(x+1.5,24,x+1.5,140,'#73512435',i?3.5:7);
      g+=line(x,24,x,140,i?'#887b61':'#444638',i?2.5:6);
      g+=line(x-.5,24,x-.5,140,i?'#ffefd1':'#fff9e6',i?1.1:3.6);
    });
    g+=dot(243,82,4.4,'#97652855');
    for(let i=0;i<6;i++){
      const y=ys(i),s=staff[i],f=markers[i];
      g+=tag(11,y+4.8,s,14.4,c(i)?green:'#456559');
      g+=line(openX-6,y+1.1,287,y+1.1,'#75562222',1.3+i*.3);
      g+=line(openX-6,y,287,y,c(i)?green:'#705834',c(i)?2.7:1+i*.24);
      if(f==='x')g+=tag(openX,y+5,'×',16,'#846640');
      if(c(i)){
        const x=f==='0'?openX:(frets[+f]+frets[+f-1])/2+7;
        const r=chord?10.3:12.4;
        g+=dot(x,y,r+1.8,'#fff9e8')+dot(x,y,r,green)+tag(x,y+4.8,f,14.3,'white');
      }
    }
    $('neck').innerHTML=svg(288,147,g);
    if(!$('fingerView').hidden)$('fingerView').innerHTML=svg(288,147,g.replaceAll('wood','woodMini'));
  }
  function rest(x,y){
    return `<g class="rest" transform="translate(${x} ${y})"><circle cx="-3.1" cy="-5.5" r="3.1"/><path d="M-5-4Q-2 0 4-6L5.1-9H6.7L1.1 9H-1.6L3-4Q-2 2-5-4Z"/></g>`;
  }
  function makeSystem(track,list,W){
    const isMel=track==='mel',mobile=W<510, L=mobile?23:27, R=W-4, Y=mobile?40:43;
    const gap=mobile?14.1:15.7, end=Y+gap*5, base=end+10, ht=isMel?base+22:end+12;
    const count=list.reduce((s,k)=>s+(k?barSize:lead),0);
    let x=L,back='',staffSvg='',top='',front='',hot='',rhythm='';
    for(let i=0;i<6;i++){
      const y=Y+i*gap;
      staffSvg+=tag(8,y+4.6,staff[i],mobile?13:14.5,'#526f69')+line(L,y,R,y,'#8a9b97',.86+i*.067);
    }
    for(const k of list){
      const len=k?barSize:lead, width=(R-L)*len/count, tail=k===last&&rounds>1?14:0, inset=mobile?6:9;
      const endPad=(!k?Math.min(8,Math.max(1,19-width/8)):Math.min(5,Math.max(0,16-width/16)));
      const dx=(width-tail-inset-endPad)/len;
      const firstT=atBar(k), xp=t=>x+inset+dx*(t-firstT+.5);
      const mid=x+width/2;
      const labelX=k?x:mid;
      back+=`<g data-bar="${k}">${rect(x+1,Y-12,width-2,gap*5+24,'#edf8f2',5,'highlight')}${rect(labelX-(k?11:35),4,k?22:70,22,'#d9f0e5',11,'local')}${tag(labelX,20,k||'Auftakt',k?13:13.6,'#557067','class="barTag"')}</g>`;
      staffSvg+=line(x,Y,x,end,'#34564f',1.5);
      if(k===1&&list.includes(0))staffSvg+=line(x-3,Y,x-3,end,'#34564f',1.15);
      if(k===last&&rounds>1){
        staffSvg+=line(R-6,Y,R-6,end,ink,1.3);
        for(const row of [2,3])staffSvg+=dot(R-12,Y+gap*row,3.5,'white')+dot(R-12,Y+gap*row,2.1,ink);
      }
      let entries=(isMel?mel:acc).filter(e=>e.k===k);
      const chordEntries=acc.filter(e=>e.k===k);
      const chordX=e=>x+(width-tail)*((e.t-firstT+e.d/2)/len);
      for(const ev of chordEntries){
        const cx=isMel?Math.max(x+31,xp(ev.t)):chordX(ev);
        const labelW=15+11*ev.n.length;
        top+=`<g data-harmony="${ev.t}">${rect(cx-labelW/2,2,labelW,26,'#08735f',7,'chordBack')}${tag(cx,21,ev.n,17.4,green,'class="chordLabel"')}</g>`;
      }
      let join=false;
      for(let j=0;j<entries.length;j++){
        const e=entries[j], {t,n,d}=e, next=entries[j+1];
        const xx=isMel?xp(t):chordX(e), slot=Math.min(31,dx*.91);
        const ring=isMel&&t===endNote?.t;
        let content='',pins=rect(xx-slot/2,Y-13,slot,gap*5+26,'#ffecb3',7,'pin');
        let rhythms='';
        if(isMel&&n==='r'){
          const yy=Y+gap*2.5;
          content+=rect(xx-8,yy-11,16,22,'white',4,'cover')+rest(xx,yy);
        }else if(isMel){
          const yy=Y+gap*staff.indexOf(n[0]), size=mobile?18.5:20;
          if(ring)content+=dot(xx,yy,13.1,'white',green,1.8);
          else content+=rect(xx-9,yy-7.5,18,15,'white',3,'cover');
          content+=`<g class="pin">${dot(xx,yy,ring?11.8:12.8,gold)}</g>`+tag(xx,yy+size*.35,n[1],size,ink,'class="fret"');
          const beam=d===1&&next&&next.n!=='r'&&next.d===1&&((t-firstT+1)%4!==0);
          rhythms+=line(xx,base+(d===4?5:0),xx,base+17,ink,1.38);
          if(d===3||d===6)rhythms+=dot(xx+6.6,base+9,2,ink);
          if(beam)rhythms+=rect(xx-.65,base+15,dx+1.3,3.2,ink);
          if(d===1&&!beam&&!join)rhythms+=`<path d="M${xx} ${base+17}c2-6 10-6 7.7-14" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
          join=beam;
        }else{
          [...shapes[n]].reverse().forEach((f,i)=>{
            const yy=Y+gap*i;
            content+=rect(xx-7.8,yy-7,15.6,14,'white',2,'cover')+tag(xx,yy+5.25,f==='x'?'×':f,15.2,ink,'class="fret"');
          });
        }
        back+=`<g data-${track}="${t}">${pins}</g>`;
        front+=`<g data-${track}="${t}">${content}</g>`;
        rhythm+=rhythms;
        let left=j===0?x:isMel?(xp(entries[j-1].t)+xx)*.5:x+(width-tail)*(t-firstT)/len;
        let right=!next?x+width:isMel?(xx+xp(next.t))*.5:x+(width-tail)*(next.t-firstT)/len;
        if(n==='r')continue;
        const desc=barName(k)+', '+(isMel?noteText(n):n);
        hot+=`<g class="hit" tabindex="0" role="button" aria-label="${isMel?'Ton':'Akkord'} ${desc} anhören" data-seek="${t}" data-track="${track}"><title>${desc} anhören</title>${rect(left+1,0,Math.max(1,right-left-2),ht,'transparent',5)}</g>`;
      }
      x+=width;
    }
    staffSvg+=line(R,Y,R,end,ink,list.includes(last)?3.3:1.55);
    const title=list.map(barName).join(', ');
    return svg(W,ht,back+staffSvg+top+rhythm+front+hot,`class="system" aria-label="${title}" role="group"`);
  }
  let currentW=0,cache;
  function drawScores(){
    const W=Math.round($('melRows').clientWidth);
    if(W===currentW||!W)return;
    currentW=W;
    const one=W<Math.max(520,barSize*53);
    const groups=(max,withPickup)=>{
      const rows=[];
      if(withPickup&&lead)rows.push([0]);
      for(let k=1;k<=last;k++){
        const row=rows.at(-1);
        const slots=barSize*max+lead;
        const attach=row?.[0]===0&&W>=Math.max(300,slots*23,96*slots/lead);
        if(!row||row.length>=max+(attach?1:0)||(row[0]===0&&!attach))rows.push([k]);
        else row.push(k);
      }
      return rows;
    };
    const mrows=groups(one?1:2,true);
    const arows=groups(one?2:4,false);
    $('melRows').innerHTML=mrows.map(list=>makeSystem('mel',list,W)).join('');
    $('accRows').innerHTML=arows.map(list=>makeSystem('acc',list,W)).join('');
    cache={bar:$$('[data-bar]'),mel:$$('[data-mel]'),acc:$$('[data-acc]'),chord:$$('[data-harmony]'),grids:$$('[data-chord]')};
    lastSystem=null;lastPaint='';paint();
  }

  // The same audio clock drives the score, the metronome and both guitar parts.
  let ac, loaded, mix, voice, voiceTimer=0, head, offset=0, step=0, future=0, busy=0, previewId=0;
  function audioReady(){
    if(!ac){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context) throw Error('audio');
      ac=new Context({latencyHint:'interactive'});
    }
    const resumed=ac.resume();
    if(!loaded){
      loaded=fetch('guitar.mp3').then(response=>{
        if(!response.ok)throw Error('audio');
        return response.arrayBuffer();
      }).then(bytes=>new Promise((ok,no)=>ac.decodeAudioData(bytes,ok,no))).then(buf=>{
        voice=buf;
        $('error').hidden=true;
      });
    }
    return Promise.all([resumed,loaded]);
  }
  function errorAudio(){
    $('error').textContent='Der Ton konnte nicht starten. Öffne die Seite in einem aktuellen Browser und tippe noch einmal auf Play.';
    $('error').hidden=false;
    loaded=null;running=false;stopSound();paint();
  }
  function channel(){
    const v=ac.createGain();v.connect(ac.destination);return {v,list:[]};
  }
  function endChannel(ch){
    if(!ch)return;
    const now=ac.currentTime;
    ch.v.gain.setTargetAtTime(0,now,.005);
    ch.list.forEach(src=>{try{src.stop(now+.035)}catch{}});
    setTimeout(()=>ch.v.disconnect(),140);
  }
  function playSample(ch,n,when,duration,amplitude,skip=0,pan=0,isChord=false){
    // Retain original recordings. Transpose the nearest sample for new pitches.
    if(isChord){
      if(['Am','Dm','E'].includes(n)&&shapes[n]===({Am:'x02210',Dm:'xx0231',E:'022100'})[n]){
        return playClip(ch,n,1,when,duration,amplitude,skip,pan);
      }
      const strings=[...shapes[n]].flatMap((f,i)=>f==='x'?[]:[staff[5-i]+f]);
      strings.forEach((note,i)=>{
        const delay=i*.016;
        playNote(ch,note,when+Math.max(0,delay-skip),duration-Math.max(0,delay-skip),
          amplitude/Math.sqrt(strings.length),Math.max(0,skip-delay),pan);
      });
    }else playNote(ch,n,when,duration,amplitude,skip,pan);
  }
  const pitch=n=>[64,59,55,50,45,40][staff.indexOf(n[0])]+Number(n[1]);
  const samples=Object.keys(clips).filter(n=>/^[eBGDAE][0-9]$/.test(n));
  function playNote(ch,n,when,duration,amplitude,skip,pan){
    const dist=k=>Math.abs(pitch(k)-pitch(n));
    const nearest=samples.reduce((a,b)=>dist(a)<=dist(b)?a:b);
    playClip(ch,nearest,2**((pitch(n)-pitch(nearest))/12),when,duration,amplitude,skip,pan);
  }
  function playClip(ch,n,rate,when,duration,amplitude,skip,pan){
    const [start,len]=clips[n], space=Math.min(duration+.018,(len-.015)/rate-skip);
    if(space<.028||!ch)return;
    const node=ac.createBufferSource(), gain=ac.createGain();
    const attack=skip>.015?.012:.002;
    const decay=Math.min(.09,space*.24);
    node.buffer=voice;node.connect(gain);
    if(pan&&ac.createStereoPanner){
      const stereo=ac.createStereoPanner();stereo.pan.value=pan;gain.connect(stereo);stereo.connect(ch.v);
    }else gain.connect(ch.v);
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(amplitude,when+attack);
    gain.gain.setValueAtTime(amplitude,when+space-decay);
    gain.gain.linearRampToValueAtTime(0,when+space);
    node.playbackRate.value=rate;
    node.start(when,start+skip*rate,space*rate);
    ch.list.push(node);
    node.onended=()=>{ch.list=ch.list.filter(v=>v!==node);node.disconnect();gain.disconnect()};
  }
  function tick(ch,when,accent){
    const o=ac.createOscillator(),v=ac.createGain();
    o.frequency.setValueAtTime(accent?1510:1020,when);
    o.frequency.exponentialRampToValueAtTime(accent?1170:790,when+.035);
    v.gain.setValueAtTime(.0001,when);
    v.gain.exponentialRampToValueAtTime(.13,when+.002);
    v.gain.exponentialRampToValueAtTime(.0001,when+.064);
    o.connect(v);v.connect(ch.v);o.start(when);o.stop(when+.067);
    ch.list.push(o);o.onended=()=>{ch.list=ch.list.filter(v=>v!==o);o.disconnect();v.disconnect()};
  }
  function schedule(from,to,start){
    const queue=(event,level,pan,isChord=false)=>{
      if(event.t>=to||event.t+event.d<=from||event.n==='r')return;
      const begin=Math.max(event.t,from);
      const len=(Math.min(event.t+event.d,to)-begin)*step;
      const when=start+(begin-from)*step;
      playSample(mix,event.n,when,len,level,(begin-event.t)*step,pan,isChord);
    };
    if(mode!=='acc') for(const e of allNotes)queue(e,1.24,mode==='both'?.10:0);
    if(mode!=='mel') for(const e of allStrokes)queue(e,(mode==='both'?.75:1.45)*(e.soft?.81:1),mode==='both'?-.19:0,true);
    for(const {t,accent} of clicks){
      if(t>=from&&t<to&&(metro||(mode==='acc'&&t<lead)))tick(mix,start+(t-from)*step,accent);
    }
  }
  function fillLoop(){
    if(!running||loopBar===null||!mix)return;
    const [lo,hi]=limits(),span=(hi-lo)*step;
    while(future<ac.currentTime+3){
      if(future>=ac.currentTime-.05)schedule(lo,hi,future);
      future+=span;
    }
  }
  function stopSound(){
    clearInterval(voiceTimer);cancelAnimationFrame(raf);raf=0;
    endChannel(mix);mix=null;
  }
  function timeline(){
    if(!running||!mix)return position;
    const [lo,hi]=limits();
    const now=offset+Math.max(0,ac.currentTime-head)/step;
    return loopBar===null?Math.min(now,hi):lo+((now-lo)%(hi-lo));
  }
  function launch(){
    stopSound();
    if(!voice||!running)return;
    const [lo,hi]=limits();
    if(position>=hi||position<lo)position=lo;
    head=ac.currentTime+.036;offset=position;step=unit();mix=channel();
    schedule(position,hi,head);
    future=head+(hi-position)*step;
    if(loopBar!==null){fillLoop();voiceTimer=setInterval(fillLoop,400)}
    $('error').hidden=true;
    lastPaint='';frame();
  }
  function frame(){
    position=timeline();
    if(loopBar===null&&position>=total){
      position=total;running=false;finished=true;stopSound();lastPaint='';paint();return;
    }
    paint();if(running)raf=requestAnimationFrame(frame);
  }
  function killDemo(){
    previewId++;clearTimeout(demoTimer);
    if(demo){endChannel(demo.ch);demo=null;lastPaint=''}
  }
  async function start(){
    const id=++busy;
    killDemo();
    const [lo,hi]=limits();
    if(position>=hi-.000001||position<lo)position=lo;
    first=false;running=true;finished=false;lastSystem=null;paint();
    try{
      await audioReady();
      if(id===busy&&running)launch();
    }catch{if(id===busy)errorAudio()}
  }
  function pause(){
    ++busy;
    position=timeline();running=false;
    stopSound();lastPaint='';paint();
  }
  function toggle(){running?pause():start()}
  function goHome(){
    const resume=running;
    pause();killDemo();loopBar=null;position=0;first=true;finished=false;lastSystem=null;lastPaint='';
    if(resume)start();else{paint();reveal(follow==='acc'?$('accRows').firstElementChild:$('melRows').firstElementChild)}
  }
  async function audition(n,type='chord',t=null){
    if(running)pause();killDemo();const id=previewId;
    try{
      await audioReady();if(id!==previewId)return;
      const ch=channel();demo={ch,n,type,t};playSample(ch,n,ac.currentTime+.008,2.1,type==='note'?1.24:1.45,0,0,type==='chord');
      lastPaint='';paint();
      demoTimer=setTimeout(()=>{if(id===previewId){killDemo();paint()}},2120);
    }catch{errorAudio()}
  }
  function auditionHit(t,track){
    const event=at(track==='mel'?mel:acc,t);
    if(!event||event.n==='r')return;
    audition(event.n,track==='mel'?'note':'chord',t);
  }
  function setTempo(value){
    position=timeline();
    bpm=clamp(Math.round(value),40,160);
    $('bpm').textContent=bpm;$('slider').value=bpm;
    $('showBpm').textContent=bpm+' BPM';
    $('slower').disabled=bpm===40;$('faster').disabled=bpm===160;
    if(running)launch();else paint();
  }
  function selectMode(value,restart=true){
    if(restart)position=timeline();
    killDemo();
    mode=value;follow=value==='acc'?'acc':'mel';
    $('chordSheet').style.order=value==='acc'?'-1':'1';
    $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    lastPaint='';lastSystem=null;
    if(restart){if(running)launch();else paint()}
    if(restart&&!running){
      const e=(follow==='acc'?$('accRows'):$('melRows')).firstElementChild;
      if(e&&e.getBoundingClientRect().top<$('play').getBoundingClientRect().bottom)reveal(e);
    }
  }
  function switchLoop(){
    killDemo();
    position=timeline();
    if(loopBar===null){
      const p=Math.min(total-.001,position);
      let k=barOf(localTime(p));
      if(k===0&&mode==='acc')k=1;
      const start=roundOf(p)*span+atBar(k);
      loopBar={start,end:Math.min(total,start+(k?barSize:lead))};
      position=start;finished=false;first=position===0;
    }else loopBar=null;
    lastSystem=null;lastPaint='';if(running)launch();else paint();
  }

  function reveal(el){
    if(!el)return;
    const deck=$('progress').closest('.deck');
    const top=getComputedStyle(deck).position==='sticky'?deck.offsetHeight+20:8;
    const box=el.getBoundingClientRect();
    if(box.top<top-4||box.bottom>window.innerHeight-12){
      const space=Math.max(0,window.innerHeight-top-box.height);
      const y=window.scrollY+box.top-top-Math.min(space*.21,84);
      window.scrollTo({top:Math.max(0,y),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  function refreshTime(){
    const [lo,hi]=limits();
    const pc=100*(position-lo)/(hi-lo);
    const dur=Math.round((hi-lo)*unit());
    const elapsed=finished?dur:Math.floor((position-lo)*unit());
    const progress=$('progress');
    if($('elapsed').textContent!==fmt(elapsed)||$('duration').textContent!==fmt(dur)||!progress.hasAttribute('aria-valuetext')){
      $('elapsed').textContent=fmt(elapsed);$('duration').textContent=fmt(dur);
      progress.setAttribute('aria-valuetext',fmt(elapsed)+' von '+fmt(dur));
    }
    if(+progress.min!==lo)progress.min=lo;
    if(+progress.max!==hi)progress.max=hi;
    progress.value=position;progress.style.setProperty('--pc',clamp(pc,0,100)+'%');
  }
  function paint(){
    refreshTime();if(!cache)return;
    const p=Math.min(total-.0001,position);
    const t=first&&position===0?(mel.find(e=>e.n!=='r')?.t??0):localTime(p);
    const k=barOf(t),m=at(mel,t),c=at(acc,t);
    const nt=m?m.n:'r',sym=demo?.type==='chord'?demo.n:c?.n||null;
    const slot=Math.floor(t);
    const key=[slot,mode,running,first,finished,loopBar,demo?.n,metro,roundOf(p)].join('/');
    if(lastPaint===key)return;
    lastPaint=key;
    const bn=barName(k);
    let title=noteText(nt);
    if(demo?.type==='note')title=noteText(demo.n);
    else if(demo?.type==='chord'||(mode==='acc'&&sym))title=prettyChord[sym]+' · '+sym;
    else if(mode==='acc')title='Pause';
    $('noteLabel').textContent=title;
    $('barLabel').textContent=demo?'Anhören':bn;
    $('smallBar').textContent=demo?'Anhören':bn;
    $('smallNote').textContent=title;
    $('smallChord').textContent=mode==='acc'||demo?'':(sym||'');
    $('whichRound').textContent=loopBar!==null?bn+' ↻':(finished?'Geschafft!':rounds===1?bn:'Runde '+(roundOf(p)+1)+' von '+rounds);
    $('play').classList.toggle('playing',running);
    $('play').setAttribute('aria-label',running?'Pause':finished?'Noch einmal abspielen':'Abspielen');
    $('play').title=running?'Pause (Leertaste)':'Abspielen (Leertaste)';
    $('click').setAttribute('aria-pressed',String(metro));$('loop').setAttribute('aria-pressed',String(loopBar!==null));
    $('loop').title=loopBar===null?'Den aktuellen Takt wiederholen':'Wiederholung verlassen';
    const bet=first||finished||demo?-1:beatAt(t);
    [...$('beat').children].forEach((b,i)=>b.classList.toggle('now',i===bet));
    drawNeck(demo?.type==='note'?demo.n:mode==='acc'&&!sym?'r':nt,demo?.type==='note'?null:sym);
    cache.grids.forEach(b=>{
      b.classList.toggle('active',b.dataset.chord===sym&&!demo);
      b.classList.toggle('audition',demo?.type==='chord'&&b.dataset.chord===demo.n);
    });
    cache.bar.forEach(b=>{
      b.classList.toggle('isBar',Number(b.dataset.bar)===(demo?.t!=null?barOf(demo.t):k));
      b.classList.toggle('playing',running);
    });
    cache.chord.forEach(b=>b.classList.toggle('onChord', +b.dataset.harmony===(demo?demo.type==='chord'?demo.t:null:c?.t)));
    let cur;
    for(const name of ['mel','acc']){
      const e=name==='acc'?c:m;
      for(const node of cache[name]){
        const selected=demo?(demo.type===(name==='mel'?'note':'chord')?demo.t:null):e?.t;
        const lit=Number(node.dataset[name])===selected;
        node.classList.toggle('lit',lit);
        if(name===follow&&lit)cur=node.closest('svg');
      }
    }
    if(!cur&&follow==='acc')cur=$('accRows').firstElementChild;
    if(running&&cur&&cur!==lastSystem){lastSystem=cur;reveal(cur)}
  }
  $('smallLive').onclick=()=>{
    const opening=$('fingerView').hidden;
    $('fingerView').hidden=!opening;
    $('smallLive').setAttribute('aria-expanded',String(opening));
    $('smallLive').setAttribute('aria-label',opening?'Griffbrett ausblenden':'Griffbrett einblenden');
    lastSystem=null;lastPaint='';paint();
    if(!running&&opening&&position>0){
      const cur=document.querySelector('[data-'+follow+'].lit');reveal(cur?.closest('svg'));
    }
  };
  function closeTempo(){$('tempoPop').hidden=true;$('tempo').setAttribute('aria-expanded','false')}
  $('tempo').onclick=()=>{
    const isHidden=$('tempoPop').hidden;$('tempoPop').hidden=!isHidden;
    $('tempo').setAttribute('aria-expanded',String(isHidden));
  };
  document.addEventListener('click',e=>{if(!e.target.closest('.temposet'))closeTempo()});
  $('slower').onclick=()=>setTempo(bpm-5);$('faster').onclick=()=>setTempo(bpm+5);
  $('slider').oninput=e=>setTempo(Number(e.target.value));
  $$('[data-tempo]').forEach(b=>b.onclick=()=>{setTempo(Number(b.dataset.tempo));closeTempo()});
  $('play').onclick=toggle;$('restart').onclick=goHome;
  $('loop').onclick=switchLoop;
  $('click').onclick=()=>{
    position=timeline();metro=!metro;
    if(running)launch();else paint();
  };
  $('progress').oninput=e=>{
    killDemo();first=false;finished=false;
    position=clamp(Number(e.target.value),limits()[0],limits()[1]-.001);
    lastPaint='';
    if(running)launch();else{paint();const cur=document.querySelector('[data-'+follow+'].lit');reveal(cur?.closest('svg'))}
  };
  $$('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
  $('help').onclick=()=>{if(running)pause();$('guide').showModal()};
  $('dismiss').onclick=()=>$('guide').close();
  $('guide').addEventListener('click',e=>{if(e.target===$('guide')){
    const {left,right,top,bottom}=$('guide').getBoundingClientRect();
    if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)$('guide').close()
  }});
  document.addEventListener('keydown',e=>{
    if($('guide').open)return;
    if(e.key==='Escape'){closeTempo();return}
    if((e.key==='Enter'||e.code==='Space')&&e.target.closest('.hit')){
      const hit=e.target.closest('.hit');e.preventDefault();auditionHit(+hit.dataset.seek,hit.dataset.track);return;
    }
    if(e.target.closest('input,button,a')||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.key==='Home'){e.preventDefault();goHome()}
  });
  document.addEventListener('click',e=>{
    const hit=e.target.closest('.hit');
    if(hit)auditionHit(+hit.dataset.seek,hit.dataset.track);
  });
  window.addEventListener('pagehide',()=>{if(running)pause();killDemo();paint()});
  setTempo(song.bpm);
  createGrids();
  $$('[data-chord]').forEach(b=>b.onclick=()=>audition(b.dataset.chord));
  function layout(){
    document.documentElement.style.setProperty('--deckH',document.querySelector('.deck').offsetHeight+'px');
    drawScores();
  }
  layout();
  if(window.ResizeObserver){
    const resizer=new ResizeObserver(layout);
    resizer.observe($('melRows'));resizer.observe(document.querySelector('.deck'));
  }else window.addEventListener('resize',layout);
}

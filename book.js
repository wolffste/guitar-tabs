import {readJSON,readSong} from './music.js';

const notice=document.querySelector('#notice');
const list=document.querySelector('#songs');
const search=document.querySelector('#query');
function card(song){
  const element=document.querySelector('#sheet').content.firstElementChild.cloneNode(true);
  const find=selector=>element.querySelector(selector);
  find('.open').href='play.html?song='+song.id;
  find('.open').textContent=song.title;
  const count=song.bars.length;
  find('.meta').textContent=[count+(count===1?' Takt':' Takte'),song.key,song.meter.join('/')+'-Takt',song.bpm+' BPM'].filter(Boolean).join('  ·  ');
  for(const name of new Set(song.bars.flatMap(b=>b.chords||[]))){
    const chord=document.createElement('span');
    chord.textContent=name;
    find('.chords').append(chord);
  }
  if(song.cover&&/^[a-z0-9_-]+[.](svg|webp|jpg|png)$/.test(song.cover)){
    const cover=find('img');
    cover.src=song.cover;
    cover.className='art';
    cover.onerror=()=>{cover.onerror=null;cover.className='';cover.src='guitar.svg'};
  }
  if(song.pdf&&/^[a-zA-Z0-9_/-]+[.]pdf$/.test(song.pdf)){
    const link=find('.print');
    link.href=song.pdf;
    link.hidden=false;
    link.setAttribute('aria-label',song.title+' – Notenblatt als PDF öffnen');
  }
  return element;
}

async function library(){
  const ids=await readJSON('songs/index.json');
  const results=await Promise.allSettled(ids.map(readSong));
  const songs=results.filter(item=>item.status==='fulfilled').map(item=>item.value);
  const cards=songs.map(card);
  list.replaceChildren(...cards);
  document.querySelector('#searchBox').hidden=songs.length<4;
  function filter(){
    const term=search.value.trim().toLocaleLowerCase('de');
    cards.forEach((element,i)=>element.hidden=!songs[i].title.toLocaleLowerCase('de').includes(term));
    notice.textContent=cards.every(e=>e.hidden)&&term?'Kein Lied gefunden.':
      songs.length<ids.length?'Einige Lieder konnten nicht geladen werden. Lade die Seite bitte neu.':
      !songs.length?'Noch keine Lieder vorhanden.':'';
    notice.hidden=!notice.textContent;
  }
  filter();
  search.oninput=filter;
}
library().catch(()=>{notice.textContent='Das Songbook konnte nicht geladen werden. Bitte lade die Seite neu.'});

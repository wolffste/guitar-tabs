// Durations are eighth notes, tempo is in quarter notes per minute.
export async function readJSON(path){
  const response=await fetch(path,{cache:'no-cache'});
  if(!response.ok) throw Error(path);
  return response.json();
}
export async function readSong(id){
  if(!/^[a-z0-9-]+$/.test(id))throw Error('Ungültiger Liedname');
  const song=await readJSON('songs/'+id+'.json');
  if(!song.title || !song.bars?.length || !song.meter || !song.bpm)throw Error(id);
  return {...song,id};
}

export const staff='eBGDAE';
export function score(song){
  const {bars, pickup=[], rounds=1, omitLast=0, meter, shapes={}, fingers={}, chordNames={}}=song;
  const beats=meter[0], beatSize=8/meter[1], barSize=beats*beatSize;
  const duration=items=>items.reduce((sum,[,d])=>sum+d,0);
  const lead=duration(pickup), last=bars.length, span=last*barSize;
  const total=lead+rounds*span-omitLast;
  const atBar=k=>k===0?0:lead+(k-1)*barSize;
  const barOf=t=>t<lead?0:Math.min(last,1+Math.floor((t-lead)/barSize));
  const roundOf=p=>Math.max(0,Math.floor((p-lead)/span));
  const localTime=p=>p-roundOf(p)*span;
  const beatAt=t=>Math.floor((t-lead+barSize)%barSize/beatSize);
  const mel=[], acc=[], strokes=[], clicks=[];
  const prettyChord={};
  if(!Number.isInteger(rounds)||rounds<1||lead>=barSize||omitLast<0||omitLast>=barSize||
     !Number.isInteger(beats)||beats<1||![4,8].includes(meter[1]))throw Error('Taktart oder Wiederholung');
  for(const [name,shape] of Object.entries(shapes)){
    if(!/^[A-GH][a-zA-Z0-9#♭+/-]{0,7}$/.test(name)||!/^[x0-3]{6}$/.test(shape)||!/[0-3]/.test(shape))throw Error('Griff '+name);
    if(fingers[name]&&!/^[1-4-]{6}$/.test(fingers[name]))throw Error('Fingersatz '+name);
    prettyChord[name]=chordNames[name]||name;
    fingers[name]??='------';
  }
  function notes(items,k){
    let t=atBar(k);
    for(const [n,d] of items){
      if(!/^(r|[eBGDAE][0-3])$/.test(n)||!Number.isInteger(d)||d<1)throw Error('Note in Takt '+k);
      mel.push({k,t,n,d});
      t+=d;
    }
  }
  notes(pickup,0);
  bars.forEach(({notes:items,chords=[]},i)=>{
    const k=i+1;
    if(duration(items)!==barSize)throw Error('Länge von Takt '+k);
    notes(items,k);
    chords.forEach((n,j)=>{
      if(!Object.hasOwn(shapes,n)||barSize%chords.length)throw Error('Akkord in Takt '+k);
      const d=barSize/chords.length;
      const event={n,k,t:atBar(k)+j*d,d};
      acc.push(event);
      if(chords.length===1&&beats===4&&meter[1]===4){
        strokes.push({...event,d:d/2},{...event,t:event.t+d/2,d:d/2,soft:true});
      }else strokes.push(event);
    });
  });
  const expand=events=>Array.from({length:rounds},(_,r)=>
    events.filter(e=>!r||e.k).map(e=>({...e,t:e.t+r*span}))).flat()
    .filter(e=>e.t<total).map(e=>({...e,d:Math.min(e.d,total-e.t)}));
  for(let t=lead%beatSize;t<total;t+=beatSize)clicks.push({t,accent:(t-lead)%barSize===0});
  const endNote=omitLast?mel.find(e=>e.t+e.d===lead+span-omitLast):null;
  if(omitLast&&(!endNote||endNote.n==='r'))throw Error('Schlusston');
  return {beats,barSize,shapes,fingers,prettyChord,lead,span,last,rounds,total,atBar,barOf,
    localTime,roundOf,beatAt,mel,acc,clicks,endNote,allNotes:expand(mel),allStrokes:expand(strokes)};
}

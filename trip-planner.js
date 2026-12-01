// Coordinates use the estate illustration. Walking lengths are fictional demo metres.
const tripPlaces = Object.fromEntries(Object.entries(errandPlaces).map(([id,place])=>
  [id,{label:place.name,x:place.x,y:place.y}]));
Object.assign(tripPlaces,{
  d:{label:'Block D lobby',x:476,y:342},
  k:{label:'Block K lobby',x:66,y:118},
  'market-gate':{label:'Path beside the supermarket',x:259,y:355}
});

const tripDistances = (()=>{
  const links = [
    ['market-gate','market',60], ['market-gate','c',165], ['market','c',190],
    ['market','courtyard',200], ['market','d',300], ['c','courtyard',260],
    ['a','k',150], ['a','c',340], ['a','courtyard',250], ['a','library',235],
    ['courtyard','library',260], ['courtyard','b',245], ['courtyard','d',285],
    ['b','library',270], ['b','d',310]
  ];
  const ids=Object.keys(tripPlaces);
  const lengths=Object.fromEntries(ids.map(from=>[from,Object.fromEntries(ids.map(to=>[to,from===to?0:Infinity]))]));
  for(const [from,to,metres] of links)lengths[from][to]=lengths[to][from]=metres;
  for(const through of ids){
    for(const from of ids){
      for(const to of ids)lengths[from][to]=Math.min(lengths[from][to],lengths[from][through]+lengths[through][to]);
    }
  }
  return lengths;
})();

function tripDistance(from,to) {
  return tripDistances[from]?.[to] ?? Infinity;
}

function tripDirection(from,to) {
  if(from===to)return 'here';
  const dx=tripPlaces[to].x-tripPlaces[from].x, dy=tripPlaces[to].y-tripPlaces[from].y;
  const octant=Math.round(Math.atan2(dx,-dy)/(Math.PI/4));
  return ['north','north-east','east','south-east','south','south-west','west','north-west'][(octant+8)%8];
}

function nearbyTripPlaces(from) {
  return ['market','library','courtyard'].map(id=>({id,metres:tripDistance(from,id)}))
    .sort((first,second)=>first.metres-second.metres);
}

function tripWalkingMetres(stops) {
  return stops.slice(1).reduce((metres,to,i)=>metres+tripDistance(stops[i],to),0);
}

function rankedTripRequests(requests,{start,stop,home,preferStop,shopping}) {
  const direct=tripWalkingMetres(stop?[start,stop,home]:[start,home]);
  if(!Number.isFinite(direct))return [];
  const ignore=new Set(['a','an','and','the','of','to','for','some','buy','get','pick','up','need','my','at']);
  const items=[...new Set((shopping||'').toLowerCase().match(/[a-z]+/g)||[])].filter(word=>!ignore.has(word));
  const results=[];
  for(const request of requests){
    if(request.phase!=='open')continue;
    const route=Object.hasOwn(errandPaths,request.key)?errandPaths[request.key]:null;
    // A posted request only confirms the selected place (or its home lobby).
    // The seed errands additionally specify the order of pickup and drop-off.
    const destination=request.destination && request.destination!=='lobby'?request.destination:request.block?.toLowerCase();
    const required=route?[route.from,route.to]:[destination];
    if(required.some(id=>!Object.hasOwn(tripPlaces,id)))continue;
    let bestVia=[], bestMetres=Infinity;
    // Insert the volunteer's own stop before, between or after the required visits.
    for(let index=0;index<=(stop?required.length:0);index++){
      const visits=required.slice();
      if(stop)visits.splice(index,0,stop);
      const via=[start,...visits,home].filter((id,i,all)=>i===0 || id!==all[i-1]);
      const metres=tripWalkingMetres(via);
      if(metres<bestMetres || (metres===bestMetres && via.length<bestVia.length)){
        bestVia=via;bestMetres=metres;
      }
    }
    const words=(request.title+' '+request.description).toLowerCase().match(/[a-z]+/g)||[];
    const itemMatches=items.filter(item=>words.some(word=>word===item || word===item+'s' || word+'s'===item));
    results.push({request,metres:bestMetres,extra:bestMetres-direct,via:bestVia,
      sameStop:Boolean(stop && required.includes(stop)),itemMatches,firstLeg:tripDistance(start,required[0])});
  }
  return results.sort((a,b)=>(preferStop?Number(b.sameStop)-Number(a.sameStop):0) ||
    a.extra-b.extra || b.itemMatches.length-a.itemMatches.length || a.firstLeg-b.firstLeg);
}

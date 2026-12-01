// Walking lengths are fictional demo metres.
const tripPlaces = Object.fromEntries(Object.entries(errandPlaces).map(([id,place])=>
  [id,{label:place.name}]));
Object.assign(tripPlaces,{
  d:{label:'Block D lobby'},
  k:{label:'Block K lobby'},
  'market-gate':{label:'Path beside the supermarket'}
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

function nearestOpenRequests(requests,start) {
  const matches=[];
  for(const request of requests){
    if(request.phase!=='open')continue;
    const route=Object.hasOwn(errandPaths,request.key)?errandPaths[request.key]:null;
    const visit=request.destination && request.destination!=='lobby'?request.destination:request.block?.toLowerCase();
    const place=route?route.from:visit;
    const metres=tripDistance(start,place);
    if(Number.isFinite(metres))matches.push({request,place,metres});
  }
  return matches.sort((a,b)=>a.metres-b.metres || a.request.title.localeCompare(b.request.title));
}

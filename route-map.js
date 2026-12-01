// Coordinates follow the paths in the 3:2 Fernleaf Court illustration.
const errandPlaces = {
  market: {name:'Fernleaf Supermarket', icon:'basket', x:288, y:348, details:'market'},
  library: {name:'Fernleaf Library', icon:'book', x:309, y:45, details:'library'},
  courtyard: {name:'Sheltered courtyard', icon:'shelter', x:305, y:219, details:'courtyard'},
  a: {name:'Block A lobby', icon:'block', x:162, y:143},
  b: {name:'Block B lobby', icon:'block', x:460, y:153},
  c: {name:'Block C lobby', icon:'block', x:157, y:348}
};
const errandPaths = {
  groceries: {from:'market',to:'a',path:'M288 348 L283 302 Q280 287 251 281 Q224 276 219 258 L178 205 Q164 189 176 162 L162 143', arrow:[199,232,-128]},
  books: {from:'b',to:'library',path:'M460 153 L439 167 Q431 171 422 167 L382 148 Q364 137 340 130 L318 122 Q311 119 311 104 L309 45', arrow:[385,149,-154]},
  chair: {from:'c',to:'courtyard',path:'M157 348 L177 351 Q190 352 201 347 L231 335 Q239 330 242 312 L250 285 Q252 277 271 267 L292 251 Q301 244 305 219', arrow:[246,299,-73]}
};
function errandPlaceIcon(kind) {
  const paths = {
    basket:'<path d="m3 10 2 10h14l2-10zM2 10h20M7 10l4-6m6 6-4-6M9 13v4m6-4v4"/>',
    book:'<path d="M12 6C9 4 5 4 2 5v13c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v13"/>',
    shelter:'<path d="m2 11 10-7 10 7H2Zm3 1v8m14-8v8M3 20h18"/>',
    block:'<path d="M5 21V3h14v18M3 21h18m-11 0v-5h4v5M8 7h2m4 0h2m-8 4h2m4 0h2"/>'
  };
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg>';
}
function errandMapPin(place, state) {
  const pin='class="errand-pin '+state+'" style="left:'+place.x/6+'%;top:'+place.y/4+'%"';
  if(place.details)return '<button '+placeControl(place)+' '+pin+' aria-label="Explore '+place.name+'" title="Explore '+place.name+'">'+errandPlaceIcon(place.icon)+'</button>';
  return '<span '+pin+' aria-hidden="true">'+errandPlaceIcon(place.icon)+'</span>';
}
function placeControl(place) {
  return 'type="button" data-place="'+place.details+'" aria-haspopup="dialog" aria-controls="place-dialog"';
}
function estateLandmarks() {
  const places=[errandPlaces.market,errandPlaces.library,errandPlaces.courtyard];
  const key=places.map(p=>p.details?'<button '+placeControl(p)+'>'+errandPlaceIcon(p.icon)+p.name+'</button>':'<span>'+errandPlaceIcon(p.icon)+p.name+'</span>');
  return '<div class="estate-landmarks">'+places.map(p=>errandMapPin(p,'landmark')).join('')+'</div>'+
    '<figcaption class="estate-key">'+key.join('')+'</figcaption>';
}
function errandRouteMap(key,stage) {
  const route=errandPaths[key];
  if(!route)return '';
  const from=errandPlaces[route.from], to=errandPlaces[route.to];
  const collected=['delivery','handover','done'].includes(stage);
  const firstState=collected?'visited':stage==='preview'?'planned':'target';
  const lastState=stage==='done'?'visited':collected?'target':'planned';
  const labels={
    preview:['Pick up','Deliver to'], pickup:['Next · pick up','Deliver to'],
    collect:['At pickup','Deliver to'], delivery:['Collected','Next · deliver'],
    handover:['Collected','At destination'], done:['Collected','Delivered']
  };
  const [pickupLabel,deliveryLabel]=labels[stage]||labels.preview;
  const [x,y,angle]=route.arrow;
  const line='<svg class="errand-path" viewBox="0 0 600 400" aria-hidden="true">'+
    '<path class="route-edge" d="'+route.path+'"/><path class="route-line" d="'+route.path+'"/>'+
    '<g transform="translate('+x+' '+y+') rotate('+angle+')"><path class="route-arrow" d="M-9 -7 1 0 -9 7"/></g></svg>';
  const stop=(place,label,state)=>{
    const name=place.details?'<button class="stop-place" '+placeControl(place)+'>'+place.name+'</button>':'<strong>'+place.name+'</strong>';
    return '<li class="'+state+'"><span class="route-stop-icon" aria-hidden="true">'+errandPlaceIcon(place.icon)+'</span><span><small>'+label+'</small>'+name+'</span></li>';
  };
  return '<figure class="errand-route" aria-label="Route from '+from.name+' to '+to.name+'"><div class="errand-art'+(collected?' collected':'')+'">'+
    '<img src="'+estateImage+'" alt="">'+line+errandMapPin(from,firstState)+errandMapPin(to,lastState)+'</div>'+
    '<figcaption><ol class="route-stops">'+stop(from,pickupLabel,firstState)+stop(to,deliveryLabel,lastState)+'</ol></figcaption></figure>';
}

const placeGuides = {
  market: {
    image:'market-interior.webp', alt:'A neighbourhood supermarket interior',
    intro:'Check today’s demo stock before you pack Aisha’s bag.',
    section:'On the shelves',
    rows:[['Regular milk · 1 carton','Out of stock'],['Oat milk · 1 carton','Available'],['Eggs · box of 6','Available'],['Bread · 1 loaf','Available']],
    note:'Aisha asked for regular milk. Check with her before choosing oat milk, or leave the milk out and bring the eggs and bread.'
  },
  library: {
    image:'library-interior.webp', alt:'A neighbourhood library interior',
    intro:'A neighbourhood library with a reading room and book returns.',
    section:'Find your way',
    rows:[['Bookshelves and reading area','Inside'],['Help desk','Inside'],['Book returns box','Outside the main entrance']],
    note:'Returning Ben’s books? Bring both books to the box outside the main entrance and slide them through the slot one at a time.'
  },
  courtyard: {
    get image(){ return estateImage; }, alt:'Illustrated overview of the shared courtyard between the four blocks of Fernleaf Court',
    intro:'Neighbours meet at the long table in the sheltered courtyard.',
    section:'Getting there',
    rows:[['Start','Block C lift lobby'],['Walk','Follow the covered path'],['Meeting point','Long table in the courtyard']],
    note:'Helping Priya? Collect the folding chair from her at Block C, walk over together and set it beside the long table.'
  }
};
const placeDialog=document.querySelector('#place-dialog');
let placeOpener;
document.addEventListener('click',event=>{
  const trigger=event.target.closest('button[data-place]');
  if(!trigger || !Object.hasOwn(placeGuides,trigger.dataset.place))return;
  const key=trigger.dataset.place;
  const guide=placeGuides[key];
  placeOpener=trigger;
  placeDialog.querySelector('h2').textContent=errandPlaces[key].name;
  placeDialog.querySelector('.place-content').innerHTML='<img class="place-photo" src="'+guide.image+'" alt="'+guide.alt+'">'+
    '<p>'+guide.intro+'</p><h3>'+guide.section+'</h3><dl class="place-rows">'+
    guide.rows.map(([item,status])=>'<div><dt>'+item+'</dt><dd'+(status==='Out of stock'?' class="unavailable"':'')+'>'+status+'</dd></div>').join('')+
    '</dl><p class="place-note">'+guide.note+'</p>';
  placeDialog.showModal();
});
placeDialog.addEventListener('close',()=>{
  if(placeOpener?.isConnected)placeOpener.focus({preventScroll:true});
  placeOpener=null;
});

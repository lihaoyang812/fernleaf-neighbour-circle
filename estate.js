const estateImage = 'estate.webp';
const homes = {
  A: 'Aisha', B: 'Ben', C: 'Priya', D: 'Ravi', K: 'Block K resident'
};
const streets = {A:'Fernleaf Lane', B:'Fernleaf Lane', C:'Tembusu Walk', D:'Tembusu Walk', K:'Fernleaf Lane'};
const seeds = [
  {key:'groceries', block:'A', title:'Pick up a few groceries', description:'Pick up a carton of milk, six eggs and a loaf of bread from the neighbourhood supermarket.', due:'7 pm', total:20, extra:5},
  {key:'books', block:'B', title:'Return two library books', description:'Collect two books from the Block B lobby, then drop them in the neighbourhood library return box.', due:'7:30 pm', total:28, extra:12},
  {key:'chair', block:'C', title:'Carry a folding chair', description:'Meet Priya in the lobby and help carry a lightweight folding chair to the sheltered courtyard for a neighbours’ gathering.', due:'6:30 pm', total:10, extra:5}
];
const routes = {
  groceries: {
    pickup:'Fernleaf Supermarket', destination:'Block A lobby',
    walkToPickup:'Follow Fernleaf Lane to the supermarket entrance. Aisha needs six eggs, a loaf of bread and a carton of milk.',
    arrivePickup:'I’m at the supermarket', collect:'Check the shopping list',
    walkToDelivery:'Leave the supermarket by the main entrance and follow Fernleaf Lane back to Block A. Aisha will meet you beside the lift.',
    arriveDelivery:'I’m at Block A lobby', handover:'Give Aisha the groceries', handoverNote:'Meet Aisha beside the lift and hand her the bag.', delivered:'I handed Aisha the bag',
    receipt:'Aisha checks the bag against the agreed shopping list.', confirm:'Confirm groceries received'
  },
  books: {
    pickup:'Block B lobby', destination:'Fernleaf Library',
    walkToPickup:'Follow Fernleaf Lane to Block B. Ben will meet you with his books on the bench beside the lift.',
    arrivePickup:'I’m at Block B lobby', collect:'Collect the two books',
    pickupNote:'Meet Ben at the bench. Take both library books and check that you have two before leaving.', collected:'I have both books',
    walkToDelivery:'Take the path from Block B to Fernleaf Library. The returns box is outside the main entrance, so you can return both books without going inside.',
    arriveDelivery:'I’m at the library', handover:'Return both books', handoverNote:'Find the returns box outside the main entrance. Put each book through the slot.', delivered:'I put both books in the returns box',
    receipt:'Ben can now acknowledge your message that both books went into the library returns box.', confirm:'Confirm return update'
  },
  chair: {
    pickup:'Block C lobby', destination:'Sheltered courtyard',
    walkToPickup:'Go to the lift lobby at Block C on Tembusu Walk. Priya is waiting there with one folded chair.',
    arrivePickup:'I’m at Block C lobby', collect:'Collect the folding chair',
    pickupNote:'Meet Priya by the lift. Check the chair is folded and pick it up before setting off together.', collected:'I have the chair',
    walkToDelivery:'Follow the covered path with Priya from Block C to the sheltered courtyard. The neighbours are gathering by the long table.',
    arriveDelivery:'I’m at the courtyard', handover:'Set down the chair', handoverNote:'Unfold the chair with Priya and set it beside the long table.', delivered:'I set the chair beside the table',
    receipt:'Priya can see the chair beside the gathering table and confirm that it has arrived.', confirm:'Confirm chair delivered'
  }
};
const backups = ['Mei', 'Alex'];
const milkQuestion='Hi Aisha, regular milk is sold out. Would you like oat milk instead?';
const demoReplyDelay=1400;
const accountPrefix = 'neighbour-help-role-account:';
const oldAccountPrefix = 'neighbour-help-account:';
const taskPrefix = 'neighbour-help-task:';
const activeKey = 'neighbour-help-active-role-account';
const lastPrefix = 'neighbour-help-last-role:';
const resetKey = 'neighbour-help-final-reset';
const sessionKeys = [activeKey,'neighbour-help-active-account','neighbour-help-final-profile','neighbour-help-final-requests'];
const sgDate = new Intl.DateTimeFormat('en-SG',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Singapore'});
const nameKey = name => name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const accountId = (role,name) => role+':'+nameKey(name);
const roleLabel = role => role==='volunteer'?'Volunteer':'Resident';
const phases = new Set(['open','to-pickup','doing','reply','packing','to-delivery','handover','dropped','done','cover-waiting','cover-desk','cover-pending','cover-invitation','cover-confirmed']);
const app = document.querySelector('#app');
const createButton = document.querySelector('#create-account');
const logoutButton = document.querySelector('#logout');
const resetDialog = document.querySelector('#reset-dialog');
// A tab restored after another tab reset must not re-import its older session.
let resetId = read(localStorage,resetKey);
if(resetId && resetId!==read(sessionStorage,resetKey))clearTabSession(resetId);
migratePreviousDemo();
let profile = readAccount(read(sessionStorage,activeKey));
let tasks = loadTasks();
let chosenRole = profile?.role || 'volunteer';
let scope = 'street';
let taskTimeLimit = 0;
let tripPrefs = null;
let pendingTripTask = null;
let viewingTripTask = false;
let stage = profile ? (profile.role === 'volunteer' ? 'map' : 'request') : 'home';
const entryParams=new URLSearchParams(window.location.search);
const entryView=entryParams.get('view');
if(entryView==='home' || entryView==='purpose')stage=entryView;
if(entryView==='trip' && profile?.role!=='request')stage='trip';
let block = profile?.block || 'A';
let task = null;

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}
function write(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
function clearTabSession(id) {
  sessionKeys.forEach(key=>sessionStorage.removeItem(key));
  if(id)write(sessionStorage,resetKey,id);
}
function showFreshDemo(id) {
  clearTabSession(id);
  resetId=id;
  if(resetDialog.open)resetDialog.close();
  profile=null;task=null;block='A';scope='street';taskTimeLimit=0;chosenRole='volunteer';
  tripPrefs=null;pendingTripTask=null;viewingTripTask=false;
  tasks=loadTasks();
  nextStage(stage==='purpose'?'purpose':'home');
}
function syncReset() {
  const latest=read(localStorage,resetKey);
  if(!latest || latest===resetId)return false;
  showFreshDemo(latest);
  return true;
}
function validProfile(p) {
  return p && typeof p.name === 'string' && p.name.trim() && p.name.length <= 36 &&
    ['volunteer','request'].includes(p.role) && Object.hasOwn(streets,p.block);
}
function readAccount(key) {
  if (!key || typeof key !== 'string') return null;
  const p = read(localStorage,accountPrefix + key);
  return validProfile(p) ? p : null;
}
function startSession(p) {
  profile = p;
  const key = accountId(p.role,p.name);
  write(sessionStorage,activeKey,key);
  write(localStorage,lastPrefix+p.role,key);
  task = null; block = p.block; scope = 'street'; taskTimeLimit = 0;
  tasks = loadTasks();
  if(pendingTripTask && p.role==='volunteer'){
    const key=pendingTripTask;
    pendingTripTask=null;
    selectTripRequest(key);
    return;
  }
  pendingTripTask=null;tripPrefs=null;viewingTripTask=false;
  enterRole(p.role);
}
const address = b => streets[b]+' · Block '+b;
const resident = r => r.postedBy || homes[r.block];
const mine = r => r.ownerId && r.ownerId === accountId(profile.role,profile.name);

function newRequest(data) {
  return {...data, phase:'open', helper:'', choice:'', backupIndex:0};
}
function validTask(r) {
  return r && Object.hasOwn(homes,r.block) && phases.has(r.phase) &&
    typeof r.key === 'string' && /^[a-z0-9-]+$/.test(r.key) && typeof r.title === 'string' &&
    typeof r.description === 'string' && typeof r.due === 'string' && Number.isFinite(r.total) &&
    Number.isInteger(r.backupIndex) && r.backupIndex >= 0 && r.backupIndex <= backups.length;
}
function recoverTaskIdentity(r) {
  // Older records used unqualified nicknames for the requester and volunteer.
  if(!r.ownerId && (r.ownerKey || r.postedBy))r.ownerId=accountId('request',r.ownerKey || r.postedBy);
  if(!r.runnerId && (r.runnerKey || r.originalHelper || r.helper))r.runnerId=accountId('volunteer',r.runnerKey || r.originalHelper || r.helper);
  return r;
}
function loadTasks() {
  const records = new Map(seeds.map(r=>[r.key,newRequest(r)]));
  try {
    for (let i=0; i<localStorage.length; i++) {
      const key=localStorage.key(i);
      if(!key?.startsWith(taskPrefix))continue;
      const r=read(localStorage,key);
      if(validTask(r) && key === taskPrefix+r.key)records.set(r.key,recoverTaskIdentity(r));
    }
  } catch {}
  return [...records.values()];
}
function persist() { return write(localStorage,taskPrefix+task.key,task); }

// Preserve an old account in its saved role. Earlier single-tab profiles can
// still be imported from the tab where they were originally created.
function migratePreviousDemo() {
  const oldProfile='neighbour-help-final-profile',oldTasks='neighbour-help-final-requests';
  const oldActive='neighbour-help-active-account',oldLast='neighbour-help-last-account';
  const active=read(sessionStorage,oldActive),last=read(localStorage,oldLast);
  const sessionProfile=read(sessionStorage,oldProfile);
  function migrate(p,wasActive,wasLast) {
    if(!validProfile(p))return;
    const id=accountId(p.role,p.name);
    if(!readAccount(id) && !write(localStorage,accountPrefix+id,{name:p.name,block:p.block,role:p.role}))return;
    if(wasActive && !read(sessionStorage,activeKey))write(sessionStorage,activeKey,id);
    if(wasLast && !read(localStorage,lastPrefix+p.role))write(localStorage,lastPrefix+p.role,id);
  }
  try {
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(oldAccountPrefix)){
        const previous=key.slice(oldAccountPrefix.length);
        migrate(read(localStorage,key),previous===active,previous===last);
      }
    }
  } catch {}
  migrate(sessionProfile,!active,!last);
  const records=read(sessionStorage,oldTasks);
  if(Array.isArray(records)){
    for(const r of records.filter(validTask)){
      if(read(localStorage,taskPrefix+r.key))continue;
      if(r.mine && !r.postedBy && validProfile(sessionProfile))r.postedBy=sessionProfile.name;
      delete r.mine;
      if(!write(localStorage,taskPrefix+r.key,recoverTaskIdentity(r)))return;
    }
  }
  try { [oldProfile,oldTasks,oldActive].forEach(key=>sessionStorage.removeItem(key)); } catch {}
}
function escapeHtml(value) {
  const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  return String(value ?? '').replace(/[&<>"']/g, c => entities[c]);
}
function btn(label, action, style = 'cta') {
  return '<button type="button" class="'+style+'" data-action="'+escapeHtml(action)+'">'+escapeHtml(label)+'</button>';
}
const panel = body => '<section class="card column house-panel">'+body+'</section>';
const count = (n,one,many) => n+' '+(n === 1 ? one : many);
function personalActivity() {
  const today=sgDate.format(new Date());
  const me=accountId('volunteer',profile.name);
  const history=tasks.filter(r=>r.phase==='done' && r.completedById===me && Number.isFinite(Date.parse(r.confirmedAt)))
    .sort((a,b)=>Date.parse(b.confirmedAt)-Date.parse(a.confirmedAt));
  const dayOf=r=>sgDate.format(new Date(r.confirmedAt));
  const todayCount=history.filter(r=>dayOf(r)===today).length;
  // The task itself is the receipt. Viewing it never creates another completion.
  const latest=stage==='map'?history[0]:task;
  let thanks='';
  if(latest && latest.completedById===me && history.includes(latest) && dayOf(latest)===today){
    const seenKey='neighbour-help-thanked:'+me+':'+latest.key;
    if(!read(localStorage,seenKey)){
      write(localStorage,seenKey,true);
      thanks='<div class="thanks-note" role="status"><span class="thanks-heart" aria-hidden="true">♥</span><p><strong>Thank you, '+escapeHtml(profile.name)+'!</strong> '+escapeHtml(resident(latest))+' confirmed “'+escapeHtml(latest.title)+'”.</p></div>';
    }
  }
  const rows=history.slice(0,3).map(r=>'<li><span>'+escapeHtml(r.title)+'</span><time datetime="'+escapeHtml(r.confirmedAt)+'">'+dayOf(r)+'</time></li>').join('');
  return '<section class="activity-panel" aria-label="Your activity">'+thanks+'<h2>Your activity</h2><p><strong>'+count(todayCount,'task','tasks')+' confirmed today</strong> · '+today+' (SGT)</p>'+
    (rows?'<h3>Latest confirmations</h3><ul>'+rows+'</ul>':'')+'</section>';
}
const open = r => r.phase === 'open' || ['cover-waiting','cover-desk','cover-pending','cover-invitation'].includes(r.phase);
const lobby = r => 'Block '+r.block+' lobby';
function status(r) {
  if (r.phase === 'open') return 'Open';
  if (r.phase === 'cover-pending' || r.phase === 'cover-invitation') return 'Waiting for backup to reply';
  if (open(r)) return 'Needs backup';
  if (r.phase === 'done') return 'Completed';
  if (r.phase === 'dropped') return 'Awaiting confirmation';
  return 'Taken · '+r.helper;
}
function times(r){
  return '<div class="times"><div class="time"><span>'+(r.extra ? 'Total trip time' : 'Estimated time')+'</span><strong>'+r.total+' min</strong></div>'+
    (r.extra ? '<div class="time extra"><span>Extra time to help</span><strong>+'+r.extra+' min</strong></div>' : '')+'</div>';
}
function completedTiming(r) {
  if (!Number.isFinite(r.acceptedAt) || !Number.isFinite(r.handedOverAt) || r.handedOverAt < r.acceptedAt) return '';
  const minutes = Math.floor((r.handedOverAt - r.acceptedAt) / 60000);
  const elapsed = minutes < 1 ? 'Under 1 min' : minutes + ' min';
  return '<div class="times"><div class="time"><span>Estimated time</span><strong>'+r.total+' min</strong></div>'+
    '<div class="time extra"><span>Time from offer to handover</span><strong>'+elapsed+'</strong></div></div>';
}
function display(title, html) {
  app.dataset.page = stage;
  document.body.dataset.page = stage;
  document.body.dataset.accountRole = profile?.role || '';
  createButton.hidden = Boolean(profile) || stage === 'register';
  logoutButton.hidden = !profile;
  app.innerHTML = html;
  document.title = title+' · Neighbour Help';
  const heading = app.querySelector('h1');
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
  window.scrollTo(0,0);
}
function page(title,intro,content,step) {
  const progress = step ? '<div class="steps" aria-label="Step '+step+' of 4">'+[1,2,3,4].map(i=>'<i class="'+(i<=step?'lit':'')+'"></i>').join('')+'</div>' : '';
  display(title,progress+'<h1>'+escapeHtml(title)+'</h1><p class="sub">'+escapeHtml(intro)+'</p>'+content);
}
function home() {
  const title = 'Fernleaf Court Neighbour Circle';
  const volunteer=profile?.role==='volunteer';
  const requester=profile?.role==='request';
  const hasRequests=requester && tasks.some(mine);
  display(title, `<section class="role-home">
    <div class="role-copy"><p class="estate-kicker">Neighbourhood volunteering</p>
      <h1>${title}</h1>
      <p class="sub">What could you do for a neighbour on your next trip out? Find a small task nearby, or let someone know what you need.</p>
      <div class="role-options">
        <button class="role-choice volunteer" data-action="volunteer" ${requester?'hidden':''}><span class="choice-symbol" aria-hidden="true">♡</span><span><strong>${volunteer?'Back to volunteer map':'I want to volunteer'}</strong><small>${volunteer?'Find a nearby request or resume your errand':'Log in to find a nearby request'}</small></span></button>
        <button class="role-choice requester" data-action="${hasRequests?'my-requests':'request'}" ${volunteer?'hidden':''}><span class="choice-symbol" aria-hidden="true">+</span><span><strong>${hasRequests?'My requests':'I need help'}</strong><small>${hasRequests?'See updates on help you’ve requested':requester?'Post a request for a neighbour':'Log in to ask a neighbour'}</small></span></button>
      </div>
    </div>
    <figure class="role-art"><img src="volunteer-groceries.webp" alt="Two neighbours handing over a bag of groceries downstairs"></figure>
  </section>
  <section class="trip-invite" aria-labelledby="trip-invite-title">
    <div><h2 id="trip-invite-title">Already heading home?</h2><p>See which neighbour you could help along the way, and how much walking it would add.</p></div>
    <a class="cta" id="trip-preview" href="?version=final&amp;view=trip">Plan my route home</a>
  </section>
  <section class="home-explore" aria-labelledby="explore-title">
    <h2 id="explore-title">Around the neighbourhood</h2>
    <div class="explore-grid">
      <details class="explore-card">
        <summary><img class="explore-thumb" src="volunteer-books.webp" width="90" height="90" alt="" loading="lazy"><span class="explore-label">What can I help with?</span><span class="explore-toggle" aria-hidden="true"></span></summary>
        <div class="explore-body">
          <p>If you’re heading to the library, you could return a neighbour’s books on the same trip. Someone else might need help carrying chairs downstairs or picking up a few groceries. Residents describe what they need, and you choose a favour that fits.</p>
          <a href="?version=final&amp;view=purpose">Why we built Neighbour Help</a>
        </div>
      </details>
      <details class="explore-card">
        <summary><img class="explore-thumb" src="volunteer-courtyard.webp" width="90" height="90" alt="" loading="lazy"><span class="explore-label">Will it fit my day?</span><span class="explore-toggle" aria-hidden="true"></span></summary>
        <div class="explore-body">
          <p>Choose your available time on the volunteer map to see errands that fit from start to finish. A grocery errand might take 20 minutes in total, but add only 5 minutes if you’re already going to the shop.</p>
          <p>After the handover, compare the estimate with how long your favour actually took.</p>
        </div>
      </details>
      <details class="explore-card">
        <summary><img class="explore-thumb" src="market-interior.webp" width="90" height="90" alt="" loading="lazy"><span class="explore-label">How do we stay in touch?</span><span class="explore-toggle" aria-hidden="true"></span></summary>
        <div class="explore-body">
          <p>If plans change during an errand, the task chat gives the resident and volunteer a place to agree on what to do next. You can try the chat in the grocery demo with a simulated reply from the resident.</p>
          <p>Once you’ve agreed, carry on with the errand. After the resident confirms the handover, the volunteer can return to the map and pick another task.</p>
        </div>
      </details>
      <details class="explore-card">
        <summary><span class="explore-dateline" aria-hidden="true"><small>NOV</small><strong>26</strong></span><span class="explore-label">Good deeds in Singapore</span><span class="explore-toggle" aria-hidden="true"></span></summary>
        <div class="explore-body">
          <h3>Stocking a community shop in Jurong Central</h3>
          <p>On 26 November 2026, Food from the Heart asked for rice, cooking oil and other staples for its new shop. Its goal was to collect 5,000 items for over 500 households.</p>
          <a href="https://www.foodfromtheheart.sg/about/highlights/new-community-shop-jurong-central">Read the Jurong Central appeal</a>
          <h3>One hour on a bread run in Ang Mo Kio</h3>
          <p>On 29 September 2026, the charity profiled Wallace Toh. One evening a week, he spends about an hour collecting surplus bread from local bakeries and delivering it to welfare homes or collection points.</p>
          <a href="https://www.foodfromtheheart.sg/about/highlights/small-acts-can-make-a-big-difference">Read Wallace’s story at Food from the Heart</a>
        </div>
      </details>
    </div>
  </section>`);
}
function purpose() {
  display('Why we built Neighbour Help','<article class="purpose-story"><h1>Why we built Neighbour Help</h1>'+
    '<p>A resident may need help carrying groceries but feel awkward asking someone they barely know. Meanwhile, a neighbour may already be going to the same shop. We built Neighbour Help to make it easier for those two people to find each other.</p>'+
    '<h2>Make volunteering fit an ordinary day</h2><p>Seeing the task, meeting point and estimated time helps a volunteer decide whether an errand fits their plans. Someone already walking to the library might have time to return a neighbour’s books on the same trip.</p>'+
    '<h2>Make it easier to rely on each other</h2><p>A public meeting point gives both neighbours a place to look for each other. If a volunteer’s plans change, another neighbour can take over. The resident confirms when the help arrives.</p>'+
    '<h2>Start in the block</h2><p>We propose putting a QR code on the noticeboard downstairs. A resident could scan it on the way out, see nearby requests and pick up something for a neighbour on the same trip.</p>'+
    '<a class="purpose-link" href="?version=final&amp;view=home">Back to Neighbour Help</a></article>');
}
function login() {
  const previous = readAccount(read(localStorage,lastPrefix+chosenRole));
  page(roleLabel(chosenRole)+' login',chosenRole==='volunteer'?'Sign in to find requests on your street.':'Sign in to ask for help at your block.',
    '<form class="request-form card column" id="login-form" autocomplete="off">'+
    '<label class="field">Display name<input name="name" required maxlength="36" value="'+escapeHtml(previous?.name || '')+'"></label>'+
    '<label class="field">Demo passcode<input name="code" required type="password" inputmode="numeric" maxlength="4" aria-describedby="login-hint"></label>'+
    '<p class="meta" id="login-hint">Use the classroom code <strong>1111</strong>. Accounts are remembered in this browser.</p>'+
    '<p class="form-error" role="alert" hidden></p><div class="actions"><button type="submit" class="cta">Log in</button>'+btn('Back','landing','alt')+'</div><p class="account-invite">Don’t have an account? '+btn('Create one','register','text-link')+'</p></form>');
}
function registration() {
  const roleOption = (id,label) => '<option value="'+id+'"'+(chosenRole===id?' selected':'')+'>'+label+'</option>';
  const blocks = Object.keys(homes).map(b=>'<option value="'+b+'"'+(pendingTripTask && tripPrefs?.home===b.toLowerCase()?' selected':'')+'>'+address(b)+'</option>').join('');
  page('Create an account','Choose a volunteer or resident account and a home in the fictional Fernleaf Court estate.',
    '<form id="register-form" class="request-form card column" autocomplete="off">'+
    '<label class="field">Display name<input name="name" required maxlength="36" placeholder="e.g. Jamie"></label>'+
    '<label class="field">I’m joining as<select name="role">'+roleOption('volunteer','A volunteer')+roleOption('request','A resident who needs help')+'</select></label>'+
    '<label class="field">My street and block<select name="block" required><option value="" selected disabled>Select a demo home</option>'+blocks+'</select></label>'+
    '<label class="field">Demo passcode<input name="code" required type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-describedby="code-hint"></label>'+
    '<p class="meta" id="code-hint">Use <strong>1111</strong> for this classroom demo.</p><p class="form-error" role="alert" hidden></p><div class="actions"><button class="cta" type="submit">Create account</button>'+btn('Log in instead','login','alt')+btn('Back','landing','alt')+'</div></form>');
}
function enterRole(role) {
  if(!profile) { chosenRole=role; nextStage('login'); return; }
  if(role!==profile.role)return;
  chosenRole=role;
  nextStage(role==='volunteer'?'map':'request');
}
function currentErrands() {
  const me=accountId('volunteer',profile.name);
  const current=tasks.filter(r=>r.runnerId===me && !r.covered && r.phase!=='open' && r.phase!=='done');
  if(!current.length)return '';
  const rows=current.map(r=>{
    let label='Resume errand';
    if(r.phase==='dropped')label='View handover';
    if(r.phase.startsWith('cover-'))label='Track backup';
    return '<button type="button" class="house-row" data-action="view-'+escapeHtml(r.key)+'"><span class="house-text"><strong>'+escapeHtml(r.title)+'</strong><small>'+escapeHtml(address(r.block))+' · By '+escapeHtml(r.due)+' · '+escapeHtml(status(r))+'</small></span><span>'+label+'</span></button>';
  });
  return '<section class="house-list" aria-label="Your current errands"><h2>Your current errands</h2>'+rows.join('')+'</section>';
}
function fitsTimeLimit(r) {
  return open(r) && (!taskTimeLimit || r.total<=taskTimeLimit);
}
function tripView(notice='') {
  tripPrefs ??= {start:'market-gate',stop:'market',home:entryParams.get('demo')==='milk'?'k':profile?.block.toLowerCase()||'k',preferStop:true,shopping:'Milk'};
  const available=profile ? tasks.filter(r=>fitsTimeLimit(r) && !mine(r)) : tasks.filter(r=>seeds.some(seed=>seed.key===r.key));
  const grocery=tasks.find(r=>r.key==='groceries');
  const milkDemo=entryParams.get('demo')==='milk' && grocery && grocery.phase!=='open';
  const replayInfo=milkDemo ? '<p class="note">'+(grocery.phase==='done'?
    'This device has already completed Aisha’s grocery errand. To replay the sample, use Reset demo.':
    'Aisha’s grocery errand is already in progress on this device. A volunteer who accepted it can resume it from the volunteer map.')+'</p>' : '';
  const note=(notice?'<p class="note" role="status">'+escapeHtml(notice)+'</p>':'')+
    replayInfo+(profile && taskTimeLimit?'<p class="meta">Your map filter includes errands of '+taskTimeLimit+' minutes or less.</p>':'');
  page('Plan my route home','Choose where you are and where you’re headed to find a favour along the way.',
    '<div class="trip-back">'+btn(profile?'Back to volunteer map':'Back to home',profile?'volunteer':'landing','text-link')+'</div>'+note+'<div id="trip-panel"></div>');
  renderTripPanel(app.querySelector('#trip-panel'),available,tripPrefs,prefs=>{tripPrefs=prefs;},r=>selectTripRequest(r.key));
}
function selectTripRequest(key) {
  tasks=loadTasks();
  const selected=tasks.find(r=>r.key===key && r.phase==='open');
  if(!selected){
    stage='trip';
    tripView('Another neighbour has already taken this errand. Your other route matches are shown below.');
    return;
  }
  if(!profile){
    pendingTripTask=key;
    enterRole('volunteer');
    return;
  }
  task=selected;block=task.block;viewingTripTask=true;
  nextStage('details');
}
function mapView() {
  const street = streets[profile.block];
  const visibleBlocks = Object.keys(homes).filter(b=>scope==='estate'||streets[b]===street);
  const available = tasks.filter(r=>fitsTimeLimit(r)&&visibleBlocks.includes(r.block));
  const nHomes = new Set(available.map(r=>r.block+':'+(r.ownerId ? 'user:'+r.ownerId : 'seed'))).size;
  const rows = [], pins = [];
  let westPath='';
  for (const b of visibleBlocks) {
    const requests = available.filter(r=>r.block===b);
    const hint = requests.length ? requests[0].title+(requests.length>1?' +'+(requests.length-1)+' more':'') : taskTimeLimit?'No requests within '+taskTimeLimit+' minutes':'No open requests';
    const requestCount = taskTimeLimit ? count(requests.length,'matching request','matching requests') : count(requests.length,'open request','open requests');
    const label = 'Block '+b+', '+streets[b]+', '+requestCount;
    const pin='<button type="button" data-action="home-'+b+'" class="house-pin home-'+b.toLowerCase()+(requests.length?'':' is-empty')+'" aria-label="'+label+'"><span class="pin-label">Block '+b+'</span><small class="pin-count">'+requests.length+(taskTimeLimit?' fit':' open')+'</small></button>';
    if(b==='K')westPath='<div class="map-west-exit"><span>West path to Block K</span>'+pin+'</div>';
    else pins.push(pin);
    rows.push('<button type="button" class="house-row'+(requests.length?'':' is-empty')+'" data-action="home-'+b+'"><span class="block-letter" aria-hidden="true">'+b+'</span><span class="house-text"><strong>Block '+b+' · '+streets[b]+'</strong><small>'+escapeHtml(hint)+'</small></span><span class="house-count" aria-label="'+requestCount+'">'+requests.length+'</span></button>');
  }
  const scopeButton = (id,label) => '<button type="button" data-action="scope-'+id+'" aria-pressed="'+(scope===id)+'"'+(id==='street'?' aria-label="My street · '+escapeHtml(street)+'"':'')+'>'+label+'</button>';
  const timeOptions = [0,10,20,30].map(minutes=>'<option value="'+(minutes||'')+'"'+(minutes===taskTimeLimit?' selected':'')+'>'+(minutes?minutes+' minutes or less':'Any duration')+'</option>').join('');
  const mapHint = taskTimeLimit && !available.length
    ? 'Try a longer duration'+(scope==='street'?' or choose Whole estate':'')+'.'
    : 'Select a block to see the requests.';
  const area = scope==='street'?'on '+street:'in Fernleaf Court';
  const summary = taskTimeLimit
    ? '<strong>'+count(available.length,'matching request','matching requests')+'</strong> '+area+' taking '+taskTimeLimit+' minutes or less in total'
    : '<strong>'+count(nHomes,'household','households')+'</strong> '+(nHomes===1?'needs':'need')+' help · '+count(available.length,'open request','open requests')+' '+area;
  display('Fernleaf Court map','<div class="estate-heading"><p class="estate-kicker">Volunteer view · '+escapeHtml(profile.name)+' · '+address(profile.block)+'</p><h1>Neighbourhood requests</h1>'+
    '<div class="map-scope" role="group" aria-label="Map area">'+scopeButton('street','My street<span class="scope-street-name"> · '+escapeHtml(street)+'</span>')+scopeButton('estate','Whole estate')+'</div>'+
    '<label class="task-time-filter"><span>Time available</span><select id="task-time-limit">'+timeOptions+'</select></label>'+
    '<p class="sub" aria-live="polite">'+summary+'. '+mapHint+'</p>'+btn('Plan my route home','plan-trip','map-trip-link')+'</div>'+currentErrands()+
    '<div class="estate-layout"><figure class="estate-map" aria-label="Map of Fernleaf Court"><img src="'+estateImage+'" alt=""><div class="map-pins">'+pins.join('')+'</div>'+westPath+estateLandmarks()+'</figure>'+
    '<div><section class="house-list" aria-label="The same blocks in list form"><h2>'+(scope==='street'?'On your street':'Around the estate')+'</h2>'+rows.join('')+'</section>'+personalActivity()+'</div></div>');
}
function houseView() {
  const rows = tasks.filter(r=>r.block===block && (!taskTimeLimit || fitsTimeLimit(r))).map(r=>'<article class="card request-card"><span class="state">'+escapeHtml(status(r))+'</span><p class="meta">Requested by '+escapeHtml(resident(r))+'</p><h2>'+escapeHtml(r.title)+'</h2><p>'+escapeHtml(r.description)+'</p>'+
    '<p class="meta">'+r.total+' min · By '+escapeHtml(r.due)+' · '+(r.destination?'Visit: '+requestPlace(r):lobby(r))+'</p>'+btn(r.phase==='open'?'View task':r.phase==='done'?'View result':'View progress','view-'+r.key)+'</article>').join('');
  const empty = taskTimeLimit
    ? '<h2>No requests fit your time</h2><p class="meta">No open errand at this block takes '+taskTimeLimit+' minutes or less. Go back to the map to change your time or choose another block.</p>'
    : '<h2>No requests yet</h2><p class="meta">There are no requests at this block. Choose another block to find an open request.</p>';
  page('Block '+block+' requests',streets[block]+' · Fernleaf Court',
    '<div class="deck">'+(rows||'<section class="card">'+empty+'</section>')+'</div><div class="actions">'+btn('Back to map','volunteer','alt')+'</div>');
}
app.addEventListener('change',event=>{
  if(event.target.id!=='task-time-limit' || syncReset())return;
  taskTimeLimit=Number(event.target.value);
  mapView();
  app.querySelector('#task-time-limit').focus({preventScroll:true});
});

// The pins and the list are two controls for the same block.
function highlightBlock(control,enabled) {
  const item=control?.closest?.('.estate-layout [data-action^="home-"]');
  if(!item)return;
  app.querySelectorAll('[data-action="'+item.dataset.action+'"]').forEach(el=>el.classList.toggle('is-linked',enabled));
}
app.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')highlightBlock(e.target,true);});
app.addEventListener('pointerout',e=>{
  if(e.pointerType==='mouse' && !e.target.closest('[data-action]')?.contains(e.relatedTarget))highlightBlock(e.target,false);
});
app.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))highlightBlock(e.target,true);});
app.addEventListener('focusout',e=>highlightBlock(e.target,false));
const requestDestinations=['market','library','courtyard','lobby'];
function requestPlace(r) {
  if(requestDestinations.includes(r.destination)&&r.destination!=='lobby')return errandPlaces[r.destination].name;
  return lobby(r);
}
function requestForm() {
  const destinations=requestDestinations.map(id=>{
    const name=requestPlace({block:profile.block,destination:id});
    const icon=id==='lobby'?'block':errandPlaces[id].icon;
    return '<label class="destination-choice">'+errandPlaceIcon(icon)+'<span>'+name+'</span><input type="radio" name="destination" value="'+id+'" required></label>';
  }).join('');
  page('What do you need a hand with?',profile.name+' · '+address(profile.block),
    '<form id="request-form" class="request-form card column"><p class="request-address">Your request will appear at Block '+profile.block+' on '+streets[profile.block]+'.</p>'+
    '<fieldset class="destination-field"><legend>Where should the volunteer go?</legend><div class="destination-options">'+destinations+'</div></fieldset>'+
    '<label class="field">What do you need?<input name="title" required maxlength="70" placeholder="e.g. Return two library books"></label>'+
    '<label class="field">Request details<textarea rows="3" name="description" required maxlength="320" placeholder="What should they do there? Include any pickup or handover point."></textarea></label>'+
    '<div class="form-grid"><label class="field">Estimated time<select name="minutes">'+[5,10,15,20,30,45,60].map(n=>'<option value="'+n+'"'+(n===10?' selected':'')+'>'+n+' minutes</option>').join('')+'</select></label>'+
    '<label class="field">Needed by today<input name="due" type="time" required value="19:00"></label></div>'+
    '<div class="actions"><button type="submit" class="cta">Post request</button>'+(tasks.some(mine)?btn('My requests','my-requests','alt'):'')+'</div></form>');
}
function myRequests() {
  const own=tasks.filter(mine);
  const rows=own.map(r=>'<article class="card request-card"><span class="state">'+escapeHtml(status(r))+'</span><h2>'+escapeHtml(r.title)+'</h2><p class="meta">'+(r.destination?'Visit: '+requestPlace(r):address(r.block))+'</p>'+btn('View request','view-'+r.key)+'</article>');
  page('My requests',profile.name+' · '+address(profile.block),'<div class="deck">'+rows.join('')+'</div><div class="actions">'+btn('Post another request','request','alt')+'</div>');
}
function canProgress(r) {
  if(r.phase==='open' || r.phase==='done')return true;
  if(r.phase==='dropped' && r.ownerId)return profile.role==='request'&&mine(r);
  return profile.role==='volunteer' && r.runnerId===accountId(profile.role,profile.name);
}
function progressSummary() {
  const waitingForResident=task.phase==='dropped' && task.ownerId && profile.role==='volunteer' && task.runnerId===accountId(profile.role,profile.name);
  let nextStep='';
  if(waitingForResident)nextStep='<p class="meta">Your part is finished. '+escapeHtml(resident(task))+' can now confirm the handover in My requests. It will then appear in your activity.</p>';
  if(profile.role==='request' && mine(task) && ['doing','reply','handover'].includes(task.phase)){
    nextStep='<p class="meta">'+escapeHtml(task.helper)+' is helping. Once they mark this errand as finished, you can confirm it here.</p>';
  }
  page(task.title,resident(task)+' · '+address(task.block),panel('<span class="state">'+escapeHtml(status(task))+'</span>'+(task.destination?'<p class="meta">Place to visit · '+requestPlace(task)+'</p>':'')+'<p>'+escapeHtml(task.description)+'</p>'+nextStep+'<div class="actions">'+
    (mine(task)?btn('Back to my requests','my-requests','alt'):btn('Back to block','house','alt'))+'</div>'));
}
function nextStage(s){
  if((stage==='trip' || stage==='home') && s!==stage && new URLSearchParams(location.search).get('view')===stage){
    const url=new URL(location.href);
    url.searchParams.delete('view');url.searchParams.delete('demo');
    history.replaceState(null,'',url);
  }
  stage=s;render();
}
function savePhase(s){task.phase=s;persist();nextStage(canProgress(task)?s:'status');}
function milkReply(message){
  if(/skip|leave .*out|without|no oat|don't have oat|oat milk is (also )?(sold out|unavailable)/i.test(message))
    return 'If you can’t get oat milk, please skip the milk. Six eggs and one loaf of bread will be lovely.';
  if(/\boat\b/i.test(message))
    return 'One carton of oat milk would be great, thank you! I still need the six eggs and the loaf of bread.';
  if(/meet|where|lobby/i.test(message))
    return 'I’ll meet you beside the lift in Block A. For the milk, oat is fine if it’s available, or you can skip it.';
  return 'For this shop, my substitute is one carton of oat milk. If that’s unavailable, just bring the six eggs and a loaf of bread.';
}
function milkMessages(){
  return Array.isArray(task?.milkChat)?task.milkChat.filter(m=>m && typeof m.text==='string' && Number.isFinite(m.at)):[];
}
function milkReplyReady(){
  const last=milkMessages().at(-1);
  // A saved reply from the earlier prototype already included Aisha’s approval.
  return task.phase==='reply' && (!last || Date.now()>=last.at+demoReplyDelay);
}
function milkChatControls(){
  return '<div class="milk-chat-dock"><button type="button" class="cta milk-chat-launch" data-action="ask" aria-haspopup="dialog">'+
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5H5l-3 2 1.5-6A8.5 8.5 0 1 1 20.5 11.5Z"/></svg>Message Aisha</button></div>'+
    '<dialog id="milk-chat" aria-labelledby="milk-chat-title"><div class="chat-header"><div><h2 id="milk-chat-title">Chat with Aisha</h2><p>Simulated replies · Block A resident</p></div>'+
    '<button type="button" class="chat-close" aria-label="Close chat" data-action="close-chat">×</button></div>'+
    '<div class="chat-log" role="log" aria-live="polite" aria-label="Shopping conversation"></div>'+
    '<form id="milk-message-form"><label for="milk-message">Your message</label><div class="chat-compose"><textarea id="milk-message" name="message" rows="2" required maxlength="240" placeholder="Ask about the shopping list"></textarea><button class="cta" type="submit">Send</button></div></form>'+
    '<p class="chat-status" role="status"></p><div class="chat-decision" hidden><p>What will you pack?</p>'+btn('Use oat milk','swap')+btn('Skip the milk','skip','alt')+'</div></dialog>';
}
function updateMilkChat(dialog){
  const messages=milkMessages(), last=messages.at(-1), now=Date.now();
  const bubble=(sender,words,outgoing=false)=>'<p class="chat-bubble'+(outgoing?' outgoing':'')+'"><small>'+sender+'</small>'+escapeHtml(words)+'</p>';
  const log=dialog.querySelector('.chat-log');
  log.innerHTML=messages.map(m=>bubble('You',m.text,true)+(now>=m.at+demoReplyDelay?bubble('Aisha · demo reply',milkReply(m.text)):'')).join('')||
    (task.phase==='reply'?bubble('Aisha · demo reply','Oat milk is fine, thank you! Please still bring the eggs and bread.'):'');
  log.scrollTop=log.scrollHeight;
  const remaining=last?last.at+demoReplyDelay-now:0;
  const input=dialog.querySelector('textarea');
  input.readOnly=remaining>0;
  dialog.querySelector('[type="submit"]').disabled=remaining>0;
  dialog.querySelector('.chat-status').textContent=remaining>0?'Message sent. Waiting for Aisha’s demo reply…':'';
  dialog.querySelector('.chat-decision').hidden=!milkReplyReady();
  if(remaining>0)window.setTimeout(()=>{
    if(dialog.isConnected && dialog.open && !syncReset())updateMilkChat(dialog);
  },remaining);
}
function openMilkChat(trigger){
  const dialog=app.querySelector('#milk-chat');
  if(!dialog || dialog.open)return;
  const input=dialog.querySelector('textarea');
  if(!input.value && !milkMessages().length && task.phase==='doing')input.value=milkQuestion;
  dialog.onclose=()=>{
    if(!dialog.isConnected || stage!=='reply' || app.dataset.page==='reply')return;
    const selector=trigger?.classList?.contains('milk-chat-launch')?'.milk-chat-launch':'[data-action="ask"]';
    render();
    app.querySelector(selector)?.focus({preventScroll:true});
  };
  updateMilkChat(dialog);
  dialog.showModal();
  input.focus();
}
function showCover() {
  const candidate = backups[task.backupIndex];
  const details = '<h2>'+escapeHtml(task.title)+'</h2><p class="meta">'+(task.destination?'Visit: '+requestPlace(task):lobby(task))+' · By '+escapeHtml(task.due)+'</p>';
  function show(title,role,label,message,actions) {
    page(title,role,panel('<span class="state">'+escapeHtml(label)+'</span>'+details+'<p>'+escapeHtml(message)+'</p><div class="actions">'+actions+'</div>'),3);
  }
  switch (stage) {
    case 'cover-confirm':
      show('Give up this task?','Volunteer view · '+task.helper,'Taken · '+task.helper,'A coordinator can look for someone else. The request will stay open.',btn('Request backup','release')+btn('Keep my task','keep','alt')); break;
    case 'cover-waiting':
      show('Waiting for a helper','Requester view · Sample status','Needs backup',candidate?'Your request is still open. Nobody has taken over yet.':'Both backup volunteers passed. Your request is still open.',btn('View coordinator desk','desk')); break;
    case 'cover-desk':
      show('Find cover','Coordinator view · Sample neighbourhood desk','Needs backup',candidate?(task.backupIndex ? backups[task.backupIndex-1]+' passed. ' : (task.originalHelper||'The original volunteer')+' can no longer help. ')+'You can invite '+candidate+' to cover this errand.':'No backup volunteers are available in this demo.',(candidate?btn('Invite '+candidate,'invite'):'')+btn('View requester status','waiting','alt')); break;
    case 'cover-pending':
      show('Waiting for a reply','Coordinator view · Sample neighbourhood desk','Invitation pending',candidate+' has been invited. The request stays open until someone accepts.',btn('View invitation as '+candidate,'open-invitation')); break;
    case 'cover-invitation':
      show('Can you cover this errand?','Volunteer view · '+candidate,'Backup invitation','Allow '+task.total+' minutes'+(task.extra?', including '+task.extra+' extra minutes to help.':'.'),btn('Accept the task','take-cover')+btn('Pass this time','pass','alt')); break;
    case 'cover-confirmed':
      show('Your errand is covered','Requester view · Sample status','Covered · '+task.helper,task.helper+' has accepted. The meeting point and deadline are unchanged.',btn('Continue as '+task.helper,'continue')); break;
  }
}
function taskView() {
  const route=routes[task.key], grocery=task.key==='groceries';
  const title=escapeHtml(task.title), due=escapeHtml(task.due), helper=escapeHtml(task.helper);
  const shoppingList='<ul class="rows"><li><span>Milk</span><b>1 carton</b></li><li><span>Eggs</span><b>6</b></li><li><span>Bread</span><b>1 loaf</b></li></ul>';
  const cargo=grocery?(task.choice==='swap'?'1 carton of oat milk, 6 eggs and 1 loaf of bread.':'6 eggs and 1 loaf of bread. Milk skipped.'):task.key==='books'?'2 library books.':task.key==='chair'?'1 folding chair.':title;
  const place=route?route.destination:requestPlace(task);
  const giveUp=task.helper===profile.name&&!task.covered?btn('I can’t make it','give-up','alt'):'';
  function routePage(heading,intro,body,mapStage,step){
    const card=panel(body);
    const chat=grocery && (stage==='doing'||stage==='reply')?milkChatControls():'';
    page(heading,intro,route?'<div class="journey-layout">'+card+errandRouteMap(task.key,mapStage)+'</div>'+chat:card,step);
  }
  function leg(heading,location,instruction,actions,mapStage){
    const body='<span class="state">Taken · '+helper+'</span><h2>'+location+'</h2><p class="meta">Due by '+due+'</p>'+instruction+'<div class="actions">'+actions+'</div>';
    routePage(heading,task.title,body,mapStage,3);
  }
  if(stage==='details'){
    const note=grocery?'<h3>Shopping list</h3>'+shoppingList+'<div class="note">If milk is sold out, ask Aisha about oat milk or skip the milk. Please still bring the eggs and bread.</div>':'<p>'+escapeHtml(task.description)+'</p>';
    const visit=errandPlaces[task.destination];
    const placeLink=visit?.details?'<button class="stop-place" '+placeControl(visit)+'>'+place+'</button>':place;
    const meeting=route?'<h3>Your two stops</h3><p>Pick up at '+route.pickup+'. Finish at '+place+' by '+due+'.</p>':'<h3>'+(task.destination?'Place to visit':'Meet the neighbour')+'</h3><p>'+placeLink+' · By '+due+'</p>';
    const back=viewingTripTask?btn('Back to my route','plan-trip','alt'):btn('Back to block','house','alt');
    routePage(task.title,'Check the time and the meeting place before offering to help.','<span class="state">Open request</span>'+times(task)+note+meeting+'<div class="actions">'+(mine(task)?'<span class="own-request">You posted this request.</span>':btn('Offer to help','accept'))+back+'</div>','preview',2);return;
  }
  if(stage==='to-pickup'){
    leg('Go to the pickup point',route.pickup,'<p>'+route.walkToPickup+'</p>',btn(route.arrivePickup,'arrive-pickup')+giveUp,'pickup');return;
  }
  if(stage==='doing'||stage==='reply'){
    if(!route){
      leg(task.destination?'Visit the requested place':'Help at the lobby',place,'<p>'+escapeHtml(task.description)+'</p>',btn('Ready to confirm','ready')+giveUp,'collect');return;
    }
    const note=grocery?'<p>The shelf for regular milk is empty. The eggs and bread are in stock. Check with Aisha about a substitute or leave out the milk.</p>':'<p>'+route.pickupNote+'</p>';
    const actions=grocery?btn(stage==='reply'?'View conversation':'Ask about oat milk','ask')+btn('Skip the milk','skip','alt'):btn(route.collected,'collected');
    leg(route.collect,route.pickup,note,actions+(stage==='doing'?giveUp:''),'collect');return;
  }
  if(stage==='packing'){
    leg('Check and pack the bag',route.pickup,'<p>Before you leave, check what you have packed for Aisha.</p><p class="note">'+cargo+'</p>',btn('I have packed the groceries','packed'),'collect');return;
  }
  if(stage==='to-delivery'){
    leg('Go to the drop-off point',place,'<p>'+route.walkToDelivery+'</p><p class="note">With you · '+cargo+'</p>',btn(route.arriveDelivery,'arrive-delivery'),'delivery');return;
  }
  if(stage==='handover'||stage==='dropped'){
    const dropped=stage==='dropped';
    const heading=dropped?(route?'Confirm the handover':'Confirm completion'):(route?route.handover:'Finish the request');
    const intro=dropped?(route?'Sample resident view · '+resident(task):'Requester view · Confirm the errand is complete.'):'Volunteer view · '+task.title;
    const instruction=route?(dropped?route.receipt:route.handoverNote):task.destination?escapeHtml(task.description):'';
    const action=dropped?(route?route.confirm:'Confirm completed'):(route?route.delivered:'Mark as finished');
    routePage(heading,intro,'<span class="state">'+(dropped?'Awaiting confirmation':'Taken · '+helper)+'</span><h2>'+(task.destination?'Requested visit · ':'')+place+'</h2><p class="meta">By '+due+'</p>'+(instruction?'<p>'+instruction+'</p>':'')+'<p class="note">'+cargo+'</p><div class="actions">'+btn(action,dropped?'receive':'drop')+'</div>','handover',4);return;
  }
  const volunteer=profile.role==='volunteer';
  const intro=volunteer ? resident(task)+' confirmed the handover'+(task.helper?' with '+task.helper:'')+'.' : 'Thank you for confirming that your neighbour’s help reached you.';
  const myResult=volunteer && task.completedById===accountId('volunteer',profile.name);
  const appreciation=myResult?personalActivity():'';
  routePage('Task complete',intro,'<div class="success" aria-hidden="true">✓</div><span class="state">Completed</span><h2>'+title+'</h2><p class="meta">'+place+'</p><p>'+cargo+'</p>'+
    (!volunteer && helper?'<p class="receipt-helper">Helped by '+helper+'.</p>':'')+completedTiming(task)+appreciation+'<div class="actions">'+(volunteer?btn('Back to neighbourhood','volunteer'):btn('Back to my requests','my-requests'))+'</div>','done',4);
}
function render(){
  switch(stage){
    case 'home': home();return;
    case 'trip': tripView();return;
    case 'purpose': purpose();return;
    case 'register': registration();return;
    case 'login': login();return;
    case 'my-requests': myRequests();return;
    case 'status': progressSummary();return;
    case 'map': mapView();return;
    case 'house': houseView();return;
    case 'request': requestForm();return;
    case 'posted':
      page('Your request is on the map','Volunteers can now find your request by opening Block '+block+'.',panel('<span class="state">Open request</span><h2>'+escapeHtml(task.title)+'</h2><p class="meta">Place to visit · '+requestPlace(task)+' · By '+escapeHtml(task.due)+'</p><p>'+escapeHtml(task.description)+'</p><div class="actions">'+btn('View my requests','my-requests')+btn('Post another request','request','alt')+'</div>'));return;
    default:
      if(stage.startsWith('cover-'))showCover();
      else taskView();
  }
}
app.addEventListener('click',event=>{
  if(syncReset())return;
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(action==='plan-trip' && profile?.role!=='request'){
    pendingTripTask=null;viewingTripTask=false;task=null;
    nextStage('trip');return;
  }
  if(!profile){
    if(action==='landing'){
      if(pendingTripTask){pendingTripTask=null;nextStage('trip');}
      else nextStage('home');
    }
    if(action==='volunteer'||action==='request')enterRole(action);
    if(action==='login')nextStage('login');
    if(action==='register')nextStage('register');
    return;
  }
  if(action==='volunteer'||action==='request'){enterRole(action);return;}
  if(action==='my-requests'&&profile.role==='request'){nextStage('my-requests');return;}
  if(profile.role==='request'&&!action.startsWith('view-')&&action!=='receive')return;
  if(action==='scope-street'||action==='scope-estate'){
    scope=action.slice(6);
    nextStage('map');
    if(event.detail===0)app.querySelector('[data-action="'+action+'"]').focus({preventScroll:true});
    return;
  }
  if(action.startsWith('home-')){const id=action.slice(5);if(Object.hasOwn(homes,id)){block=id;nextStage('house');}return;}
  if(action==='house'){nextStage('house');return;}
  if(action.startsWith('view-')){
    viewingTripTask=false;
    const selected=tasks.find(r=>r.key===action.slice(5));
    if(selected && (profile.role==='volunteer'||mine(selected))){
      task=selected;block=task.block;
      const readOnly=!canProgress(task)||(profile.role==='request'&&!['dropped','done'].includes(task.phase));
      nextStage(readOnly?'status':task.phase==='open'?'details':task.phase);
    }
    return;
  }
  if(!task || !canProgress(task) || (action==='receive' && task.phase!=='dropped'))return;
  switch(action){
    case 'accept':
      if(task.phase!=='open'||mine(task))return;
      viewingTripTask=false;
      task.acceptedAt=Date.now();
      task.runnerId=accountId(profile.role,profile.name);task.originalHelper=profile.name;task.helper=profile.name;
      savePhase(routes[task.key]?'to-pickup':'doing');break;
    case 'give-up': nextStage('cover-confirm');break;
    case 'keep': nextStage(task.phase);break;
    case 'continue': savePhase(task.resumePhase==='to-pickup'?'to-pickup':'doing');break;
    case 'release': task.resumePhase=task.phase;task.helper='';savePhase('cover-waiting');break;
    case 'waiting': savePhase('cover-waiting');break;
    case 'desk': savePhase('cover-desk');break;
    case 'invite': savePhase('cover-pending');break;
    case 'open-invitation': savePhase('cover-invitation');break;
    case 'pass': task.backupIndex++;savePhase('cover-desk');break;
    case 'take-cover': task.covered=true;task.helper=backups[task.backupIndex];savePhase('cover-confirmed');break;
    case 'arrive-pickup': if(task.phase==='to-pickup')savePhase('doing');break;
    case 'ask': if(task.key==='groceries'&&['doing','reply'].includes(task.phase))openMilkChat(event.target.closest('[data-action]'));break;
    case 'close-chat': app.querySelector('#milk-chat')?.close();break;
    case 'swap': case 'skip':
      if(task.key!=='groceries'||!(task.phase==='reply'||(action==='skip'&&task.phase==='doing')))return;
      if(action==='swap'&&!milkReplyReady())return;
      task.choice=action;savePhase('packing');break;
    case 'packed': if(task.phase==='packing')savePhase('to-delivery');break;
    case 'collected': if(task.phase==='doing'&&['books','chair'].includes(task.key))savePhase('to-delivery');break;
    case 'arrive-delivery': if(task.phase==='to-delivery')savePhase('handover');break;
    case 'ready': if(task.phase==='doing'&&!routes[task.key])savePhase('handover');break;
    case 'drop':
      if(task.phase!=='handover')return;
      task.handedOverAt=Date.now();
      savePhase('dropped');break;
    case 'receive': {
      // A second tab can submit just before this one receives its storage event.
      tasks=loadTasks();
      task=tasks.find(r=>r.key===task.key);
      if(!task)return;
      if(task.phase==='done'){nextStage('done');return;}
      if(task.phase!=='dropped' || !canProgress(task))return;
      task.confirmedAt=new Date().toISOString();
      // Sample backups are simulated people, even if an account shares their name.
      task.completedById=task.covered?'sample-backup:'+nameKey(task.helper):task.runnerId;
      savePhase('done');
      break;
    }
  }
});
app.addEventListener('input',event=>{if(event.target.setCustomValidity)event.target.setCustomValidity('');});
function formError(form,message) {
  const error=form.querySelector('.form-error');
  error.textContent=message;
  error.hidden=false;
}
app.addEventListener('submit',event=>{
  if(syncReset()){event.preventDefault();return;}
  if(event.target.id==='milk-message-form'){
    event.preventDefault();
    const form=event.target, dialog=form.closest('dialog');
    if(!dialog?.open || !profile || task?.key!=='groceries' || !canProgress(task) || !['doing','reply'].includes(task.phase))return;
    const input=form.elements.namedItem('message'), message=input.value.trim();
    if(!message){input.setCustomValidity('Write a message first.');input.reportValidity();return;}
    if(message.length>240 || (task.phase==='reply' && !milkReplyReady()))return;
    task.milkChat=[...milkMessages(),{text:message,at:Date.now()}];
    stage=task.phase='reply';persist();input.value='';
    updateMilkChat(dialog);input.focus();
    return;
  }
  if(['register-form','login-form'].includes(event.target.id)){
    event.preventDefault();
    const form=event.target;
    if(profile || !form.reportValidity())return;
    const data=new FormData(form), name=String(data.get('name')||'').trim(), code=data.get('code');
    if(!name || name.length>36){formError(form,'Enter a nickname of up to 36 characters.');return;}
    if(code!=='1111'){formError(form,'The demo passcode is 1111. Try again.');return;}
    const role=form.id==='login-form'?chosenRole:data.get('role');
    if(!['volunteer','request'].includes(role))return;
    const key=accountId(role,name),existing=readAccount(key);
    if(form.id==='login-form'){
      if(!existing){
        const other=readAccount(accountId(role==='volunteer'?'request':'volunteer',name));
        formError(form,other?'That nickname has a '+roleLabel(other.role).toLowerCase()+' account. Go back and choose its login, or create a separate account here.':'No '+roleLabel(role).toLowerCase()+' account with that name is saved in this browser. Check the spelling or create one.');
        return;
      }
      startSession(existing);return;
    }
    chosenRole=role;
    if(existing){formError(form,'That nickname already has a '+roleLabel(role).toLowerCase()+' account. Log in instead or choose another nickname.');return;}
    const homeBlock=data.get('block');
    if(!Object.hasOwn(streets,homeBlock))return;
    const created={name,block:homeBlock,role};
    if(!write(localStorage,accountPrefix+key,created)){formError(form,'Enable browser storage to save a demo account.');return;}
    startSession(created);return;
  }
  if(event.target.id!=='request-form'||profile?.role!=='request')return;
  event.preventDefault();
  const form=event.target;
  for(const key of ['title','description']){
    const elem=form.elements.namedItem(key);
    if(!elem.value.trim()){elem.setCustomValidity('Please enter a few words.');elem.reportValidity();return;}
  }
  if(!form.reportValidity())return;
  const data=new FormData(form), b=profile.block;
  const destination=data.get('destination');
  if(!Object.hasOwn(homes,b)||!requestDestinations.includes(destination))return;
  const [hour,minute]=data.get('due').split(':').map(Number);
  const due=(hour%12||12)+(minute?':'+String(minute).padStart(2,'0'):'')+(hour<12?' am':' pm');
  task=newRequest({key:'request-'+crypto.randomUUID(),block:b,destination,postedBy:profile.name,ownerId:accountId(profile.role,profile.name),title:data.get('title').trim(),description:data.get('description').trim(),total:Number(data.get('minutes')),extra:null,due});
  tasks.push(task);block=b;persist();nextStage('posted');
});
document.querySelector('#guide-menu')?.addEventListener('click',()=>{
  const dialog=document.querySelector('#guide-dialog');
  const topics=dialog.querySelector('.guide-topics');
  topics.replaceChildren();
  for(const card of app.querySelectorAll('.home-explore .explore-card')){
    const topic=card.cloneNode(true);
    topic.open=false;
    topic.setAttribute('name','guide-topic');
    topics.append(topic);
  }
  dialog.showModal();
});
createButton.addEventListener('click',()=>{if(!syncReset() && !profile)nextStage('register');});
document.querySelector('#reset-demo').addEventListener('click',()=>{
  if(syncReset())return;
  document.querySelector('#reset-accounts').checked=false;
  document.querySelector('#reset-error').hidden=true;
  resetDialog.showModal();
});
document.querySelector('#cancel-reset').addEventListener('click',()=>resetDialog.close());
document.querySelector('#reset-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!resetDialog.open || syncReset())return;
  const forgetAccounts=document.querySelector('#reset-accounts').checked;
  const prefixes=[taskPrefix,'neighbour-help-thanked:'];
  if(forgetAccounts)prefixes.push(accountPrefix,oldAccountPrefix,lastPrefix);
  try {
    // Collect before removing so changes to Storage indices cannot skip a key.
    const keys=Object.keys(localStorage);
    for(const key of keys){
      if(prefixes.some(prefix=>key.startsWith(prefix)) || (forgetAccounts && key==='neighbour-help-last-account'))localStorage.removeItem(key);
    }
    const id=crypto.randomUUID();
    localStorage.setItem(resetKey,JSON.stringify(id));
    showFreshDemo(id);
  } catch {
    const error=document.querySelector('#reset-error');
    error.textContent='The reset could not finish. Allow browser storage and try again.';
    error.hidden=false;
  }
});
logoutButton.addEventListener('click',()=>{
  sessionStorage.removeItem(activeKey);
  tripPrefs=null;pendingTripTask=null;viewingTripTask=false;
  task=null;block='A';scope='street';taskTimeLimit=0;profile=null;chosenRole='volunteer';nextStage('home');
});
window.addEventListener('storage',event=>{
  if(syncReset() || !event.key?.startsWith(taskPrefix) || event.newValue===null)return;
  tasks=loadTasks();
  if(stage==='trip'){tripView();return;}
  if(!profile || ['home','register','login','request'].includes(stage))return;
  if(task)task=tasks.find(r=>r.key===task.key) || null;
  if(task && !['map','house','my-requests','posted'].includes(stage))stage=!canProgress(task)||(profile.role==='request'&&!['dropped','done'].includes(task.phase))?'status':task.phase==='open'?'details':task.phase;
  render();
});
render();

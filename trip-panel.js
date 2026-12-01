function renderTripPanel(container, requests, start, onLocationChange, onRequest) {
  const errandPhotos = {
    groceries: 'volunteer-groceries.webp',
    chair: 'volunteer-courtyard.webp',
    books: 'volunteer-books.webp'
  };
  const options = Object.entries(tripPlaces).map(([id, place]) =>
    '<option value="' + escapeHtml(id) + '"' + (id === start ? ' selected' : '') + '>' + escapeHtml(place.label) + '</option>'
  ).join('');
  container.innerHTML = '<div class="trip-location"><label for="trip-start">Your current location</label>' +
    '<select id="trip-start">' + options + '</select></div><p class="trip-summary" role="status"></p>' +
    '<ol class="trip-errands"></ol><p class="trip-estimate">Walking distances are estimates on the fictional Fernleaf Court map.</p>';
  const select = container.querySelector('#trip-start');
  const summary = container.querySelector('.trip-summary');
  const list = container.querySelector('.trip-errands');
  let shown;

  function updateList() {
    const ranked = nearestOpenRequests(requests, select.value);
    const nearby = ranked.filter(entry => entry.metres <= 300);
    shown = nearby.length || !ranked.length ? nearby : ranked.filter(entry => entry.metres === ranked[0].metres);
    if (!shown.length) summary.textContent = 'There are no open errands matching this search.';
    else if (!nearby.length) summary.textContent = 'No open errands within 300 m. Showing the nearest ' + (shown.length === 1 ? 'errand.' : 'errands.');
    else summary.textContent = shown.length + (shown.length === 1 ? ' open errand' : ' open errands') + ' within 300 m.';
    list.innerHTML = shown.map((entry, index) => {
      const title = escapeHtml(entry.request.title);
      const key = entry.request.key;
      const photo = Object.hasOwn(errandPhotos, key) ? errandPhotos[key] : '';
      const thumbnail = photo ? '<img src="' + photo + '" alt="" width="96" height="80">' :
        errandPlaceIcon(errandPlaces[entry.place]?.icon || 'block');
      return '<li class="trip-errand trip-' + (photo ? key : 'resident') + '"><span class="trip-thumb" aria-hidden="true">' + thumbnail + '</span>' +
        '<div class="trip-detail"><h2>' + title + '</h2><p><span>' + escapeHtml(tripPlaces[entry.place].label) + '</span> ' +
        '<strong class="trip-distance">' + Math.round(entry.metres).toLocaleString('en-SG') + ' m away</strong></p></div>' +
        '<button type="button" class="alt" data-trip-choice="' + index + '" aria-label="View errand: ' + title + '">View errand</button></li>';
    }).join('');
  }
  select.onchange = () => {
    updateList();
    onLocationChange(select.value);
  };
  list.onclick = event => {
    const button = event.target.closest('button[data-trip-choice]');
    if (button) onRequest(shown[Number(button.dataset.tripChoice)].request);
  };
  updateList();
}

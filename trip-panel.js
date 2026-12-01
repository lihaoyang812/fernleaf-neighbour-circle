function renderTripPanel(container, requests, prefs, onChange, onRequest) {
  const placeIds = Object.keys(tripPlaces);
  const stopIds = ['market', 'library', 'courtyard'];
  const homeIds = ['a', 'b', 'c', 'd', 'k'];
  const label = id => escapeHtml(tripPlaces[id].label);
  const metres = value => Math.round(value).toLocaleString('en-SG') + ' m';
  const options = (ids, selected) => ids.map(id =>
    '<option value="' + escapeHtml(id) + '"' + (id === selected ? ' selected' : '') + '>' + label(id) + '</option>'
  ).join('');
  const route = ids => '<ol class="trip-stops">' + ids.map((id, index) =>
    '<li>' + (index ? '<span aria-hidden="true">→</span> ' : '') + label(id) + '</li>'
  ).join('') + '</ol>';

  container.innerHTML = '<form class="trip-controls" id="trip-form">' +
    '<div class="trip-endpoints"><label>Starting from<select id="trip-start" name="start">' + options(placeIds, prefs.start) + '</select></label>' +
    '<label>My planned stop<select id="trip-stop" name="stop"><option value=""' + (prefs.stop ? '' : ' selected') + '>Straight home</option>' + options(stopIds, prefs.stop) + '</select></label>' +
    '<label>Going home to<select id="trip-home" name="home">' + options(homeIds, prefs.home) + '</select></label></div>' +
    '<label>On my shopping list <span class="trip-optional">(optional)</span><input id="trip-shopping" name="shopping" type="text" maxlength="160" placeholder="e.g. milk, eggs" value="' + escapeHtml(prefs.shopping) + '"></label>' +
    '<div class="trip-submit-row"><label><input id="trip-prefer-stop" name="preferStop" type="checkbox"' + (prefs.preferStop ? ' checked' : '') + '> Show errands at my planned stop first</label>' +
    '<button type="submit" class="cta">Update route</button></div></form>' +
    '<p class="trip-update" role="status"></p><div class="trip-results"></div>';

  const form = container.querySelector('.trip-controls');
  const results = container.querySelector('.trip-results');
  const updateStatus = container.querySelector('.trip-update');
  let ranked;

  function showResults() {
    const usualRoute = [prefs.start, prefs.stop, prefs.home].filter(Boolean).filter((id, i, ids) => !i || id !== ids[i - 1]);
    const usualDistance = tripWalkingMetres(usualRoute);
    ranked = rankedTripRequests(requests, prefs);
    const rows = nearbyTripPlaces(prefs.start).map(place => {
      const fromHome = metres(tripDistance(prefs.home, place.id));
      return '<tr><th scope="row">' + label(place.id) + '</th><td>' + metres(place.metres) + '</td><td>' + fromHome +
        '<small>' + escapeHtml(tripDirection(prefs.home, place.id)) + '</small></td></tr>';
    }).join('');
    const errands = ranked.map((entry, index) => {
      const title = escapeHtml(entry.request.title);
      const explanation = entry.itemMatches.length ? 'Also on your shopping list: ' + escapeHtml(entry.itemMatches.join(', ')) + '.' :
        entry.sameStop ? 'You already plan to visit this stop.' : 'This errand takes you to another stop.';
      const shoppingNote = entry.request.key==='groceries' ? 'Aisha would like a carton of milk, six eggs and a loaf of bread. ' : '';
      const caveat = Object.hasOwn(errandPaths, entry.request.key)
        ? (entry.extra === 0 ? '<p class="trip-caveat">Picking up or handing over items can still take time.</p>' : '')
        : '<p class="trip-caveat">This walking estimate covers the listed place only. Confirm any handover point with the resident.</p>';
      return '<li class="trip-errand"><div class="trip-errand-heading"><h3>' + title + '</h3><strong class="trip-extra">' +
        (entry.extra ? '+' + metres(entry.extra) : 'No extra walking') + '</strong></div>' +
        '<p>' + shoppingNote + explanation + '</p>' + route(entry.via) + caveat + '<div class="trip-errand-action"><small>' +
        metres(entry.metres) + ' total walk</small><button type="button" class="alt" data-trip-choice="' + index +
        '" aria-label="View errand: ' + title + '">View errand</button></div></li>';
    }).join('');
    results.innerHTML = '<section class="trip-usual"><h2>Your route home</h2>' + route(usualRoute) +
      '<p><strong>' + metres(usualDistance) + '</strong> before adding an errand</p></section>' +
      '<div class="trip-comparison"><section><h2>Errands along your way</h2>' +
      (errands ? '<ol class="trip-errands">' + errands + '</ol>' : '<p class="trip-empty">There are no available errands for this search.</p>') + '</section>' +
      '<section class="trip-nearby"><h2>Nearby places</h2><table><caption>Nearest to ' + label(prefs.start) + ' first</caption>' +
      '<thead><tr><th scope="col">Place</th><th scope="col">From start</th><th scope="col">From home</th></tr></thead><tbody>' +
      rows + '</tbody></table></section></div><p class="trip-estimate">Walking distances and directions are estimates on the fictional Fernleaf Court map. No GPS location is used.</p>';
  }

  form.onsubmit = event => {
    event.preventDefault();
    const fields = form.elements;
    Object.assign(prefs, { start: fields.start.value, stop: fields.stop.value, home: fields.home.value,
      shopping: fields.shopping.value.trim(), preferStop: fields.preferStop.checked });
    showResults();
    updateStatus.textContent = 'Route updated. ' + ranked.length + (ranked.length === 1 ? ' errand available.' : ' errands available.');
    onChange(prefs);
  };
  results.onclick = event => {
    const button = event.target.closest('button[data-trip-choice]');
    if (button) onRequest(ranked[Number(button.dataset.tripChoice)].request);
  };
  showResults();
}

/* The Deviators — site JS
   1. Mobile nav toggle
   2. Upcoming shows from the daily Eventbrite snapshot
   3. Video poster → YouTube embed on click
   No dependencies. */

(function () {
  'use strict';

  /* ---------- 1. Nav ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.getAttribute('data-open') === 'true';
      nav.setAttribute('data-open', String(!open));
      toggle.setAttribute('aria-expanded', String(!open));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.getAttribute('data-open') === 'true') {
        nav.setAttribute('data-open', 'false');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ---------- 2. Eventbrite cards ---------- */
  var feeds = document.querySelectorAll('[data-shows]');
  var siteScript = document.currentScript;
  if (feeds.length && siteScript) {
    var eventsUrl = new URL('../data/events.json', siteScript.src);
    fetch(eventsUrl, {cache: 'no-cache'})
      .then(function (response) {
        if (!response.ok) throw new Error('Events unavailable');
        return response.json();
      })
      .then(function (data) {
        if (!Array.isArray(data.events)) throw new Error('Invalid events');
        renderShows(data);
      }).catch(function () { renderShows({events: []}, true); });
  }

  function renderShows(data, unavailable) {
        var manualEvents = [{"id":"punks-for-peace-2027-01-23","title":"Punks for Peace: The Deviators & The Remains","start_local":"2027-01-23T20:00:00","timezone":"Europe/Dublin","venue_name":"Annesley House, North Strand","city":"Dublin","price":"€15/€12","image":"/img/punks-for-peace-2027.jpg","url":"https://powertik.com/","provider":"PowerTik","poster":true}];
        var events = data.events.concat(manualEvents).filter(function (event) {
          var today = new Intl.DateTimeFormat('sv-SE', {timeZone:event.timezone || 'Europe/Dublin'}).format(new Date());
          return event.start_local && event.start_local.slice(0,10) >= today;
        }).sort(function (a,b) { return a.start_local.localeCompare(b.start_local); });
        feeds.forEach(function (feed) {
          feed.replaceChildren();
          var limit = Number(feed.dataset.limit) || events.length;
          if (!events.length) feed.appendChild(element('p', 'shows__empty', unavailable ? 'Show details are temporarily unavailable.' : 'No upcoming shows announced.'));
          events.slice(0, limit).forEach(function (event) { feed.appendChild(eventCard(event)); });
        });
        document.querySelectorAll('[data-events-updated]').forEach(function (label) {
          var fetched = new Date(data.fetched_at);
          label.textContent = Number.isNaN(fetched.getTime()) ? '' : 'Updated ' + fetched.toLocaleDateString('en-IE', {day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Dublin'});
        });
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function eventCard(event) {
    var row = element('article', event.poster ? 'show show--poster' : 'show');
    var date = element('div', 'show__date');
    // Use the venue's calendar date, without shifting it to the visitor's timezone.
    var day = new Date(event.start_local.slice(0,10) + 'T12:00:00Z');
    if (!event.hide_start_date) {
      date.appendChild(element('div', 'show__day', event.start_local.slice(8,10)));
      var month = element('div', 'show__mon');
      month.appendChild(element('span', '', day.toLocaleDateString('en-IE',{month:'short',timeZone:'UTC'})));
      month.appendChild(element('span', '', day.toLocaleDateString('en-IE',{weekday:'short',timeZone:'UTC'}) + ' · ' + event.start_local.slice(0,4)));
      date.appendChild(month);
    } else date.textContent = 'Date to be announced';
    row.appendChild(date);
    var picture = element('div', 'show__img');
    if (event.image && (/^https:\/\//.test(event.image) || (event.poster && /^\/img\/[a-z0-9-]+\.jpg$/.test(event.image)))) {
      var image = document.createElement('img');
      image.src = event.image;
      image.alt = '';
      image.loading = 'lazy';
      if (event.poster) {
        image.alt = 'Punks for Peace gig poster';
        var posterLink = element('a', 'show__poster-link');
        posterLink.href = event.image; posterLink.target = '_blank'; posterLink.rel = 'noopener';
        posterLink.setAttribute('aria-label', 'View full gig poster');
        posterLink.appendChild(image); picture.appendChild(posterLink);
      } else picture.appendChild(image);
    }
    row.appendChild(picture);
    var body = element('div', 'show__body');
    body.appendChild(element('div', 'show__title', event.title));
    var time = event.hide_start_date ? '' : event.start_local.slice(11,16);
    body.appendChild(element('div', 'show__meta', [event.venue_name, event.city, time, event.price].filter(Boolean).join(' · ')));
    row.appendChild(body);
    var cta = element('div', 'show__cta');
    var link = element('a', 'btn btn--dark', event.sold_out ? 'Sold out · details ↗' : 'Tickets ↗');
    var url;
    try { url = new URL(event.url); } catch (_) { url = null; }
    var isPowerTik = event.provider === 'PowerTik' && url && url.protocol === 'https:' && /(^|\.)powertik\.com$/.test(url.hostname);
    link.href = isPowerTik || (url && url.protocol === 'https:' && /(^|\.)eventbrite\.(ie|com)$/.test(url.hostname)) ? url.href : 'https://www.eventbrite.ie/o/120962217576';
    if (isPowerTik) link.textContent = 'PowerTik ↗';
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', (event.sold_out ? 'Sold out: ' : 'Tickets for ') + event.title + (isPowerTik ? ' on PowerTik' : ' on Eventbrite'));
    cta.appendChild(link);
    row.appendChild(cta);
    return row;
  }

  /* ---------- 3. Local video on demand (keep the poster until clicked) ---------- */
  document.querySelectorAll('.video[data-video]').forEach(function (box) {
    var source = box.getAttribute('data-video');
    var btn = box.querySelector('.video__play');
    if (!source || !btn) return;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var url;
      try { url = new URL(source, window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin || !url.pathname.startsWith('/video/') || !url.pathname.toLowerCase().endsWith('.mp4')) return;
      var video = document.createElement('video');
      video.src = url.href;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', btn.getAttribute('aria-label') || 'Video');
      box.appendChild(video);
      video.play().catch(function () {});
    });
  });

  /* ---------- 4. SoundCloud player on demand (show the band photo until played) ---------- */
  document.querySelectorAll('.player[data-soundcloud-player]').forEach(function (box) {
    var source = box.getAttribute('data-soundcloud-player');
    var btn = box.querySelector('.player-preview__play');
    if (!source || !btn) return;
    btn.addEventListener('click', function () {
      var url;
      try { url = new URL(source); } catch (_) { return; }
      if (url.protocol !== 'https:' || url.hostname !== 'w.soundcloud.com') return;
      url.searchParams.set('auto_play', 'true');
      var iframe = document.createElement('iframe');
      iframe.src = url.href;
      iframe.title = 'Creatures_Edit SoundCloud player';
      iframe.allow = 'autoplay; encrypted-media';
      box.appendChild(iframe);
    }, {once:true});
  });
})();

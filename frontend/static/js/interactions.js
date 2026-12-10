/* Modals, dismissible alerts, print, table filters, room-card filters. */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const observedCards = new WeakSet();
  const cardRevealObserver = !reducedMotion && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const card = entry.target;
      card.animate([
        { opacity: 0, transform: 'translateY(22px) scale(.985)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: 700, delay: Number(card.dataset.revealDelay || 0), easing: 'cubic-bezier(.2,.7,.2,1)' });
      cardRevealObserver.unobserve(card);
    }), { threshold: .12 })
    : null;
  const watchCards = cards => {
    if (!cardRevealObserver) return;
    cards.forEach((card, index) => {
      if (observedCards.has(card)) return;
      observedCards.add(card);
      card.dataset.revealDelay = String(index * 120);
      cardRevealObserver.observe(card);
    });
  };
  let opener = null;
  RMS.openModal = (m, trigger) => {
    opener = trigger || document.activeElement;
    m.hidden = false;
    document.body.classList.add('is-locked');
    (m.querySelector('button, [href], input') || m).focus();
  };
  RMS.closeModal = m => {
    m.hidden = true;
    document.body.classList.remove('is-locked');
    opener && opener.focus();
  };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-modal-open]');
    if (o) {
      const m = document.getElementById(o.dataset.modalOpen);
      if (!m) return;
      const p = m.querySelector('[data-modal-text]');
      if (p && o.dataset.confirmText) p.textContent = o.dataset.confirmText;
      const record = m.querySelector('[name="record_id"]');
      const action = m.querySelector('[name="action"]');
      if (record) record.value = o.dataset.recordId || '';
      if (action) action.value = o.dataset.action || '';
      return RMS.openModal(m, o);
    }
    if (e.target.closest('[data-modal-close]') || e.target.classList.contains('modal')) {
      const modal = e.target.closest('.modal');
      if (modal) RMS.closeModal(modal);
    }
    const d = e.target.closest('[data-dismiss]');
    if (d) d.closest('.alert').remove();
    if (e.target.closest('[data-print]')) window.print();
  });
  document.addEventListener('keydown', e => {
    const m = $$('.modal').find(x => !x.hidden);
    if (!m) return;
    if (e.key === 'Escape') return RMS.closeModal(m);
    if (e.key !== 'Tab') return;
    const f = $$('button, [href], input, select, textarea', m).filter(x => !x.disabled);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // Table search + column filters: controls carry data-filter-table="<table id>"
  new Set($$('[data-filter-table]').map(c => c.dataset.filterTable)).forEach(id => {
    const table = document.getElementById(id);
    if (!table) return;
    const ctl = $$(`[data-filter-table="${id}"]`);
    const empty = document.querySelector(`[data-empty-for="${id}"]`);
    const run = () => {
      let shown = 0;
      $$('tbody tr', table).forEach(row => {
        const text = row.textContent.toLowerCase();
        const ok = ctl.every(c => {
          const v = c.value.trim().toLowerCase();
          if (!v) return true;
          if (c.dataset.filterCol !== undefined) {
            const cell = row.cells[+c.dataset.filterCol];
            return cell && cell.textContent.trim().toLowerCase() === v;
          }
          return text.includes(v);
        });
        row.hidden = !ok;
        if (ok) shown++;
      });
      table.closest('.table-wrap').hidden = shown === 0;
      if (empty) empty.hidden = shown > 0;
    };
    ctl.forEach(c => c.addEventListener('input', run));
  });

  // Demo availability windows use [check-in, check-out) hotel-date ranges.
  const rf = document.querySelector('[data-room-filter]');
  const roomLoadMore = document.querySelector('[data-room-load-more]');
  const roomPageSize = 6;
  let roomVisibleLimit = roomPageSize;
  let matchingRooms = [];
  $$('[data-room][data-status="maintenance"]').forEach(card => { card.hidden = true; });
  if (rf) {
    const cards = $$('[data-room]'), empty = document.querySelector('[data-empty-rooms]');
    const showRoomPage = (cardsToReveal = null) => {
      matchingRooms.forEach((card, index) => { card.hidden = index >= roomVisibleLimit; });
      if (roomLoadMore) roomLoadMore.hidden = matchingRooms.length <= roomVisibleLimit;
      watchCards(cardsToReveal || matchingRooms.slice(0, roomVisibleLimit));
    };
    const run = () => {
      const type = rf.elements.room_type?.value || '';
      const guests = Number(rf.elements.guests?.value || 0);
      const checkIn = rf.elements.check_in?.value || '';
      const checkOut = rf.elements.check_out?.value || '';
      const sort = rf.elements.room_sort?.value || 'recommended';
      matchingRooms = [];
      const sorted = [...cards].sort((a, b) => {
        if (sort === 'price-low') return Number(a.dataset.rate) - Number(b.dataset.rate);
        if (sort === 'price-high') return Number(b.dataset.rate) - Number(a.dataset.rate);
        if (sort === 'capacity') return Number(b.dataset.capacity) - Number(a.dataset.capacity);
        return Number(a.dataset.roomId) - Number(b.dataset.roomId);
      });
      const list = cards[0]?.parentElement;
      if (list) sorted.forEach(card => list.appendChild(card));
      cards.forEach(c => {
        const range = c.dataset.booked || '';
        const [bookedIn, bookedOut] = range.split('/');
        const overlaps = Boolean(checkIn && checkOut && bookedIn && checkIn < bookedOut && checkOut > bookedIn);
        const unavailable = c.dataset.status === 'maintenance' || overlaps;
        const ok = !unavailable && (!type || c.dataset.type === type) && (!guests || Number(c.dataset.capacity) >= guests);
        c.hidden = !ok;
        const book = c.querySelector('[data-book-room]');
        if (book) book.hidden = unavailable;
        if (ok) matchingRooms.push(c);
      });
      if (empty) empty.hidden = matchingRooms.length > 0;
      showRoomPage();
    };
    rf.addEventListener('input', () => { roomVisibleLimit = roomPageSize; run(); });
    rf.addEventListener('submit', e => { e.preventDefault(); roomVisibleLimit = roomPageSize; run(); });
    roomLoadMore?.addEventListener('click', () => {
      const previousLimit = roomVisibleLimit;
      roomVisibleLimit += roomPageSize;
      showRoomPage(matchingRooms.slice(previousLimit, roomVisibleLimit));
    });
    run();
  }

  // Dining menu reveals six more dishes per request, based on rendered cards.
  const dishCards = $$('.dish-card');
  const dishLoadMore = document.querySelector('[data-dish-load-more]');
  if (dishCards.length && dishLoadMore) {
    let visibleDishCount = 6;
    const showDishes = (cardsToReveal = null) => {
      dishCards.forEach((card, index) => { card.hidden = index >= visibleDishCount; });
      dishLoadMore.hidden = dishCards.length <= visibleDishCount;
      watchCards(cardsToReveal || dishCards.slice(0, visibleDishCount));
    };
    dishLoadMore.addEventListener('click', () => {
      const previousCount = visibleDishCount;
      visibleDishCount += 6;
      showDishes(dishCards.slice(previousCount, visibleDishCount));
    });
    showDishes();
  }

  // Room detail is selected by its room query parameter, matching cards and booking links.
  const detail = document.querySelector('[data-room-detail]');
  if (detail) {
    const rooms = {
      '101': { name:'Garden Single', type:'Single', capacity:1, price:2500, meal:'No meals included', image:'../static/img/room-1.svg', description:'A comfortable garden-facing room for one guest, with a restful bed and practical workspace.' },
      '112': { name:'Garden Double', type:'Double', capacity:2, price:3200, meal:'No meals included', image:'../static/img/room-3.svg', description:'A relaxed garden room for two guests, with room to unwind after a day by the coast.' },
      '204': { name:'Deluxe Sea View', type:'Deluxe', capacity:2, price:4000, meal:'Breakfast included', image:'../static/img/room-2.svg', description:'A bright corner room facing the water, with a king bed, a writing desk and a private balcony.' },
      '308': { name:'Corner Deluxe', type:'Deluxe', capacity:4, price:6500, meal:'Breakfast and dinner included', image:'../static/img/room-4.svg', description:'A spacious corner suite for up to four guests, with breakfast and dinner included.' },
      '115': { name:'Garden Twin', type:'Double', capacity:2, price:3500, meal:'No meals included', image:'../static/img/room-3.svg', description:'A calm twin room opening onto the resort garden.' },
      '118': { name:'Courtyard Family', type:'Deluxe', capacity:4, price:5800, meal:'Breakfast included', image:'../static/img/room-4.svg', description:'A roomy family stay with a quiet courtyard outlook.' },
      '207': { name:'Ocean Balcony', type:'Deluxe', capacity:2, price:5200, meal:'Breakfast included', image:'../static/img/room-2.svg', description:'Wake to sea views from your private balcony.' },
      '212': { name:'Coast King', type:'Double', capacity:2, price:4300, meal:'No meals included', image:'../static/img/room-2.svg', description:'A king room with a little extra space to unwind.' },
      '305': { name:'Family Suite', type:'Deluxe', capacity:4, price:7200, meal:'Breakfast and dinner included', image:'../static/img/room-4.svg', description:'A generous suite designed for an easy family stay.' },
      '312': { name:'Sunset Deluxe', type:'Deluxe', capacity:3, price:6900, meal:'Breakfast included', image:'../static/img/room-2.svg', description:'A serene deluxe room with warm sunset views.' },
      '410': { name:'Garden Twin Plus', type:'Double', capacity:2, price:3800, meal:'No meals included', image:'../static/img/room-3.svg', description:'A bright garden room with two comfortable beds.' },
    };
    const requestedId = new URLSearchParams(location.search).get('room') || '204';
    if (!(requestedId in rooms)) {
      const content = detail.querySelector('.container');
      if (content) content.hidden = true;
      const missing = document.createElement('section');
      missing.className = 'container section empty-state';
      const heading = document.createElement('h1'); heading.textContent = 'Room not found';
      const copy = document.createElement('p'); copy.textContent = 'Choose a room from the list to see its details.';
      const link = document.createElement('a'); link.className = 'btn btn--primary'; link.href = detail.dataset.roomListUrl || 'rooms.html'; link.textContent = 'Browse rooms';
      missing.append(heading, copy, link); detail.append(missing);
      return;
    }
    const id = requestedId;
    const data = rooms[id];
    const put = (selector, value) => { const el = detail.querySelector(selector); if (el) el.textContent = value; };
    put('[data-room-name]', data.name);
    put('[data-room-number]', id in rooms ? id : '204');
    put('[data-room-type]', data.type);
    put('[data-room-capacity]', `${data.capacity} guest${data.capacity === 1 ? '' : 's'}`);
    put('[data-room-meals]', data.meal);
    put('[data-room-price]', RMS.fmt(data.price));
    put('[data-room-description]', data.description);
    document.title = `${data.name} | Saltwind Resort`;
    const image = detail.querySelector('[data-room-image]');
    if (image) { image.src = detail.dataset[`image${id}`] || data.image; image.alt = `${data.name}, room ${id}`; }
    const book = detail.querySelector('[data-room-book]');
    if (book) {
      book.href = `${book.dataset.bookUrl || 'booking.html'}?room=${encodeURIComponent(id)}`;
    }
  }

  const bookingDetail = document.querySelector('[data-booking-detail]');
  if (bookingDetail) {
    const records = {
      '1042': { guest:'Rahim Uddin', room:'Deluxe Sea View (204)', dates:'12 Dec – 14 Dec (2 nights)', guests:'2', sent:'07 Dec 2026', status:'Pending', payment:'Unpaid', roomCharge:'BDT 8,000', food:'BDT 500', services:'BDT 300', total:'BDT 8,800' },
      '1041': { guest:'Nadia Karim', room:'Corner Deluxe (308)', dates:'10 Dec – 13 Dec (3 nights)', guests:'4', sent:'07 Dec 2026', status:'Confirmed', payment:'Unpaid', roomCharge:'BDT 19,500', food:'BDT 0', services:'BDT 0', total:'BDT 19,500' },
      '1040': { guest:'Sohel Rana', room:'Garden Single (101)', dates:'06 Dec – 07 Dec (1 night)', guests:'1', sent:'05 Dec 2026', status:'Completed', payment:'Paid', roomCharge:'BDT 2,500', food:'BDT 0', services:'BDT 0', total:'BDT 2,500' },
      '1039': { guest:'Farhana Islam', room:'Garden Double (112)', dates:'01 Dec – 03 Dec (2 nights)', guests:'2', sent:'30 Nov 2026', status:'Rejected', payment:'Unpaid', roomCharge:'BDT 6,400', food:'BDT 0', services:'BDT 0', total:'BDT 6,400' }
    };
    const requested = new URLSearchParams(location.search).get('booking') || '1042';
    const id = requested in records ? requested : '1042';
    const record = records[id];
    const put = (selector, value) => bookingDetail.querySelectorAll(selector).forEach(el => { el.textContent = value; });
    put('[data-booking-id]', id);
    put('[data-booking-guest]', record.guest);
    put('[data-booking-room]', record.room);
    put('[data-booking-dates]', record.dates);
    put('[data-booking-guests]', record.guests);
    put('[data-booking-sent]', record.sent);
    put('[data-booking-room-charge]', record.roomCharge);
    put('[data-booking-food]', record.food);
    put('[data-booking-services]', record.services);
    put('[data-booking-total]', record.total);
    document.title = `Booking #${id} | Saltwind Resort`;
    const status = bookingDetail.querySelector('[data-booking-status]');
    if (status) { status.textContent = record.status; status.className = `badge badge--${record.status.toLowerCase()}`; }
    const payment = bookingDetail.querySelector('[data-booking-payment]');
    if (payment) { payment.textContent = record.payment; payment.className = `badge badge--${record.payment.toLowerCase()}`; }
    bookingDetail.querySelectorAll('[data-modal-open]').forEach(button => {
      button.dataset.recordId = id;
      if (record.status !== 'Pending') button.hidden = true;
      button.dataset.confirmText = button.dataset.action === 'approve'
        ? `Approve booking #${id}? Its status becomes Confirmed.`
        : `Reject booking #${id}? Its status becomes Rejected.`;
    });
  }

  const header = document.querySelector('.site-header');
  if (header) {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        header.classList.toggle('is-scrolled', window.scrollY > 12);
        ticking = false;
      });
    }, { passive: true });
  }

})();

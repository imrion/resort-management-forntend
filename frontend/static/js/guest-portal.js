/* Frontend preview only. Replace browser storage handlers with authenticated Django views. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const money = n => `BDT ${Number(n || 0).toLocaleString('en-BD')}`;
  const dateText = value => value ? new Date(value).toLocaleString() : 'Date not recorded';
  const today = $('[data-current-date]');
  if (today) today.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date());

  // Guest ordering uses the existing menu cards and keeps all browser-only behavior labeled as a preview.
  const foodPortal = $('[data-food-portal]');
  const dishes = [...document.querySelectorAll('.dish-card')];
  if (foodPortal && dishes.length) {
    const cart = $('[data-food-cart]');
    const grid = $('.dish-grid');
    const basket = new Map();
    let visibleLimit = 6;
    let matchingDishes = [];
    const categories = {
      'Hilsa Curry Set':'dinner', 'Grilled Prawn Platter':'dinner', 'Chicken Biryani':'lunch',
      'Fresh Fruit Bowl':'breakfast', 'Club Sandwich':'snacks', 'Crispy Fish Fritters':'snacks',
      'Coconut Prawn Curry':'dinner', 'Mango Lassi':'drinks', 'Coastal Green Salad':'lunch',
      'Spiced Grilled Fish':'dinner', 'Chocolate Lava Cake':'desserts', 'Coastal Lentil Soup':'lunch'
    };
    dishes.forEach(card => {
      const name = $('h2', card)?.textContent.trim();
      const price = Number($('.dish-card__footer .price', card)?.textContent.replace(/[^\d]/g, '') || 0);
      card.dataset.foodCategory = categories[name] || 'lunch';
      card.dataset.foodPrice = String(price);
      const footer = $('.dish-card__footer', card);
      if (!name || !price || !footer) return;
      const controls = document.createElement('div'); controls.className = 'food-card-controls';
      controls.innerHTML = '<div class="food-quantity"><button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button><input type="number" min="1" max="20" value="1" aria-label="Quantity"><button type="button" data-qty-step="1" aria-label="Increase quantity">+</button></div><button type="button" class="btn btn--primary btn--sm" data-add-food><span aria-hidden="true">🛒</span> Add to Cart</button>';
      const quantity = $('input', controls);
      $$('[data-qty-step]', controls).forEach(button => button.addEventListener('click', () => { quantity.value = String(Math.max(1, Math.min(20, Number(quantity.value || 1) + Number(button.dataset.qtyStep)))); }));
      const add = $('[data-add-food]', controls);
      if (card.classList.contains('dish-card--unavailable')) { add.disabled = true; add.textContent = 'Sold out'; }
      else add.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const image = $('img', card);
        const item = basket.get(name) || { name, price, quantity: 0, image: image?.src || '', alt: image?.alt || name };
        item.quantity = Math.min(99, item.quantity + Math.max(1, Math.min(20, Number(quantity.value || 1))));
        basket.set(name, item); renderCart();
      });
      footer.after(controls);
    });
    const applyFilters = (resetLimit = false) => {
      if (resetLimit) visibleLimit = 6;
      const active = $('[data-food-category].is-active')?.dataset.foodCategory || 'all';
      const query = String($('[data-food-search]')?.value || '').trim().toLowerCase();
      matchingDishes = dishes.filter(card => {
        const text = card.textContent.toLowerCase();
        return (active === 'all' || card.dataset.foodCategory === active) && (!query || text.includes(query));
      });
      const visibleSet = new Set(matchingDishes.slice(0, visibleLimit));
      dishes.forEach(card => { card.hidden = !visibleSet.has(card); });
      $('[data-food-empty]')?.toggleAttribute('hidden', matchingDishes.length > 0);
      const more = $('[data-dish-load-more]', foodPortal);
      if (more) {
        more.hidden = matchingDishes.length <= 6;
        more.textContent = visibleLimit >= matchingDishes.length ? 'Show fewer' : `See more (${matchingDishes.length - visibleLimit})`;
        more.setAttribute('aria-expanded', String(visibleLimit >= matchingDishes.length));
      }
    };
    document.querySelectorAll('[data-food-category]').forEach(button => button.addEventListener('click', () => {
      document.querySelectorAll('[data-food-category]').forEach(x => x.classList.toggle('is-active', x === button));
      applyFilters(true);
    }));
    $('[data-food-search]')?.addEventListener('input', () => applyFilters(true));
    $('[data-food-sort]')?.addEventListener('change', event => {
      const cards = [...dishes];
      if (event.target.value === 'name') cards.sort((a,b) => $('h2',a).textContent.localeCompare($('h2',b).textContent));
      if (event.target.value === 'price-low') cards.sort((a,b) => Number(a.dataset.foodPrice)-Number(b.dataset.foodPrice));
      if (event.target.value === 'price-high') cards.sort((a,b) => Number(b.dataset.foodPrice)-Number(a.dataset.foodPrice));
      cards.forEach(card => grid.append(card));
      applyFilters(true);
    });
    $('[data-dish-load-more]', foodPortal)?.addEventListener('click', () => {
      visibleLimit = visibleLimit >= matchingDishes.length ? 6 : matchingDishes.length;
      applyFilters();
      if (visibleLimit === 6) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('[data-checkout-review]', cart)?.addEventListener('click', () => {
      $('[data-policy-agree]')?.scrollIntoView({ behavior:'smooth', block:'center' });
      $('[data-policy-agree]')?.focus({ preventScroll:true });
    });
    const renderCart = () => {
      const items = [...basket.values()];
      const subtotal = items.reduce((sum,item) => sum + item.price * item.quantity,0);
      $('[data-cart-subtotal]', cart).textContent = money(subtotal);
      $('[data-cart-total]', foodPortal).textContent = money(subtotal);
      $('[data-cart-count]', cart).textContent = String(items.reduce((sum,item) => sum + item.quantity,0));
      const root = $('[data-cart-items]', cart); root.replaceChildren();
      if (!items.length) {
        const empty = document.createElement('div'); empty.className='food-cart__empty';
        empty.innerHTML='<span aria-hidden="true">♨</span><h3>Your cart is empty</h3><p>Add a dish from the menu to get started.</p>'; root.append(empty);
      }
      items.forEach(item => {
        const row=document.createElement('article'); row.className='food-cart-item';
        const image=document.createElement('img'); image.src=item.image; image.alt=item.alt; image.loading='lazy';
        const details=document.createElement('div'); details.className='food-cart-item__details';
        const name=document.createElement('strong'); name.textContent=item.name;
        const price=document.createElement('span'); price.textContent=money(item.price);
        const controls=document.createElement('div'); controls.className='food-cart-item__controls';
        const decrease=document.createElement('button'); decrease.type='button'; decrease.textContent='−'; decrease.setAttribute('aria-label',`Remove one ${item.name}`);
        const qty=document.createElement('span'); qty.textContent=String(item.quantity);
        const increase=document.createElement('button'); increase.type='button'; increase.textContent='+'; increase.setAttribute('aria-label',`Add one ${item.name}`);
        decrease.addEventListener('click',()=>{item.quantity--;if(item.quantity<=0)basket.delete(item.name);renderCart()});
        increase.addEventListener('click',()=>{item.quantity=Math.min(99,item.quantity+1);renderCart()});
        controls.append(decrease,qty,increase); details.append(name,price,controls);
        const remove=document.createElement('button'); remove.type='button'; remove.className='food-cart-item__remove'; remove.textContent='×'; remove.setAttribute('aria-label',`Remove ${item.name} from cart`); remove.addEventListener('click',()=>{basket.delete(item.name);renderCart()});
        row.append(image,details,remove);root.append(row);
      });
      $('[data-place-order]',foodPortal).disabled=!items.length||!$('[data-policy-agree]',foodPortal).checked;
    };
    $('[data-policy-agree]',foodPortal).addEventListener('change',renderCart);
    $('[data-place-order]',foodPortal).addEventListener('click',()=>{
      const items=[...basket.values()].map(x=>({...x}));
      if(!items.length||!$('[data-policy-agree]',foodPortal).checked)return;
      const total=items.reduce((sum,item)=>sum+item.price*item.quantity,0);
      const order={id:`PREVIEW-${Date.now()}`,date:new Date().toISOString(),items,total,status:'Pending',type:'Food'};
      if(!write('saltwind_guest_orders',[order,...read('saltwind_guest_orders')])){$('[data-cart-feedback]',foodPortal).textContent='Could not save the browser preview. The order was not sent.';return;}
      basket.clear();$('[data-policy-agree]',foodPortal).checked=false;renderCart();
      $('[data-cart-feedback]',foodPortal).textContent='Preview only: this order is saved in this browser and has not been sent to resort staff.';
    });
    applyFilters();renderCart();
  }

  // Service requests are also a local preview, with a review step before saving.
  const serviceForm = $('[data-service-form]'), servicePanel = $('#service-request-form');
  let selectedService = null;
  document.querySelectorAll('[data-request-service]').forEach(button => button.addEventListener('click', () => {
    const card = button.closest('[data-service]'); selectedService = { name: card.dataset.service, price: Number(card.dataset.price), unit: card.dataset.unit };
    servicePanel.hidden = false; serviceForm.elements.service.value = selectedService.name;
    $('[data-service-total]').textContent = money(selectedService.price * Number(serviceForm.elements.quantity.value || 1));
    servicePanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  if (serviceForm) {
    serviceForm.elements.quantity.addEventListener('input', () => { if (selectedService) $('[data-service-total]').textContent = money(selectedService.price * Number(serviceForm.elements.quantity.value || 1)); });
    $('[data-close-service]').addEventListener('click', () => { servicePanel.hidden = true; selectedService = null; });
    serviceForm.addEventListener('submit', event => {
      event.preventDefault(); if (!selectedService || !serviceForm.reportValidity()) return;
      const values = new FormData(serviceForm);
      const request = { id: `SERVICE-${Date.now()}`, date: new Date().toISOString(), type: 'Service', name: selectedService.name, quantity: Number(values.get('quantity')), total: selectedService.price * Number(values.get('quantity')), preferredDate: values.get('date'), preferredTime: values.get('time'), instructions: values.get('instructions'), status: 'Pending' };
      const key = 'saltwind_guest_services';
      if (!write(key, [request, ...read(key)])) { RMS.toast('This browser could not save the preview. No request was sent.', 'info'); return; }
      serviceForm.reset(); servicePanel.hidden = true; selectedService = null; renderServiceHistory(); RMS.toast('Preview saved in this browser only. It was not sent to resort staff.', 'info');
    });
  }
  function renderServiceHistory() {
    const root = $('[data-service-history]'); if (!root) return;
    const rows = read('saltwind_guest_services'); root.replaceChildren();
    if (!rows.length) { root.className = 'empty-state'; root.innerHTML = '<h3>No service requests recorded</h3><p>Submitted demo requests appear here for this browser session only.</p>'; return; }
    root.className = 'portal-grid'; rows.forEach(x => { const card = document.createElement('article'); card.className = 'request-card'; card.innerHTML = `<div class="request-card__meta"><strong></strong><span class="badge badge--pending">Preview · Pending</span></div><p></p><p class="muted"></p>`; $('strong', card).textContent = x.name; card.querySelector('p').textContent = `${x.quantity} × ${money(x.total / x.quantity)}`; card.querySelectorAll('p')[1].textContent = `${dateText(x.date)} · Estimate ${money(x.total)}`; root.append(card); });
  }
  renderServiceHistory();

  // Orders page shows only the local preview and clearly labels its source.
  const ordersRoot = $('[data-orders-list]');
  if (ordersRoot) {
    const orders = read('saltwind_guest_orders');
    if (orders.length) {
      $('[data-orders-empty]')?.setAttribute('hidden', ''); $('[data-orders-history]')?.setAttribute('hidden', '');
      ordersRoot.innerHTML = '<p class="portal-note">Browser preview orders only; they are not on the resort system.</p>';
      orders.forEach(order => {
        const card = document.createElement('article'); card.className = 'request-card';
        const title = document.createElement('h3'); title.textContent = `${order.type} · ${order.id}`;
        const badge = document.createElement('span'); badge.className = 'badge badge--pending'; badge.textContent = 'Preview · Pending';
        const date = document.createElement('p'); date.textContent = dateText(order.date);
        const details = document.createElement('p'); details.textContent = order.items.map(x => `${x.name} × ${x.quantity}`).join(', ');
        const total = document.createElement('strong'); total.textContent = money(order.total);
        const note = document.createElement('p'); note.className = 'muted'; note.textContent = 'Status is not connected to resort processing.';
        card.append(title, badge, date, details, total, note); ordersRoot.append(card);
      });
    }
  }
})();

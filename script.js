'use strict';
(() => {
  const q = sel => document.querySelector(sel);
  const all = sel => [...document.querySelectorAll(sel)];
  if (location.protocol === 'file:') q('.back').href = '../matvey-digital/index.html#projects';
  const menu = q('.menu-toggle'), header = q('header');
  const menuOpen = () => menu.getAttribute('aria-expanded') === 'true';
  function navigation(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (open) q('nav a').focus({preventScroll:true});
  }
  menu.addEventListener('click', () => navigation(!menuOpen()));
  document.addEventListener('click', e => {
    if (menuOpen() && !menu.contains(e.target)) navigation(false);
  });
  document.addEventListener('focusin', e => {
    if (menuOpen() && !header.contains(e.target)) navigation(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menuOpen()) { navigation(false); menu.focus(); }
  });
  matchMedia('(min-width:701px)').addEventListener('change', () => navigation(false));

  const openers = new WeakMap();
  function show(dialog, trigger) {
    navigation(false);
    openers.set(dialog,trigger);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  all('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  all('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (!document.querySelector('dialog[open]')) openers.get(dialog)?.focus({preventScroll:true});
    });
  });
  const rows = all('[data-service]'), filters = all('[data-filter]');
  filters.forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filters.forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    rows.forEach(row => row.hidden = filter !== 'all' && row.dataset.kind !== filter);
  }));

  const booking = q('#booking'), form = q('#booking-form'), confirmation = q('#confirmation');
  const service = q('#service-choice'), master = q('#master-choice'), day = q('#date-choice');
  const slots = q('#slots'), status = q('#form-status'), submit = q('button[type=submit]');
  const total = q('#price'), timeList = ['10:00','12:00','14:00','16:00','18:00'];
  const services = new Map(), taken = new Set(), masters = new Set([...master.options].map(opt=> opt.value));
  for (const row of rows) {
    const data = row.dataset, label = row.querySelector('h3').textContent;
    const meta = {label, duration:row.querySelector('.time').textContent, price:row.querySelector('strong').textContent};
    services.set(data.service,meta);
    service.add(new Option(label,data.service));
  }
  const botName = typeof OPAL_TELEGRAM_BOT_NAME === 'string' ? OPAL_TELEGRAM_BOT_NAME.trim() : '';
  const demoBot = /^[a-z][a-z0-9_]{2,28}bot$/i.test(botName) ? 'https://t.me/'+botName+'?start=' : '';
  if (demoBot) {
    q('[data-telegram-book]').href = demoBot+'book';
    q('[data-telegram-book]').hidden = false;
  }
  const isoMoscow = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'});
  const readable = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',year:'numeric'});
  function range() {
    const now = Date.now();
    day.min = isoMoscow.format(now+86400000);
    day.max = isoMoscow.format(now+14*86400000);
  }
  const validDay = () => !!day.value && day.value >= day.min && day.value <= day.max && day.validity.valid;
  const slotKey = time => [day.value,master.value,time].join('/');
  function free(time) {
    return validDay() && masters.has(master.value) && timeList.includes(time) && !taken.has(slotKey(time));
  }
  function refreshSlots() {
    status.textContent = '';
    slots.replaceChildren();
    let count = 0;
    for (const time of timeList) {
      const label = document.createElement('label'), radio = document.createElement('input'), name = document.createElement('span');
      radio.type='radio'; radio.name='slot'; radio.value=time; radio.required=true; radio.disabled=!free(time);
      name.textContent=time;
      if (!radio.disabled) count++;
      else radio.setAttribute('aria-label', time+' — недоступно');
      label.append(radio,name);
      slots.append(label);
    }
    submit.disabled = count === 0;
    if (!validDay()) status.textContent = 'Выберите дату в течение ближайших двух недель, начиная с завтра.';
    else if (!count) status.textContent = 'На эту дату нет свободного времени. Выберите другой день или мастера.';
  }
  let look = null;
  const chosen = q('#look-choice');
  function choose(photo) {
    look = photo;
    chosen.hidden = !look;
    if (look) {
      chosen.querySelector('img').src = look.src;
      chosen.querySelector('p').textContent = look.label;
    }
  }
  chosen.querySelector('button').addEventListener('click', () => { choose(null); service.focus(); });
  function serviceSummary() {
    const selected = services.get(service.value);
    submit.disabled = !selected || !slots.querySelector('input:not(:disabled)');
    total.textContent = selected ? selected.duration + '  ·  ' + selected.price : '';
    if (look && look.service !== service.value) choose(null);
    const bot = q('#booking-telegram');
    bot.hidden = !demoBot || !selected;
    if (!bot.hidden) bot.href = demoBot + 'service_' + encodeURIComponent(service.value);
  }
  function book(trigger,photo) {
    const {book:target,master:requested} = trigger.dataset;
    form.reset();
    form.hidden = false;
    confirmation.hidden = true;
    q('#booking-title').textContent = 'Онлайн-запись';
    service.value = photo?.service || (services.has(target) ? target : 'classic');
    master.value = masters.has(requested) ? requested : 'anna';
    choose(photo || null);
    range(); day.value = day.min;
    refreshSlots(); serviceSummary();
    show(booking,trigger);
  }
  all('[data-book]').forEach(btn => btn.addEventListener('click', () => book(btn)));
  service.addEventListener('change', serviceSummary);
  master.addEventListener('change', refreshSlots);
  day.addEventListener('change', refreshSlots);
  day.addEventListener('input', refreshSlots);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const time = new FormData(form).get('slot'), selected = services.get(service.value);
    range();
    if (!selected || !free(time)) {
      refreshSlots(); serviceSummary();
      if (!status.textContent) status.textContent = 'Выберите доступную услугу и время.';
      return;
    }
    taken.add(slotKey(time));
    q('#booking-title').textContent = 'Демозапись готова';
    q('.confirmation-summary').textContent = [
      readable.format(new Date(day.value + 'T12:00:00+03:00')) + ', ' + time + ' мск',
      'Мастер — '+master.selectedOptions[0].textContent,
      selected.label + (look && look.label !== selected.label ? ' · '+look.label : ''),
      selected.duration+' · '+selected.price
    ].join('\n');
    form.hidden = true;
    confirmation.hidden = false;
    booking.scrollTop = 0;
    q('#booking-title').focus({preventScroll:true});
  });

  const viewer = q('#lightbox'), large = q('#lightbox-photo'), title = q('#lightbox-title');
  const photos = all('[data-photo]').map(button => ({
    button, service:button.dataset.photo, label:button.parentElement.querySelector('figcaption').textContent,
    alt:button.querySelector('img').alt, src:button.querySelector('img').src
  }));
  let index = 0, touch;
  function showPhoto(n) {
    index = (n+photos.length)%photos.length;
    const photo = photos[index];
    large.alt = photo.alt; large.src = photo.src;
    title.textContent = photo.label;
  }
  photos.forEach((photo,i) => {
    photo.button.addEventListener('click', () => {
      showPhoto(i);
      show(viewer,photo.button);
    });
    photo.button.parentElement.querySelector('figcaption').addEventListener('click', () => photo.button.click());
  });
  q('#prev').addEventListener('click', () => showPhoto(index-1));
  q('#next').addEventListener('click', () => showPhoto(index+1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft'||event.key === 'ArrowRight') {
      event.preventDefault(); showPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  large.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.pointerType==='touch') touch = {id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  large.addEventListener('pointercancel', () => {touch = null});
  large.addEventListener('pointerup', event => {
    if (touch && touch.id===event.pointerId) {
      const dx=event.clientX-touch.x, dy=event.clientY-touch.y;
      if (Math.abs(dx)>40 && Math.abs(dx)>1.5*Math.abs(dy)) showPhoto(index+(dx<0?1:-1));
      touch=null;
    }
  });
  q('#book-look').addEventListener('click', () => {
    const owner = openers.get(viewer);
    viewer.close();
    book(owner,photos[index]);
  });
})();

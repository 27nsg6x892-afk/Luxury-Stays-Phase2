import { loadHotel, showHotelStatus } from './hotel-api.js';
import { route } from './catalog-search.js';
import { saveStay } from './catalog-storage.js';
import { node } from './catalog-ui.js';
import { fillStayForm, formStay, listenForDateChanges } from './stay-form.js';
import { bookingError, extras, guestLabel, priceBooking, priceLabel } from './booking-pricing.js';
import { confirmReservation, completedCheckout, newReservationId, validReservationId } from './reservation-storage.js';

const params = new URLSearchParams(location.search);
function single(key) {
  if (params.getAll(key).length !== 1) return '';
  return params.get(key);
}

function guestNumber(key) {
  const value = single(key);
  if (!/^\d$/.test(value)) return NaN;
  return Number(value);
}
const sourceStay = {
  destination: (single('destination') || '').slice(0, 80),
  checkIn: single('checkIn') || '', checkOut: single('checkOut') || '',
  adults: guestNumber('adults'), children: guestNumber('children'),
};

const back = document.querySelector('[data-checkout-back]');
const from = single('from') === 'favorites' ? 'favorites' : 'explore';
const draftId = single('draft');

function hotelLink(hotel, stay) {
  return route('hotel.html', stay, hotel.id) + `&from=${from}`;
}

async function startCheckout() {
  let hotel;
  showHotelStatus('Loading the selected hotel and room…');
  try {
    if (params.getAll('id').length === 1) hotel = await loadHotel(params.get('id'));
  } catch {
    showHotelStatus('We could not load the selected hotel. Please retry before booking.', true);
    return;
  }
  showHotelStatus();
  const room = params.getAll('room').length === 1 ? hotel?.rooms.find(item => item.id === params.get('room')) : undefined;
  if (!room || (params.has('draft') && !validReservationId(draftId))) {
    document.querySelector('[data-checkout-missing]').hidden = false;
    if (hotel) document.querySelector('[data-checkout-recover]').href = `hotel.html?id=${encodeURIComponent(hotel.id)}`;
  } else {
    await initBooking(hotel, room, draftId || newReservationId());
  }
}

startCheckout();

async function initBooking(hotel, room, draftId) {
  const draftKey = `luxury-stays.checkout.v2.${draftId}`;
  const checkout = document.querySelector('[data-checkout]');
  const alreadyBooked = document.querySelector('[data-already-booked]');
  const form = document.querySelector('#checkout-form');
  const fields = form.elements;
  const errorBox = document.querySelector('[data-checkout-error]');
  const next = document.querySelector('[data-step-next]');
  const previous = document.querySelector('[data-step-back]');
  const pricing = document.querySelector('[data-price-lines]');
  const promoStatus = document.querySelector('#promo-status');
  const guestKeys = ['firstName', 'lastName', 'email', 'phone', 'country'];
  const paymentNames = { 'demo-card': 'Demo card', 'demo-wallet': 'Demo wallet', 'demo-property': 'Demo pay at property' };
  let step = 1;
  let submitting = false;
  let completed = false;

  function confirmationLink(record) {
    return 'confirmation.html?id=' + encodeURIComponent(record.id);
  }

  async function showCompleted() {
    try {
      const record = await completedCheckout(draftId);
      if (!record) return false;
      checkout.hidden = true;
      alreadyBooked.hidden = false;
      alreadyBooked.querySelector('a').href = confirmationLink(record);
      completed = true;
      return true;
    } catch {
      // The same private attempt can be retried through the checkout form.
      return false;
    }
  }

  if (await showCompleted()) return;
  let draft;
  try {
    draft = JSON.parse(sessionStorage.getItem(draftKey));
  } catch {
    // The checkout can still run when Session Storage is unavailable.
  }
  if (draft?.hotelId !== hotel.id || draft?.roomId !== room.id) draft = null;

  listenForDateChanges(form);
  fillStayForm(form, sourceStay);
  for (const [id, extra] of Object.entries(extras)) {
    const label = node('label');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'extra';
    checkbox.value = id;
    checkbox.checked = Array.isArray(draft?.extras) && draft.extras.includes(id);
    label.append(checkbox, `${extra.name} · ${priceLabel(extra.priceMinor, hotel.currency)} per stay`);
    document.querySelector('[data-extra-options]').append(label);
  }
  for (const key of guestKeys) {
    if (typeof draft?.guest?.[key] === 'string') fields[key].value = draft.guest[key];
  }
  if (typeof draft?.promo === 'string') fields.promo.value = draft.promo;
  if (Object.hasOwn(paymentNames, draft?.payment)) fields.payment.value = draft.payment;
  fields.terms.checked = draft?.terms === true;

  const photo = document.querySelector('[data-summary-image]');
  photo.src = `../${hotel.images[0].path}`;
  photo.alt = hotel.images[0].alt;
  document.querySelector('#summary-title').textContent = hotel.name;
  document.querySelector('[data-summary-room]').textContent = `${room.name} · ${hotel.destination}, ${hotel.country}`;
  document.querySelector('[data-checkout-selection]').textContent = `${hotel.name} · ${room.name} · Up to ${room.maxGuests} guests`;
  back.textContent = '← Back to Hotel Details';
  back.href = hotelLink(hotel, sourceStay);

  function currentStay() {
    return formStay(form, sourceStay.destination);
  }

  function selectedExtras() {
    return new FormData(form).getAll('extra');
  }

  function currentGuest() {
    const guest = {};
    for (const key of guestKeys) guest[key] = fields[key].value.trim();
    return guest;
  }

  function guestError() {
    const guest = currentGuest();
    for (const key of guestKeys) {
      if (!guest[key] || guest[key].length > fields[key].maxLength) return 'Complete all required guest fields.';
    }
    if (!fields.email.validity.valid || !/@example\.com$/i.test(guest.email)) return 'Use a fictional @example.com email.';
    if (!/^120255501\d\d$/.test(guest.phone.replace(/[+() .-]/g, ''))) return 'Use a fictional number from +1 202-555-0100 to +1 202-555-0199.';
    return '';
  }

  function quote() {
    const stay = currentStay();
    if (bookingError(hotel, room, stay)) return null;
    return priceBooking(hotel, room, stay, selectedExtras(), fields.promo.value);
  }

  function paymentError() {
    if (!Object.hasOwn(paymentNames, fields.payment.value)) return 'Choose a demo payment method.';
    const price = quote();
    if (price?.promoError) return price.promoError;
    if (!fields.terms.checked) return 'Accept the demonstration terms to continue.';
    return '';
  }

  function saveDraft() {
    const price = quote();
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({
        hotelId: hotel.id, roomId: room.id, extras: selectedExtras(), guest: guestError() ? null : currentGuest(),
        promo: price?.promoError ? '' : price?.code || '', payment: fields.payment.value, terms: fields.terms.checked,
      }));
    } catch {
      // Draft persistence is optional. Confirmation requires Local Storage.
    }
  }

  function changeUrl(nextStep, push) {
    const stay = currentStay();
    const address = route('booking.html', stay, hotel.id) + `&room=${encodeURIComponent(room.id)}&draft=${draftId}&from=${from}#step-${nextStep}`;
    if (push && !location.href.endsWith('/' + address)) history.pushState(null, '', address);
    else history.replaceState(null, '', address);
  }

  function showError(message) {
    errorBox.hidden = !message;
    errorBox.textContent = message;
  }

  function renderPrice() {
    const stay = currentStay();
    const price = quote();
    document.querySelector('[data-summary-stay]').textContent = stay.checkIn && stay.checkOut
      ? `${stay.checkIn} → ${stay.checkOut} · ${guestLabel(stay)}` : 'Choose dates for your stay.';
    promoStatus.textContent = price?.promoError || (price?.code ? `${price.code} applied.` : '');
    pricing.replaceChildren();
    if (!price) return;
    const lines = [
      [`${price.nights} ${price.nights === 1 ? 'night' : 'nights'} × ${priceLabel(price.nightlyMinor, hotel.currency)}`, price.roomMinor],
    ];
    for (const service of price.services) lines.push([service.name, service.priceMinor]);
    if (price.discountMinor) lines.push(['Promotion', -price.discountMinor]);
    lines.push(['Demo tax (8%)', price.taxMinor], ['Demo service fee (3%)', price.feeMinor], ['Total', price.totalMinor]);
    for (const [label, amount] of lines) {
      const row = node('div', undefined, label === 'Total' ? 'price-total' : 'price-line');
      row.append(node('dt', label), node('dd', priceLabel(amount, hotel.currency)));
      pricing.append(row);
    }
  }

  function reviewSummary() {
    const target = document.querySelector('[data-review-summary]');
    const stay = currentStay();
    const guest = currentGuest();
    const price = quote();
    target.replaceChildren();
    const sections = [
      [1, 'Reservation', `${hotel.name} · ${room.name} · ${price.nights} nights`, `${stay.checkIn} to ${stay.checkOut} · ${guestLabel(stay)}${price.services.length ? ' · ' + price.services.map(item => item.name).join(', ') : ''}`],
      [2, 'Guest information', `${guest.firstName} ${guest.lastName} · ${guest.country}`, `${guest.email} · ${guest.phone}`],
      [3, 'Payment', paymentNames[fields.payment.value], `Total ${priceLabel(price.totalMinor, hotel.currency)} · Demo terms accepted`],
    ];
    for (const [number, title, summary, detail] of sections) {
      const block = node('section', undefined, 'review-block');
      const edit = node('button', 'Edit', 'text-action');
      edit.type = 'button';
      edit.setAttribute('aria-label', `Edit ${title.toLowerCase()}`);
      edit.addEventListener('click', () => navigate(number));
      block.append(node('h3', title), edit, node('p', summary), node('p', detail, 'muted'));
      if (number === 2 && fields.requests.value.trim()) block.append(node('p', fields.requests.value.trim(), 'muted'));
      target.append(block);
    }
  }

  function showStep(number, focus) {
    step = number;
    for (const panel of form.querySelectorAll('[data-step]')) panel.hidden = Number(panel.dataset.step) !== step;
    for (const marker of document.querySelectorAll('[data-progress]')) {
      const position = Number(marker.dataset.progress);
      if (position === step) marker.setAttribute('aria-current', 'step');
      else marker.removeAttribute('aria-current');
      marker.classList.toggle('step-done', position < step);
    }
    previous.hidden = step === 1;
    next.textContent = step === 4 ? 'Confirm reservation' : 'Continue →';
    showError('');
    renderPrice();
    if (step === 4) reviewSummary();
    if (focus) form.querySelector(`[data-step="${step}"] h2`).focus();
  }

  function allowedStep(number) {
    if (number > 1 && bookingError(hotel, room, currentStay())) return 1;
    if (number > 2 && guestError()) return 2;
    if (number > 3 && paymentError()) return 3;
    return number;
  }

  function navigate(number) {
    const destination = allowedStep(number);
    changeUrl(destination, true);
    showStep(destination, true);
  }

  function restoreStep(focus) {
    if (completed || showCompleted()) return;
    const requested = /^#step-[1-4]$/.test(location.hash) ? Number(location.hash.at(-1)) : 1;
    const permitted = allowedStep(requested);
    changeUrl(permitted, false);
    showStep(permitted, focus);
  }

  form.addEventListener('input', () => {
    showError('');
    renderPrice();
  });

  document.querySelector('#demo-guest').addEventListener('click', () => {
    const example = { firstName: 'Avery', lastName: 'Example', email: 'avery@example.com', phone: '+1 202-555-0142', country: 'United States' };
    for (const [key, value] of Object.entries(example)) fields[key].value = value;
    showError('');
  });

  previous.addEventListener('click', () => {
    saveDraft();
    navigate(step - 1);
  });

  async function submitCheckout(event) {
    event.preventDefault();
    if (submitting || completed) return;
    const stay = currentStay();
    const stayIssue = bookingError(hotel, room, stay);
    const guestIssue = step >= 2 ? guestError() : '';
    const paymentIssue = step >= 3 ? paymentError() : '';
    const issue = stayIssue || guestIssue || paymentIssue;
    if (issue) {
      let invalidStep = 3;
      if (stayIssue) invalidStep = 1;
      else if (guestIssue) invalidStep = 2;
      if (invalidStep !== step) navigate(invalidStep);
      showError(issue);
      return;
    }
    saveStay(stay);
    back.href = hotelLink(hotel, stay);
    saveDraft();
    if (step < 4) {
      changeUrl(step, false);
      navigate(step + 1);
      return;
    }
    submitting = true;
    next.disabled = true;
    next.textContent = 'Saving reservation…';
    let reservation;
    try {
      const guest = currentGuest();
      const price = quote();
      reservation = await confirmReservation(draftId, {
        hotelId: hotel.id, roomId: room.id, ...stay,
        guest: { firstName: guest.firstName, lastName: guest.lastName, email: guest.email, country: guest.country },
        extras: selectedExtras(), promoCode: price.code, paymentMethod: fields.payment.value,
        expectedTotalMinor: price.totalMinor,
      });
    } catch (error) {
      if (error.code === 'PRICE_CHANGED') await refreshQuote();
      else showError(error.message);
      submitting = false;
      next.disabled = false;
      next.textContent = 'Confirm reservation';
      return;
    }
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // Confirmation is already stored in MongoDB.
    }
    completed = true;
    location.assign(confirmationLink(reservation));
  }

  async function refreshQuote() {
    try {
      const currentHotel = await loadHotel(hotel.id);
      const currentRoom = currentHotel?.rooms.find(item => item.id === room.id);
      if (!currentRoom) {
        showError('This room is no longer available. Return to Hotel Details to choose another room.');
        return;
      }
      hotel = currentHotel;
      room = currentRoom;
      renderPrice();
      const issue = bookingError(hotel, room, currentStay());
      if (!issue) reviewSummary();
      showError(issue || 'The price has changed. Review the updated total, then confirm again.');
    } catch {
      showError('The price changed and the updated quote could not load. Please retry.');
    }
  }

  form.addEventListener('submit', submitCheckout);

  window.addEventListener('popstate', () => restoreStep(true));
  window.addEventListener('pageshow', event => {
    if (event.persisted) showCompleted();
  });

  const entryError = bookingError(hotel, room, sourceStay);
  // A manipulated guest count must be explicitly corrected by the visitor.
  if (!Number.isInteger(sourceStay.adults) || sourceStay.adults < 1 || sourceStay.adults > 6) {
    fields.adults.selectedIndex = -1;
  }
  if (!Number.isInteger(sourceStay.children) || sourceStay.children < 0 || sourceStay.children > 5) {
    fields.children.selectedIndex = -1;
  }
  restoreStep(false);
  if (entryError) showError(entryError);
  checkout.hidden = false;
}

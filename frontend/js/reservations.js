import { loadHotel, loadHotels, showHotelStatus } from './hotel-api.js';
import { image, node } from './catalog-ui.js';
import { fillStayForm, formStay, listenForDateChanges } from './stay-form.js';
import { guestLabel, priceLabel } from './booking-pricing.js';
import { accessPrefix, canChangeReservation, claimReservation, hasLegacyReservations, listReservations,
  quoteModification, reservationGroup, updateReservation } from './reservation-storage.js';
import { feedback, message } from './account-ui.js';
import { currentUser } from './demo-auth.js';

initReservations();

function initReservations() {
  const params = new URLSearchParams(location.search);
  const search = document.querySelector('#reservation-search');
  const filter = document.querySelector('#reservation-status');
  const sort = document.querySelector('#reservation-sort');
  const cards = document.querySelector('[data-reservations]');
  const empty = document.querySelector('[data-empty]');
  const dialogs = {};
  for (const type of ['claim', 'modify', 'cancel']) {
    const dialog = document.querySelector('#' + type + '-dialog');
    function closeDialog() { dialog.close(); }
    dialog.querySelector('[data-close]').addEventListener('click', closeDialog);
    dialogs[type] = dialog;
  }
  const claimForm = document.querySelector('#claim-form');
  const modifyForm = document.querySelector('#modify-form');
  listenForDateChanges(modifyForm);
  const cancelForm = document.querySelector('#cancel-form');
  const removePromo = modifyForm.querySelector('[data-remove-promo]');
  const quote = modifyForm.querySelector('[data-after]');
  let active;
  let records = [];
  let listRequest = 0;
  let listReady = false;
  const claimButton = document.querySelector('#link-guest');
  const signIn = document.querySelector('#reservation-sign-in');
  const reference = params.get('link');
  if (reference) {
    const next = 'reservations.html?' + new URLSearchParams({ link: reference });
    signIn.href = 'login.html?' + new URLSearchParams({ next });
  }
  document.querySelector('[data-legacy-reservations]').hidden = !hasLegacyReservations();
  const hotelById = new Map();

  function action(label, handler) {
    const button = node('button', label, 'action secondary');
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }

  function render() {
    const text = search.value.trim().toLowerCase();
    const list = [];
    for (const record of records) {
      const hotel = hotelById.get(record.hotelId);
      if (filter.value !== 'all' && filter.value !== reservationGroup(record)) continue;
      const matchesReference = record.reference.toLowerCase().includes(text);
      const matchesHotel = (hotel?.name ?? record.hotelId).toLowerCase().includes(text);
      if (matchesReference || matchesHotel) list.push(record);
    }

    function compareCheckIn(first, second) {
      const direction = sort.value === 'old' ? 1 : -1;
      const byDate = first.checkIn.localeCompare(second.checkIn);
      if (byDate) return direction * byDate;
      return first.reference.localeCompare(second.reference);
    }
    list.sort(compareCheckIn);
    document.querySelector('[data-reservation-count]').textContent = `${list.length} ${list.length === 1 ? 'reservation' : 'reservations'}`;
    document.querySelector('[data-empty-title]').textContent = text || filter.value !== 'all' ? 'No matching reservations' : 'No reservations yet';
    empty.hidden = list.length > 0 || !listReady;
    cards.replaceChildren();
    for (const record of list) cards.appendChild(reservationCard(record));
  }

  function reservationCard(record) {
    const hotel = hotelById.get(record.hotelId);
    const room = hotel?.rooms.find(item => item.id === record.roomId);
    const confirmation = 'confirmation.html?' + new URLSearchParams({ id: record.id });
    const card = node('article', undefined, 'reservation-card');
    const body = node('div', undefined, 'reservation-body');
    const group = reservationGroup(record);
    const meta = node('div', undefined, 'reservation-meta');
    meta.append(node('span', group === 'upcoming' && !canChangeReservation(record) ? 'In progress' : group[0].toUpperCase() + group.slice(1), 'reservation-badge'),
      node('span', `${record.checkIn} → ${record.checkOut} · ${record.nights} ${record.nights === 1 ? 'night' : 'nights'}`),
      node('span', guestLabel(record)), node('strong', priceLabel(record.price.totalMinor, record.currency)));
    const controls = node('div', undefined, 'reservation-actions');
    for (const [label, destination] of [['View Details', confirmation], ['Print Booking Summary', confirmation + '#print-summary']]) {
      const link = node('a', label, 'action secondary');
      link.href = destination;
      controls.append(link);
    }
    if (canChangeReservation(record)) {
      if (room) controls.append(action('Modify Reservation', () => openModify(record)));
      controls.append(action('Cancel Reservation', () => openCancel(record)));
    }
    body.append(node('p', record.reference, 'reference-label'), node('h2', hotel?.name ?? record.hotelId), node('p', room?.name ?? record.roomId), meta, controls);
    if (hotel) card.append(image(hotel.images[0]));
    else card.append(node('div', 'Property photo unavailable', 'reservation-photo-placeholder'));
    card.append(body);
    return card;
  }

  function openClaim() {
    claimForm.reset();
    claimForm.elements.reference.value = (params.get('link') ?? '').slice(0, 45);
    feedback(claimForm);
    dialogs.claim.showModal();
  }

  function readModification() {
    return formStay(modifyForm, active.destination);
  }

  function updateQuote() {
    feedback(modifyForm);
    try {
      const result = quoteModification(active, hotelById.get(active.hotelId), modifyForm.elements.room.value, readModification());
      quote.textContent = 'Updated total: ' + priceLabel(result.totalMinor, active.currency) +
        (result.promoError ? ' · ' + result.promoError + ' This total excludes the promotion.' : '');
      removePromo.hidden = !result.promoError;
      if (!result.promoError) modifyForm.elements.removePromo.checked = false;
    } catch (error) {
      quote.textContent = 'Updated total unavailable. ' + error.message;
      removePromo.hidden = true;
    }
  }

  function openModify(record) {
    active = record;
    modifyForm.reset();
    const rooms = hotelById.get(record.hotelId).rooms;
    modifyForm.elements.room.replaceChildren(...rooms.map(room => new Option(`${room.name} · Up to ${room.maxGuests} guests`, room.id)));
    modifyForm.elements.room.value = record.roomId;
    fillStayForm(modifyForm, record);
    modifyForm.querySelector('[data-before]').textContent = 'Previous total: ' + priceLabel(record.price.totalMinor, record.currency);
    updateQuote();
    dialogs.modify.showModal();
  }

  function openCancel(record) {
    active = record;
    cancelForm.reset();
    feedback(cancelForm);
    dialogs.cancel.querySelector('[data-cancel-reference]').textContent = record.reference;
    dialogs.cancel.showModal();
  }

  function handle(type, form, operation, confirmation) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = form.querySelector('button[type=submit]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        await operation();
        dialogs[type].close();
        await refreshReservations();
        search.focus();
        message(confirmation);
      } catch (error) {
        if (error.code === 'PRICE_CHANGED') {
          try {
            const hotel = await loadHotel(active.hotelId);
            if (hotel) hotelById.set(hotel._id, hotel);
            updateQuote();
          } catch {
            quote.textContent = 'The new price could not load. Please retry.';
          }
        } else if (error.status === 409 || error.status === 404) {
          await refreshReservations();
        }
        feedback(form, error.message);
      } finally {
        submit.disabled = false;
      }
    });
  }

  function modify() {
    const stay = readModification();
    const roomId = modifyForm.elements.room.value;
    const price = quoteModification(active, hotelById.get(active.hotelId), roomId, stay);
    const removePromo = modifyForm.elements.removePromo.checked;
    if (price.promoError && !removePromo) throw new Error(price.promoError);
    return updateReservation(active.id, {
      roomId, checkIn: stay.checkIn, checkOut: stay.checkOut, adults: stay.adults, children: stay.children,
      removePromo, expectedTotalMinor: price.totalMinor, expectedVersion: active.modifiedAt ?? active.createdAt,
    });
  }

  async function linkBooking() {
    await claimReservation(claimForm.elements.reference.value);
    if (params.has('link')) {
      params.delete('link');
      const query = params.toString();
      history.replaceState(null, '', 'reservations.html' + (query ? '?' + query : ''));
    }
  }

  handle('claim', claimForm, linkBooking, 'Guest booking linked to this demo account.');
  handle('modify', modifyForm, modify, 'Demo reservation updated.');
  handle('cancel', cancelForm, () => updateReservation(active.id, {
    status: 'cancelled', cancellationReason: cancelForm.elements.reason.value.trim(),
    expectedVersion: active.modifiedAt ?? active.createdAt,
  }), 'Demo reservation cancelled.');
  modifyForm.addEventListener('input', updateQuote);
  search.addEventListener('input', render);
  filter.addEventListener('change', render);
  sort.addEventListener('change', render);
  window.addEventListener('storage', event => {
    if (!event.key || event.key.startsWith(accessPrefix) || event.key === 'luxury-stays.demo-session.v1') refreshReservations();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) refreshReservations(); });
  claimButton.addEventListener('click', openClaim);
  refreshReservations();
  if (params.has('registered')) message('Your demo account is ready.');
  if (params.has('link') && currentUser()) openClaim();

  async function loadPropertyNames() {
    for (const hotel of await loadHotels()) hotelById.set(hotel._id, hotel);
  }

  async function refreshReservations() {
    const request = ++listRequest;
    claimButton.hidden = !currentUser();
    signIn.hidden = Boolean(currentUser());
    records = [];
    listReady = false;
    render();
    document.querySelector('[data-reservation-count]').textContent = '';
    showHotelStatus('Loading your reservations…');
    try {
      const result = await listReservations();
      if (request !== listRequest) return;
      records = result;
      listReady = true;
      showHotelStatus();
      if (records.length && !hotelById.size) {
        try {
          await loadPropertyNames();
        } catch {
          if (request === listRequest) showHotelStatus('Property names could not load. Your reservations are still available.', true);
        }
      }
    } catch {
      if (request === listRequest) showHotelStatus('Your reservations could not load. Please retry.', true);
    }
    if (request === listRequest) render();
  }
}

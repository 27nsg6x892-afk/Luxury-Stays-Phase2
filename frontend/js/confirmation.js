import { loadHotel, showHotelStatus } from './hotel-api.js';
import { accessPrefix, getReservation, validReservationId } from './reservation-storage.js';
import { node } from './catalog-ui.js';
import { route } from './catalog-search.js';
import { guestLabel, priceLabel } from './booking-pricing.js';

const params = new URLSearchParams(location.search);
const reservationId = params.getAll('id').length === 1 ? params.get('id') : null;
const confirmation = document.querySelector('[data-confirmation]');
const missing = document.querySelector('[data-confirmation-missing]');
const printButton = document.querySelector('#print-reservation');

let confirmationRequest = 0;
let printOnOpen = location.hash === '#print-summary';

async function showConfirmation() {
  const request = ++confirmationRequest;
  confirmation.hidden = true;
  missing.hidden = true;
  showHotelStatus('Loading your reservation…');
  let reservation;
  try {
    reservation = await getReservation(reservationId);
  } catch {
    if (request === confirmationRequest) showHotelStatus('The reservation could not load. Please retry.', true);
    return;
  }
  if (request !== confirmationRequest) return;
  if (!reservation) {
    missing.hidden = false;
    if (validReservationId(reservationId)) {
      missing.querySelector('p').textContent = 'This link uses the previous browser-only booking format. Previous bookings were not transferred to MongoDB.';
    }
    showHotelStatus();
    return;
  }

  let hotel;
  showHotelStatus('Loading property information…');
  try {
    hotel = await loadHotel(reservation.hotelId);
    if (request !== confirmationRequest) return;
    showHotelStatus(hotel ? '' : 'This property is no longer in the hotel catalog.');
  } catch {
    if (request !== confirmationRequest) return;
    showHotelStatus('Property information is unavailable. Your saved reservation is shown below.', true);
  }
  const room = hotel?.rooms.find(item => item.id === reservation.roomId);
  document.querySelector('[data-contact-booking]').href = 'contact.html?' + new URLSearchParams({ booking: reservation.id });
  const list = document.querySelector('[data-my-reservations]');
  list.href = 'reservations.html';
  if (reservation.accountId === null) list.href += '?' + new URLSearchParams({ link: reservation.reference });
  const cancelled = reservation.status === 'cancelled';
  confirmation.querySelector('h1').textContent = cancelled ? 'Reservation cancelled' : 'Your stay is confirmed';
  confirmation.querySelector('.status-pill').textContent = cancelled ? 'Cancelled · demo' : 'Confirmed · demo';
  document.querySelector('[data-booking-reference]').textContent = reservation.reference;
  document.querySelector('[data-confirmation-hotel]').textContent = hotel?.name ?? reservation.hotelId;
  document.querySelector('[data-confirmation-room]').textContent = room ? `${room.name} · ${hotel.destination}, ${hotel.country}` : reservation.roomId;
  const photo = document.querySelector('[data-confirmation-image]');
  photo.hidden = !hotel;
  if (hotel) {
    photo.src = `../${hotel.images[0].path}`;
    photo.alt = hotel.images[0].alt;
  } else {
    photo.removeAttribute('src');
  }

  const facts = document.querySelector('[data-confirmation-facts]');
  facts.replaceChildren();
  for (const [label, value] of [
    ['Check-in', hotel ? `${reservation.checkIn} · ${hotel.policies.checkIn}` : reservation.checkIn],
    ['Check-out', hotel ? `${reservation.checkOut} · ${hotel.policies.checkOut}` : reservation.checkOut],
    ['Guests', guestLabel(reservation)], ['Nights', String(reservation.nights)],
    ['Total', priceLabel(reservation.price.totalMinor, reservation.currency)], ['Payment', 'Simulated · no charge'],
  ]) {
    const line = node('div');
    line.append(node('dt', label), node('dd', value));
    facts.appendChild(line);
  }
  document.querySelector('[data-continue-explore]').href = route('explore.html', reservation);
  confirmation.hidden = false;
  missing.hidden = true;
  if (printOnOpen) {
    printOnOpen = false;
    printButton.focus();
    if (hotel) await photo.decode().catch(() => {});
    printConfirmation();
  }
}

function printConfirmation() {
  if (!confirmation.hidden) window.print();
}

showConfirmation();
printButton.addEventListener('click', printConfirmation);
// Recheck both the displayed record and ownership after cross-tab changes.
window.addEventListener('pageshow', event => { if (event.persisted) showConfirmation(); });
window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith(accessPrefix) || event.key === 'luxury-stays.demo-session.v1') showConfirmation();
});

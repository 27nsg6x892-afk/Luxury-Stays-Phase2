import { loadHotel, loadHotels, showHotelStatus } from './hotel-api.js';
import { amenitiesList, image, node, money } from './catalog-ui.js';
import { dateError, isAvailable, route } from './catalog-search.js';
import { bookingError } from './booking-pricing.js';
import { fillStayForm, formStay, listenForDateChanges } from './stay-form.js';

function setupGallery(hotel) {
  const gallery = document.querySelector('[data-gallery]');
  const viewer = document.querySelector('.gallery-viewer');
  const largeImage = viewer.querySelector('img');
  let active = 0;

  function show(index) {
    active = (index + hotel.images.length) % hotel.images.length;
    const photo = hotel.images[active];
    largeImage.src = `../${photo.path}`;
    largeImage.alt = photo.alt;
    viewer.querySelector('figcaption').textContent = `${active + 1} / ${hotel.images.length} · ${photo.alt}`;
  }
  for (const [index, photo] of hotel.images.entries()) {
    const button = node('button', undefined, 'gallery-tile');
    button.type = 'button';
    button.setAttribute('aria-label', `Open photo ${index + 1}: ${photo.alt}`);
    button.append(image(photo, true));
    if (index === 0) button.append(node('span', `View all ${hotel.images.length} photos`));
    button.addEventListener('click', () => {
      show(index);
      viewer.showModal();
    });
    gallery.append(button);
  }
  viewer.querySelector('[data-gallery-close]').addEventListener('click', () => viewer.close());
  viewer.querySelector('[data-gallery-prev]').addEventListener('click', () => show(active - 1));
  viewer.querySelector('[data-gallery-next]').addEventListener('click', () => show(active + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(active + (event.key === 'ArrowLeft' ? -1 : 1));
  });
}

export async function initHotel(initialStay, updateStay) {
  const params = new URLSearchParams(location.search);
  const from = params.get('from') === 'favorites' ? 'favorites' : 'explore';
  const back = document.querySelector('[data-property-back]');
  back.textContent = from === 'favorites' ? 'Favorites' : 'Explore Hotels';
  back.href = route(`${from}.html`, initialStay);
  let hotel;
  showHotelStatus('Loading property details…');
  try {
    if (params.getAll('id').length === 1) hotel = await loadHotel(params.get('id'));
  } catch {
    showHotelStatus('We could not load this property.', true);
    return;
  }
  showHotelStatus();
  if (!hotel) {
    document.querySelector('[data-missing-property]').hidden = false;
    return;
  }

  document.title = `${hotel.name} | Luxury Stays`;
  for (const [key, value] of Object.entries({
    'property-name': hotel.name, 'crumb': hotel.name, 'property-type': hotel.type,
    'property-location': `${hotel.destination}, ${hotel.country}`,
    'property-rating': `★ ${hotel.rating.toFixed(1)} · ${hotel.reviewCount} sample reviews`,
    'property-description': hotel.description,
    'property-price': `From ${money(hotel.pricePerNight, hotel.currency)} / night`,
  })) document.querySelector(`[data-${key}]`).textContent = value;
  document.querySelector('[data-save-property]').dataset.saveId = hotel.id;
  amenitiesList(document.querySelector('[data-property-amenities]'), hotel.amenities);
  setupGallery(hotel);

  for (const review of hotel.reviews) {
    const item = node('article', undefined, 'sample-review');
    item.append(node('strong', `${review.guest} · ${review.rating.toFixed(1)} / 5`), node('blockquote', review.text));
    document.querySelector('[data-review-list]').append(item);
  }
  for (const [label, value] of Object.entries({
    'Check-in': hotel.policies.checkIn, 'Check-out': hotel.policies.checkOut,
    Cancellation: hotel.policies.cancellation, Pets: hotel.policies.pets, Smoking: hotel.policies.smoking,
  })) document.querySelector('[data-policy-list]').append(node('dt', label), node('dd', value));

  let stay = initialStay;
  const rooms = document.querySelector('[data-room-list]');
  const related = document.querySelector('[data-related]');
  const form = document.querySelector('#property-stay');
  const formError = form.querySelector('[data-stay-error]');
  const status = document.querySelector('[data-stay-availability]');
  let matches = [];

  function renderRooms(candidate, datesChanged = false) {
    if (datesChanged) status.textContent = 'Check availability to apply your changes.';
    else if (!stay.checkIn) status.textContent = 'Choose dates to see bookable rooms.';
    else if (isAvailable(hotel, stay)) status.textContent = 'Simulated availability checked.';
    else status.textContent = 'No rooms match this stay.';

    rooms.replaceChildren();
    for (const room of hotel.rooms) {
      rooms.appendChild(roomCard(room, candidate, datesChanged));
    }
  }

  function roomCard(room, candidate, datesChanged) {
    const card = node('article', undefined, 'room-card');
    const body = node('div', undefined, 'room-body');
    const facilities = node('ul', undefined, 'amenity-list');
    amenitiesList(facilities, room.amenities);
    const availability = datesChanged ? 'Apply your stay changes first.' : bookingError(hotel, room, candidate);
    const choose = availability ? node('button', 'Select Room', 'action primary') : node('a', 'Select Room', 'action primary');
    if (availability) {
      choose.type = 'button';
      choose.disabled = true;
    } else {
      choose.href = route('booking.html', stay, hotel.id) + `&room=${encodeURIComponent(room.id)}&from=${from}`;
    }
    choose.setAttribute('aria-label', `Select Room: ${room.name}`);
    const footer = node('div', undefined, 'room-footer');
    footer.append(node('strong', `${money(room.pricePerNight, hotel.currency)} / night`), choose);
    body.append(node('p', room.type, 'room-type'), node('h3', room.name), node('p', room.description, 'muted'),
      node('p', `${room.sizeM2} m² · ${room.beds} · Up to ${room.maxGuests} guests`, 'room-specs'),
      facilities, node('p', availability || 'Available for these dates', availability ? 'muted' : 'available-note'), footer);
    card.append(image(room.image), body);
    return card;
  }

  function renderRelated() {
    related.replaceChildren(...matches.map(item => {
      const card = node('a', undefined, 'related-card');
      card.href = route('hotel.html', stay, item.id) + `&from=${from}`;
      const body = node('div');
      body.append(node('p', item.type, 'room-type'), node('h3', item.name), node('p', `From ${money(item.pricePerNight, item.currency)} / night →`));
      card.append(image(item.images[0]), body);
      return card;
    }));
  }

  listenForDateChanges(form);
  fillStayForm(form, stay);
  form.addEventListener('input', () => {
    const candidate = formStay(form, stay.destination);
    renderRooms(candidate, Object.keys(candidate).some(key => candidate[key] !== stay[key]));
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = formStay(form, stay.destination);
    const error = dateError(next) || (!next.checkIn ? 'Choose both check-in and check-out dates.' : '');
    formError.textContent = error;
    formError.hidden = !error;
    if (error) return;
    stay = next;
    updateStay(stay);
    const query = route('hotel.html', stay, hotel.id);
    history.replaceState(null, '', query + `&from=${from}`);
    back.href = route(`${from}.html`, stay);
    renderRooms(stay);
    renderRelated();
  });

  renderRooms(stay);
  renderRelated();
  document.querySelector('[data-property]').hidden = false;
  loadRelatedHotels();
  return hotel;

  async function loadRelatedHotels() {
    try {
      const hotels = await loadHotels({ destination: hotel.destination });
      matches = hotels.filter(item => item.id !== hotel.id);
      renderRelated();
    } catch {
      showHotelStatus('Related properties could not load.', true);
    }
  }
}

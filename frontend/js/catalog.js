import { fillStayForm, formStay, listenForDateChanges } from './stay-form.js';
import { initAccountNav } from './account-ui.js';
import { node, icon, image, money, amenitiesList } from './catalog-ui.js';
import { initHotel } from './hotel.js';
import { loadHotels, showHotelStatus } from './hotel-api.js';
import { getFavorites, onFavoritesChange, saveStay, toggleFavorite } from './catalog-storage.js';
import { dateError, defaultStay, readStay, route, searchHotels, today } from './catalog-search.js';

const page = document.body.dataset.page;
const root = document.documentElement;
const themeSwitch = document.querySelector('.theme-switch');
const announcement = document.querySelector('[data-announcement]');
const grid = document.querySelector('[data-hotel-grid]');
let stay = readStay();
const hotelById = new Map();
let catalogIds;

function updateTheme() {
  themeSwitch.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
}

themeSwitch.hidden = false;
updateTheme();
function changeCatalogTheme() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  saveTheme(root.dataset.theme);
  updateTheme();
}

function syncCatalogTheme(event) {
  if (event.type === 'storage' && event.key !== themeStorageKey && event.key !== null) return;
  if (event.type === 'pageshow' && !event.persisted) return;
  root.dataset.theme = readSavedTheme(root.dataset.theme);
  updateTheme();
}

themeSwitch.addEventListener('click', changeCatalogTheme);
window.addEventListener('storage', syncCatalogTheme);
window.addEventListener('pageshow', syncCatalogTheme);

function updateLinks() {
  for (const link of document.querySelectorAll('[data-catalog-link]')) {
    link.href = route(link.dataset.catalogLink, stay);
  }
}

export function favoriteCount() {
  const favorites = getFavorites();
  if (!favorites.size) return '0';
  if (!catalogIds) return '—';
  let count = 0;
  for (const id of favorites) {
    if (catalogIds.has(id)) count++;
  }
  return String(count);
}

function updateFavoriteButtons() {
  const favorites = getFavorites();
  const count = favoriteCount();
  for (const counter of document.querySelectorAll('[data-favorite-count]')) counter.textContent = count;
  for (const button of document.querySelectorAll('[data-save-id]')) {
    const hotel = hotelById.get(button.dataset.saveId);
    if (!hotel) continue;
    const saved = favorites.has(hotel.id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${hotel.name}${saved ? ' from favorites' : ' to favorites'}`);
    const label = button.querySelector('span');
    if (label) label.textContent = saved ? 'Saved to favorites' : 'Save property';
  }
}

function hotelCard(hotel, index) {
  const article = node('article', undefined, 'hotel-card');
  article.dataset.hotelId = hotel.id;
  const photo = node('div', undefined, 'card-photo');
  const save = node('button', undefined, 'favorite-button');
  save.type = 'button';
  save.dataset.saveId = hotel.id;
  save.append(icon('heart'));
  photo.append(image(hotel.images[0], index < 6), node('span', hotel.type, 'property-type'), save);

  const content = node('div', undefined, 'card-body');
  const location = node('p', undefined, 'card-location');
  location.append(icon('pin'), `${hotel.destination}, ${hotel.country}`);
  const rating = node('p', undefined, 'card-rating');
  const star = node('span', '★', 'star');
  star.setAttribute('aria-hidden', 'true');
  rating.append(star, node('strong', `${hotel.rating.toFixed(1)} / 5`), ` · ${hotel.reviewCount} reviews`);
  const amenities = node('ul', undefined, 'amenity-list');
  amenities.setAttribute('aria-label', 'Selected facilities');
  amenitiesList(amenities, hotel.amenities.slice(0, 3));

  const footer = node('div', undefined, 'card-footer');
  const price = node('p', undefined, 'card-price');
  price.append(node('strong', money(hotel.pricePerNight, hotel.currency)), ' / night');
  const details = node('a', 'View Details', 'action secondary');
  details.href = route('hotel.html', stay, hotel.id) + (page === 'favorites' ? '&from=favorites' : '');
  details.setAttribute('aria-label', `View Details for ${hotel.name}`);
  details.append(icon('arrow'));
  footer.append(price, details);
  content.append(location, node('h3', hotel.name), rating, node('p', hotel.shortDescription, 'card-description'), amenities, footer);
  article.append(photo, content);
  return article;
}

function renderCards(list) {
  grid.replaceChildren();
  for (let index = 0; index < list.length; index++) {
    grid.appendChild(hotelCard(list[index], index));
  }
  updateFavoriteButtons();
}

function handleFavoriteClick(event) {
  const button = event.target.closest('[data-save-id]');
  if (!button) return;
  const hotel = hotelById.get(button.dataset.saveId);
  if (!hotel) return;
  const position = [...document.querySelectorAll('[data-save-id]')].indexOf(button);
  const { saved, persisted } = toggleFavorite(hotel.id);
  announcement.textContent = `${hotel.name} ${saved ? 'saved to' : 'removed from'} favorites.${persisted ? '' : ' Browser storage is unavailable. This change lasts for this page visit.'}`;
  if (!button.isConnected) {
    const nextButtons = document.querySelectorAll('[data-save-id]');
    const next = nextButtons[Math.min(position, nextButtons.length - 1)];
    (next ?? document.querySelector('[data-empty-favorites] h3'))?.focus();
  }
}

document.addEventListener('click', handleFavoriteClick);

function initExplore(hotels) {
  const destinations = [...new Set(hotels.map(hotel => hotel.destination))].sort();
  const countries = [...new Set(hotels.map(hotel => hotel.country))];
  let searchHotelsList = hotels;
  let searchRequest = 0;
  let searchReady = true;
  const form = document.querySelector('#stay-search');
  const filters = document.querySelector('#filters');
  const panel = document.querySelector('#advanced-filters');
  const filterToggle = document.querySelector('.filter-toggle');
  filterToggle.addEventListener('click', () => {
    const open = panel.dataset.mobileOpen !== 'true';
    panel.dataset.mobileOpen = String(open);
    filterToggle.setAttribute('aria-expanded', String(open));
  });
  const sort = document.querySelector('#sort-order');
  const fields = form.elements;
  const searchError = document.querySelector('#search-error');
  const filterError = document.querySelector('#filter-error');
  const chips = document.querySelector('[data-destinations]');
  const noResults = document.querySelector('#no-results');

  for (const destination of destinations) {
    const option = node('option');
    option.value = destination;
    document.querySelector('#destinations').append(option);
    const button = node('button', destination);
    button.type = 'button';
    button.addEventListener('click', () => {
      fields.destination.value = destination;
      form.requestSubmit();
    });
    chips.append(button);
  }

  function addOptions(container, field, values) {
    for (const value of [...new Set(values)].sort()) {
      const label = node('label', undefined, 'check-field');
      const checkbox = node('input');
      checkbox.type = 'checkbox';
      checkbox.name = field;
      checkbox.value = value;
      label.append(checkbox, value);
      document.querySelector(container).append(label);
    }
  }

  addOptions('[data-types]', 'types', hotels.map(hotel => hotel.type));
  addOptions('[data-amenities]', 'amenities', hotels.flatMap(hotel => hotel.amenities));

  function syncForm() {
    fields.destination.value = stay.destination;
    fillStayForm(form, stay);
  }

  function renderResults() {
    if (!searchReady) return;
    const options = new FormData(filters);
    const minPrice = Number(options.get('minPrice') || 0);
    const maxPrice = Number(options.get('maxPrice') || Infinity);
    const invalidRange = !filters.checkValidity() || minPrice > maxPrice;
    filterError.hidden = !invalidRange;
    filterError.textContent = invalidRange ? 'Enter a valid price range with the minimum at or below the maximum.' : '';
    const list = invalidRange ? [] : searchHotels(searchHotelsList, stay, {
      name: options.get('name'),
      minPrice,
      maxPrice,
      rating: Number(options.get('rating')),
      types: options.getAll('types'),
      amenities: options.getAll('amenities'),
      available: options.has('available'),
      sort: sort.value,
    });
    noResults.hidden = list.length > 0 || invalidRange;
    document.querySelector('#results-count').textContent = invalidRange ? 'Check the nightly price filter.' : `${list.length} ${list.length === 1 ? 'property' : 'properties'}${stay.destination ? ` matching “${stay.destination}”` : ' across the collection'}`;
    for (const chip of chips.children) chip.setAttribute('aria-pressed', String(chip.textContent === stay.destination));
    renderCards(list);
  }

  async function applyStay() {
    saveStay(stay);
    history.replaceState(null, '', route('explore.html', stay));
    updateLinks();
    const request = ++searchRequest;
    const place = stay.destination.toLowerCase();
    const destination = destinations.find(value => value.toLowerCase() === place);
    const country = countries.find(value => value.toLowerCase() === place);
    if (!destination && !country) {
      searchHotelsList = hotels;
      searchReady = true;
      showHotelStatus();
      renderResults();
      return;
    }
    searchReady = false;
    noResults.hidden = true;
    grid.replaceChildren();
    document.querySelector('#results-count').textContent = 'Searching properties…';
    showHotelStatus('Searching the live hotel catalog…');
    try {
      const matches = await loadHotels(destination ? { destination } : { country });
      if (request !== searchRequest) return;
      for (const hotel of matches) hotelById.set(hotel.id, hotel);
      // Keep partial destination matches while refreshing the exact group from the server.
      const field = destination ? 'destination' : 'country';
      searchHotelsList = matches.concat(hotels.filter(hotel => hotel[field].toLowerCase() !== place &&
        !matches.some(match => match.id === hotel.id)));
      searchReady = true;
      showHotelStatus();
      renderResults();
    } catch {
      if (request !== searchRequest) return;
      document.querySelector('#results-count').textContent = 'Search unavailable';
      showHotelStatus('We could not search the hotel catalog.', true);
    }
  }

  function showDateError(message) {
    searchError.textContent = message;
    searchError.hidden = !message;
    for (const field of [fields.checkIn, fields.checkOut]) field.setAttribute('aria-invalid', String(Boolean(message)));
  }

  function submitSearch(event) {
    event.preventDefault();
    const nextStay = formStay(form, fields.destination.value.trim());
    const error = fields.checkIn.validity.badInput || fields.checkOut.validity.badInput ? 'Enter valid calendar dates.' : dateError(nextStay);
    showDateError(error);
    if (error) {
      (nextStay.checkIn && nextStay.checkIn >= today() ? fields.checkOut : fields.checkIn).focus();
      return;
    }
    stay = nextStay;
    syncForm();
    applyStay();
  }

  form.addEventListener('submit', submitSearch);
  listenForDateChanges(form);
  filters.addEventListener('input', renderResults);
  filters.addEventListener('reset', () => setTimeout(renderResults, 0));
  sort.addEventListener('change', renderResults);
  document.querySelector('#clear-search').addEventListener('click', () => {
    stay = { ...defaultStay };
    sort.value = 'recommended';
    filters.reset();
    showDateError('');
    syncForm();
    applyStay();
    fields.destination.focus();
  });
  syncForm();
  if (stay.destination) applyStay();
  else renderResults();
  onFavoritesChange(updateFavoriteButtons);
}

function initFavorites() {
  const empty = document.querySelector('[data-empty-favorites]');
  function renderSaved() {
    const focusedId = document.activeElement?.dataset.saveId;
    const list = [];
    for (const id of getFavorites()) {
      const hotel = hotelById.get(id);
      if (hotel) list.push(hotel);
    }
    list.reverse();
    document.querySelector('[data-saved-summary]').textContent = `${list.length} saved ${list.length === 1 ? 'stay' : 'stays'}`;
    empty.hidden = list.length > 0;
    document.querySelector('[data-unavailable-favorites]').hidden = list.length === getFavorites().size;
    renderCards(list);
    if (focusedId) {
      const same = [...grid.querySelectorAll('[data-save-id]')].find(button => button.dataset.saveId === focusedId);
      same?.focus();
    }
  }
  renderSaved();
  onFavoritesChange(renderSaved);
  return renderSaved;
}


function rememberCatalog(hotels) {
  // A filtered search or individual hotel response cannot validate the full shortlist.
  catalogIds = new Set(hotels.map(hotel => hotel.id));
  if (page === 'favorites') hotelById.clear();
  for (const hotel of hotels) hotelById.set(hotel.id, hotel);
}

function refreshFavoriteCatalog(render) {
  let refreshing = false;
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      rememberCatalog(await loadHotels());
      render();
    } catch {
      // Keep the last verified catalog until the next successful read.
    } finally {
      refreshing = false;
    }
  }
  onFavoritesChange(refresh);
  window.addEventListener('focus', refresh);
}

async function startCatalog() {
  saveStay(stay);
  updateLinks();
  updateFavoriteButtons();
  initAccountNav();
  if (page !== 'explore' && page !== 'favorites') {
    onFavoritesChange(updateFavoriteButtons);
    if (page === 'hotel') {
      const hotel = await initHotel(stay, nextStay => { stay = nextStay; saveStay(stay); updateLinks(); });
      if (hotel) hotelById.set(hotel.id, hotel);
      updateFavoriteButtons();
    }
    if (document.querySelector('[data-favorite-count]')) {
      try {
        rememberCatalog(await loadHotels());
        updateFavoriteButtons();
      } catch {
        // Leave the badge unverified if the catalog is unavailable.
      }
      refreshFavoriteCatalog(updateFavoriteButtons);
    }
    return;
  }
  showHotelStatus('Loading the hotel catalog…');
  try {
    const hotels = await loadHotels();
    rememberCatalog(hotels);
    updateFavoriteButtons();
    showHotelStatus();
    if (page === 'explore') {
      initExplore(hotels);
      refreshFavoriteCatalog(updateFavoriteButtons);
    } else {
      refreshFavoriteCatalog(initFavorites());
    }
  } catch {
    showHotelStatus('We could not load the hotel catalog. Check that the server is running.', true);
  }
}

startCatalog();

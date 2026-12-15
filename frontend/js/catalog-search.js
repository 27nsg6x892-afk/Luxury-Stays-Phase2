import { savedStay } from './catalog-storage.js';

export const defaultStay = { destination: '', checkIn: '', checkOut: '', adults: 2, children: 0 };
const sorters = {
  recommended: (a, b) => a.recommendedRank - b.recommendedRank,
  'price-asc': (a, b) => a.pricePerNight - b.pricePerNight,
  'price-desc': (a, b) => b.pricePerNight - a.pricePerNight,
  rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
};
const dayMs = 86400000;

export function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return NaN;
  return ms / dayMs;
}

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function guestCount(value, fallback, min, max) {
  const number = Number(value);
  return typeof value !== 'object' && value !== '' && Number.isInteger(number) && number >= min && number <= max ? number : fallback;
}

export function readStay() {
  const params = new URLSearchParams(location.search);
  const fields = Object.keys(defaultStay);
  const source = fields.some(key => params.has(key)) ? Object.fromEntries(params) : savedStay();
  const stay = {
    destination: typeof source.destination === 'string' ? source.destination.slice(0, 80) : '',
    checkIn: Number.isFinite(calendarDay(source.checkIn)) ? source.checkIn : '',
    checkOut: Number.isFinite(calendarDay(source.checkOut)) ? source.checkOut : '',
    adults: guestCount(source.adults, defaultStay.adults, 1, 6),
    children: guestCount(source.children, defaultStay.children, 0, 5),
  };
  if (dateError(stay)) {
    stay.checkIn = '';
    stay.checkOut = '';
  }
  return stay;
}

export function stayParams(stay) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(stay)) {
    if (value !== '' && key in defaultStay) params.set(key, value);
  }
  return params;
}

export function route(page, stay, id) {
  const params = stayParams(stay);
  if (id) params.set('id', id);
  return `${page}?${params}`;
}

export function dateError({ checkIn, checkOut }) {
  if (!checkIn && !checkOut) return '';
  if (!Number.isFinite(calendarDay(checkIn)) || !Number.isFinite(calendarDay(checkOut))) return 'Choose both check-in and check-out dates.';
  if (checkIn < today()) return 'Check-in must be today or later.';
  if (checkOut <= checkIn) return 'Check-out must be after check-in.';
  if (calendarDay(checkOut) - calendarDay(checkIn) > 30) return 'Choose a stay of 30 nights or fewer.';
  return '';
}

export function fitsGroup(hotel, stay) {
  const size = stay.adults + stay.children;
  return hotel.rooms.some(room => room.maxGuests >= size);
}

export function isAvailable(hotel, stay) {
  const availability = hotel.availability;
  if (!availability.acceptingStays || !fitsGroup(hotel, stay)) return false;
  if (!stay.checkIn || !stay.checkOut) return true;
  const starts = calendarDay(stay.checkIn);
  const ends = calendarDay(stay.checkOut);
  if (!Number.isFinite(starts) || !Number.isFinite(ends)) return false;
  // Checkout is the departure day, so only the preceding nights need inventory.
  for (let night = starts; night < ends; night++) {
    if (night % availability.blackoutCycleDays === availability.blackoutOffset) return false;
  }
  return true;
}

export function searchHotels(hotels, stay, filters) {
  const destination = stay.destination.trim().toLowerCase();
  const name = filters.name.trim().toLowerCase();
  const matches = [];
  for (const hotel of hotels) {
    const place = `${hotel.destination}, ${hotel.country}`.toLowerCase();
    if (!place.includes(destination)) continue;
    if (!hotel.name.toLowerCase().includes(name)) continue;
    if (hotel.pricePerNight < filters.minPrice || hotel.pricePerNight > filters.maxPrice) continue;
    if (hotel.rating < filters.rating) continue;
    if (filters.types.length && !filters.types.includes(hotel.type)) continue;
    if (!hasFacilities(hotel, filters.amenities)) continue;
    if (!fitsGroup(hotel, stay)) continue;
    if ((stay.checkIn || filters.available) && !isAvailable(hotel, stay)) continue;
    matches.push(hotel);
  }
  const compare = sorters[filters.sort] ?? sorters.recommended;
  matches.sort(compare);
  return matches;
}

function hasFacilities(hotel, facilities) {
  for (const facility of facilities) {
    if (!hotel.amenities.includes(facility)) return false;
  }
  return true;
}

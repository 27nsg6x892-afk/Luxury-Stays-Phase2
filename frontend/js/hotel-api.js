function validImage(image) {
  return image && typeof image.path === 'string' && typeof image.alt === 'string';
}

function validHotel(hotel) {
  return hotel && typeof hotel.id === 'string' && typeof hotel.name === 'string' &&
    typeof hotel.destination === 'string' && typeof hotel.country === 'string' &&
    typeof hotel.type === 'string' && /^[A-Z]{3}$/.test(hotel.currency) &&
    Number.isFinite(hotel.rating) && Number.isFinite(hotel.pricePerNight) &&
    Array.isArray(hotel.images) && hotel.images.length > 0 && hotel.images.every(validImage) &&
    Array.isArray(hotel.rooms) && hotel.rooms.length > 0 &&
    hotel.rooms.every(room => room && typeof room.id === 'string' &&
      Number.isFinite(room.pricePerNight) && Number.isInteger(room.maxGuests) &&
      Array.isArray(room.amenities) && validImage(room.image)) &&
    Array.isArray(hotel.amenities) && Array.isArray(hotel.reviews) &&
    hotel.reviews.every(review => review && Number.isFinite(review.rating)) &&
    hotel.policies && hotel.availability;
}

async function requestHotels(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (response.status === 400 || response.status === 404) {
    if (url.startsWith('/api/hotels/')) return undefined;
  }
  if (!response.ok) throw new Error('The hotel API did not respond successfully.');
  return await response.json();
}

export async function loadHotels(filters = {}) {
  const query = new URLSearchParams(filters);
  const hotels = await requestHotels(query.size ? '/api/hotels?' + query : '/api/hotels');
  if (!Array.isArray(hotels) || !hotels.every(validHotel)) {
    throw new Error('The hotel API sent an unexpected catalog.');
  }
  return hotels;
}

export async function loadHotel(id) {
  if (!id) return null;
  const hotel = await requestHotels('/api/hotels/' + encodeURIComponent(id));
  if (hotel === undefined) return null;
  if (!validHotel(hotel)) throw new Error('The hotel API sent an unexpected property.');
  return hotel;
}

export function showHotelStatus(message = '', retry = false) {
  const status = document.querySelector('[data-hotel-status]');
  status.hidden = !message;
  status.querySelector('span').textContent = message;
  const button = status.querySelector('button');
  button.hidden = !retry;
  button.onclick = retry ? reloadHotels : null;
}

function reloadHotels() {
  location.reload();
}

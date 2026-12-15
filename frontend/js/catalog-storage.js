import { currentUser } from './demo-auth.js';

const favoritesKey = 'luxury-stays.favorites.v1';
function favoriteScope() {
  const user = currentUser();
  return user ? favoritesKey + '.' + user.id : favoritesKey;
}
const stayKey = 'luxury-stays.stay.v1';

function read(storage, key, fallback) {
  try {
    return JSON.parse(window[storage].getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(storage, key, data) {
  try {
    window[storage].setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function storedFavorites(scope) {
  const value = read('localStorage', scope, []);
  return new Set(Array.isArray(value) ? value.filter(id => typeof id === 'string') : []);
}

const temporaryFavorites = new Map();

export function getFavorites() {
  const scope = favoriteScope();
  const temporary = temporaryFavorites.get(scope);
  if (temporary) return new Set(temporary);
  return storedFavorites(scope);
}

export function toggleFavorite(id) {
  const next = getFavorites();
  if (next.has(id)) next.delete(id);
  else next.add(id);
  const scope = favoriteScope();
  const persisted = write('localStorage', scope, [...next]);
  if (persisted) temporaryFavorites.delete(scope);
  else temporaryFavorites.set(scope, next);
  window.dispatchEvent(new Event('luxury-favorites-change'));
  return { saved: next.has(id), persisted };
}

export function onFavoritesChange(callback) {
  window.addEventListener('luxury-favorites-change', callback);
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage || (event.key !== favoriteScope() && event.key !== 'luxury-stays.demo-session.v1' && event.key !== null)) return;
    temporaryFavorites.clear();
    callback();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) callback();
  });
}

export function savedStay() {
  return read('sessionStorage', stayKey, {});
}

export function saveStay(stay) {
  write('sessionStorage', stayKey, stay);
}

export function clearFavorites() {
  const scope = favoriteScope();
  if (!write('localStorage', scope, [])) throw new Error('Favorites could not be reset.');
  temporaryFavorites.delete(scope);
  window.dispatchEvent(new Event('luxury-favorites-change'));
}

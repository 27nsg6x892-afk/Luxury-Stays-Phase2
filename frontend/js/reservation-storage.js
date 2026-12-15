import { today } from './catalog-search.js';
import { priceBooking } from './booking-pricing.js';
import { currentUser } from './demo-auth.js';

export const accessPrefix = 'luxury-stays.reservation-access.v1.';
const oldPrefix = 'luxury-stays.reservation.v1.';
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const objectId = /^[\da-f]{24}$/;

export function validReservationId(id) {
  return typeof id === 'string' && uuid.test(id);
}

export function validBookingReference(reference) {
  const id = reference.slice(3).toLowerCase();
  return reference.startsWith('LS-') && (validReservationId(id) || objectId.test(id));
}

export function newReservationId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function hasLegacyReservations() {
  try {
    return Object.keys(localStorage).some(key => key.startsWith(oldPrefix));
  } catch {
    return false;
  }
}

function readAccess(key) {
  try {
    const access = JSON.parse(localStorage.getItem(key));
    if (validReservationId(access?.attempt) && (access.id === null || objectId.test(access.id)) &&
        (access.owner === null || typeof access.owner === 'string')) return access;
  } catch {
    // An unreadable access pointer cannot authorize a request.
  }
  return null;
}

function accessKeys() {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(accessPrefix));
  } catch {
    return [];
  }
}

function findAccess(id) {
  const owner = currentUser()?.id ?? null;
  for (const key of accessKeys()) {
    const access = readAccess(key);
    if (access?.id === id && (access.owner === null || access.owner === owner)) return access;
  }
  return null;
}

async function reservationRequest(attempt, id = '', method = 'GET', body) {
  const headers = { 'X-Checkout-Attempt': attempt };
  const options = { headers, method, cache: 'no-store' };
  if (body) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch('/api/reservations' + (id ? '/' + encodeURIComponent(id) : ''), options);
  } catch {
    throw new Error('The reservation server could not be reached. Please try again.');
  }
  const result = await response.json().catch(() => null);
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) {
    const error = new Error(response.status < 500 && result?.error ?
      result.error : 'The reservation service is unavailable. Please try again.');
    error.code = result?.code;
    error.status = response.status;
    throw error;
  }
  if (!result) throw new Error('The reservation service returned an unexpected response. Please retry.');
  return result;
}

function attachAccess(record, access) {
  if (!record || !objectId.test(record.id) || !Number.isSafeInteger(record.price?.totalMinor) ||
      typeof record.reference !== 'string' || !validBookingReference(record.reference)) {
    throw new Error('The reservation service returned an unexpected reservation.');
  }
  return { ...record, accountId: access.owner };
}

function saveAccess(key, access) {
  try {
    localStorage.setItem(key, JSON.stringify(access));
  } catch {
    throw new Error('Allow browser storage to keep the private booking access key, then retry.');
  }
}

async function readAttempt(key, access) {
  const records = await reservationRequest(access.attempt);
  if (!Array.isArray(records)) throw new Error('The reservation service returned an unexpected list.');
  if (!records.length) return null;
  const record = attachAccess(records[0], access);
  const current = readAccess(key);
  if (access.id !== record.id && current?.attempt === access.attempt) {
    saveAccess(key, { ...current, id: record.id });
  }
  return record;
}

export async function completedCheckout(draft) {
  const key = accessPrefix + draft;
  const access = readAccess(key);
  if (!access || access.owner !== (currentUser()?.id ?? null)) return null;
  return readAttempt(key, access);
}

export async function confirmReservation(draft, details) {
  const key = accessPrefix + draft;
  const owner = currentUser()?.id ?? null;
  function prepareAttempt() {
    const access = readAccess(key) ?? { attempt: newReservationId(), id: null, owner };
    if (access.owner !== owner) throw new Error('Return to the original demo account to resume this checkout.');
    // Save the access key before sending so a lost response can be retried safely.
    saveAccess(key, access);
    return access;
  }
  const access = navigator.locks ? await navigator.locks.request(key, prepareAttempt) : prepareAttempt();
  const result = await reservationRequest(access.attempt, '', 'POST', details);
  const record = attachAccess(result, access);
  const current = readAccess(key);
  if (current?.attempt === access.attempt) saveAccess(key, { ...current, id: record.id });
  return record;
}

export async function getReservation(id) {
  if (!objectId.test(id)) return null;
  const access = findAccess(id);
  if (!access) return null;
  const result = await reservationRequest(access.attempt, id);
  return result ? attachAccess(result, access) : null;
}

export async function listReservations() {
  const owner = currentUser()?.id ?? null;
  const reservations = [];
  for (const key of accessKeys()) {
    const access = readAccess(key);
    if (!access || access.owner !== owner) continue;
    const record = await readAttempt(key, access);
    if (record && !reservations.some(item => item.id === record.id)) reservations.push(record);
  }
  return (currentUser()?.id ?? null) === owner ? reservations : [];
}

export async function claimReservation(reference) {
  const owner = currentUser()?.id;
  if (!owner) throw new Error('Sign in to a demo account before linking a booking.');
  for (const key of accessKeys()) {
    const access = readAccess(key);
    if (!access || access.owner !== null) continue;
    const record = await readAttempt(key, access);
    if (record?.reference !== reference.trim().toUpperCase()) continue;
    function linkGuest() {
      const latest = readAccess(key);
      if (latest?.owner !== null || currentUser()?.id !== owner) {
        throw new Error('This guest booking has already been linked or the demo account has changed.');
      }
      saveAccess(key, { ...latest, owner });
    }
    if (navigator.locks) await navigator.locks.request(key, linkGuest);
    else linkGuest();
    return;
  }
  throw new Error('This guest booking is unavailable in this browser or already linked.');
}

export function reservationGroup(record) {
  if (record.status === 'cancelled') return 'cancelled';
  return record.checkOut <= today() ? 'past' : 'upcoming';
}

export function canChangeReservation(record) {
  return record.status === 'confirmed' && record.checkIn > today();
}

export function quoteModification(record, hotel, roomId, stay) {
  const room = hotel?.rooms.find(item => item.id === roomId);
  const selectedExtras = record.price.services?.map(service => service.id) ?? [];
  return priceBooking(hotel, room, stay, selectedExtras, record.price.code ?? '');
}

export async function updateReservation(id, changes) {
  const access = findAccess(id);
  if (!access || access.owner !== (currentUser()?.id ?? null)) {
    throw new Error('This reservation is unavailable for the current demo account.');
  }
  return attachAccess(await reservationRequest(access.attempt, id, 'PUT', changes), access);
}

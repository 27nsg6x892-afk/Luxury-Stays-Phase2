import { calendarDay, dateError, isAvailable } from './catalog-search.js';

export const extras = {
  breakfast: { name: 'Breakfast package', priceMinor: 4500 },
  transfer: { name: 'Private arrival transfer', priceMinor: 8500 },
};

function calculatePromotion(code, roomSubtotal, numberOfNights) {
  let discountMinor = 0;
  let promoError = '';
  switch (code) {
    case '':
      break;
    case 'STAY10':
      discountMinor = Math.round(roomSubtotal * 10 / 100);
      break;
    case 'WELCOME50':
      if (roomSubtotal >= 50000) discountMinor = 5000;
      else promoError = '$50 off room subtotals of $500 or more.';
      break;
    case 'LONGSTAY15':
      if (numberOfNights >= 4) discountMinor = Math.round(roomSubtotal * 15 / 100);
      else promoError = '15% off the room subtotal for four nights or more.';
      break;
    default:
      promoError = 'That promotional code is invalid.';
  }
  return { discountMinor: Math.min(roomSubtotal, discountMinor), promoError };
}

export function bookingError(hotel, room, stay) {
  if (!hotel || !room) return 'Choose a valid hotel and room.';
  if (!Number.isInteger(stay.adults) || stay.adults < 1 || stay.adults > 6 ||
      !Number.isInteger(stay.children) || stay.children < 0 || stay.children > 5) return 'Choose a valid number of adults and children.';
  if (!stay.checkIn || !stay.checkOut) return 'Choose both check-in and check-out dates.';
  const invalidDates = dateError(stay);
  if (invalidDates) return invalidDates;
  if (stay.adults + stay.children > room.maxGuests) return 'This room cannot accommodate your group.';
  if (!isAvailable(hotel, stay)) return 'This property is unavailable for your selected dates.';
  return '';
}

export function priceBooking(hotel, room, stay, selectedExtras = [], promoCode = '') {
  const error = bookingError(hotel, room, stay);
  if (error) throw new RangeError(error);
  const nights = calendarDay(stay.checkOut) - calendarDay(stay.checkIn);
  const nightlyMinor = Math.round(room.pricePerNight * 100);
  const roomMinor = nights * nightlyMinor;
  const services = [];
  const includedExtras = [];
  let extrasMinor = 0;
  for (const id of selectedExtras) {
    if (includedExtras.includes(id)) continue;
    if (!Object.hasOwn(extras, id)) throw new RangeError('Choose a valid extra service.');
    const extra = extras[id];
    includedExtras.push(id);
    services.push({ id, name: extra.name, priceMinor: extra.priceMinor });
    extrasMinor += extra.priceMinor;
  }

  const code = promoCode.trim().toUpperCase();
  const promotion = calculatePromotion(code, roomMinor, nights);
  const discountMinor = promotion.discountMinor;
  const promoError = promotion.promoError;
  // Round tax and service fee separately, in cents.
  const taxableMinor = roomMinor + extrasMinor - discountMinor;
  const taxMinor = Math.round(taxableMinor * 8 / 100);
  const feeMinor = Math.round(taxableMinor * 3 / 100);
  return { nights, nightlyMinor, roomMinor, services, extrasMinor, code, promoError, discountMinor, taxMinor, feeMinor,
    totalMinor: taxableMinor + taxMinor + feeMinor };
}

export function priceLabel(minor, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(minor / 100);
}

export function guestLabel(stay) {
  return `${stay.adults} ${stay.adults === 1 ? 'adult' : 'adults'} · ${stay.children} ${stay.children === 1 ? 'child' : 'children'}`;
}

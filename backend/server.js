const dotenv = require('dotenv');
const express = require('express');
const mongoose = require('mongoose');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const Hotel = require('./models/Hotel');
const Reservation = require('./models/Reservation');

dotenv.config({ quiet: true });

const port = Number(process.env.PORT || 3000);
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/luxury_stays';
const frontendPath = path.join(__dirname, '..', 'frontend');
const app = express();

function checkHealth(request, response) {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({ status: 'unavailable', database: 'disconnected' });
  }
  return response.json({ status: 'ok', database: 'connected' });
}

app.get('/api/health', checkHealth);
app.use('/api', express.json());

const hotelFields = [
  'name', 'destination', 'country', 'type', 'shortDescription', 'description',
  'pricePerNight', 'currency', 'rating', 'reviewCount', 'images', 'amenities',
  'maxGuests', 'recommendedRank', 'rooms', 'reviews', 'policies', 'availability',
];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const attemptPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
// Serialize writes that could change hotel/room references within this local server.
const pendingHotelWrites = new Set();

function apiError(res, error) {
  if (error.name === 'DatabaseUnavailable') {
    return res.status(503).json({ error: 'The reservation database is unavailable. Please retry.' });
  }
  if (error instanceof RangeError) {
    return res.status(400).json({ error: error.message });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: 'Document validation failed.', fields: Object.keys(error.errors) });
  }
  if (error.code === 11000 || error.name === 'VersionError') {
    return res.status(409).json({ error: 'A record already exists or changed during this request.' });
  }
  console.error('API operation failed:', error.name);
  return res.status(500).json({ error: 'The request could not be completed.' });
}

function hotelLookup(id) {
  if (mongoose.isObjectIdOrHexString(id)) return { _id: id };
  if (typeof id === 'string' && slugPattern.test(id)) return { legacyId: id };
  throw new RangeError('Use a hotel ObjectId or a valid lowercase hotel slug.');
}

function hotelResponse(hotel) {
  const data = hotel.toObject();
  data.id = data.legacyId;
  delete data.seedSource;
  delete data.__v;
  return data;
}

function checkBody(body, fields) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
    throw new RangeError('Send a nonempty JSON object.');
  }
  for (const field of Object.keys(body)) {
    if (!fields.includes(field)) throw new RangeError('The request contains an unsupported field.');
  }
}

function validateHotelNumbers(hotel) {
  for (const field of ['pricePerNight', 'rating', 'reviewCount', 'maxGuests', 'recommendedRank', 'sizeM2']) {
    if (Object.hasOwn(hotel, field) && !Number.isFinite(hotel[field])) {
      throw new RangeError(field + ' must be a finite JSON number.');
    }
  }
}

function hotelChanges(body) {
  checkBody(body, hotelFields.concat('legacyId'));
  const changes = {};
  for (const field of hotelFields) {
    if (Object.hasOwn(body, field)) changes[field] = body[field];
  }
  validateHotelNumbers(changes);
  if (Object.hasOwn(changes, 'rooms')) {
    if (!Array.isArray(changes.rooms)) throw new RangeError('Send rooms as an array.');
    for (const room of changes.rooms) {
      if (!room || typeof room !== 'object' || Array.isArray(room) || typeof room.id !== 'string' || !room.id.trim()) {
        throw new RangeError('Each room needs a text ID.');
      }
      validateHotelNumbers(room);
    }
  }
  if (Object.hasOwn(changes, 'images') && !Array.isArray(changes.images)) {
    throw new RangeError('Send images as an array.');
  }
  return changes;
}

function numberFilter(value, field, maximum) {
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value)) {
    throw new RangeError(field + ' must be a nonnegative number.');
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number > maximum) throw new RangeError(field + ' is out of range.');
  return number;
}

function exactTextFilter(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 100) {
    throw new RangeError('Text filters must contain 1 to 100 characters.');
  }
  const escaped = value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + escaped + '$', 'i');
}

app.get('/api/hotels', async function listHotels(req, res) {
  try {
    const query = {};
    if (req.query.showcase !== undefined) {
      if (req.query.showcase !== 'true') throw new RangeError('Use showcase=true for Home cards.');
      query['showcase.order'] = { $exists: true };
    }
    if (req.query.destination !== undefined) query.destination = exactTextFilter(req.query.destination);
    if (req.query.country !== undefined) query.country = exactTextFilter(req.query.country);
    if (req.query.propertyType !== undefined) query.type = exactTextFilter(req.query.propertyType);
    if (req.query.minRating !== undefined) query.rating = { $gte: numberFilter(req.query.minRating, 'minRating', 5) };
    if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
      query.pricePerNight = {};
      if (req.query.minPrice !== undefined) query.pricePerNight.$gte = numberFilter(req.query.minPrice, 'minPrice', Infinity);
      if (req.query.maxPrice !== undefined) query.pricePerNight.$lte = numberFilter(req.query.maxPrice, 'maxPrice', Infinity);
      if (query.pricePerNight.$gte > query.pricePerNight.$lte) throw new RangeError('minPrice cannot exceed maxPrice.');
    }
    const hotels = await Hotel.find(query).sort({ recommendedRank: 1, name: 1, _id: 1 });
    return res.json(hotels.map(hotelResponse));
  } catch (error) {
    return apiError(res, error);
  }
});

app.get('/api/hotels/:id', async function readHotel(req, res) {
  try {
    const hotel = await Hotel.findOne(hotelLookup(req.params.id));
    if (!hotel) return res.status(404).json({ error: 'Hotel not found.' });
    return res.json(hotelResponse(hotel));
  } catch (error) {
    return apiError(res, error);
  }
});

app.post('/api/hotels', async function createHotel(req, res) {
  try {
    const changes = hotelChanges(req.body);
    const slug = req.body.legacyId;
    if (typeof slug !== 'string' || !slugPattern.test(slug) || mongoose.isObjectIdOrHexString(slug)) {
      throw new RangeError('Provide a lowercase legacyId slug distinct from a MongoDB ObjectId.');
    }
    changes.legacyId = slug;
    const hotel = await Hotel.create(changes);
    return res.status(201).json(hotelResponse(hotel));
  } catch (error) {
    return apiError(res, error);
  }
});

app.put('/api/hotels/:id', async function updateHotel(req, res) {
  let lockedHotelId;
  try {
    const changes = hotelChanges(req.body);
    const hotel = await Hotel.findOne(hotelLookup(req.params.id));
    if (!hotel) return res.status(404).json({ error: 'Hotel not found.' });
    const hotelId = String(hotel._id);
    if (pendingHotelWrites.has(hotelId)) return res.status(409).json({ error: 'Hotel is being changed. Retry shortly.' });
    pendingHotelWrites.add(hotelId);
    lockedHotelId = hotelId;
    const currentHotel = await Hotel.findById(hotelId);
    if (!currentHotel) return res.status(404).json({ error: 'Hotel not found.' });
    if (Object.hasOwn(req.body, 'legacyId') && req.body.legacyId !== currentHotel.legacyId) {
      throw new RangeError('The stable hotel ID cannot change.');
    }
    currentHotel.set(changes);
    await currentHotel.validate();
    if (Object.hasOwn(changes, 'rooms')) {
      const roomIds = currentHotel.rooms.map(room => room.id);
      const usedRoom = await Reservation.exists({ hotelId, roomId: { $nin: roomIds } });
      if (usedRoom) return res.status(409).json({ error: 'Keep room IDs referenced by reservations.' });
    }
    await currentHotel.save();
    return res.json(hotelResponse(currentHotel));
  } catch (error) {
    return apiError(res, error);
  } finally {
    if (lockedHotelId) pendingHotelWrites.delete(lockedHotelId);
  }
});

app.delete('/api/hotels/:id', async function deleteHotel(req, res) {
  let lockedHotelId;
  try {
    const hotel = await Hotel.findOne(hotelLookup(req.params.id));
    if (!hotel) return res.status(404).json({ error: 'Hotel not found.' });
    const hotelId = String(hotel._id);
    if (pendingHotelWrites.has(hotelId)) return res.status(409).json({ error: 'Hotel is being changed. Retry shortly.' });
    pendingHotelWrites.add(hotelId);
    lockedHotelId = hotelId;
    if (await Reservation.exists({ hotelId })) return res.status(409).json({ error: 'This hotel has reservations and cannot be deleted.' });
    const result = await Hotel.deleteOne({ _id: hotelId });
    if (!result.deletedCount) return res.status(404).json({ error: 'Hotel not found.' });
    return res.json({ message: 'Hotel deleted.', id: hotel.legacyId });
  } catch (error) {
    return apiError(res, error);
  } finally {
    if (lockedHotelId) pendingHotelWrites.delete(lockedHotelId);
  }
});

function priceChanged(body, price, res) {
  if (!Object.hasOwn(body, 'expectedTotalMinor')) return false;
  if (!Number.isSafeInteger(body.expectedTotalMinor) || body.expectedTotalMinor < 0) {
    throw new RangeError('expectedTotalMinor must be a nonnegative integer.');
  }
  if (body.expectedTotalMinor === price.totalMinor) return false;
  res.status(409).json({ error: 'The total has changed. Review the new quote before confirming.', code: 'PRICE_CHANGED' });
  return true;
}

const stayFields = ['roomId', 'checkIn', 'checkOut', 'adults', 'children'];
let priceBooking;
let today;

function checkoutAccess(req, res) {
  res.set('Cache-Control', 'no-store');
  if (mongoose.connection.readyState !== 1) {
    const error = new Error('MongoDB is disconnected.');
    error.name = 'DatabaseUnavailable';
    throw error;
  }
  const attempt = req.get('X-Checkout-Attempt');
  if (!attempt || !attemptPattern.test(attempt)) {
    throw new RangeError('Send a UUID v4 in X-Checkout-Attempt.');
  }
  const normalized = attempt.toLowerCase();
  const checkoutKey = createHash('sha256').update(normalized).digest('hex');
  return {
    accountId: null,
    $or: [
      { checkoutKey },
      // Existing Stage 2 documents have the attempt embedded in their reference.
      { checkoutKey: { $exists: false }, reference: 'LS-' + normalized.toUpperCase() },
    ],
  };
}

function reservationLookup(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    throw new RangeError('Use a valid reservation ObjectId.');
  }
  return { _id: req.params.id, ...checkoutAccess(req, res) };
}

function reservationResponse(reservation) {
  const data = reservation.toObject();
  data.id = String(data._id);
  if (!data.checkoutKey) data.reference = 'LS-' + data.id.toUpperCase();
  delete data.checkoutKey;
  delete data.guest;
  delete data.accountId;
  delete data.__v;
  return data;
}

function calculateStay(hotel, stay, extras, code) {
  if (hotel.currency !== 'USD') throw new RangeError('Demo checkout supports USD hotels only.');
  if (typeof stay.roomId !== 'string') throw new RangeError('Choose a valid room ID.');
  const room = hotel.rooms.find(item => item.id === stay.roomId);
  if (!room) throw new RangeError('Choose an existing room for this hotel.');
  if (!Array.isArray(extras) || typeof code !== 'string') throw new RangeError('Send extras as an array and promoCode as text.');
  for (const extra of extras) {
    if (typeof extra !== 'string') throw new RangeError('Extra service IDs must be text.');
  }
  return priceBooking(hotel, room, stay, extras, code);
}

app.get('/api/reservations', async function listReservations(req, res) {
  try {
    const reservations = await Reservation.find(checkoutAccess(req, res));
    return res.json(reservations.map(reservationResponse));
  } catch (error) {
    return apiError(res, error);
  }
});

app.get('/api/reservations/:id', async function readReservation(req, res) {
  try {
    const reservation = await Reservation.findOne(reservationLookup(req, res));
    if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
    return res.json(reservationResponse(reservation));
  } catch (error) {
    return apiError(res, error);
  }
});

app.post('/api/reservations', async function createReservation(req, res) {
  let lockedHotelId;
  try {
    const access = checkoutAccess(req, res);
    checkBody(req.body, stayFields.concat('hotelId', 'guest', 'destination', 'extras', 'promoCode', 'status', 'paymentMethod', 'expectedTotalMinor'));
    const previous = await Reservation.findOne(access);
    if (previous) return res.json(reservationResponse(previous));
    if (Object.hasOwn(req.body, 'status') && req.body.status !== 'confirmed') {
      throw new RangeError('New reservations must be confirmed.');
    }
    checkBody(req.body.guest, ['firstName', 'lastName', 'email', 'country']);
    for (const field of ['firstName', 'lastName', 'email', 'country']) {
      if (typeof req.body.guest[field] !== 'string' || !req.body.guest[field].trim() || req.body.guest[field].length > 120) {
        throw new RangeError('Provide fictional guest name, email, and country.');
      }
    }
    if (Object.hasOwn(req.body, 'destination') && (typeof req.body.destination !== 'string' || req.body.destination.length > 80)) {
      throw new RangeError('Destination must be text up to 80 characters.');
    }
    const matchingHotel = await Hotel.findOne(hotelLookup(req.body.hotelId));
    if (!matchingHotel) return res.status(404).json({ error: 'Hotel not found.' });
    const hotelId = String(matchingHotel._id);
    if (pendingHotelWrites.has(hotelId)) return res.status(409).json({ error: 'Hotel is being changed. Retry shortly.' });
    pendingHotelWrites.add(hotelId);
    lockedHotelId = hotelId;
    const hotel = await Hotel.findById(hotelId);
    if (!hotel) return res.status(404).json({ error: 'Hotel not found.' });
    const completed = await Reservation.findOne(access);
    if (completed) return res.json(reservationResponse(completed));
    const extras = Object.hasOwn(req.body, 'extras') ? req.body.extras : [];
    const promoCode = Object.hasOwn(req.body, 'promoCode') ? req.body.promoCode : '';
    const price = calculateStay(hotel, req.body, extras, promoCode);
    if (price.promoError) throw new RangeError(price.promoError);
    if (priceChanged(req.body, price, res)) return;
    const reservation = await Reservation.create({
      hotelId, checkoutKey: access.$or[0].checkoutKey,
      reference: 'LS-' + randomUUID().toUpperCase(), roomId: req.body.roomId, guest: req.body.guest,
      destination: req.body.destination ?? hotel.destination,
      checkIn: req.body.checkIn, checkOut: req.body.checkOut,
      adults: req.body.adults, children: req.body.children, nights: price.nights,
      price, currency: hotel.currency, paymentMethod: req.body.paymentMethod,
    });
    return res.status(201).json(reservationResponse(reservation));
  } catch (error) {
    return apiError(res, error);
  } finally {
    if (lockedHotelId) pendingHotelWrites.delete(lockedHotelId);
  }
});

app.put('/api/reservations/:id', async function updateReservation(req, res) {
  let lockedHotelId;
  try {
    const query = reservationLookup(req, res);
    checkBody(req.body, stayFields.concat('status', 'cancellationReason', 'removePromo', 'expectedVersion', 'expectedTotalMinor'));
    const reservation = await Reservation.findOne(query);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
    const hotelId = String(reservation.hotelId);
    if (pendingHotelWrites.has(hotelId)) return res.status(409).json({ error: 'Hotel is being changed. Retry shortly.' });
    pendingHotelWrites.add(hotelId);
    lockedHotelId = hotelId;
    const current = await Reservation.findOne(query);
    if (!current) return res.status(404).json({ error: 'Reservation not found.' });
    if (current.status !== 'confirmed' || current.checkIn <= today()) {
      return res.status(409).json({ error: 'Only upcoming confirmed reservations can change.' });
    }
    const version = (current.modifiedAt ?? current.createdAt).toISOString();
    if (Object.hasOwn(req.body, 'expectedVersion') && typeof req.body.expectedVersion !== 'string') {
      throw new RangeError('expectedVersion must be the timestamp from the reservation response.');
    }
    if (req.body.expectedVersion !== undefined && req.body.expectedVersion !== version) {
      return res.status(409).json({ error: 'Reservation changed. Refresh it before trying again.' });
    }
    if (req.body.status === 'cancelled') {
      checkBody(req.body, ['status', 'cancellationReason', 'expectedVersion']);
      if (Object.hasOwn(req.body, 'cancellationReason') &&
          (typeof req.body.cancellationReason !== 'string' || req.body.cancellationReason.length > 200)) {
        throw new RangeError('Use a cancellation reason of up to 200 characters.');
      }
      current.status = 'cancelled';
      current.cancelledAt = new Date();
      current.cancellationReason = req.body.cancellationReason;
    } else {
      if (Object.hasOwn(req.body, 'status') && req.body.status !== 'confirmed') throw new RangeError('Invalid reservation status.');
      if (Object.hasOwn(req.body, 'cancellationReason')) throw new RangeError('A cancellation reason requires cancelled status.');
      if (Object.hasOwn(req.body, 'removePromo') && typeof req.body.removePromo !== 'boolean') {
        throw new RangeError('removePromo must be true or false.');
      }
      if (!stayFields.some(field => Object.hasOwn(req.body, field))) throw new RangeError('Provide a stay field to change.');
      const stay = {};
      for (const field of stayFields) {
        stay[field] = Object.hasOwn(req.body, field) ? req.body[field] : current[field];
      }
      const hotel = await Hotel.findById(hotelId);
      if (!hotel) return res.status(404).json({ error: 'Hotel not found.' });
      const extras = current.price.services.map(service => service.id);
      let price = calculateStay(hotel, stay, extras, current.price.code ?? '');
      if (price.promoError && req.body.removePromo) price = calculateStay(hotel, stay, extras, '');
      if (price.promoError) throw new RangeError(price.promoError);
      if (priceChanged(req.body, price, res)) return;
      current.set(stay);
      current.price = price;
      current.currency = hotel.currency;
      current.nights = price.nights;
      current.modifiedAt = new Date();
    }
    await current.save();
    return res.json(reservationResponse(current));
  } catch (error) {
    return apiError(res, error);
  } finally {
    if (lockedHotelId) pendingHotelWrites.delete(lockedHotelId);
  }
});

app.use('/api', function apiNotFound(req, res) {
  return res.status(404).json({ error: 'API route not found.' });
});

app.use('/api', function invalidJson(error, req, res, next) {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  if (error.status === 413 || error.status === 415) return res.status(error.status).json({ error: 'Unsupported request body size or encoding.' });
  return apiError(res, error);
});

app.use(express.static(frontendPath));

async function startServer() {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Set PORT to an integer from 1 to 65535.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB.');
    await Hotel.init();
    await Reservation.init();
    // Import the browser's pure pricing functions once to keep both quotes identical.
    const pricing = await import('../frontend/js/booking-pricing.js');
    const calendar = await import('../frontend/js/catalog-search.js');
    priceBooking = pricing.priceBooking;
    today = calendar.today;

    const server = app.listen(port, '127.0.0.1', function reportStartup() {
      console.log(`Luxury Stays is running at http://127.0.0.1:${port}/`);
    });
    server.on('error', async function reportListenError(error) {
      console.error(`Could not start the HTTP server (${error.code || error.name}).`);
      process.exitCode = 1;
      await mongoose.disconnect();
    });
  } catch (error) {
    console.error(`Could not connect to or initialize MongoDB (${error.name}). Check that MongoDB is running and MONGODB_URI is correct.`);
    process.exitCode = 1;
    await mongoose.disconnect();
  }
}

startServer();

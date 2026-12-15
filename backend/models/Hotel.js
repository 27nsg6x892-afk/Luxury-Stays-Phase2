const mongoose = require('mongoose');

const { Schema } = mongoose;
// Leave room for a 30-night subtotal, extras, tax and fees in integer cents.
const maxNightlyPrice = Math.floor(Number.MAX_SAFE_INTEGER / 10000);

const imageSchema = new Schema({
  path: { type: String, required: true, trim: true },
  alt: { type: String, required: true, trim: true },
}, { _id: false });

const roomSchema = new Schema({
  id: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  pricePerNight: { type: Number, required: true, min: 0, max: maxNightlyPrice },
  maxGuests: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  beds: { type: String, required: true, trim: true },
  sizeM2: { type: Number, min: 0 },
  image: { type: imageSchema, required: true },
  amenities: [String],
}, { _id: false });

const reviewSchema = new Schema({
  guest: { type: String, required: true, trim: true },
  rating: { type: Number, required: true, min: 0, max: 5 },
  text: { type: String, required: true, trim: true },
}, { _id: false });

const policiesSchema = new Schema({
  checkIn: { type: String, required: true },
  checkOut: { type: String, required: true },
  cancellation: { type: String, required: true },
  pets: { type: String, required: true },
  smoking: { type: String, required: true },
}, { _id: false });

const availabilitySchema = new Schema({
  acceptingStays: { type: Boolean, required: true },
  blackoutCycleDays: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  blackoutOffset: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { _id: false });

const showcaseSchema = new Schema({
  order: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  title: { type: String, required: true, trim: true },
  path: { type: String, required: true, trim: true },
  alt: { type: String, required: true, trim: true },
  cropped: { type: Boolean, required: true },
}, { _id: false });

const hotelSchema = new Schema({
  legacyId: { type: String, required: true, unique: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  name: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  country: { type: String, required: true, trim: true },
  type: { type: String, required: true, trim: true },
  shortDescription: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  pricePerNight: { type: Number, required: true, min: 0, max: maxNightlyPrice },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  rating: { type: Number, required: true, min: 0, max: 5 },
  reviewCount: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  images: { type: [imageSchema], validate: [images => Array.isArray(images) && images.length > 0 && images.every(Boolean), 'Add at least one hotel image.'] },
  amenities: [String],
  maxGuests: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  recommendedRank: { type: Number, min: 0, validate: Number.isSafeInteger },
  rooms: {
    type: [roomSchema],
    validate: [hasUniqueRooms, 'Add at least one room and give each room a distinct ID.'],
  },
  reviews: [reviewSchema],
  policies: { type: policiesSchema, required: true },
  availability: { type: availabilitySchema, required: true },
  showcase: showcaseSchema,
  seedSource: { type: String, select: false },
}, { timestamps: true });

function hasUniqueRooms(rooms) {
  if (!Array.isArray(rooms) || !rooms.length) return false;
  const ids = [];
  for (const room of rooms) {
    if (!room || ids.includes(room.id)) return false;
    ids.push(room.id);
  }
  return true;
}

module.exports = mongoose.model('Hotel', hotelSchema);

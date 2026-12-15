const mongoose = require('mongoose');

const { Schema } = mongoose;

const guestSchema = new Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  email: {
    type: String, required: true, trim: true, lowercase: true,
    match: /^[^\s@]+@example\.(com|org|net)$/,
  },
  country: { type: String, required: true, trim: true },
}, { _id: false });

const serviceSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  priceMinor: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { _id: false });

// Reservation amounts use integer minor units, like the existing checkout.
const priceSchema = new Schema({
  totalMinor: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  nightlyMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  roomMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  extrasMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  discountMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  taxMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  feeMinor: { type: Number, min: 0, validate: Number.isSafeInteger },
  code: String,
  services: [serviceSchema],
}, { _id: false });

const reservationSchema = new Schema({
  hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', required: true },
  roomId: { type: String, required: true, trim: true },
  checkoutKey: { type: String, unique: true, sparse: true },
  reference: { type: String, required: true, unique: true, trim: true, uppercase: true },
  guest: { type: guestSchema, required: true },
  destination: String,
  checkIn: { type: String, required: true, validate: [validDate, 'Use a valid check-in date (YYYY-MM-DD).'] },
  checkOut: { type: String, required: true, validate: [validDate, 'Use a valid checkout date (YYYY-MM-DD).'] },
  adults: { type: Number, required: true, min: 1, max: 6, validate: Number.isSafeInteger },
  children: { type: Number, required: true, min: 0, max: 5, validate: Number.isSafeInteger },
  nights: { type: Number, required: true, min: 1, max: 30, validate: Number.isSafeInteger },
  price: { type: priceSchema, required: true },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  status: { type: String, enum: ['confirmed', 'cancelled'], required: true, default: 'confirmed' },
  createdAt: { type: Date, required: true, default: Date.now },
  accountId: { type: String, default: null },
  paymentMethod: { type: String, enum: ['demo-card', 'demo-wallet', 'demo-property'] },
  modifiedAt: Date,
  cancelledAt: Date,
  linkedAt: Date,
  cancellationReason: { type: String, maxlength: 200 },
});

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateStayDates() {
  if (!validDate(this.checkIn) || !validDate(this.checkOut)) return;
  const difference = Date.parse(this.checkOut) - Date.parse(this.checkIn);
  const nights = difference / 86400000;
  if (nights < 1) this.invalidate('checkOut', 'Checkout must be after check-in.');
  else if (this.nights !== nights) this.invalidate('nights', 'Nights must match the date range.');
}

reservationSchema.pre('validate', validateStayDates);

module.exports = mongoose.model('Reservation', reservationSchema);

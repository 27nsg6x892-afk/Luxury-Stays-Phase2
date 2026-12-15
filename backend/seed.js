const dotenv = require('dotenv');
const mongoose = require('mongoose');
const hotels = require('./data');
const Hotel = require('./models/Hotel');

dotenv.config({ quiet: true });

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/luxury_stays';
const seedSource = 'luxury-stays-phase1';

async function seedHotels() {
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    await Hotel.init();
    console.log('Connected to MongoDB.');

    const operations = [];
    for (const hotel of hotels) {
      const { id, ...details } = hotel;
      const record = { ...details, legacyId: id, seedSource };
      await new Hotel(record).validate();

      // A record with the same slug and another owner must not be overwritten.
      const collision = await Hotel.exists({ legacyId: id, seedSource: { $ne: seedSource } });
      if (collision) {
        console.error(`Seed stopped: "${id}" belongs to an existing hotel outside this seed.`);
        process.exitCode = 1;
        return;
      }

      operations.push({
        updateOne: {
          filter: { legacyId: id, seedSource },
          update: { $set: record },
          upsert: true,
        },
      });
    }
    const result = await Hotel.bulkWrite(operations);
    const seeded = await Hotel.countDocuments({ seedSource });
    console.log(`Seeded ${seeded} demonstration hotels (${result.upsertedCount} inserted, ${result.matchedCount} matched).`);
  } catch (error) {
    console.error(`Could not seed hotels (${error.name}). Check MongoDB, MONGODB_URI, and the seed schema.`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedHotels();

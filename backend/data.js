// Phase 1 catalog adapted for the MongoDB seed.
const places = {
  Marrakech: { classic: 'marrakech-classic', country: 'Morocco', label: 'Palms, plaster arches and quiet courtyards', images: ['marrakech-riad', 'marrakech-desert', 'moroccan-suite'] },
  'Lake Como': { classic: 'como-classic', country: 'Italy', label: 'Stone villas at the foot of the Italian Alps', images: ['como-hotel', 'como-villa', 'lake-suite'] },
  Santorini: { classic: 'santorini-classic', country: 'Greece', label: 'Whitewashed terraces above the Aegean', images: ['santorini-resort', 'santorini-villa', 'mediterranean-suite'] },
  Kyoto: { classic: 'kyoto-classic', country: 'Japan', label: 'Timber houses framed by maple gardens', images: ['kyoto-ryokan', 'kyoto-hotel', 'japanese-suite'] },
  Bali: { classic: 'bali-classic', country: 'Indonesia', label: 'Teak villas and pools set into tropical gardens', images: ['bali-resort', 'bali-villa', 'tropical-suite'] },
  Maldives: { classic: 'maldives-classic', country: 'Maldives', label: 'Lagoon villas and sand-fringed island retreats', images: ['maldives-villas', 'maldives-resort', 'tropical-suite'] },
};

const properties = [
  { id: 'amara-riad', name: 'Amara Riad', destination: 'Marrakech', type: 'Boutique hotel', price: 310, rating: 4.9, reviews: 182, image: 0, capacity: 4, amenities: ['Pool', 'Spa', 'Breakfast', 'Restaurant'], short: 'A quiet courtyard riad tucked behind the medina’s market lanes.', detail: 'Carved cedar doors lead to a citrus courtyard and a tiled plunge pool. Breakfast is served on the roof terrace before the souks open, and the small hammam takes private appointments in the afternoon.' },
  { id: 'casa-bellacqua', name: 'Casa Bellacqua', destination: 'Lake Como', type: 'Hotel', price: 540, rating: 4.9, reviews: 246, image: 0, capacity: 4, amenities: ['Pool', 'Restaurant', 'Breakfast', 'Parking'], short: 'A lakeside address with garden terraces and a private boat landing.', detail: 'This stone retreat sits above a sheltered inlet, with broad terraces for breakfast and a jetty for small boats. Rooms look across the water toward the foothills.' },
  { id: 'aegean-hour', name: 'Aegean Hour', destination: 'Santorini', type: 'Resort', price: 460, rating: 4.8, reviews: 204, image: 0, capacity: 4, amenities: ['Pool', 'Spa', 'Restaurant', 'Airport transfer'], short: 'A cliffside retreat with sunlit terraces overlooking the caldera.', detail: 'Whitewashed suites follow the curve of the cliff. Walk down to the long infinity pool or book a table for the sunset tasting menu, which changes with the island’s market produce.' },
  { id: 'maple-and-stone', name: 'Maple & Stone', destination: 'Kyoto', type: 'Boutique hotel', price: 345, rating: 4.8, reviews: 129, image: 0, capacity: 3, amenities: ['Breakfast', 'Restaurant', 'Spa'], short: 'A garden retreat inspired by the residential lanes of eastern Kyoto.', detail: 'A maple garden links the guest rooms and the tea lounge. After a day of temple visits, guests can return to a quiet bath and a seasonal dinner served in the courtyard dining room.' },
  { id: 'sora-jungle', name: 'Sora Jungle Retreat', destination: 'Bali', type: 'Resort', price: 380, rating: 4.9, reviews: 272, image: 0, capacity: 5, amenities: ['Pool', 'Spa', 'Breakfast', 'Airport transfer'], short: 'A forest hideaway with an infinity pool above the Ayung valley.', detail: 'Pavilions catch the morning light through the trees, and a path leads from the pool deck into the valley. The spa uses locally grown herbs, while breakfast features fruit from nearby farms.' },
  { id: 'atoll-serein', name: 'Atoll Serein', destination: 'Maldives', type: 'Villa', price: 880, rating: 5.0, reviews: 153, image: 0, capacity: 5, amenities: ['Pool', 'Beach access', 'Airport transfer', 'Breakfast'], short: 'Overwater villas with steps down to an exceptionally clear lagoon.', detail: 'Each villa has a shaded deck and ladder into the lagoon. Kayaks are available in the morning, and staff can arrange a sunset boat trip when sea conditions allow.' },
  { id: 'tala-dunes', name: 'Tala Dunes Lodge', destination: 'Marrakech', type: 'Resort', price: 420, rating: 4.7, reviews: 96, image: 1, capacity: 5, amenities: ['Pool', 'Restaurant', 'Parking', 'Airport transfer'], short: 'A desert-edge lodge with stargazing terraces and a sheltered pool.', detail: 'Low earthen buildings surround a pool sheltered from the afternoon wind. At night, the terrace opens for small dinners under the stars, with transfers available from Marrakech.' },
  { id: 'villa-oleandra', name: 'Villa Oleandra Nuova', destination: 'Lake Como', type: 'Villa', price: 790, rating: 4.9, reviews: 88, image: 1, capacity: 6, amenities: ['Pool', 'Parking', 'Breakfast'], short: 'A private villa with a terraced garden above a quiet stretch of lake.', detail: 'Come for long lunches beneath the pergola and late swims in the garden pool. The upper terrace has room for a family dinner, and a steep footpath reaches the lakeside village.' },
  { id: 'caldera-quiet', name: 'Caldera Quiet', destination: 'Santorini', type: 'Villa', price: 690, rating: 4.9, reviews: 112, image: 1, capacity: 6, amenities: ['Pool', 'Breakfast', 'Airport transfer'], short: 'Secluded white villas with private pools facing the open Aegean.', detail: 'Each villa has a sheltered dining terrace and a plunge pool. Guests can arrange a breakfast basket in the morning and walk into the village once the midday heat eases.' },
  { id: 'kumo-house', name: 'Kumo House', destination: 'Kyoto', type: 'Hotel', price: 295, rating: 4.7, reviews: 168, image: 1, capacity: 4, amenities: ['Restaurant', 'Breakfast', 'Parking'], short: 'A modern timber hotel near neighborhood shops and gardens.', detail: 'Quiet rooms look out onto a planted courtyard. The small restaurant changes its set menu with the season, and the lobby keeps maps for walks along the canal.' },
  { id: 'temple-canopy', name: 'Temple Canopy', destination: 'Bali', type: 'Villa', price: 515, rating: 4.8, reviews: 135, image: 1, capacity: 6, amenities: ['Pool', 'Spa', 'Parking'], short: 'A collection of teak villas with garden pools on the outskirts of Ubud.', detail: 'The villas open onto shaded courtyards with private pools. A path lined with palms connects the guest terraces to the treatment pavilion and the road into town.' },
  { id: 'marea-sand', name: 'Marea Sand Island', destination: 'Maldives', type: 'Resort', price: 725, rating: 4.8, reviews: 318, image: 1, capacity: 5, amenities: ['Pool', 'Beach access', 'Spa', 'Restaurant'], short: 'An island resort with beachfront dining and a reef just offshore.', detail: 'Spend the morning snorkeling from the beach, then walk the island paths to lunch. At dusk, the west-facing deck overlooks the lagoon’s last light.' },
  { id: 'saffron-court', name: 'Saffron Court', destination: 'Marrakech', type: 'Hotel', price: 265, rating: 4.6, reviews: 147, image: 2, capacity: 3, amenities: ['Spa', 'Breakfast', 'Airport transfer'], short: 'An intimate hotel with plaster archways and a rooftop breakfast terrace.', detail: 'Soft plaster and handwoven textiles give the rooms a quiet warmth. Staff can arrange a guide for the medina, and the roof terrace is shaded in the afternoon.' },
  { id: 'alba-verde', name: 'Alba Verde House', destination: 'Lake Como', type: 'Boutique hotel', price: 365, rating: 4.7, reviews: 173, image: 2, capacity: 3, amenities: ['Restaurant', 'Breakfast', 'Parking'], short: 'An intimate guesthouse above the ferry landing with lake-view rooms.', detail: 'A small dining room serves breakfast before the first ferries depart. The guesthouse is a short walk uphill from the waterfront, with long lake views from the upper rooms.' },
  { id: 'aster-cove', name: 'Aster Cove House', destination: 'Santorini', type: 'Boutique hotel', price: 325, rating: 4.6, reviews: 102, image: 2, capacity: 2, amenities: ['Breakfast', 'Parking'], short: 'Small whitewashed suites near the island’s quieter southern coast.', detail: 'Simple rooms open onto shaded terraces, with an early breakfast service for guests heading to the coast. Staff share walking routes between nearby villages.' },
  { id: 'tsuki-garden', name: 'Tsuki Garden Residence', destination: 'Kyoto', type: 'Villa', price: 580, rating: 4.9, reviews: 74, image: 2, capacity: 6, amenities: ['Breakfast', 'Spa', 'Parking'], short: 'Private timber residences with deep baths and courtyard gardens.', detail: 'Sliding screens open onto a planted courtyard where guests can take tea. The residences have flexible sleeping layouts for families and dining spaces suited to quiet evenings.' },
  { id: 'senja-house', name: 'Senja House', destination: 'Bali', type: 'Boutique hotel', price: 240, rating: 4.6, reviews: 119, image: 2, capacity: 3, amenities: ['Pool', 'Breakfast', 'Parking'], short: 'A small hilltop hotel with broad verandas and garden paths.', detail: 'Wide verandas provide shade through the late afternoon. The kitchen serves Indonesian breakfast dishes, and a garden path leads to a small pool above the village.' },
  { id: 'luma-reef', name: 'Luma Reef House', destination: 'Maldives', type: 'Hotel', price: 590, rating: 4.7, reviews: 191, image: 2, capacity: 4, amenities: ['Beach access', 'Restaurant', 'Airport transfer'], short: 'A low-key island hotel close to a protected stretch of reef.', detail: 'Guest rooms are arranged around a shaded garden a short walk from the beach. The team schedules guided swims according to the tide and serves fish and vegetables on the dining terrace.' },
];

const suiteBeds = {
  2: 'One king',
  3: 'One king and a daybed',
  4: 'One king and two singles',
  5: 'Two kings and one single',
  6: 'Two kings and two singles',
};

function photo(name, alt) {
  return { path: `assets/images/catalog/${name}.webp`, alt };
}

const showcases = {
  'maple-and-stone': { order: 0, title: 'City View', path: 'assets/images/city-window.webp', alt: 'City skyline through a hotel window', cropped: true },
  'kumo-house': { order: 1, title: 'Chuo-dori', path: 'assets/images/chuo-dori.webp', alt: 'Warmly lit contemporary villa reflected in a pool', cropped: false },
  'tsuki-garden': { order: 2, title: 'Modern Suite', path: 'assets/images/kitchen.webp', alt: 'Detail of a modern suite kitchen', cropped: true },
};

const hotels = properties.map((property, index) => {
  const { id, name, destination, type, price, rating, reviews, image, capacity, amenities, short, detail } = property;
  const place = places[destination];
  const roomImage = photo(place.images[2], `Illustrative guest suite in ${destination}`);
  const signatureRoom = {
    id: 'signature-suite',
    name: type === 'Villa' ? 'Private residence' : 'Signature suite',
    pricePerNight: price + 145 + (index % 4) * 25,
    maxGuests: capacity,
    beds: suiteBeds[capacity],
    image: roomImage,
    type: type === 'Villa' ? 'Residence' : 'Suite',
    sizeM2: 54 + capacity * 9 + (index % 3) * 4,
    description: 'A spacious retreat with a separate lounge, plush bedding, and a reading area for quiet evenings.',
    amenities: ['Wi-Fi', 'Lounge area', 'Coffee service', 'Robes'],
  };
  return {
    id, name, destination, country: place.country, type,
    shortDescription: short, description: detail,
    pricePerNight: price, currency: 'USD', rating, reviewCount: reviews,
    images: [
      photo(place.images[image], image === 2 ? `Illustrative guest suite in ${destination}` : place.label),
      photo(place.images[image === 0 ? 1 : 0], `Illustrative architecture in ${destination}`),
      ...(image === 2 ? [] : [roomImage]),
    ],
    showcase: showcases[id],
    amenities, maxGuests: capacity, recommendedRank: index,
    rooms: [
      { id: 'classic-room', name: type === 'Villa' ? 'One-bedroom villa' : 'Classic room', pricePerNight: price, maxGuests: 2, beds: 'One king', image: photo(place.classic, `Illustrative king guest room in ${destination}`), type: type === 'Villa' ? 'Villa' : 'Guest room', sizeM2: 29 + (index % 5) * 3, description: 'A king room with a private bath, a sitting corner, and blackout curtains.', amenities: ['Wi-Fi', 'Private bath', 'Coffee service'] },
      signatureRoom,
    ],
    reviews: [
      { guest: ['Maya L.', 'Alex R.', 'Nora T.'][index % 3], rating, text: `We chose ${name} for a quiet few days. The team helped us plan our mornings and gave us space to unwind in the afternoon.` },
      { guest: ['Leila P.', 'Ari S.', 'Dina K.'][index % 3], rating: Math.max(4, rating - .2), text: `A lovely base for exploring ${destination}. We especially appreciated the relaxed pace at the end of the day.` },
    ],
    policies: {
      checkIn: '15:00', checkOut: '11:00',
      cancellation: 'For this demo, changes are allowed until 72 hours before arrival.',
      pets: type === 'Villa' ? 'Small pets by prior arrangement.' : 'Pets are unavailable at this property.',
      smoking: 'Smoke-free guest rooms.',
    },
    availability: { acceptingStays: ![11, 15].includes(index), blackoutCycleDays: 29, blackoutOffset: (index * 7) % 29 },
  };
});

module.exports = hotels;

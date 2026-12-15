import { loadHotels } from './hotel-api.js';
import { image, node } from './catalog-ui.js';

const list = document.querySelector('#managed-hotels');
const search = document.querySelector('#hotel-search');
const destination = document.querySelector('#hotel-destination');
const count = document.querySelector('#hotel-count');
const status = document.querySelector('#manage-status');
const listError = document.querySelector('#manage-error');
const retry = document.querySelector('#retry-hotels');
const empty = document.querySelector('#manage-empty');
const addHotel = document.querySelector('#add-hotel');
const editor = document.querySelector('#hotel-editor');
const editorTitle = document.querySelector('#editor-title');
const form = document.querySelector('#hotel-form');
const fields = form.elements;
const editorFields = document.querySelector('.editor-fields');
const editorError = document.querySelector('#editor-error');
const roomFields = document.querySelector('#room-fields');
const roomTemplate = document.querySelector('#room-template');
const deleteDialog = document.querySelector('#delete-hotel');
const imageGroups = [
  ['Marrakech', 'marrakech-riad', 'marrakech-desert', 'marrakech-classic', 'moroccan-suite'],
  ['Lake Como', 'como-hotel', 'como-villa', 'como-classic', 'lake-suite'],
  ['Santorini', 'santorini-resort', 'santorini-villa', 'santorini-classic', 'mediterranean-suite'],
  ['Kyoto', 'kyoto-ryokan', 'kyoto-hotel', 'kyoto-classic', 'japanese-suite'],
  ['Bali', 'bali-resort', 'bali-villa', 'bali-classic', 'tropical-suite'],
  ['Maldives', 'maldives-villas', 'maldives-resort', 'maldives-classic', 'tropical-suite'],
];
const roomIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
let hotels = [];
let selectedHotel = null;
let deleteTarget = null;
let returnFocus = null;
let busy = false;
let catalogLoaded = false;

async function hotelRequest(method, id, hotel) {
  const url = id ? '/api/hotels/' + encodeURIComponent(id) : '/api/hotels';
  const options = { method, cache: 'no-store' };
  if (hotel) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(hotel);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('The hotel server is unavailable. Check that it is running and try again.');
  }
  if (response.status >= 500) throw new Error('The server could not complete the request. Try again shortly.');

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 409 && method === 'POST') {
      throw new Error('This hotel ID is already in use or conflicts with another write. Choose a different ID or retry.');
    }
    if (response.status === 404) throw new Error('This hotel is no longer in the catalog. Reload the catalog.');
    if (response.status === 400 && Array.isArray(result?.fields)) {
      throw new Error('Check these fields and try again: ' + result.fields.join(', ') + '.');
    }
    throw new Error(result?.error || 'The hotel request failed. Try again.');
  }
  if (!result || (method !== 'DELETE' && typeof result.id !== 'string')) {
    throw new Error('The server sent an unexpected response. Reload the catalog before retrying.');
  }
  return result;
}

function setBusy(value) {
  busy = value;
  addHotel.disabled = value;
  retry.disabled = value;
  editorFields.disabled = value;
  for (const button of list.querySelectorAll('button')) button.disabled = value;
}

function renderHotels() {
  if (!catalogLoaded) return;
  const term = search.value.trim().toLowerCase();
  const matching = [];
  for (const hotel of hotels) {
    if (destination.value && destination.value !== hotel.destination) continue;
    const description = [hotel.name, hotel.destination, hotel.country, hotel.type].join(' ').toLowerCase();
    if (description.includes(term)) matching.push(hotel);
  }
  count.textContent = `${matching.length} of ${hotels.length} hotels`;
  list.replaceChildren();
  for (const hotel of matching) list.appendChild(hotelRow(hotel));

  empty.hidden = matching.length > 0;
  document.querySelector('#manage-empty-title').textContent = hotels.length ? 'No matching hotels' : 'No hotels in the catalog';
  document.querySelector('#manage-empty-text').textContent = hotels.length ?
    'Try a different search or destination.' : 'Add a property to start the collection.';
}

function hotelRow(hotel) {
  const row = node('li', undefined, 'managed-hotel');
  const title = node('h3');
  const link = node('a', hotel.name);
  link.href = 'hotel.html?id=' + encodeURIComponent(hotel.id);
  title.appendChild(link);
  const details = node('div');
  details.append(title, node('p', `${hotel.destination}, ${hotel.country} · ${hotel.type}`),
    node('p', `Rooms: ${hotel.rooms.map(room => room.name).join(', ')}`));
  const rate = new Intl.NumberFormat('en-US', { style: 'currency', currency: hotel.currency }).format(hotel.pricePerNight);
  const price = node('div');
  price.append(node('strong', `${rate} / night`), node('p', `${hotel.rating.toFixed(1)} / 5 rating`));
  const actions = node('div', undefined, 'manage-actions');
  const edit = node('button', 'Edit', 'action secondary');
  const remove = node('button', 'Delete', 'action secondary');
  for (const button of [edit, remove]) {
    button.type = 'button';
    button.dataset.hotelId = hotel.id;
    button.disabled = busy;
    button.setAttribute('aria-label', `${button.textContent} ${hotel.name}`);
  }
  edit.addEventListener('click', editHotel);
  remove.addEventListener('click', confirmDelete);
  actions.append(edit, remove);
  row.append(image(hotel.images[0]), details, price, actions);
  return row;
}

async function refreshHotels(successMessage = '') {
  setBusy(true);
  status.textContent = 'Loading hotels…';
  listError.textContent = '';
  retry.hidden = true;
  try {
    hotels = await loadHotels();
    const previousDestination = destination.value;
    const places = [...new Set(hotels.map(hotel => hotel.destination))].sort();
    destination.replaceChildren(new Option('All destinations', ''));
    for (const place of places) destination.appendChild(new Option(place, place));
    if (places.includes(previousDestination)) destination.value = previousDestination;
    catalogLoaded = true;
    renderHotels();
    status.textContent = successMessage;
  } catch {
    if (successMessage) {
      catalogLoaded = false;
      list.replaceChildren();
      empty.hidden = true;
      count.textContent = '';
    }
    status.textContent = successMessage;
    listError.textContent = 'The hotel catalog could not load. Check the server and reload the catalog.';
    retry.hidden = false;
  } finally {
    setBusy(false);
  }
}

function reloadCatalog() {
  refreshHotels();
}

function fillImages(select, selectedPath = '') {
  select.replaceChildren(new Option('Choose a local image', ''));
  for (const [destinationName, ...files] of imageGroups) {
    const group = document.createElement('optgroup');
    group.label = destinationName;
    for (const file of files) {
      group.appendChild(new Option(file.replaceAll('-', ' '), `assets/images/catalog/${file}.webp`));
    }
    select.appendChild(group);
  }
  if (selectedPath && !Array.from(select.options).some(option => option.value === selectedPath)) {
    select.appendChild(new Option('Current image', selectedPath));
  }
  // The shared tropical suite appears in two destinations, so select by path.
  select.value = selectedPath;
}

function roomField(group, name) {
  return group.querySelector(`[name="${name}"]`);
}

function appendRoom(room) {
  const group = roomTemplate.content.firstElementChild.cloneNode(true);
  const values = {
    roomName: room?.name, roomId: room?.id, roomType: room?.type, beds: room?.beds,
    roomPrice: room?.pricePerNight, roomCapacity: room?.maxGuests,
    roomAmenities: room?.amenities.join(', '), roomDescription: room?.description,
  };
  for (const name of Object.keys(values)) roomField(group, name).value = values[name] ?? '';
  roomField(group, 'roomId').readOnly = Boolean(room);
  fillImages(roomField(group, 'roomImage'), room?.image.path);
  const remove = group.querySelector('.remove-room');
  remove.hidden = Boolean(room) || !roomFields.children.length;
  remove.addEventListener('click', removeRoom);
  roomFields.appendChild(group);
  labelRooms();
  return group;
}

function labelRooms() {
  for (let index = 0; index < roomFields.children.length; index++) {
    roomFields.children[index].querySelector('legend').textContent = `Room type ${index + 1}`;
  }
}

function addRoom() {
  roomField(appendRoom(), 'roomName').focus();
}

function removeRoom(event) {
  event.currentTarget.closest('fieldset').remove();
  labelRooms();
  document.querySelector('#add-room').focus();
}

function openEditor(hotel) {
  selectedHotel = hotel;
  form.reset();
  roomFields.replaceChildren();
  editorError.hidden = true;
  editorTitle.textContent = hotel ? `Edit ${hotel.name}` : 'Add Hotel';
  fields.legacyId.readOnly = Boolean(hotel);
  document.querySelector('#hotel-currency').textContent = hotel?.currency ?? 'USD';
  for (const name of ['name', 'legacyId', 'destination', 'country', 'type', 'pricePerNight',
    'rating', 'reviewCount', 'shortDescription', 'description']) {
    fields[name].value = hotel?.[name] ?? '';
  }
  fields.amenities.value = hotel?.amenities.join(', ') ?? '';
  for (const name of ['checkIn', 'checkOut', 'cancellation', 'pets', 'smoking']) {
    fields[name].value = hotel?.policies[name] ?? '';
  }
  fields.acceptingStays.checked = hotel?.availability.acceptingStays ?? true;
  fillImages(fields.hotelImage, hotel?.images[0].path);
  if (hotel) {
    for (const room of hotel.rooms) appendRoom(room);
  } else {
    appendRoom();
  }
  editor.hidden = false;
  editorTitle.focus();
}

function startAdd(event) {
  returnFocus = event.currentTarget;
  openEditor(null);
}

function closeEditor() {
  editor.hidden = true;
  selectedHotel = null;
  if (returnFocus?.isConnected) returnFocus.focus();
  else addHotel.focus();
}

async function editHotel(event) {
  const button = event.currentTarget;
  returnFocus = button;
  setBusy(true);
  listError.textContent = '';
  status.textContent = 'Loading hotel details…';
  try {
    const hotel = await hotelRequest('GET', button.dataset.hotelId);
    openEditor(hotel);
    status.textContent = '';
  } catch (error) {
    status.textContent = '';
    listError.textContent = error.message;
    retry.hidden = false;
  } finally {
    setBusy(false);
  }
}

function textValue(input) {
  const value = input.value.trim();
  if (input.required && !value) throw new Error('Complete all required fields with text.');
  return value;
}

function amenities(input) {
  return input.value.split(',').map(item => item.trim()).filter(Boolean);
}

function selectedImage(path, existing, alt) {
  return existing?.path === path ? existing : { path, alt };
}

function readRooms() {
  const rooms = [];
  const ids = new Set();
  for (const group of roomFields.children) {
    const existing = selectedHotel?.rooms[rooms.length];
    const id = existing?.id ?? textValue(roomField(group, 'roomId'));
    if ((!existing && !roomIdPattern.test(id)) || ids.has(id)) {
      throw new Error('Give each new room a distinct lowercase ID using letters, digits and hyphens.');
    }
    ids.add(id);
    const name = textValue(roomField(group, 'roomName'));
    const maxGuests = roomField(group, 'roomCapacity').valueAsNumber;
    if (!Number.isSafeInteger(maxGuests) || maxGuests < 1) throw new Error('Enter a positive whole-number room capacity.');
    rooms.push({
      ...existing, id, name, maxGuests,
      type: textValue(roomField(group, 'roomType')),
      beds: textValue(roomField(group, 'beds')),
      description: textValue(roomField(group, 'roomDescription')),
      pricePerNight: roomField(group, 'roomPrice').valueAsNumber,
      amenities: amenities(roomField(group, 'roomAmenities')),
      image: selectedImage(roomField(group, 'roomImage').value, existing?.image, `Illustrative room for ${name}`),
    });
  }
  return rooms;
}

function readHotelForm() {
  const rooms = readRooms();
  const name = textValue(fields.name);
  const legacyId = selectedHotel?.legacyId ?? textValue(fields.legacyId);
  if (!selectedHotel && /^[a-f0-9]{24}$/.test(legacyId)) {
    throw new Error('Use a hotel ID that differs from a 24-digit hexadecimal MongoDB ID.');
  }
  const images = [selectedImage(fields.hotelImage.value, selectedHotel?.images[0], `Illustrative photo for ${name}`)];
  if (selectedHotel) images.push(...selectedHotel.images.slice(1));
  const policies = {};
  for (const key of ['checkIn', 'checkOut', 'cancellation', 'pets', 'smoking']) {
    policies[key] = textValue(fields[key]);
  }
  return {
    legacyId, name, rooms, images, policies,
    destination: textValue(fields.destination), country: textValue(fields.country), type: textValue(fields.type),
    shortDescription: textValue(fields.shortDescription), description: textValue(fields.description),
    pricePerNight: fields.pricePerNight.valueAsNumber, currency: selectedHotel?.currency ?? 'USD',
    rating: fields.rating.valueAsNumber, reviewCount: fields.reviewCount.valueAsNumber,
    amenities: amenities(fields.amenities), maxGuests: Math.max(...rooms.map(room => room.maxGuests)),
    availability: {
      blackoutCycleDays: selectedHotel?.availability.blackoutCycleDays ?? 9999999,
      blackoutOffset: selectedHotel?.availability.blackoutOffset ?? 0,
      acceptingStays: fields.acceptingStays.checked,
    },
  };
}

async function saveHotel(event) {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  editorError.hidden = true;
  try {
    const hotel = readHotelForm();
    setBusy(true);
    const updated = await hotelRequest(selectedHotel ? 'PUT' : 'POST', selectedHotel?.id, hotel);
    // Clear filters so the saved row is immediately visible.
    search.value = '';
    destination.value = '';
    closeEditor();
    await refreshHotels(`${updated.name} saved.`);
    document.querySelector('#inventory-title').focus();
  } catch (error) {
    editorError.hidden = false;
    editorError.textContent = error.message;
    editorError.focus();
  } finally {
    setBusy(false);
  }
}

function confirmDelete(event) {
  deleteTarget = hotels.find(hotel => hotel.id === event.currentTarget.dataset.hotelId);
  if (!deleteTarget) return;
  deleteDialog.returnValue = '';
  document.querySelector('#delete-description').textContent = `Delete ${deleteTarget.name} from the demo catalog? This cannot be undone.`;
  deleteDialog.showModal();
}

async function deleteHotel() {
  if (deleteDialog.returnValue !== 'delete' || !deleteTarget) return;
  setBusy(true);
  status.textContent = 'Deleting hotel…';
  listError.textContent = '';
  try {
    await hotelRequest('DELETE', deleteTarget.id);
    if (selectedHotel?.id === deleteTarget.id) closeEditor();
    await refreshHotels(`${deleteTarget.name} deleted.`);
    document.querySelector('#inventory-title').focus();
  } catch (error) {
    status.textContent = '';
    listError.textContent = error.message;
    retry.hidden = false;
  } finally {
    setBusy(false);
    deleteTarget = null;
  }
}

search.addEventListener('input', renderHotels);
destination.addEventListener('change', renderHotels);
addHotel.addEventListener('click', startAdd);
retry.addEventListener('click', reloadCatalog);
document.querySelector('#cancel-edit').addEventListener('click', closeEditor);
document.querySelector('#add-room').addEventListener('click', addRoom);
form.addEventListener('submit', saveHotel);
deleteDialog.addEventListener('close', deleteHotel);
refreshHotels();

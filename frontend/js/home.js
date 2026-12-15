import { loadHotels, showHotelStatus } from './hotel-api.js';

'use strict';

const root = document.documentElement;
const themeToggle = document.querySelector('.theme-toggle');

function updateTheme(nextTheme) {
  root.dataset.theme = nextTheme;
  themeToggle.setAttribute('aria-pressed', String(nextTheme === 'dark'));
}

updateTheme(root.dataset.theme);
themeToggle.hidden = false;
function changeHomeTheme() {
  const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  updateTheme(nextTheme);
  saveTheme(nextTheme);
}

themeToggle.addEventListener('click', changeHomeTheme);

const bookingQuestion = document.querySelector('#booking-question');

function openBookingQuestion() {
  if (location.hash === '#booking-question') bookingQuestion.open = true;
}

openBookingQuestion();
window.addEventListener('hashchange', openBookingQuestion);

const reviews = [...document.querySelectorAll('[data-review]')];
const reviewGrid = document.querySelector('.review-grid');
const reviewDots = [...document.querySelectorAll('[data-review-page]')];
const reviewStatus = document.querySelector('#review-status');
let reviewPage = 2;

function showReviewPage(newPage) {
  reviewPage = (newPage + reviews.length) % reviews.length;
  const firstIndex = (reviewPage + reviews.length - 2) % reviews.length;
  const firstReview = reviews[firstIndex];
  const secondReview = reviews[(firstIndex + 1) % reviews.length];

  for (const review of reviews) {
    review.hidden = review !== firstReview && review !== secondReview;
  }
  // Move the visible cards to keep their order when wrapping around.
  reviewGrid.appendChild(firstReview);
  reviewGrid.appendChild(secondReview);
  for (const dot of reviewDots) {
    if (Number(dot.dataset.reviewPage) === reviewPage) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  }
  const firstName = firstReview.querySelector('h3').textContent;
  const secondName = secondReview.querySelector('h3').textContent;
  reviewStatus.textContent = `Showing reviews by ${firstName} and ${secondName}.`;
}

function previousReview() { showReviewPage(reviewPage - 1); }
function nextReview() { showReviewPage(reviewPage + 1); }
function selectReview(event) { showReviewPage(Number(event.currentTarget.dataset.reviewPage)); }

document.querySelector('.review-controls').hidden = false;
document.querySelector('.review-dots').hidden = false;
document.querySelector('.previous').addEventListener('click', previousReview);
document.querySelector('.next').addEventListener('click', nextReview);
for (const dot of reviewDots) dot.addEventListener('click', selectReview);

let locations = [];

const locationImage = document.querySelector('.location-image');
const locationTitle = document.querySelector('.location-title');
const locationStatus = document.querySelector('#location-status');
const leftPreview = document.querySelector('.preview-left');
const rightPreview = document.querySelector('.preview-right');
let locationIndex = 0;

function locationAt(index) {
  return locations[(index + locations.length) % locations.length];
}

function setPreview(button, place) {
  button.querySelector('img').src = place.path;
  button.setAttribute('aria-label', `Show ${place.title}`);
}

function showLocation(offset) {
  locationIndex = (locationIndex + offset + locations.length) % locations.length;
  const active = locationAt(locationIndex);
  locationImage.src = active.path;
  locationImage.alt = active.alt;
  locationImage.classList.toggle('is-cropped', active.cropped);
  locationTitle.textContent = active.title;
  setPreview(leftPreview, locationAt(locationIndex - 1));
  setPreview(rightPreview, locationAt(locationIndex + 1));
  locationStatus.textContent = `Showing ${active.title}.`;
}

async function loadLocationShowcase() {
  try {
    const hotels = await loadHotels({ showcase: 'true' });
    for (const hotel of hotels) {
      const card = hotel.showcase;
      if (!card || !Number.isInteger(card.order) || typeof card.title !== 'string' ||
          typeof card.path !== 'string' || typeof card.alt !== 'string' || typeof card.cropped !== 'boolean') {
        throw new Error('Unexpected showcase data.');
      }
      locations.push(card);
    }
    if (!locations.length) {
      showHotelStatus('There are no featured locations right now.');
      return;
    }
    locations.sort((first, second) => first.order - second.order);
    const featured = locations.findIndex(card => card.order === 1);
    if (featured >= 0) locationIndex = featured;
    showLocation(0);
    locationImage.hidden = false;
    leftPreview.disabled = locations.length < 2;
    rightPreview.disabled = locations.length < 2;
    showHotelStatus();
  } catch {
    showHotelStatus('Featured locations could not load.', true);
  }
}

loadLocationShowcase();
function previousLocation() { showLocation(-1); }
function nextLocation() { showLocation(1); }
leftPreview.addEventListener('click', previousLocation);
rightPreview.addEventListener('click', nextLocation);

const privacyButton = document.querySelector('#privacy-button');
const privacyDialog = document.querySelector('#privacy-dialog');

privacyButton.hidden = false;
privacyButton.addEventListener('click', () => privacyDialog.showModal());

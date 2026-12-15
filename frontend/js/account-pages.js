import { favoriteCount } from './catalog.js';
import { demoEmail, intendedPage, loginDemo, logoutDemo, registerDemo, resetProfile, saveProfile, travelPreferences } from './demo-auth.js';
import { clearFavorites, onFavoritesChange } from './catalog-storage.js';
import { listReservations, reservationGroup } from './reservation-storage.js';
import { node } from './catalog-ui.js';
import { feedback, message, openProtected } from './account-ui.js';

const params = new URLSearchParams(location.search);
const next = intendedPage(params.get('next'));
const returnQuery = '?' + new URLSearchParams({ next });

function signIn(form, email) {
  try {
    loginDemo(email, form.elements.remember.checked);
    location.assign(next);
  } catch (error) {
    feedback(form, error.message);
  }
}

function initLogin() {
  const form = document.querySelector('#login-form');
  document.querySelector('#register-link').href = 'register.html' + returnQuery;
  if (params.has('loggedOut')) message('You signed out of the demo account.');
  form.addEventListener('submit', event => {
    event.preventDefault();
    signIn(form, form.elements.email.value);
  });
  document.querySelector('#quick-login').addEventListener('click', () => signIn(form, demoEmail));
  document.querySelector('#forgot').addEventListener('click', () => document.querySelector('#recovery').showModal());
}

function initRegister() {
  const form = document.querySelector('#register-form');
  document.querySelector('#login-link').href = 'login.html' + returnQuery;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type=submit]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const user = await registerDemo(Object.fromEntries(new FormData(form)));
      loginDemo(user.email);
      const url = new URL(next, location.href);
      url.searchParams.set('registered', '1');
      location.assign(url);
    } catch (error) {
      feedback(form, error.message);
      submit.disabled = false;
    }
  });
}

function initProfile(user) {
  const form = document.querySelector('#profile-form');
  const theme = document.querySelector('#profile-theme');
  const reset = document.querySelector('#reset-dialog');
  for (const value of travelPreferences) form.elements.preference.append(new Option(value, value));
  let statsRequest = 0;
  async function stats() {
    const request = ++statsRequest;
    const counts = { upcoming: 0, past: 0, cancelled: 0 };
    let loaded = true;
    try {
      for (const reservation of await listReservations()) counts[reservationGroup(reservation)]++;
    } catch {
      loaded = false;
    }
    if (request !== statsRequest) return;
    const target = document.querySelector('[data-stats]');
    target.replaceChildren();
    for (const [key, value] of [
      ['Upcoming stays', counts.upcoming],
      ['Past stays', counts.past],
      ['Cancelled stays', counts.cancelled],
      ['Favorites', favoriteCount()],
    ]) {
      const line = node('div');
      const count = node('dd', loaded || key === 'Favorites' ? String(value) : 'Unavailable');
      if (key === 'Favorites') count.dataset.favoriteCount = '';
      line.append(node('dt', key), count);
      target.append(line);
    }
  }
  function fill(account) {
    document.querySelector('[data-profile-title]').textContent = account.firstName + ' ' + account.lastName;
    document.querySelector('[data-initials]').textContent = (account.firstName[0] + account.lastName[0]).toUpperCase();
    const date = new Date(account.createdAt);
    document.querySelector('[data-member]').textContent = Number.isFinite(date.getTime())
      ? 'Demo member since ' + new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(date) : 'Demo member';
    for (const key of ['firstName', 'lastName', 'email', 'country', 'phone', 'preference']) {
      form.elements[key].value = account[key] ?? '';
    }
    theme.value = document.documentElement.dataset.theme;
    stats();
  }
  function setTheme(value) {
    if (document.documentElement.dataset.theme !== value) document.querySelector('.theme-switch').click();
  }
  fill(user);
  theme.addEventListener('change', () => setTheme(theme.value));
  document.querySelector('.theme-switch').addEventListener('click', () => {
    theme.value = document.documentElement.dataset.theme;
  });
  onFavoritesChange(stats);
  window.addEventListener('storage', stats);
  document.querySelector('#profile-logout').addEventListener('click', () => {
    logoutDemo();
    location.assign('login.html?loggedOut=1');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      fill(saveProfile(Object.fromEntries(new FormData(form))));
      feedback(form);
      message('Your demo profile was saved.');
    } catch (error) {
      feedback(form, error.message);
    }
  });
  document.querySelector('#reset-profile').addEventListener('click', () => {
    reset.returnValue = '';
    reset.showModal();
  });
  reset.addEventListener('close', () => {
    if (reset.returnValue !== 'reset') return;
    try {
      const updated = resetProfile();
      clearFavorites();
      setTheme('light');
      fill(updated);
      feedback(form);
      message('Demo profile and favorites reset.');
    } catch (error) {
      feedback(form, error.message);
    }
  });
}

const page = document.body.dataset.page;
if (params.has('registered')) message('Your demo account is ready.');
if (page === 'login') initLogin();
if (page === 'register') initRegister();
if (page === 'profile') {
  const user = openProtected();
  if (user) initProfile(user);
}

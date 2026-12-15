const prefix = 'luxury-stays.account.v1.';
const sessionKey = 'luxury-stays.demo-session.v1';
export const demoEmail = 'traveler@example.com';
export const travelPreferences = ['City breaks', 'Beach escapes', 'Wellness', 'Family trips', 'Food and culture'];

function read(storage, key) {
  try {
    return JSON.parse(window[storage].getItem(key));
  } catch {
    return null;
  }
}

function remove(storage, key) {
  try {
    window[storage].removeItem(key);
  } catch {
    // Storage may be unavailable.
  }
}

export function demoAddress(value) {
  return /^[a-z0-9][a-z0-9._+-]{0,63}@example\.(com|org|net)$/.test(value);
}

function account(email) {
  if (!demoAddress(email)) return null;
  const record = read('localStorage', prefix + email);
  return record?.id === 'demo:' + email && record.email === email &&
    ['firstName', 'lastName', 'country', 'createdAt'].every(key => typeof record[key] === 'string' && record[key].trim()) ? record : null;
}

export function currentUser() {
  for (const storage of ['sessionStorage', 'localStorage']) {
    const session = read(storage, sessionKey);
    const user = session?.version === 1 && account(session.email);
    if (user) return user;
    remove(storage, sessionKey);
  }
  return null;
}

function cleanProfile(values) {
  const result = {};
  for (const [key, label] of [['firstName', 'First name'], ['lastName', 'Last name'], ['country', 'Country']]) {
    const value = values[key]?.trim() ?? '';
    if (value.length > 55 || !/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(value)) {
      throw new Error(label + ' must contain 1–55 letters, spaces or name punctuation.');
    }
    result[key] = value;
  }
  const phone = values.phone?.trim() ?? '';
  if (phone && !/^120255501\d\d$/.test(phone.replace(/[+() .-]/g, ''))) {
    throw new Error('Use a fictional number from +1 202-555-0100 to +1 202-555-0199.');
  }
  return { ...result, phone, preference: travelPreferences.includes(values.preference) ? values.preference : '' };
}

function store(record) {
  localStorage.setItem(prefix + record.email, JSON.stringify(record));
  return record;
}

export function registerDemo(values) {
  const email = values.email.trim().toLowerCase();
  if (!demoAddress(email)) throw new Error('Use a fictional address at example.com, example.org or example.net.');
  const create = () => {
    if (account(email) || email === demoEmail) throw new Error('A demo account already uses this email.');
    const profile = cleanProfile(values);
    return store({ ...profile, email, id: 'demo:' + email, createdAt: new Date().toISOString(), initialProfile: profile });
  };
  return navigator.locks ? navigator.locks.request(prefix + email, create) : Promise.resolve().then(create);
}

export function loginDemo(value, remember = false) {
  const email = value.trim().toLowerCase();
  if (!demoAddress(email)) throw new Error('Enter your fictional demo email.');
  let user = account(email);
  if (!user && email === demoEmail) {
    const profile = cleanProfile({ firstName: 'Avery', lastName: 'Example', country: 'United States' });
    user = store({ ...profile, email, id: 'demo:' + email, createdAt: new Date().toISOString(), initialProfile: profile });
  }
  if (!user) throw new Error('No demo account uses that email. Register or use the quick demo account.');
  remove('sessionStorage', sessionKey);
  remove('localStorage', sessionKey);
  window[remember ? 'localStorage' : 'sessionStorage'].setItem(sessionKey, JSON.stringify({ version: 1, email }));
  return user;
}

export function logoutDemo() {
  remove('sessionStorage', sessionKey);
  remove('localStorage', sessionKey);
}

export function saveProfile(values) {
  const user = currentUser();
  if (!user) throw new Error('Sign in again to edit your profile.');
  return store({ ...user, ...cleanProfile(values) });
}

export function resetProfile() {
  const user = currentUser();
  if (!user) throw new Error('Sign in again to reset your profile.');
  return store({ ...user, ...cleanProfile(user.initialProfile ?? user) });
}

export function intendedPage(value) {
  if (typeof value !== 'string') return 'profile.html';
  const match = /^(profile|reservations|favorites)\.html(\?[^#]*)?$/.exec(value);
  if (!match) return 'profile.html';
  // Work only with the matched local filename. Never resolve input as a URL.
  const query = new URLSearchParams(match[2]);
  return match[1] + '.html' + (query.size ? '?' + query.toString() : '');
}

export function requireUser() {
  const user = currentUser();
  if (!user) {
    const next = location.pathname.split('/').at(-1) + location.search;
    location.replace('login.html?' + new URLSearchParams({ next: intendedPage(next) }));
  }
  return user;
}

import { currentUser, logoutDemo, requireUser } from './demo-auth.js';

export function feedback(container, message = '') {
  const error = container.querySelector('[data-error]');
  error.textContent = message;
  error.hidden = !message;
}

export function message(text) {
  const toast = document.querySelector('[data-toast]');
  toast.textContent = text;
  toast.hidden = false;
}

export function openProtected() {
  const user = requireUser();
  if (!user) return null;
  const page = document.querySelector('[data-protected]');
  function check() {
    if (currentUser()?.id === user.id) return;
    page.hidden = true;
    if (requireUser()) location.reload();
  }
  window.addEventListener('pageshow', check);
  window.addEventListener('storage', check);
  page.hidden = false;
  return user;
}

export function initAccountNav() {
  const element = document.createElement('details');
  element.className = 'account-menu';
  const summary = document.createElement('summary');
  summary.textContent = 'Account';
  const menu = document.createElement('div');
  menu.className = 'account-menu-links';
  function render() {
    const user = currentUser();
    menu.replaceChildren();
    const links = user
      ? [['User profile', 'profile.html'], ['My Reservations', 'reservations.html']]
      : [['Log in', 'login.html'], ['Register', 'register.html']];
    links.push(['Manage Hotels', 'manage-hotels.html']);
    for (const [label, href] of links) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      menu.append(link);
    }
    if (user) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Log out';
      button.addEventListener('click', () => {
        logoutDemo();
        location.assign('login.html?loggedOut=1');
      });
      menu.append(button);
    }
  }
  render();
  element.append(summary, menu);
  document.querySelector('.topbar-inner').append(element);
  document.addEventListener('click', event => {
    if (!element.contains(event.target)) element.open = false;
  });
  element.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      element.open = false;
      summary.focus();
    }
  });
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
  window.addEventListener('storage', render);
}

import { currentUser, demoAddress } from './demo-auth.js';
import { getReservation, newReservationId, validBookingReference, validReservationId } from './reservation-storage.js';

const ticketPrefix = 'luxury-stays.support.v1.';
const categories = {
  booking: 'Booking and reservations',
  payment: 'Payment and pricing',
  changes: 'Modification and cancellation',
  facilities: 'Hotel facilities',
  account: 'Account management',
  general: 'General questions',
};

function initContact() {
  const form = document.querySelector('#contact-form');
  const fields = form.elements;
  const profileButton = document.querySelector('#use-demo-profile');
  const error = document.querySelector('#contact-error');
  const success = document.querySelector('#contact-success');
  let accountId;

  function syncIdentity() {
    const user = currentUser();
    const activeId = user ? user.id : null;
    if (activeId !== accountId) {
      accountId = activeId;
      form.reset();
      showFieldErrors({});
      error.hidden = true;
      success.hidden = true;
      fillBookingReference();
    }
    profileButton.hidden = !user;
    renderTickets(accountId);
  }

  async function fillBookingReference() {
    const bookingId = new URLSearchParams(location.search).get('booking');
    if (!bookingId) return;
    const identity = accountId;
    try {
      const reservation = await getReservation(bookingId);
      if (reservation && identity === accountId && !fields.reference.value) {
        fields.reference.value = reservation.reference;
        fields.category.value = 'booking';
      }
    } catch {
      // A guest can still enter their booking reference manually.
    }
  }

  function useProfile() {
    const user = currentUser();
    if (!user) return;
    fields.fullName.value = user.firstName + ' ' + user.lastName;
    fields.email.value = user.email;
    setFieldError('fullName', '');
    setFieldError('email', '');
  }

  function setFieldError(name, message) {
    const field = fields[name];
    const note = document.getElementById(field.getAttribute('aria-describedby'));
    note.textContent = message;
    note.hidden = !message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function showFieldErrors(messages) {
    for (const name of ['fullName', 'email', 'subject', 'category', 'reference', 'message']) {
      setFieldError(name, messages[name] || '');
    }
  }

  function readMessage() {
    return {
      fullName: fields.fullName.value.trim(),
      email: fields.email.value.trim().toLowerCase(),
      subject: fields.subject.value.trim(),
      category: fields.category.value,
      reference: fields.reference.value.trim().toUpperCase(),
      message: fields.message.value.trim(),
    };
  }

  function validateMessage(values) {
    const messages = {};
    if (values.fullName.length < 2 || values.fullName.length > 80) messages.fullName = 'Enter a fictional name of 2–80 characters.';
    if (!fields.email.validity.valid || !demoAddress(values.email)) messages.email = 'Enter a fictional email at example.com, example.net, or example.org.';
    if (values.subject.length < 4 || values.subject.length > 100) messages.subject = 'Enter a subject of 4–100 characters.';
    if (!Object.hasOwn(categories, values.category)) messages.category = 'Choose a message category.';
    if (values.reference && !validBookingReference(values.reference)) {
      messages.reference = 'Enter a full Luxury Stays booking reference or leave this blank.';
    }
    if (values.message.length < 10 || values.message.length > 1500) messages.message = 'Enter a message of 10–1500 characters.';
    return messages;
  }

  function submitMessage(event) {
    event.preventDefault();
    syncIdentity();
    const values = readMessage();
    const messages = validateMessage(values);
    showFieldErrors(messages);
    error.hidden = true;
    success.hidden = true;
    const invalidFields = Object.keys(messages);
    if (invalidFields.length) {
      error.textContent = 'Review the highlighted fields before saving your request.';
      error.hidden = false;
      fields[invalidFields[0]].focus();
      return;
    }

    try {
      const id = newReservationId();
      // Store the request and owner, leaving the example contact fields out.
      const ticket = {
        reference: 'LS-SUPPORT-' + id.toUpperCase(),
        accountId,
        subject: values.subject,
        category: values.category,
        message: values.message,
        bookingReference: values.reference,
        createdAt: new Date().toISOString(),
        status: 'Saved locally',
      };
      localStorage.setItem(ticketPrefix + id, JSON.stringify(ticket));
      form.reset();
      success.textContent = 'Demo request saved in this browser. Reference: ' + ticket.reference + '. No message was sent.';
      success.hidden = false;
      renderTickets(accountId);
    } catch {
      error.textContent = 'Your request could not be saved. Check that browser storage is available and try again.';
      error.hidden = false;
    }
  }

  syncIdentity();
  profileButton.addEventListener('click', useProfile);
  form.addEventListener('submit', submitMessage);
  window.addEventListener('storage', syncIdentity);
  window.addEventListener('pageshow', syncIdentity);
}

function readTickets(accountId) {
  const tickets = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(ticketPrefix)) continue;
    const id = key.slice(ticketPrefix.length);
    if (!validReservationId(id)) continue;
    let ticket;
    try {
      ticket = JSON.parse(localStorage.getItem(key));
    } catch {
      continue;
    }
    if (!ticket || ticket.accountId !== accountId || ticket.reference !== 'LS-SUPPORT-' + id.toUpperCase()) continue;
    if (typeof ticket.subject !== 'string' || typeof ticket.message !== 'string' || typeof ticket.bookingReference !== 'string') continue;
    if (!Object.hasOwn(categories, ticket.category) || ticket.status !== 'Saved locally' || !Number.isFinite(Date.parse(ticket.createdAt))) continue;
    tickets.push(ticket);
  }
  tickets.sort(compareTicketDates);
  return tickets;
}

function compareTicketDates(first, second) {
  return Date.parse(second.createdAt) - Date.parse(first.createdAt);
}

function renderTickets(accountId) {
  const list = document.querySelector('#support-tickets');
  const empty = document.querySelector('#tickets-empty');
  const error = document.querySelector('#tickets-error');
  const scope = document.querySelector('#ticket-scope');
  scope.textContent = accountId ? 'Requests saved by your active demo account on this browser.' : 'Guest requests saved on this browser. Sign in to view your account requests.';
  list.replaceChildren();
  error.hidden = true;
  try {
    const tickets = readTickets(accountId);
    empty.hidden = tickets.length > 0;
    for (const ticket of tickets) {
      const card = document.createElement('details');
      card.className = 'ticket-card';
      const subject = document.createElement('summary');
      subject.textContent = ticket.subject;
      const meta = document.createElement('p');
      meta.textContent = categories[ticket.category] + ' · ' + new Date(ticket.createdAt).toLocaleDateString() + ' · ' + ticket.status;
      const reference = document.createElement('p');
      reference.textContent = ticket.reference;
      const message = document.createElement('p');
      message.className = 'ticket-message';
      message.textContent = ticket.message;
      card.append(subject, meta, reference);
      if (ticket.bookingReference) {
        const booking = document.createElement('p');
        booking.textContent = 'Booking reference: ' + ticket.bookingReference;
        card.appendChild(booking);
      }
      card.appendChild(message);
      list.appendChild(card);
    }
  } catch {
    empty.hidden = true;
    error.hidden = false;
  }
}

function initHelp() {
  const search = document.querySelector('#faq-search');
  const buttons = document.querySelectorAll('#faq-categories button');
  const questions = document.querySelectorAll('.support-faq details');
  const count = document.querySelector('#faq-count');
  const empty = document.querySelector('#faq-empty');
  let category = 'all';

  function filterQuestions() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    let visible = 0;
    for (const question of questions) {
      const text = question.textContent.toLowerCase();
      let matches = category === 'all' || question.dataset.topic === category;
      for (const term of terms) {
        if (!text.includes(term)) matches = false;
      }
      question.hidden = !matches;
      if (matches) visible++;
    }
    count.textContent = visible + (visible === 1 ? ' question' : ' questions');
    empty.hidden = visible > 0;
  }

  function chooseCategory(event) {
    category = event.currentTarget.dataset.category;
    updateCategoryButtons();
    filterQuestions();
  }

  function updateCategoryButtons() {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }

  function clearFilters() {
    category = 'all';
    search.value = '';
    updateCategoryButtons();
    filterQuestions();
    search.focus();
  }

  for (const button of buttons) button.addEventListener('click', chooseCategory);
  search.addEventListener('input', filterQuestions);
  document.querySelector('#clear-faq').addEventListener('click', clearFilters);
  filterQuestions();
}

if (document.body.dataset.page === 'contact') initContact();
if (document.body.dataset.page === 'help') initHelp();

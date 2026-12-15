import { today } from './catalog-search.js';

function updateCheckoutMinimum(form) {
  const fields = form.elements;
  fields.checkOut.min = fields.checkIn.value || today();
}

export function listenForDateChanges(form) {
  function checkInChanged() {
    updateCheckoutMinimum(form);
  }
  form.elements.checkIn.addEventListener('change', checkInChanged);
}

export function fillStayForm(form, stay) {
  form.elements.checkIn.min = today();
  for (const key of ['checkIn', 'checkOut', 'adults', 'children']) {
    form.elements[key].value = stay[key];
  }
  updateCheckoutMinimum(form);
}

export function formStay(form, destination) {
  const fields = form.elements;
  return { destination, checkIn: fields.checkIn.value, checkOut: fields.checkOut.value,
    adults: fields.adults.value ? Number(fields.adults.value) : NaN, children: fields.children.value ? Number(fields.children.value) : NaN };
}

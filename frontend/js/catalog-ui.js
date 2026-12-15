export function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `../assets/icons/catalog.svg#${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

export function image(photo, eager = false) {
  const element = node('img');
  element.alt = photo.alt;
  element.loading = eager ? 'eager' : 'lazy';
  element.src = `../${photo.path}`;
  return element;
}

export function money(amount, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function amenitiesList(list, amenities) {
  list.replaceChildren();
  for (const amenity of amenities) {
    list.appendChild(node('li', amenity));
  }
}

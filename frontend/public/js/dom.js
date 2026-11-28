// Small DOM helpers. Everything is built with createElement / textContent,
// so text typed by the user is never interpreted as HTML.

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in el) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export const $ = (selector) => document.querySelector(selector);

export function replace(container, ...children) {
  container.replaceChildren(
    ...children
      .flat(Infinity)
      .filter((child) => child !== null && child !== undefined && child !== false)
      .map((child) => (child instanceof Node ? child : document.createTextNode(String(child)))),
  );
}

/** Number input bound to a setter. Blank -> null. */
export function numberInput({ value, label, onValue, onCommit, min = 0, step = 'any', placeholder = '', disabled = false }) {
  const input = h('input', {
    type: 'number',
    inputMode: 'decimal',
    min: String(min),
    step: String(step),
    placeholder,
    disabled,
    'aria-label': label,
    value: value === null || value === undefined ? '' : String(value),
  });
  input.addEventListener('input', () => {
    const bad = input.validity.badInput;
    input.classList.toggle('is-invalid', bad);
    if (bad) return;
    const n = input.value === '' ? null : Number(input.value);
    onValue(Number.isFinite(n) ? n : null);
  });
  if (onCommit) input.addEventListener('change', onCommit);
  return input;
}

export function textInput({ value, label, onValue, onCommit, placeholder = '', maxLength = 120 }) {
  const input = h('input', { type: 'text', value: value || '', placeholder, maxLength, 'aria-label': label });
  input.addEventListener('input', () => onValue(input.value));
  if (onCommit) input.addEventListener('change', onCommit);
  return input;
}

/** Select bound to a setter. options: [{ value, label, title }] - values can be of any type. */
export function selectInput({ value, label, options, onValue, disabled = false }) {
  const select = h(
    'select',
    { 'aria-label': label, disabled },
    options.map((o, i) => h('option', { value: String(i), title: o.title, selected: o.value === value }, o.label)),
  );
  select.addEventListener('change', () => onValue(options[Number(select.value)].value));
  return select;
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', null, label), control, hint ? h('small', null, hint) : null);
}

export function chip(text, tone, title) {
  return h('span', { class: 'chip', dataset: tone ? { tone } : {}, title }, text);
}

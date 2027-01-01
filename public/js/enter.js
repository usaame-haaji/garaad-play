import { el, key, toast } from './el.js';

/** Asks for a nickname once. Nothing else is asked. */
export function enter(app, then, label = 'Gal') {
  const name = el('input', { name: 'name', maxLength: 14, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: false, required: true, placeholder: 'Tusaale: Xamse' });
  const adult = el('input', { type: 'checkbox', name: 'adult' });
  return el('form', {
    className: 'enter',
    onsubmit: async (event) => {
      event.preventDefault();
      if (!adult.checked) { toast('Marka hore xaqiiji inaad 18 jirsatay.'); adult.focus(); return; }
      if (await app.enter(name.value, true)) then();
    },
  },
  el('label', {}, el('span', { textContent: 'Naanaystaada' }), name),
  el('label', { className: 'check' }, adult, el('span', { textContent: 'Waxaan jiraa 18 sano ama ka badan' })),
  key(label, null, { look: 'mango', type: 'submit', className: 'big' }));
}

/** A window over the page. `make` gets a function that closes it. */
export function dialog(title, make) {
  const box = el('dialog', { 'aria-label': title, onclose: () => box.remove(), onclick: (event) => { if (event.target === box) box.close(); } });
  box.append(el('div', { className: 'box' },
    el('button', { type: 'button', className: 'x', 'aria-label': 'Xir', textContent: '✕', onclick: () => box.close() }),
    el('h2', { textContent: title }), ...[make(() => box.close())].flat()));
  document.body.append(box);
  box.showModal();
  return box;
}

/** Five boxes for the code of a room. */
export function codeForm(app, done) {
  const input = el('input', {
    inputMode: 'numeric', autocomplete: 'off', maxLength: 5, 'aria-label': "Code-ka, 5 god",
    oninput: () => { input.value = input.value.replace(/\D/g, '').slice(0, 5); show(); },
    // A whole link or "252-12345" may be pasted too.
    onpaste: (event) => {
      const found = /(\d{5})\D*$/.exec(event.clipboardData?.getData('text') ?? '');
      if (found) { event.preventDefault(); [, input.value] = found; show(); }
    },
  });
  const cells = Array.from({ length: 5 }, () => el('b'));
  const show = () => cells.forEach((cell, at) => { cell.textContent = input.value[at] ?? ''; cell.classList.toggle('next', at === Math.min(4, input.value.length)); });
  show();
  return el('form', { className: 'codeform', onsubmit: (event) => {
    event.preventDefault();
    if (input.value.length !== 5) { toast('Code-ku waa 5 god.'); input.focus(); return; }
    done?.();
    app.go(`/r/${input.value}`);
  } }, el('label', { className: 'cells' }, input, cells), key('Ku biir', null, { look: 'mango', type: 'submit', className: 'big' }));
}

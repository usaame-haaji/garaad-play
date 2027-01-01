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
  key(label, null, { look: 'yellow', type: 'submit', className: 'big' }));
}

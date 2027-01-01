/** Sums and number rows, made fresh each time, in both languages. The first answer is the right one. */
export function makeSum(random = Math.random) {
  const from = (least, most) => least + Math.floor(random() * (most - least + 1));
  const kinds = [
    () => { const a = from(12, 180); const b = from(11, 140); return [`${a} + ${b} = ?`, null, a + b]; },
    () => { const a = from(60, 400); const b = from(11, 58); return [`${a} - ${b} = ?`, null, a - b]; },
    () => { const a = from(3, 12); const b = from(11, 49); return [`${a} × ${b} = ?`, null, a * b]; },
    () => { const b = from(3, 12); const answer = from(8, 60); return [`${answer * b} ÷ ${b} = ?`, null, answer]; },
    () => { const a = from(3, 90); const step = from(3, 17); const row = [0, 1, 2, 3].map((i) => a + i * step).join(', '); return [`What comes next? ${row}, ...`, `Maxaa xiga? ${row}, ...`, a + 4 * step]; },
    () => { const a = from(2, 9); const row = [1, 2, 4, 8].map((i) => a * i).join(', '); return [`What comes next? ${row}, ...`, `Maxaa xiga? ${row}, ...`, a * 16]; },
    () => { const camels = from(12, 90); const sold = from(3, 11); return [`A herder has ${camels} camels and sells ${sold}. How many are left?`, `Geeljire wuxuu leeyahay ${camels} geel, ${sold} ayuuna iibiyay. Immisa ayaa u haray?`, camels - sold]; },
    () => { const half = from(20, 400); return [`What is half of ${half * 2}?`, `${half * 2} kala badhkeed waa immisa?`, half]; },
    () => { const ten = from(2, 9) * 10; const of = from(2, 30) * 10; return [`What is ${ten}% of ${of}?`, `${ten}% ee ${of} waa immisa?`, (ten * of) / 100]; },
  ];
  const [en, so, answer] = kinds[Math.floor(random() * kinds.length)]();
  const options = [answer];
  while (options.length < 4) {
    const near = answer + from(1, Math.max(4, Math.min(12, Math.round(answer / 8)))) * (random() < 0.5 ? -1 : 1);
    if (near >= 0 && !options.includes(near)) options.push(near);
  }
  const texts = options.map(String);
  return { en: { text: en, options: texts }, so: { text: so ?? en, options: texts } };
}

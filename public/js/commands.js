/** Commands as they were on Discord: ?quiz 10, ?cf 50 m. Returns what to do, or null. */
const whole = (text) => (/^\d{1,6}$/.test(text ?? '') ? Number(text) : undefined);

export function parse(input) {
  const [first = '', ...rest] = input.trim().toLowerCase().replace(/,/g, '').replace(/^\?\s*/, '').split(/\s+/);
  const amount = whole(rest.find((word) => whole(word) !== undefined));
  const side = rest.find((word) => ['m', 'x', 'madax', 'xarash'].includes(word))?.[0];
  switch (first) {
    case 'quiz': case 'q': case 'duel': return { open: 'quiz', count: amount };
    case 'tiro': return { open: 'tiro', count: amount };
    case 'solo': case 's': return { open: 'quiz', solo: true, count: amount };
    case 'cf': return amount && side ? { act: 'flip', amount, side } : { go: 'flip' };
    case 'slots': return amount ? { act: 'slots', amount } : { go: 'slots' };
    case 'shaqo': case 'work': return { act: 'work' };
    case 'today': case 'maanta': return { act: 'today' };
    case 'd': return amount ? { act: 'put', amount } : { go: 'bank' };
    case 'w': return amount ? { act: 'take', amount } : { go: 'bank' };
    case 'miino': return { go: 'mine' };
    case 'jeeb': case 'bank': case 'p': case 'profile': return { go: 'bank' };
    case 'rich': case 'top': case 'topiq': case 'rob': case 'give': return { go: 'top' };
    case 'help': case 'caawi': return { go: 'help' };
    default: return /^\d{5}$/.test(first) ? { room: first } : null;
  }
}

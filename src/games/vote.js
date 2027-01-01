/** Votes: { who: whom }. Whoever has the most is chosen. Nobody is when two have as many, or when most people skipped. */
export function chosen(votes, weight = () => 1) {
  const sum = new Map();
  for (const [by, whom] of Object.entries(votes)) sum.set(whom, (sum.get(whom) ?? 0) + weight(by));
  const [first, second] = [...sum].sort((a, b) => b[1] - a[1]);
  return !first || first[0] === 'skip' || (second && second[1] === first[1]) ? null : first[0];
}

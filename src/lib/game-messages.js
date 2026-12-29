export function captureMessages(event, players = []) {
  const name = seat => players[seat]?.name || 'Oyuncu';
  const owner = value => {
    const letters = value.toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü]/g, '');
    const vowels = letters.match(/[aeıioöuü]/g);
    const last = vowels?.at(-1) || 'i';
    const suffix = 'aı'.includes(last) ? 'ın' : 'ou'.includes(last) ? 'un' : 'öü'.includes(last) ? 'ün' : 'in';
    return `${value}’${/[aeıioöuü]$/.test(letters) ? 'n' : ''}${suffix}`;
  };
  const victims = new Map();
  for (const hit of event.capture || []) victims.set(hit.seat, (victims.get(hit.seat) || 0) + 1);
  return [...victims].map(([seat, count]) => ({
    system: true,
    kind: 'capture',
    text: `${name(event.seat)}, ${owner(name(seat))} ${count > 1 ? `${count} piyonunu` : 'piyonunu'} yedi.`
  }));
}

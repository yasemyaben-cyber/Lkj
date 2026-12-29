export const LEAGUES = [{
  name: 'Bronz',
  min: 0,
  color: '#d99a62'
}, {
  name: 'Gümüş',
  min: 100,
  color: '#d5e4f5'
}, {
  name: 'Altın',
  min: 300,
  color: '#ffd35b'
}, {
  name: 'Elmas',
  min: 600,
  color: '#70dfff'
}, {
  name: 'Kraliyet',
  min: 1000,
  color: '#c4a0ff'
}];
export function leagueFor(rating = 0) {
  return [...LEAGUES].reverse().find(l => rating >= l.min) || LEAGUES[0];
}

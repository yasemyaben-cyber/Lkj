export const GIFTS = Object.freeze([{
  id: 'rose',
  name: 'Gül',
  price: 25,
  effect: 'petals'
}, {
  id: 'tea',
  name: 'Çay',
  price: 50,
  effect: 'steam'
}, {
  id: 'surprise',
  name: 'Sürpriz',
  price: 100,
  effect: 'ribbons'
}, {
  id: 'trophy',
  name: 'Kupa',
  price: 150,
  effect: 'laurel'
}, {
  id: 'diamond',
  name: 'Elmas',
  price: 250,
  effect: 'shimmer'
}, {
  id: 'poop',
  name: 'Bok',
  price: 75,
  effect: 'mischief'
}, {
  id: 'rocket',
  name: 'Roket',
  price: 200,
  effect: 'launch'
}, {
  id: 'sportscar',
  name: 'Spor Araba',
  price: 750,
  effect: 'turbo'
}, {
  id: 'crown',
  name: 'Taç',
  price: 500,
  effect: 'royal'
}]);
export const giftById = id => GIFTS.find(g => g.id === id);

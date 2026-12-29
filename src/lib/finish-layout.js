export function finishPosition(seat, token, count = 4, playerCount = 4) {
  if (playerCount > 4) {
    const a = -Math.PI / 2 + seat * Math.PI / 3 + (token - (count - 1) / 2) * Math.PI / 12;
    return {
      cx: 7.5 + Math.cos(a) * 1.8,
      cy: 7.5 + Math.sin(a) * 1.8
    };
  }
  const along = count === 2 ? 6.9 + token * 1.2 : 6.6 + token * .6;
  return [{
    cx: 6.25,
    cy: along
  }, {
    cx: along,
    cy: 6.25
  }, {
    cx: 8.75,
    cy: along
  }, {
    cx: along,
    cy: 8.75
  }][seat];
}

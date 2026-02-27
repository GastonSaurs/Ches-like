// =============================================================================
// SPRITES.JS - SVG Sprite Preloader
// =============================================================================
// Preloads all piece SVG assets into Image objects so they can be drawn
// onto the canvas with ctx.drawImage().
//
// Usage:
//   preloadSprites(callback)  -- call on page load, callback fires when done
//   getSprite(typeKey)        -- returns an Image or null

const SPRITE_CACHE = {};

const SPRITE_KEYS = [
  'warrior',
  'knight',
  'shield_guardian',
  'berserker',
  'archer',
  'sniper',
  'catapult',
  'mage',
  'rogue',
  'priest',
  'paladin',
  'assassin',
];

function preloadSprites(callback) {
  let remaining = SPRITE_KEYS.length;

  function onDone() {
    remaining--;
    if (remaining <= 0) callback();
  }

  for (const key of SPRITE_KEYS) {
    const img = new Image();
    img.onload  = onDone;
    img.onerror = onDone; // still call back even if an SVG fails to load
    img.src = `assets/${key}.svg`;
    SPRITE_CACHE[key] = img;
  }
}

function getSprite(typeKey) {
  return SPRITE_CACHE[typeKey] || null;
}

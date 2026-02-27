// =============================================================================
// PIECES.JS - Custom Piece Definitions
// =============================================================================
// To add a new piece, add an entry to the PIECE_REGISTRY object below.
//
// Each piece definition has:
//   name        : Display name
//   cost        : Draft point cost
//   symbol      : Single character shown on board (emoji or letter)
//   color       : CSS color for the piece icon
//   maxHp       : Starting hit points
//   attack      : Base attack damage
//   moveRange   : Max squares per move (Manhattan distance, 0 = can't move)
//   attackRange : 1 = melee (must be adjacent), 2+ = ranged
//   attackShape : 'any' | 'line' | 'diagonal' | 'cross' | 'nova'
//                 'any'      - attack any square within range
//                 'line'     - attack along straight lines (horiz/vert)
//                 'diagonal' - attack along diagonals only
//                 'cross'    - attack along straight lines AND diagonals
//                 'nova'     - attack all squares within range simultaneously (AOE)
//   moveShape   : 'walk' | 'jump' | 'slide'
//                 'walk'  - moves step by step, blocked by pieces (like bishop/rook)
//                 'jump'  - can jump over pieces (like a knight)
//                 'slide' - moves any direction but blocked by pieces
//   canMoveAndAttack : true = can move AND attack in same turn, false = one or the other
//   special     : optional function(gameState, piece, target) called on attack
//
// attackRange vs moveRange are both in Chebyshev distance (max of row/col diff),
// EXCEPT for 'line'/'diagonal' shapes which use the natural sliding range.
//
// =============================================================================

const PIECE_REGISTRY = {

  // ---- MELEE FIGHTERS ----

  warrior: {
    name: 'Warrior',
    cost: 3,
    symbol: '⚔️',
    color: '#e74c3c',
    maxHp: 8,
    attack: 3,
    moveRange: 3,
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Sturdy melee fighter. High HP and decent attack.',
  },

  knight: {
    name: 'Knight',
    cost: 4,
    symbol: '🗡️',
    color: '#8e44ad',
    maxHp: 6,
    attack: 4,
    moveRange: 0,       // Uses special L-shaped jump movement
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'knight', // Special: L-shaped like chess knight
    canMoveAndAttack: false,
    description: 'Leaps in an L-shape. Can jump over other pieces.',
  },

  shield_guardian: {
    name: 'Shield Guardian',
    cost: 5,
    symbol: '🛡️',
    color: '#2980b9',
    maxHp: 14,
    attack: 2,
    moveRange: 2,
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Very high HP tank. Slow but hard to kill.',
  },

  berserker: {
    name: 'Berserker',
    cost: 4,
    symbol: '💢',
    color: '#c0392b',
    maxHp: 5,
    attack: 6,
    moveRange: 3,
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'walk',
    canMoveAndAttack: true,   // Can move AND attack in same turn
    description: 'Fast and hits hard, but fragile. Can move and attack.',
  },

  // ---- RANGED ATTACKERS ----

  archer: {
    name: 'Archer',
    cost: 4,
    symbol: '🏹',
    color: '#27ae60',
    maxHp: 4,
    attack: 3,
    moveRange: 2,
    attackRange: 4,     // Can shoot up to 4 squares away
    attackShape: 'any', // Can shoot in any direction
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Ranged unit. Shoots up to 4 squares in any direction.',
  },

  sniper: {
    name: 'Sniper',
    cost: 5,
    symbol: '🎯',
    color: '#16a085',
    maxHp: 3,
    attack: 5,
    moveRange: 1,
    attackRange: 7,     // Can shoot almost anywhere on the board
    attackShape: 'line', // Must shoot in straight lines only
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Extreme range on straight lines. Very fragile.',
  },

  catapult: {
    name: 'Catapult',
    cost: 6,
    symbol: '💣',
    color: '#d35400',
    maxHp: 5,
    attack: 4,
    moveRange: 1,
    attackRange: 5,
    attackShape: 'nova', // AOE: hits all enemies within range on attack
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Siege weapon. AOE attack hits ALL enemies in range. Slow.',
  },

  // ---- SUPPORT / UTILITY ----

  mage: {
    name: 'Mage',
    cost: 5,
    symbol: '🔮',
    color: '#9b59b6',
    maxHp: 3,
    attack: 4,
    moveRange: 2,
    attackRange: 3,
    attackShape: 'cross', // Attacks along lines and diagonals
    moveShape: 'walk',
    canMoveAndAttack: false,
    description: 'Ranged magic. Attacks along straight lines and diagonals.',
  },

  rogue: {
    name: 'Rogue',
    cost: 4,
    symbol: '🗝️',
    color: '#7f8c8d',
    maxHp: 4,
    attack: 3,
    moveRange: 4,
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'jump',  // Can jump over pieces when moving
    canMoveAndAttack: true,
    description: 'Highly mobile. Jumps over pieces. Move and attack.',
  },

  priest: {
    name: 'Priest',
    cost: 3,
    symbol: '✨',
    color: '#f39c12',
    maxHp: 4,
    attack: 1,
    moveRange: 2,
    attackRange: 3,
    attackShape: 'any',
    moveShape: 'walk',
    canMoveAndAttack: false,
    healAmount: 3,      // Custom property used by special
    description: 'Heals a friendly piece for 3 HP instead of attacking.',
    // special is called when this piece "attacks": if target is friendly, heal instead
    special: function(gameState, piece, targetSquare) {
      const target = gameState.getPieceAt(targetSquare.row, targetSquare.col);
      if (target && target.player === piece.player) {
        const healAmt = piece.definition.healAmount;
        target.hp = Math.min(target.hp + healAmt, target.definition.maxHp);
        return { type: 'heal', amount: healAmt, targetPiece: target };
      }
      return null; // fall through to normal attack
    },
  },

  // ---- ADVANCED PIECES ----

  paladin: {
    name: 'Paladin',
    cost: 7,
    symbol: '⚜️',
    color: '#f1c40f',
    maxHp: 10,
    attack: 3,
    moveRange: 3,
    attackRange: 2,     // Short ranged holy strike
    attackShape: 'any',
    moveShape: 'walk',
    canMoveAndAttack: true,
    description: 'Tough knight. Can move and attack. Short ranged strike.',
  },

  assassin: {
    name: 'Assassin',
    cost: 6,
    symbol: '🌑',
    color: '#2c3e50',
    maxHp: 3,
    attack: 8,
    moveRange: 5,
    attackRange: 1,
    attackShape: 'any',
    moveShape: 'jump',
    canMoveAndAttack: true,
    description: 'Extreme mobility. Backstab deals +5 dmg. Head-on takes -3 dmg.',
    // Positional damage modifier: bonus from behind, penalty from front
    onAttack: function(attacker, defender) {
      const f = defender.facing || 'down';
      const dr = attacker.row - defender.row;
      const dc = attacker.col - defender.col;
      let behind = false, front = false;
      if      (f === 'up')    { behind = dr > 0;  front = dr < 0; }
      else if (f === 'down')  { behind = dr < 0;  front = dr > 0; }
      else if (f === 'left')  { behind = dc > 0;  front = dc < 0; }
      else if (f === 'right') { behind = dc < 0;  front = dc > 0; }
      if (behind) return { damageBonus: 5,  log: 'Backstab! Assassin struck from behind! (+5 dmg)' };
      if (front)  return { damageBonus: -3, log: 'Head-on attack — target was ready. (-3 dmg)' };
      return { damageBonus: 0, log: null };
    },
  },

};

// =============================================================================
// MOVEMENT HELPERS - used by game.js to compute valid squares
// These translate piece definitions into actual board squares.
// =============================================================================

/**
 * Returns all squares a piece can MOVE to from (row, col).
 * board is a 2D array (8x8), each cell is null or a piece object.
 */
function getValidMoveSquares(piece, row, col, board) {
  const def = piece.definition;
  const squares = [];

  if (def.moveShape === 'knight') {
    const offsets = [
      [-2,-1],[-2,1],[-1,-2],[-1,2],
      [1,-2],[1,2],[2,-1],[2,1]
    ];
    for (const [dr, dc] of offsets) {
      const r = row + dr, c = col + dc;
      if (inBounds(r, c) && (!board[r][c] || board[r][c].player !== piece.player)) {
        squares.push({ row: r, col: c });
      }
    }
    return squares;
  }

  if (def.moveShape === 'jump') {
    // Can jump anywhere within moveRange, ignoring blockers
    const range = def.moveRange;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const dist = Math.max(Math.abs(r - row), Math.abs(c - col));
        if (dist > 0 && dist <= range) {
          if (!board[r][c] || board[r][c].player !== piece.player) {
            squares.push({ row: r, col: c });
          }
        }
      }
    }
    return squares;
  }

  // 'walk' and 'slide' - blocked by pieces
  const range = def.moveRange;
  const directions = [
    [-1,0],[1,0],[0,-1],[0,1],
    [-1,-1],[-1,1],[1,-1],[1,1]
  ];
  for (const [dr, dc] of directions) {
    for (let step = 1; step <= range; step++) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (!inBounds(r, c)) break;
      if (board[r][c]) {
        // Occupied: can attack if enemy, then stop sliding
        if (board[r][c].player !== piece.player) {
          // Don't add as move target (attacking is separate)
        }
        break; // Blocked
      }
      squares.push({ row: r, col: c });
    }
  }
  return squares;
}

/**
 * Returns all squares a piece can ATTACK from (row, col).
 * Friendly pieces are never valid attack targets (except priest heal).
 */
function getValidAttackSquares(piece, row, col, board) {
  const def = piece.definition;
  const squares = [];
  const range = def.attackRange;
  const shape = def.attackShape;

  if (shape === 'nova') {
    // AOE: all enemies within range
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const dist = Math.max(Math.abs(r - row), Math.abs(c - col));
        if (dist > 0 && dist <= range && board[r][c] && board[r][c].player !== piece.player) {
          squares.push({ row: r, col: c });
        }
      }
    }
    return squares;
  }

  // For priest: can target friendly pieces too (for heal special)
  const canTargetFriendly = def.special !== undefined;

  if (shape === 'any') {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const dist = Math.max(Math.abs(r - row), Math.abs(c - col));
        if (dist > 0 && dist <= range && board[r][c]) {
          if (board[r][c].player !== piece.player || canTargetFriendly) {
            squares.push({ row: r, col: c });
          }
        }
      }
    }
    return squares;
  }

  // Directional shapes: line, diagonal, cross
  const lineDirections = [[-1,0],[1,0],[0,-1],[0,1]];
  const diagDirections = [[-1,-1],[-1,1],[1,-1],[1,1]];

  let dirs = [];
  if (shape === 'line')     dirs = lineDirections;
  if (shape === 'diagonal') dirs = diagDirections;
  if (shape === 'cross')    dirs = [...lineDirections, ...diagDirections];

  for (const [dr, dc] of dirs) {
    for (let step = 1; step <= range; step++) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (!inBounds(r, c)) break;
      if (board[r][c]) {
        if (board[r][c].player !== piece.player || canTargetFriendly) {
          squares.push({ row: r, col: c });
        }
        break; // Blocked by any piece
      }
    }
  }
  return squares;
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

// Global constant used by both draft.js and game.js
const CELL_SIZE = 64;

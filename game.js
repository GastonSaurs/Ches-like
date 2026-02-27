// =============================================================================
// GAME.JS - Core Game Logic
// =============================================================================

// board[row][col] = piece object or null
// piece object: { typeKey, instanceId, player, hp, definition, row, col, hasMoved, hasAttacked }

let board = [];
let gameState = {
  currentPlayer: 1,
  phase: 'select',   // 'select' | 'move' | 'attack'
  selectedPiece: null,
  validMoves: [],
  validAttacks: [],
  turn: 1,
};

// =============================================================================
// INIT
// =============================================================================

function initGame(p1Placements, p2Placements) {
  // Build empty board
  board = [];
  for (let r = 0; r < 8; r++) {
    board.push(new Array(8).fill(null));
  }

  // Place player 1 pieces (face up toward enemy)
  for (const placement of p1Placements) {
    const def = PIECE_REGISTRY[placement.typeKey];
    board[placement.row][placement.col] = {
      typeKey: placement.typeKey,
      instanceId: placement.instanceId,
      player: 1,
      hp: def.maxHp,
      definition: def,
      row: placement.row,
      col: placement.col,
      facing: 'up',
      hasMoved: false,
      hasAttacked: false,
    };
  }

  // Place player 2 pieces (face down toward enemy)
  for (const placement of p2Placements) {
    const def = PIECE_REGISTRY[placement.typeKey];
    board[placement.row][placement.col] = {
      typeKey: placement.typeKey,
      instanceId: placement.instanceId,
      player: 2,
      hp: def.maxHp,
      definition: def,
      row: placement.row,
      col: placement.col,
      facing: 'down',
      hasMoved: false,
      hasAttacked: false,
    };
  }

  gameState.currentPlayer = 1;
  gameState.phase = 'select';
  gameState.selectedPiece = null;
  gameState.validMoves = [];
  gameState.validAttacks = [];
  gameState.turn = 1;

  const canvas = document.getElementById('game-canvas');
  canvas.onclick = onGameClick;

  updateUI();
  drawBoard();
  logAction('Game started! Player 1 goes first.');
}

// =============================================================================
// CLICK HANDLER
// =============================================================================

function onGameClick(e) {
  const canvas = document.getElementById('game-canvas');
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const col = Math.floor(x / CELL_SIZE);
  const row = Math.floor(y / CELL_SIZE);

  if (row < 0 || row > 7 || col < 0 || col > 7) return;

  const clickedPiece = board[row][col];

  if (gameState.phase === 'select') {
    // Select a friendly piece
    if (clickedPiece && clickedPiece.player === gameState.currentPlayer) {
      selectPiece(clickedPiece, row, col);
    }
    return;
  }

  if (gameState.phase === 'move' || gameState.phase === 'attack') {
    // Check if clicking a valid move square
    const moveTarget = gameState.validMoves.find(s => s.row === row && s.col === col);
    if (moveTarget && gameState.phase !== 'attack') {
      movePiece(gameState.selectedPiece, row, col);
      return;
    }

    // Check if clicking a valid attack square
    const attackTarget = gameState.validAttacks.find(s => s.row === row && s.col === col);
    if (attackTarget) {
      performAttack(gameState.selectedPiece, row, col);
      return;
    }

    // Clicking on own piece = reselect
    if (clickedPiece && clickedPiece.player === gameState.currentPlayer) {
      selectPiece(clickedPiece, row, col);
      return;
    }

    // Clicking empty space = deselect
    deselectPiece();
  }
}

// =============================================================================
// SELECTION
// =============================================================================

function selectPiece(piece, row, col) {
  gameState.selectedPiece = piece;

  const canMove = !piece.hasMoved;
  const canAttack = !piece.hasAttacked;

  gameState.validMoves = canMove ? getValidMoveSquares(piece, row, col, board) : [];
  gameState.validAttacks = canAttack ? getValidAttackSquares(piece, row, col, board) : [];

  if (gameState.validMoves.length > 0) {
    gameState.phase = 'move';
  } else if (gameState.validAttacks.length > 0) {
    gameState.phase = 'attack';
  } else {
    gameState.phase = 'select';
  }

  updatePieceInfo(piece);
  drawBoard();
}

function deselectPiece() {
  gameState.selectedPiece = null;
  gameState.validMoves = [];
  gameState.validAttacks = [];
  gameState.phase = 'select';
  document.getElementById('piece-info-content').textContent = 'None selected';
  drawBoard();
}

// =============================================================================
// FACING
// =============================================================================

// Returns 'up' | 'down' | 'left' | 'right' based on direction of travel
function getFacing(fromRow, fromCol, toRow, toCol) {
  const dr = toRow - fromRow;
  const dc = toCol - fromCol;
  if (Math.abs(dc) >= Math.abs(dr)) {
    return dc > 0 ? 'right' : 'left';
  } else {
    return dr > 0 ? 'down' : 'up';
  }
}

// =============================================================================
// MOVEMENT
// =============================================================================

function movePiece(piece, toRow, toCol) {
  const fromRow = piece.row;
  const fromCol = piece.col;

  piece.facing = getFacing(fromRow, fromCol, toRow, toCol);
  board[fromRow][fromCol] = null;
  board[toRow][toCol] = piece;
  piece.row = toRow;
  piece.col = toCol;
  piece.hasMoved = true;

  logAction(`Player ${piece.player}'s ${piece.definition.name} moved to (${toRow+1},${toCol+1}).`);

  // After moving: if canMoveAndAttack, allow attack; else end turn action
  if (piece.definition.canMoveAndAttack && !piece.hasAttacked) {
    gameState.validMoves = [];
    gameState.validAttacks = getValidAttackSquares(piece, toRow, toCol, board);
    gameState.phase = 'attack';
  } else {
    // Done with this piece
    gameState.phase = 'select';
    gameState.validMoves = [];
    gameState.validAttacks = [];
    gameState.selectedPiece = null;
    checkEndTurn();
  }

  updatePieceInfo(piece);
  drawBoard();
}

// =============================================================================
// ATTACK
// =============================================================================

function performAttack(piece, targetRow, targetCol) {
  const def = piece.definition;

  // Face toward the target
  piece.facing = getFacing(piece.row, piece.col, targetRow, targetCol);

  if (def.attackShape === 'nova') {
    // AOE: hits ALL valid targets in range
    const allTargets = getValidAttackSquares(piece, piece.row, piece.col, board);
    for (const sq of allTargets) {
      const target = board[sq.row][sq.col];
      if (target && target.player !== piece.player) {
        dealDamage(piece, target, def.attack);
      }
    }
    logAction(`Player ${piece.player}'s ${def.name} unleashed an AOE attack!`);
  } else if (def.special) {
    // Try special first
    const target = board[targetRow][targetCol];
    const specialResult = def.special(
      { getPieceAt: (r, c) => board[r][c] },
      piece,
      { row: targetRow, col: targetCol }
    );
    if (specialResult && specialResult.type === 'heal') {
      logAction(`Player ${piece.player}'s ${def.name} healed ${specialResult.targetPiece.definition.name} for ${specialResult.amount} HP!`);
    } else {
      // Normal attack
      const target2 = board[targetRow][targetCol];
      if (target2 && target2.player !== piece.player) {
        dealDamage(piece, target2, def.attack);
      }
    }
  } else {
    // Normal single-target attack
    const target = board[targetRow][targetCol];
    if (target && target.player !== piece.player) {
      dealDamage(piece, target, def.attack);
    }
  }

  piece.hasAttacked = true;
  gameState.phase = 'select';
  gameState.validMoves = [];
  gameState.validAttacks = [];
  gameState.selectedPiece = null;

  checkWinCondition();
  checkEndTurn();
  updateUI();
  drawBoard();
}

function dealDamage(attacker, defender, amount) {
  let finalAmount = amount;

  // Check for piece-specific attack modifier (e.g. Assassin backstab)
  if (attacker.definition.onAttack) {
    const mod = attacker.definition.onAttack(attacker, defender);
    if (mod) {
      finalAmount += mod.damageBonus;
      if (mod.log) logAction(mod.log);
    }
  }
  finalAmount = Math.max(1, finalAmount); // always deal at least 1

  defender.hp -= finalAmount;
  logAction(`${attacker.definition.name} hit ${defender.definition.name} for ${finalAmount} dmg! (${Math.max(0, defender.hp)}/${defender.definition.maxHp} HP left)`);
  if (defender.hp <= 0) {
    board[defender.row][defender.col] = null;
    logAction(`${defender.definition.name} was defeated!`);
  }
}

// =============================================================================
// TURN MANAGEMENT
// =============================================================================

function checkEndTurn() {
  // Check if current player has any pieces that can still act
  const pieces = getAllPieces(gameState.currentPlayer);
  const canAct = pieces.some(p => !p.hasMoved || !p.hasAttacked);
  // We don't auto end turn — player ends manually or we could add an end turn button
  // For now: a piece acts once then phase goes back to select; player can act with others
}

function endTurn() {
  // Reset all pieces for the ending player
  const pieces = getAllPieces(gameState.currentPlayer);
  for (const p of pieces) {
    p.hasMoved = false;
    p.hasAttacked = false;
  }

  gameState.currentPlayer = gameState.currentPlayer === 1 ? 2 : 1;
  gameState.turn++;
  gameState.phase = 'select';
  gameState.selectedPiece = null;
  gameState.validMoves = [];
  gameState.validAttacks = [];

  logAction(`--- Player ${gameState.currentPlayer}'s Turn ---`);
  updateUI();
  drawBoard();
}

function getAllPieces(player) {
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] && board[r][c].player === player) {
        pieces.push(board[r][c]);
      }
    }
  }
  return pieces;
}

// =============================================================================
// WIN CONDITION
// =============================================================================

function checkWinCondition() {
  const p1Pieces = getAllPieces(1);
  const p2Pieces = getAllPieces(2);

  if (p1Pieces.length === 0) {
    showWinScreen(2);
  } else if (p2Pieces.length === 0) {
    showWinScreen(1);
  }
}

function showWinScreen(player) {
  document.getElementById('game-screen').style.display = 'none';
  document.getElementById('win-screen').style.display = 'flex';
  document.getElementById('win-message').textContent = `Player ${player} Wins!`;
}

// =============================================================================
// DRAWING
// =============================================================================

const BOARD_COLORS = {
  light: '#f0d9b5',
  dark: '#b58863',
  selected: '#f6f669',
  validMove: '#cdd26a',
  validAttack: '#e06060',
  validHeal: '#60e090',
  hoveredMove: '#aaa23a',
};

function drawBoard() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const moveSet = new Set(gameState.validMoves.map(s => `${s.row},${s.col}`));
  const attackSet = new Set(gameState.validAttacks.map(s => `${s.row},${s.col}`));

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const key = `${r},${c}`;
      let color = (r + c) % 2 === 0 ? BOARD_COLORS.light : BOARD_COLORS.dark;

      if (gameState.selectedPiece && gameState.selectedPiece.row === r && gameState.selectedPiece.col === c) {
        color = BOARD_COLORS.selected;
      } else if (moveSet.has(key)) {
        color = BOARD_COLORS.validMove;
      } else if (attackSet.has(key)) {
        color = BOARD_COLORS.validAttack;
      }

      ctx.fillStyle = color;
      ctx.fillRect(c * CELL_SIZE, r * CELL_SIZE, CELL_SIZE, CELL_SIZE);

      // Draw piece
      const piece = board[r][c];
      if (piece) {
        drawPiece(ctx, piece, r, c);
      }

      // Overlay indicators
      if (moveSet.has(key) && !board[r][c]) {
        ctx.fillStyle = 'rgba(100, 200, 100, 0.35)';
        ctx.beginPath();
        ctx.arc(c * CELL_SIZE + CELL_SIZE/2, r * CELL_SIZE + CELL_SIZE/2, 10, 0, Math.PI*2);
        ctx.fill();
      }
      if (attackSet.has(key)) {
        ctx.strokeStyle = 'rgba(220, 50, 50, 0.9)';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * CELL_SIZE + 2, r * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
      }
    }
  }

  // Row/col labels
  ctx.font = '11px monospace';
  ctx.fillStyle = '#555';
  for (let i = 0; i < 8; i++) {
    ctx.textAlign = 'left';
    ctx.fillText(String(8 - i), 2, i * CELL_SIZE + 14);
    ctx.textAlign = 'center';
    ctx.fillText(String.fromCharCode(65 + i), i * CELL_SIZE + CELL_SIZE/2, 510);
  }

  // Grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * CELL_SIZE, 0); ctx.lineTo(i * CELL_SIZE, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * CELL_SIZE); ctx.lineTo(512, i * CELL_SIZE); ctx.stroke();
  }
}

function drawPiece(ctx, piece, row, col) {
  const x = col * CELL_SIZE;
  const y = row * CELL_SIZE;
  const def = piece.definition;
  const facing = piece.facing || 'right';
  const imgW = CELL_SIZE - 4;
  const imgH = CELL_SIZE - 8;

  // Draw SVG sprite with facing transform (or emoji fallback)
  const sprite = getSprite(piece.typeKey);
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    ctx.save();
    switch (facing) {
      case 'left':
        // Flip horizontally
        ctx.translate(x + CELL_SIZE, y);
        ctx.scale(-1, 1);
        ctx.drawImage(sprite, 2, 2, imgW, imgH);
        break;
      case 'up':
        // Rotate -90° around cell centre
        ctx.translate(x + CELL_SIZE / 2, y + CELL_SIZE / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(sprite, -imgW / 2, -imgH / 2, imgW, imgH);
        break;
      case 'down':
        // Rotate +90° around cell centre
        ctx.translate(x + CELL_SIZE / 2, y + CELL_SIZE / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(sprite, -imgW / 2, -imgH / 2, imgW, imgH);
        break;
      default: // 'right'
        ctx.drawImage(sprite, x + 2, y + 2, imgW, imgH);
        break;
    }
    ctx.restore();
  } else {
    ctx.font = '30px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.symbol, x + CELL_SIZE / 2, y + CELL_SIZE / 2 - 4);
  }

  // Player color tint
  ctx.fillStyle = piece.player === 1 ? 'rgba(30, 80, 200, 0.18)' : 'rgba(200, 40, 40, 0.18)';
  ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

  // Player border
  ctx.strokeStyle = piece.player === 1 ? '#3498db' : '#e74c3c';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);

  // Facing indicator (bright directional triangle)
  drawFacingIndicator(ctx, x, y, facing, piece.player);

  // HP bar
  const hpRatio = piece.hp / def.maxHp;
  const barW = CELL_SIZE - 8;
  const barH = 4;
  const barX = x + 4;
  const barY = y + CELL_SIZE - 7;
  ctx.fillStyle = '#111';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = hpRatio > 0.5 ? '#4caf50' : hpRatio > 0.25 ? '#ff9800' : '#f44336';
  ctx.fillRect(barX, barY, barW * hpRatio, barH);

  // Exhausted overlay
  if (piece.hasMoved && piece.hasAttacked) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
  }
}

function drawFacingIndicator(ctx, x, y, facing, player) {
  const color = player === 1 ? '#66ddff' : '#ff7777';
  const mid = CELL_SIZE / 2;
  const hw = 6;   // half base of triangle
  const dep = 7;  // depth of triangle

  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  switch (facing) {
    case 'up':
      ctx.moveTo(x + mid,      y + 3);
      ctx.lineTo(x + mid - hw, y + 3 + dep);
      ctx.lineTo(x + mid + hw, y + 3 + dep);
      break;
    case 'down':
      // Sit above the HP bar
      ctx.moveTo(x + mid,      y + CELL_SIZE - 12);
      ctx.lineTo(x + mid - hw, y + CELL_SIZE - 12 - dep);
      ctx.lineTo(x + mid + hw, y + CELL_SIZE - 12 - dep);
      break;
    case 'left':
      ctx.moveTo(x + 3,       y + mid);
      ctx.lineTo(x + 3 + dep, y + mid - hw);
      ctx.lineTo(x + 3 + dep, y + mid + hw);
      break;
    case 'right':
      ctx.moveTo(x + CELL_SIZE - 3,       y + mid);
      ctx.lineTo(x + CELL_SIZE - 3 - dep, y + mid - hw);
      ctx.lineTo(x + CELL_SIZE - 3 - dep, y + mid + hw);
      break;
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// =============================================================================
// UI UPDATES
// =============================================================================

function updateUI() {
  document.getElementById('turn-display').textContent = `Player ${gameState.currentPlayer}'s Turn`;
  document.getElementById('phase-display').textContent =
    gameState.phase === 'select' ? 'Select a piece to act' :
    gameState.phase === 'move'   ? 'Move (green) or Attack (red border) — or reselect' :
    gameState.phase === 'attack' ? 'Choose an attack target (red border)' : '';

  renderTeamStatus(1);
  renderTeamStatus(2);
}

function renderTeamStatus(player) {
  const pieces = getAllPieces(player);
  const el = document.getElementById(`p${player}-pieces-status`);
  el.innerHTML = '';
  for (const piece of pieces) {
    const div = document.createElement('div');
    div.className = 'status-piece' + (piece.hasMoved && piece.hasAttacked ? ' exhausted' : '');
    const hpRatio = piece.hp / piece.definition.maxHp;
    div.innerHTML = `
      <img src="assets/${piece.typeKey}.svg" class="status-piece-icon" alt="${piece.definition.name}"/>
      <span>${piece.definition.name}</span>
      <div class="status-hp-bar">
        <div class="status-hp-fill" style="width:${hpRatio*100}%;background:${hpRatio>0.5?'#4caf50':hpRatio>0.25?'#ff9800':'#f44336'}"></div>
      </div>
      <span class="hp-text">${piece.hp}/${piece.definition.maxHp}</span>
    `;
    div.onclick = () => {
      if (piece.player === gameState.currentPlayer) {
        selectPiece(piece, piece.row, piece.col);
      }
    };
    el.appendChild(div);
  }
}

function updatePieceInfo(piece) {
  const def = piece.definition;
  const canAct = !piece.hasMoved || !piece.hasAttacked;
  document.getElementById('piece-info-content').innerHTML = `
    <div class="info-symbol"><img src="assets/${piece.typeKey}.svg" class="info-sprite" alt="${def.name}"/></div>
    <div><strong>${def.name}</strong></div>
    <div>HP: ${piece.hp}/${def.maxHp}</div>
    <div>ATK: ${def.attack}</div>
    <div>Move: ${def.moveShape === 'knight' ? 'L-jump' : def.moveRange} | Range: ${def.attackRange}</div>
    <div>Shape: ${def.attackShape}</div>
    <div>${def.description}</div>
    <div style="margin-top:6px;color:${canAct?'#4caf50':'#999'}">${canAct ? 'Can act' : 'Exhausted'}</div>
  `;
}

function logAction(msg) {
  const log = document.getElementById('action-log');
  const div = document.createElement('div');
  div.className = 'log-entry';
  div.textContent = msg;
  log.prepend(div);
  // Trim old entries
  while (log.children.length > 30) {
    log.removeChild(log.lastChild);
  }
}

// =============================================================================
// END TURN BUTTON (called from HTML via onclick or keyboard)
// We expose this globally for the button
// =============================================================================

// Startup: preload sprites, then init draft
document.addEventListener('DOMContentLoaded', () => {
  // Add end turn button to game screen
  const leftPanel = document.getElementById('left-panel');
  if (leftPanel) {
    const btn = document.createElement('button');
    btn.id = 'end-turn-btn';
    btn.textContent = 'End Turn';
    btn.className = 'end-turn-btn';
    btn.onclick = endTurn;
    leftPanel.appendChild(btn);
  }

  // Preload all SVG sprites, then start the draft
  preloadSprites(() => {
    initDraft();
  });
});

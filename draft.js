// =============================================================================
// DRAFT.JS - Draft Phase Logic
// =============================================================================

const DRAFT_POINTS = 20; // Points each player gets to spend

const draftState = {
  currentDraftingPlayer: 1,
  p1Team: [],   // Array of { typeKey, instanceId, ... }
  p2Team: [],
  p1Points: DRAFT_POINTS,
  p2Points: DRAFT_POINTS,
  p1Ready: false,
  p2Ready: false,
};

let instanceCounter = 0;

function initDraft() {
  draftState.p1Points = DRAFT_POINTS;
  draftState.p2Points = DRAFT_POINTS;
  document.getElementById('p1-points').textContent = DRAFT_POINTS;
  document.getElementById('p2-points').textContent = DRAFT_POINTS;

  renderRoster();
  renderTeam(1);
  renderTeam(2);
}

function renderRoster() {
  const roster = document.getElementById('piece-roster');
  roster.innerHTML = '';
  for (const [key, def] of Object.entries(PIECE_REGISTRY)) {
    const card = document.createElement('div');
    card.className = 'piece-card';
    card.innerHTML = `
      <div class="piece-card-symbol"><img src="assets/${key}.svg" class="card-sprite" alt="${def.name}"/></div>
      <div class="piece-card-name">${def.name}</div>
      <div class="piece-card-cost">Cost: ${def.cost}</div>
      <div class="piece-card-stats">HP: ${def.maxHp} | ATK: ${def.attack}</div>
      <div class="piece-card-range">Move: ${def.moveShape === 'knight' ? 'L-jump' : def.moveRange} | Rng: ${def.attackRange}</div>
      <div class="piece-card-desc">${def.description}</div>
    `;
    card.onclick = () => addPieceToDraft(key);
    roster.appendChild(card);
  }
}

function renderTeam(player) {
  const team = player === 1 ? draftState.p1Team : draftState.p2Team;
  const listEl = document.getElementById(`p${player}-team-list`);
  listEl.innerHTML = '';

  for (let i = 0; i < team.length; i++) {
    const piece = team[i];
    const def = PIECE_REGISTRY[piece.typeKey];
    const row = document.createElement('div');
    row.className = 'draft-team-row';
    row.innerHTML = `
      <img src="assets/${piece.typeKey}.svg" class="team-row-sprite" alt="${def.name}"/>
      <span>${def.name}</span>
      <span class="draft-cost-badge">${def.cost}pt</span>
      <button class="remove-btn" onclick="removePieceFromDraft(${player}, ${i})">✕</button>
    `;
    listEl.appendChild(row);
  }
}

function addPieceToDraft(typeKey) {
  const p = draftState.currentDraftingPlayer;
  if (p === 1 && draftState.p1Ready) return;
  if (p === 2 && draftState.p2Ready) return;

  const def = PIECE_REGISTRY[typeKey];
  const points = p === 1 ? draftState.p1Points : draftState.p2Points;

  if (def.cost > points) {
    setDraftStatus(`Not enough points! (Need ${def.cost}, have ${points})`);
    return;
  }

  const piece = { typeKey, instanceId: instanceCounter++ };
  if (p === 1) {
    draftState.p1Team.push(piece);
    draftState.p1Points -= def.cost;
    document.getElementById('p1-points').textContent = draftState.p1Points;
  } else {
    draftState.p2Team.push(piece);
    draftState.p2Points -= def.cost;
    document.getElementById('p2-points').textContent = draftState.p2Points;
  }

  renderTeam(p);
  setDraftStatus(`Player ${p} added ${def.name}. ${p === 1 ? draftState.p1Points : draftState.p2Points} points remaining.`);
}

function removePieceFromDraft(player, index) {
  const team = player === 1 ? draftState.p1Team : draftState.p2Team;
  const piece = team[index];
  const def = PIECE_REGISTRY[piece.typeKey];

  team.splice(index, 1);
  if (player === 1) {
    draftState.p1Points += def.cost;
    document.getElementById('p1-points').textContent = draftState.p1Points;
  } else {
    draftState.p2Points += def.cost;
    document.getElementById('p2-points').textContent = draftState.p2Points;
  }
  renderTeam(player);
}

function playerReady(player) {
  const team = player === 1 ? draftState.p1Team : draftState.p2Team;
  if (team.length === 0) {
    setDraftStatus(`Player ${player} must draft at least one piece!`);
    return;
  }

  if (player === 1) {
    draftState.p1Ready = true;
    document.getElementById('p1-ready-btn').disabled = true;
    document.getElementById('p1-ready-btn').textContent = 'Ready ✓';
    draftState.currentDraftingPlayer = 2;
    setDraftStatus(`Player 1 is ready! Player 2, draft your team.`);
  } else {
    draftState.p2Ready = true;
    document.getElementById('p2-ready-btn').disabled = true;
    document.getElementById('p2-ready-btn').textContent = 'Ready ✓';
    setDraftStatus(`Both players ready! Starting placement...`);
    setTimeout(startPlacementPhase, 800);
  }
}

function setDraftStatus(msg) {
  document.getElementById('draft-status').textContent = msg;
}

// =============================================================================
// PLACEMENT PHASE
// =============================================================================

let placementState = {
  currentPlayer: 1,
  selectedPieceIndex: null,
  p1Placed: [],  // { typeKey, instanceId, row, col }
  p2Placed: [],
};

function startPlacementPhase() {
  document.getElementById('draft-screen').style.display = 'none';
  document.getElementById('placement-screen').style.display = 'flex';

  placementState.currentPlayer = 1;
  placementState.selectedPieceIndex = null;
  placementState.p1Placed = [];
  placementState.p2Placed = [];

  initPlacementBoard();
  renderPlacementPieceList();
}

let placementCanvas, placementCtx;
// CELL_SIZE is defined globally in pieces.js

function initPlacementBoard() {
  placementCanvas = document.getElementById('board-canvas');
  placementCtx = placementCanvas.getContext('2d');
  drawPlacementBoard();
  placementCanvas.onclick = onPlacementClick;
}

function drawPlacementBoard() {
  const ctx = placementCtx;
  const p = placementState.currentPlayer;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const light = (r + c) % 2 === 0;
      ctx.fillStyle = light ? '#f0d9b5' : '#b58863';

      // Highlight valid placement rows
      const validRow = isValidPlacementRow(r, p);
      if (validRow) {
        ctx.fillStyle = light ? '#c8f0a0' : '#7ab840';
      }

      ctx.fillRect(c * CELL_SIZE, r * CELL_SIZE, CELL_SIZE, CELL_SIZE);

      // Draw placed pieces
      const placed = getPlacedAt(r, c);
      if (placed) {
        const def = PIECE_REGISTRY[placed.typeKey];
        const px = c * CELL_SIZE, py = r * CELL_SIZE;
        const sprite = getSprite(placed.typeKey);
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          placementCtx.drawImage(sprite, px + 2, py + 2, CELL_SIZE - 4, CELL_SIZE - 8);
        } else {
          ctx.font = '36px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(def.symbol, px + CELL_SIZE/2, py + CELL_SIZE/2);
        }
        // Player tint overlay
        const playerTint = placed.player === 1 ? 'rgba(30,80,200,0.2)' : 'rgba(200,40,40,0.2)';
        ctx.fillStyle = playerTint;
        ctx.fillRect(px, py, CELL_SIZE, CELL_SIZE);
        // Player border
        ctx.strokeStyle = placed.player === 1 ? '#3498db' : '#e74c3c';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2);
      }
    }
  }

  // Draw grid lines
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * CELL_SIZE, 0); ctx.lineTo(i * CELL_SIZE, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * CELL_SIZE); ctx.lineTo(512, i * CELL_SIZE); ctx.stroke();
  }
}

function isValidPlacementRow(row, player) {
  // Player 1 places on rows 5-7 (bottom), Player 2 on rows 0-2 (top)
  if (player === 1) return row >= 5;
  if (player === 2) return row <= 2;
  return false;
}

function getPlacedAt(row, col) {
  for (const p of placementState.p1Placed) {
    if (p.row === row && p.col === col) return { ...p, player: 1 };
  }
  for (const p of placementState.p2Placed) {
    if (p.row === row && p.col === col) return { ...p, player: 2 };
  }
  return null;
}

function renderPlacementPieceList() {
  const p = placementState.currentPlayer;
  const team = p === 1 ? draftState.p1Team : draftState.p2Team;
  const placed = p === 1 ? placementState.p1Placed : placementState.p2Placed;
  const placedIds = new Set(placed.map(x => x.instanceId));

  document.getElementById('placement-title').textContent = `Player ${p}: Place your pieces`;
  const listEl = document.getElementById('placement-piece-list');
  listEl.innerHTML = '';

  let allPlaced = true;
  for (let i = 0; i < team.length; i++) {
    const piece = team[i];
    const def = PIECE_REGISTRY[piece.typeKey];
    const isPlaced = placedIds.has(piece.instanceId);
    const isSelected = placementState.selectedPieceIndex === i;
    if (!isPlaced) allPlaced = false;

    const el = document.createElement('div');
    el.className = 'placement-piece-item' + (isPlaced ? ' placed' : '') + (isSelected ? ' selected' : '');
    el.innerHTML = `${def.symbol} ${def.name}`;
    if (!isPlaced) {
      el.onclick = () => selectPlacementPiece(i);
    }
    listEl.appendChild(el);
  }

  document.getElementById('placement-done-btn').style.display = allPlaced ? 'block' : 'none';
}

function selectPlacementPiece(index) {
  placementState.selectedPieceIndex = index;
  renderPlacementPieceList();
  drawPlacementBoard();
}

function onPlacementClick(e) {
  const rect = placementCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const col = Math.floor(x / CELL_SIZE);
  const row = Math.floor(y / CELL_SIZE);
  const p = placementState.currentPlayer;

  if (placementState.selectedPieceIndex === null) return;
  if (!isValidPlacementRow(row, p)) return;
  if (getPlacedAt(row, col)) return;

  const team = p === 1 ? draftState.p1Team : draftState.p2Team;
  const piece = team[placementState.selectedPieceIndex];

  const placement = { typeKey: piece.typeKey, instanceId: piece.instanceId, row, col };
  if (p === 1) {
    placementState.p1Placed.push(placement);
  } else {
    placementState.p2Placed.push(placement);
  }

  placementState.selectedPieceIndex = null;
  renderPlacementPieceList();
  drawPlacementBoard();
}

function finishPlacement() {
  const p = placementState.currentPlayer;
  if (p === 1) {
    // Switch to player 2
    placementState.currentPlayer = 2;
    placementState.selectedPieceIndex = null;
    renderPlacementPieceList();
    drawPlacementBoard();
    document.getElementById('placement-done-btn').style.display = 'none';
  } else {
    // Both done — start game
    document.getElementById('placement-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'flex';
    initGame(placementState.p1Placed, placementState.p2Placed);
  }
}

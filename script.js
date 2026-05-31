// Mapping: tile -> delta
// ladder: bottom -> bottom+delta (up), snake: head -> head+delta (down)
const snakesAndLadders = {
  9: 40,   // ladder 9 -> 49
  21: -10, // snake 21 -> 11
  43: -7,  // snake 43 -> 36
  66: -18, // snake 66 -> 48
  69: -8,  // snake 69 -> 61
  77: 5,   // ladder 77 -> 82
  98: -30  // snake 98 -> 68
};

const boardEl = document.getElementById("board");
const connectionsLayer = document.getElementById("connections-layer");
const rollBtn = document.getElementById("roll-btn");
const diceResultEl = document.getElementById("dice-result");
const playerPosEl = document.getElementById("player-pos");
const diceEl = document.getElementById("dice");
const currentPlayerLabel = document.getElementById("current-player-label");
const overlayEl = document.getElementById("player-overlay");
const playerButtons = document.querySelectorAll(".player-count-btn");

let cells = {};              // number -> cell element
let players = [];            // { id: number, pos: number }
let currentPlayerIndex = 0;  // index in players array

// get (x,y) center of a tile in board coordinates
function getCellCenter(tile) {
  const cell = cells[tile];
  const boardRect = boardEl.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();

  const x = cellRect.left + cellRect.width / 2 - boardRect.left;
  const y = cellRect.top + cellRect.height / 2 - boardRect.top;
  return { x, y };
}

// draw all snakes and ladders as lines between tiles
function drawConnections() {
  connectionsLayer.innerHTML = "";

  Object.entries(snakesAndLadders).forEach(([startStr, delta]) => {
    const start = parseInt(startStr, 10);
    const end = start + delta;

    const startCenter = getCellCenter(start);
    const endCenter = getCellCenter(end);

    const dx = endCenter.x - startCenter.x;
    const dy = endCenter.y - startCenter.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;

    const conn = document.createElement("div");
    conn.classList.add("connection");

    if (delta > 0) {
      conn.classList.add("ladder-line");
    } else {
      conn.classList.add("snake-line");
    }

    conn.style.width = length + "px";
    conn.style.transform = `translate(${startCenter.x}px, ${startCenter.y}px) rotate(${angle}deg)`;

    connectionsLayer.appendChild(conn);
  });
}

// build the 10x10 board (100 to 1, zig-zag)
function buildBoard() {
  boardEl.innerHTML = "";
  cells = {};

  let number = 100;
  let leftToRight = true;

  for (let row = 0; row < 10; row++) {
    const rowCells = [];
    for (let col = 0; col < 10; col++) {
      const cell = document.createElement("div");
      cell.classList.add("cell");

      const numSpan = document.createElement("span");
      numSpan.classList.add("number");
      numSpan.textContent = number;
      cell.appendChild(numSpan);

      if (snakesAndLadders[number]) {
        const delta = snakesAndLadders[number];
        const iconSpan = document.createElement("span");
        iconSpan.classList.add("icon");

        if (delta > 0) {
          cell.classList.add("ladder"); // bottom of ladder
          iconSpan.textContent = "🪜";
        } else {
          cell.classList.add("snake"); // head of snake
          iconSpan.textContent = "🐍";
        }

        cell.appendChild(iconSpan);
      }

      rowCells.push({ number, cell });
      cells[number] = cell;
      number--;
    }

    if (leftToRight) {
      rowCells.forEach(c => boardEl.appendChild(c.cell));
    } else {
      rowCells.reverse().forEach(c => boardEl.appendChild(c.cell));
    }

    leftToRight = !leftToRight;
  }

  // after layout is ready, draw the connection lines
  setTimeout(drawConnections, 50);
}

// dice logic
function rollDie() {
  return Math.floor(Math.random() * 6) + 1;
}

function setDiceFace(value) {
  const dots = diceEl.querySelectorAll(".dot");
  dots.forEach(dot => dot.style.opacity = 0);

  const map = {
    1: [3],
    2: [1, 5],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 4, 5],
    6: [1, 2, 4, 5, 6]
  };

  (map[value] || []).forEach(idx => {
    const dot = diceEl.querySelector(".dot-" + idx);
    if (dot) dot.style.opacity = 1;
  });
}

// helper to set player position and re-render
function setPlayerPosition(player, newPos) {
  player.pos = newPos;
  updateAllTokens();
}

// update tokens for all players
function updateAllTokens() {
  Object.values(cells).forEach(cell => {
    const tokens = cell.querySelectorAll(".token");
    tokens.forEach(t => t.remove());
  });

  players.forEach(p => {
    const cell = cells[p.pos];
    if (!cell) return;
    const token = document.createElement("div");
    token.classList.add("token", "p" + p.id);
    cell.appendChild(token);
  });

  const currentPlayer = players[currentPlayerIndex];
  playerPosEl.textContent = currentPlayer.pos;
}

function updateTurnInfo() {
  const currentPlayer = players[currentPlayerIndex];
  currentPlayerLabel.textContent = currentPlayer.id;
}

// animate movement step by step
function moveCurrentPlayerAnimated(roll, callback) {
  const player = players[currentPlayerIndex];
  const start = player.pos;
  const end = Math.min(100, start + roll); // do not go beyond 100
  let current = start;

  if (end === start) {
    callback && callback();
    return;
  }

  const stepTime = 220; // ms per tile

  function step() {
    current++;
    setPlayerPosition(player, current);

    if (current < end) {
      setTimeout(step, stepTime);
    } else {
      // reached the dice target, now snake/ladder
      let finalPos = current;
      if (snakesAndLadders[finalPos]) {
        finalPos = finalPos + snakesAndLadders[finalPos];

        setTimeout(() => {
          setPlayerPosition(player, finalPos);

          if (finalPos === 100) {
            rollBtn.disabled = true;
            alert("Player " + player.id + " reached 100 and wins!");
          }

          callback && callback();
        }, 350);
      } else {
        if (finalPos === 100) {
          rollBtn.disabled = true;
          alert("Player " + player.id + " reached 100 and wins!");
        }
        callback && callback();
      }
    }
  }

  step();
}

// switch to next player
function nextPlayer() {
  currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
  updateTurnInfo();
  const currentPlayer = players[currentPlayerIndex];
  playerPosEl.textContent = currentPlayer.pos;
}

// player selection UI logic
playerButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const count = parseInt(btn.getAttribute("data-count"), 10);
    players = [];
    for (let i = 1; i <= count; i++) {
      players.push({ id: i, pos: 1 });
    }
    currentPlayerIndex = 0;
    updateTurnInfo();
    updateAllTokens();

    overlayEl.classList.add("hidden");
    rollBtn.disabled = false;
  });
});

// main handler with animation
rollBtn.addEventListener("click", () => {
  // lock button during animation
  rollBtn.disabled = true;

  const roll = rollDie();
  diceResultEl.textContent = roll;
  setDiceFace(roll);

  moveCurrentPlayerAnimated(roll, () => {
    // after animation ends, if game not finished, next player
    if (!players.some(p => p.pos === 100)) {
      nextPlayer();
      rollBtn.disabled = false;
    }
  });
});

// init
buildBoard();
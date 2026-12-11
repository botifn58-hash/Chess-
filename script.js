const boardElement = document.getElementById("board");
const resetButton = document.getElementById("resetButton");
const levelSelect = document.getElementById("levelSelect");
const blackStatus = document.getElementById("blackStatus");
const whiteStatus = document.getElementById("whiteStatus");

const pieces = {
  r: "♜", n: "♞", b: "♝", q: "♛", k: "♚", p: "♟",
  R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔", P: "♙",
};

const values = { p: 100, n: 320, b: 330, q: 900, r: 500, k: 20000 };
const initialPosition = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

let position = initialPosition.map((row) => [...row]);
let selected = null;
let turn = "white";
let lastMove = null;
let dragSource = null;
let botLevel = Number(levelSelect.value);
let botTimer = null;
let botThinking = false;

function isWhite(piece) {
  return piece !== null && piece === piece.toUpperCase();
}

function clonePosition(board) {
  return board.map((row) => [...row]);
}

function render() {
  boardElement.innerHTML = "";

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const square = document.createElement("button");
      square.type = "button";
      square.className = `square ${(row + col) % 2 === 0 ? "light" : "dark"}`;
      square.dataset.row = row;
      square.dataset.col = col;
      square.setAttribute("role", "gridcell");
      square.setAttribute("aria-label", `${String.fromCharCode(97 + col)}${8 - row}`);

      if (selected && selected.row === row && selected.col === col) {
        square.classList.add("selected");
      }
      if (lastMove) {
        if (lastMove.from.row === row && lastMove.from.col === col) square.classList.add("last-from");
        if (lastMove.to.row === row && lastMove.to.col === col) square.classList.add("last-to");
      }

      const piece = position[row][col];
      if (piece) {
        const pieceElement = document.createElement("span");
        pieceElement.className = `piece ${isWhite(piece) ? "white" : "black"}`;
        pieceElement.textContent = pieces[piece];
        pieceElement.draggable = true;
        pieceElement.dataset.row = row;
        pieceElement.dataset.col = col;
        square.appendChild(pieceElement);
      }

      boardElement.appendChild(square);
    }
  }

  const blackActive = turn === "black";
  document.querySelector(".player-black").classList.toggle("active", blackActive);
  document.querySelector(".player-white").classList.toggle("active", !blackActive);
  blackStatus.textContent = botThinking ? "Denkt..." : (blackActive ? "Am Zug" : "Wartet");
  whiteStatus.textContent = blackActive ? "Wartet" : "Am Zug";
  document.querySelector(".player-black p").textContent = `Schwarz · Bot ${botLevel}`;
}

function inBounds(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function generateMoves(board, whiteToMove) {
  const moves = [];
  const directions = {
    n: [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]],
    k: [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],
  };

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (!piece || isWhite(piece) !== whiteToMove) continue;
      const type = piece.toLowerCase();

      if (type === "p") {
        const forward = whiteToMove ? -1 : 1;
        const startRow = whiteToMove ? 6 : 1;
        const nextRow = row + forward;
        if (inBounds(nextRow, col) && !board[nextRow][col]) {
          moves.push({ from: { row, col }, to: { row: nextRow, col } });
          const doubleRow = row + forward * 2;
          if (row === startRow && !board[doubleRow][col]) {
            moves.push({ from: { row, col }, to: { row: doubleRow, col } });
          }
        }
        for (const dc of [-1, 1]) {
          const targetRow = row + forward;
          const targetCol = col + dc;
          if (!inBounds(targetRow, targetCol)) continue;
          const target = board[targetRow][targetCol];
          if (target && isWhite(target) !== whiteToMove && target.toLowerCase() !== "k") {
            moves.push({ from: { row, col }, to: { row: targetRow, col: targetCol } });
          }
        }
      } else if (directions[type]) {
        for (const [dr, dc] of directions[type]) {
          const targetRow = row + dr;
          const targetCol = col + dc;
          if (!inBounds(targetRow, targetCol)) continue;
          const target = board[targetRow][targetCol];
          if (!target || (isWhite(target) !== whiteToMove && target.toLowerCase() !== "k")) {
            moves.push({ from: { row, col }, to: { row: targetRow, col: targetCol } });
          }
        }
      } else if (type === "b" || type === "r" || type === "q") {
        const dirs = type === "b"
          ? [[-1,-1],[-1,1],[1,-1],[1,1]]
          : type === "r"
            ? [[-1,0],[1,0],[0,-1],[0,1]]
            : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];

        for (const [dr, dc] of dirs) {
          let targetRow = row + dr;
          let targetCol = col + dc;
          while (inBounds(targetRow, targetCol)) {
            const target = board[targetRow][targetCol];
            if (!target) {
              moves.push({ from: { row, col }, to: { row: targetRow, col: targetCol } });
            } else {
              if (isWhite(target) !== whiteToMove && target.toLowerCase() !== "k") {
                moves.push({ from: { row, col }, to: { row: targetRow, col: targetCol } });
              }
              break;
            }
            targetRow += dr;
            targetCol += dc;
          }
        }
      }
    }
  }
  return moves;
}

function applyMove(board, move) {
  const next = clonePosition(board);
  const piece = next[move.from.row][move.from.col];
  next[move.to.row][move.to.col] = piece;
  next[move.from.row][move.from.col] = null;
  if (piece?.toLowerCase() === "p" && (move.to.row === 0 || move.to.row === 7)) {
    next[move.to.row][move.to.col] = isWhite(piece) ? "Q" : "q";
  }
  return next;
}

function evaluateBoard(board) {
  let score = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (!piece) continue;
      const value = values[piece.toLowerCase()];
      score += isWhite(piece) ? value : -value;
      if (piece.toLowerCase() === "p") {
        score += isWhite(piece) ? (6 - row) * 3 : (row - 1) * 3;
      }
    }
  }
  return score;
}

function minimax(board, depth, maximizing, alpha, beta) {
  if (depth === 0) return evaluateBoard(board);
  const moves = generateMoves(board, maximizing);
  if (moves.length === 0) return evaluateBoard(board);

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      best = Math.max(best, minimax(applyMove(board, move), depth - 1, false, alpha, beta));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    best = Math.min(best, minimax(applyMove(board, move), depth - 1, true, alpha, beta));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function chooseBotMove() {
  const moves = generateMoves(position, false);
  if (moves.length === 0) return null;

  const randomMoveChance = [0.82, 0.68, 0.52, 0.38, 0.24, 0.16, 0.10, 0.06, 0.02, 0][(botLevel - 200) / 200];
  if (Math.random() < randomMoveChance) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = botLevel <= 400 ? 1 : botLevel <= 1000 ? 2 : 3;
  let bestMove = moves[0];
  let bestScore = Infinity;

  for (const move of moves) {
    const next = applyMove(position, move);
    const score = minimax(next, depth - 1, true, -Infinity, Infinity);
    if (score < bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

function movePiece(from, to) {
  if (from.row === to.row && from.col === to.col) return false;
  const piece = position[from.row][from.col];
  if (!piece || (turn === "white") !== isWhite(piece)) return false;
  const target = position[to.row][to.col];
  if (target && isWhite(target) === isWhite(piece)) return false;
  if (target?.toLowerCase() === "k") return false;

  position[to.row][to.col] = piece;
  position[from.row][from.col] = null;
  if (piece.toLowerCase() === "p" && (to.row === 0 || to.row === 7)) {
    position[to.row][to.col] = isWhite(piece) ? "Q" : "q";
  }
  lastMove = { from: { ...from }, to: { ...to } };
  selected = null;
  turn = turn === "white" ? "black" : "white";
  render();
  scheduleBot();
  return true;
}

function scheduleBot() {
  clearTimeout(botTimer);
  if (turn !== "black") {
    botThinking = false;
    render();
    return;
  }

  botThinking = true;
  render();
  botTimer = setTimeout(() => {
    const move = chooseBotMove();
    botThinking = false;
    if (move) {
      position = applyMove(position, move);
      lastMove = {
        from: { row: move.from.row, col: move.from.col },
        to: { row: move.to.row, col: move.to.col },
      };
      turn = "white";
    }
    render();
  }, 420);
}

boardElement.addEventListener("click", (event) => {
  if (turn !== "white" || botThinking) return;
  const square = event.target.closest(".square");
  if (!square) return;

  const row = Number(square.dataset.row);
  const col = Number(square.dataset.col);
  const piece = position[row][col];

  if (selected) {
    if (piece && isWhite(piece)) {
      selected = { row, col };
      render();
      return;
    }
    movePiece(selected, { row, col });
  } else if (piece && isWhite(piece)) {
    selected = { row, col };
    render();
  }
});

boardElement.addEventListener("dragstart", (event) => {
  if (turn !== "white" || botThinking) {
    event.preventDefault();
    return;
  }
  const piece = event.target.closest(".piece");
  if (!piece) return;
  const row = Number(piece.dataset.row);
  const col = Number(piece.dataset.col);
  if (!position[row][col] || !isWhite(position[row][col])) {
    event.preventDefault();
    return;
  }
  dragSource = { row, col };
  selected = dragSource;
  event.dataTransfer.effectAllowed = "move";
});

boardElement.addEventListener("dragover", (event) => {
  if (dragSource) event.preventDefault();
});

boardElement.addEventListener("drop", (event) => {
  event.preventDefault();
  const square = event.target.closest(".square");
  if (!square || !dragSource) return;
  movePiece(dragSource, {
    row: Number(square.dataset.row),
    col: Number(square.dataset.col),
  });
  dragSource = null;
});

boardElement.addEventListener("dragend", () => {
  dragSource = null;
});

function resetGame() {
  clearTimeout(botTimer);
  position = initialPosition.map((row) => [...row]);
  selected = null;
  turn = "white";
  lastMove = null;
  botThinking = false;
  render();
}

resetButton.addEventListener("click", resetGame);
levelSelect.addEventListener("change", () => {
  botLevel = Number(levelSelect.value);
  resetGame();
});

render();

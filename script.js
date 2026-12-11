const boardElement = document.getElementById("board");
const resetButton = document.getElementById("resetButton");
const blackStatus = document.getElementById("blackStatus");
const whiteStatus = document.getElementById("whiteStatus");

const pieces = {
  r: "♜",
  n: "♞",
  b: "♝",
  q: "♛",
  k: "♚",
  p: "♟",
  R: "♖",
  N: "♘",
  B: "♗",
  Q: "♕",
  K: "♔",
  P: "♙",
};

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

function isWhite(piece) {
  return piece !== null && piece === piece.toUpperCase();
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
        if (lastMove.from.row === row && lastMove.from.col === col) {
          square.classList.add("last-from");
        }
        if (lastMove.to.row === row && lastMove.to.col === col) {
          square.classList.add("last-to");
        }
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
  blackStatus.textContent = blackActive ? "Am Zug" : "Wartet";
  whiteStatus.textContent = blackActive ? "Wartet" : "Am Zug";
}

function movePiece(from, to) {
  if (from.row === to.row && from.col === to.col) return;

  const piece = position[from.row][from.col];
  if (!piece) return;
  if ((turn === "white") !== isWhite(piece)) return;
  const target = position[to.row][to.col];
  if (target && isWhite(target) === isWhite(piece)) return;

  position[to.row][to.col] = piece;
  position[from.row][from.col] = null;
  lastMove = { from: { ...from }, to: { ...to } };
  selected = null;
  turn = turn === "white" ? "black" : "white";
  render();
}

boardElement.addEventListener("click", (event) => {
  const square = event.target.closest(".square");
  if (!square) return;

  const row = Number(square.dataset.row);
  const col = Number(square.dataset.col);
  const piece = position[row][col];

  if (selected) {
    if (piece && (turn === "white") === isWhite(piece)) {
      selected = { row, col };
      render();
      return;
    }
    movePiece(selected, { row, col });
  } else if (piece && (turn === "white") === isWhite(piece)) {
    selected = { row, col };
    render();
  }
});

boardElement.addEventListener("dragstart", (event) => {
  const piece = event.target.closest(".piece");
  if (!piece) return;

  const row = Number(piece.dataset.row);
  const col = Number(piece.dataset.col);
  const boardPiece = position[row][col];
  if (!boardPiece || (turn === "white") !== isWhite(boardPiece)) {
    event.preventDefault();
    return;
  }

  dragSource = { row, col };
  selected = dragSource;
  event.dataTransfer.effectAllowed = "move";
});

boardElement.addEventListener("dragover", (event) => {
  if (dragSource) event.preventEvent?.();
  event.preventDefault();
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

resetButton.addEventListener("click", () => {
  position = initialPosition.map((row) => [...row]);
  selected = null;
  turn = "white";
  lastMove = null;
  render();
});

render();

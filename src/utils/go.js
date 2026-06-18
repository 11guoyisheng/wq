export const letters = "ABCDEFGHJKLMNOPQRST";

export function colorName(color) {
  if (color === "BLACK") return "黑方";
  if (color === "WHITE") return "白方";
  return "";
}

export function coord(index, size) {
  const x = index % size;
  const y = Math.floor(index / size);
  return `${letters[x]}${size - y}`;
}

export function starPoints(boardSize) {
  if (boardSize === 9) {
    return [
      [2, 2],
      [6, 2],
      [4, 4],
      [2, 6],
      [6, 6]
    ];
  }

  if (boardSize === 13) {
    return [
      [3, 3],
      [9, 3],
      [6, 6],
      [3, 9],
      [9, 9]
    ];
  }

  return [
    [3, 3],
    [9, 3],
    [15, 3],
    [3, 9],
    [9, 9],
    [15, 9],
    [3, 15],
    [9, 15],
    [15, 15]
  ];
}

export function moveText(move) {
  if (!move) return "";
  if (move.type === "PASS") return "停一手";
  if (move.type === "RESIGN") return "认输";
  if (move.type === "SCORE") return "数子";
  if (move.type === "MARK_DEAD") return "标记死子";
  if (move.type === "RESUME") return "恢复对局";
  return `${move.coord}${move.capturedCount ? `，提 ${move.capturedCount} 子` : ""}`;
}

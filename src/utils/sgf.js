import { coord } from "./go";

const BLACK = 1;
const WHITE = 2;

export function parseSgf(sgf) {
  const content = String(sgf || "").trim();
  if (!content) return emptyRecord();

  const nodes = parseMainLineNodes(content);
  const root = nodes[0] || {};
  const size = normalizeSize(firstValue(root.SZ));
  const initialBoard = Array(size * size).fill(0);
  applySetup(initialBoard, size, root);

  const board = [...initialBoard];
  const moves = [];
  for (const node of nodes.slice(1)) {
    const color = node.B ? "BLACK" : node.W ? "WHITE" : "";
    if (!color) {
      applySetup(board, size, node);
      continue;
    }

    const rawPoint = firstValue(color === "BLACK" ? node.B : node.W) ?? "";
    const point = sgfPoint(rawPoint, size);
    if (!point) {
      moves.push({
        number: moves.length + 1,
        color,
        type: "PASS",
        point: null,
        coord: "PASS",
        captured: [],
        comment: firstValue(node.C) || ""
      });
      continue;
    }

    const captured = playMove(board, size, color, point.x, point.y);
    moves.push({
      number: moves.length + 1,
      color,
      type: "PLAY",
      point,
      coord: coord(point.y * size + point.x, size),
      captured,
      capturedCount: captured.length,
      comment: firstValue(node.C) || ""
    });
  }

  return {
    size,
    initialBoard,
    moves,
    meta: {
      blackPlayer: firstValue(root.PB) || "",
      whitePlayer: firstValue(root.PW) || "",
      eventName: firstValue(root.EV) || "",
      gameDate: firstValue(root.DT) || "",
      result: firstValue(root.RE) || "",
      komi: firstValue(root.KM) || ""
    }
  };
}

export function sgfMoveText(move) {
  if (!move) return "开局";
  const color = move.color === "WHITE" ? "白方" : "黑方";
  if (move.type === "PASS") return `${color}停一手`;
  return `${color} ${move.coord}${move.captured?.length ? `，提 ${move.captured.length} 子` : ""}`;
}

export function applySgfMove(board, size, color, point) {
  const nextBoard = [...board];
  const captured = point ? playMove(nextBoard, size, color, point.x, point.y) : [];
  return { board: nextBoard, captured };
}

export function pointToSgf(point) {
  if (!point) return "";
  return `${String.fromCharCode(97 + point.x)}${String.fromCharCode(97 + point.y)}`;
}

export function buildSgfRecord(record) {
  const size = Number(record.boardSize || record.size || 19);
  const properties = [
    "GM[1]",
    "FF[4]",
    `SZ[${size}]`,
    `KM[${sgfEscape(record.komi ?? 6.5)}]`,
    `PB[${sgfEscape(record.blackPlayer || "Black")}]`,
    `PW[${sgfEscape(record.whitePlayer || "White")}]`
  ];

  if (record.eventName) properties.push(`EV[${sgfEscape(record.eventName)}]`);
  if (record.gameDate) properties.push(`DT[${sgfEscape(record.gameDate)}]`);
  if (record.result) properties.push(`RE[${sgfEscape(record.result)}]`);
  if (record.title) properties.push(`GN[${sgfEscape(record.title)}]`);
  if (record.description) properties.push(`C[${sgfEscape(record.description)}]`);
  properties.push(...setupProperties(record.initialBoard || [], size));

  const moves = (record.moves || [])
    .filter((move) => ["PLAY", "PASS", undefined].includes(move.type))
    .map((move) => {
      const key = move.color === "WHITE" ? "W" : "B";
      return `;${key}[${pointToSgf(move.point)}]`;
    })
    .join("");

  return `(;${properties.join("")}${moves})`;
}

export function buildSgfFromGame(game) {
  return buildSgfRecord({
    size: game?.size || 19,
    komi: game?.komi ?? 6.5,
    blackPlayer: game?.seats?.BLACK?.name || "Black",
    whitePlayer: game?.seats?.WHITE?.name || "White",
    result: game?.result?.text || "",
    gameDate: game?.createdAt ? String(game.createdAt).slice(0, 10) : "",
    moves: game?.moves || []
  });
}

export function sgfEscape(value) {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/\]/g, "\\]");
}

function emptyRecord() {
  return {
    size: 19,
    initialBoard: Array(19 * 19).fill(0),
    moves: [],
    meta: {}
  };
}

function parseMainLineNodes(content) {
  const nodes = [];
  let depth = 0;
  let current = "";
  let inValue = false;
  let escaped = false;

  for (const char of content) {
    if (inValue) {
      current += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === "]") inValue = false;
      continue;
    }
    if (char === "[") {
      inValue = true;
      current += char;
      continue;
    }
    if (char === "(") {
      depth += 1;
      continue;
    }
    if (char === ")") {
      if (depth === 1 && current.trim()) {
        nodes.push(parseNode(current));
        current = "";
      }
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (char === ";" && depth === 1) {
      if (current.trim()) nodes.push(parseNode(current));
      current = "";
      continue;
    }
    if (depth === 1) current += char;
  }

  if (current.trim()) nodes.push(parseNode(current));
  return nodes;
}

function parseNode(text) {
  const node = {};
  const propertyPattern = /([A-Za-z]+)((?:\[(?:\\.|[^\]])*\])+)/g;
  let match;
  while ((match = propertyPattern.exec(text))) {
    node[match[1].toUpperCase()] = extractValues(match[2]);
  }
  return node;
}

function extractValues(raw) {
  const values = [];
  const valuePattern = /\[((?:\\.|[^\]])*)\]/g;
  let match;
  while ((match = valuePattern.exec(raw))) {
    values.push(match[1].replace(/\\([\\\]])/g, "$1").replace(/\\\n/g, ""));
  }
  return values;
}

function firstValue(values) {
  return Array.isArray(values) ? values[0] : undefined;
}

function normalizeSize(value) {
  const size = Number.parseInt(value || "19", 10);
  return [9, 13, 19].includes(size) ? size : 19;
}

function setupProperties(initialBoard, size) {
  const black = [];
  const white = [];
  initialBoard.forEach((stone, index) => {
    if (stone !== BLACK && stone !== WHITE) return;
    const point = { x: index % size, y: Math.floor(index / size) };
    if (stone === BLACK) black.push(pointToSgf(point));
    else white.push(pointToSgf(point));
  });
  return [
    black.length ? `AB${black.map((point) => `[${point}]`).join("")}` : "",
    white.length ? `AW${white.map((point) => `[${point}]`).join("")}` : ""
  ].filter(Boolean);
}

function applySetup(board, size, node) {
  for (const value of node.AB || []) setPoint(board, size, value, BLACK);
  for (const value of node.AW || []) setPoint(board, size, value, WHITE);
  for (const value of node.AE || []) setPoint(board, size, value, 0);
}

function setPoint(board, size, value, stone) {
  const point = sgfPoint(value, size);
  if (point) board[point.y * size + point.x] = stone;
}

function sgfPoint(value, size) {
  if (!value || value.length < 2) return null;
  const x = value.charCodeAt(0) - 97;
  const y = value.charCodeAt(1) - 97;
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  return { x, y };
}

function playMove(board, size, color, x, y) {
  const stone = color === "WHITE" ? WHITE : BLACK;
  const opponent = stone === BLACK ? WHITE : BLACK;
  const index = y * size + x;
  if (board[index] !== 0) return [];
  board[index] = stone;
  const captured = [];

  for (const neighbor of neighbors(index, size)) {
    if (board[neighbor] !== opponent) continue;
    const group = collectGroup(board, size, neighbor);
    if (!hasLiberty(board, size, group)) {
      for (const pointIndex of group) {
        board[pointIndex] = 0;
        captured.push(toPoint(pointIndex, size));
      }
    }
  }

  const ownGroup = collectGroup(board, size, index);
  if (!hasLiberty(board, size, ownGroup)) {
    for (const pointIndex of ownGroup) board[pointIndex] = 0;
  }
  return captured;
}

function collectGroup(board, size, start) {
  const color = board[start];
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const index = stack.pop();
    for (const neighbor of neighbors(index, size)) {
      if (board[neighbor] === color && !seen.has(neighbor)) {
        seen.add(neighbor);
        stack.push(neighbor);
      }
    }
  }
  return [...seen];
}

function hasLiberty(board, size, group) {
  return group.some((index) => neighbors(index, size).some((neighbor) => board[neighbor] === 0));
}

function neighbors(index, size) {
  const x = index % size;
  const y = Math.floor(index / size);
  const result = [];
  if (x > 0) result.push(index - 1);
  if (x < size - 1) result.push(index + 1);
  if (y > 0) result.push(index - size);
  if (y < size - 1) result.push(index + size);
  return result;
}

function toPoint(index, size) {
  return { x: index % size, y: Math.floor(index / size) };
}

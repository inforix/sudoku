const STORAGE_KEY = "sudoku-saves-v1";
const ACTIVE_GAME_KEY = "sudoku-active-game-v1";
const MAX_MISTAKES = 3;

const PUZZLES = {
  easy: [
    {
      id: "easy-1",
      puzzle:
        "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
  medium: [
    {
      id: "medium-1",
      puzzle:
        "500070010070105300008300007800000003400800091010904050901007004000419600305200170",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
  hard: [
    {
      id: "hard-1",
      puzzle:
        "004600902602095000090340060009060020420000700010920006900500204080410000000086170",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
  expert: [
    {
      id: "expert-1",
      puzzle:
        "000608910070100300198040067009060000400803091000920006900007084080019005005206009",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
  master: [
    {
      id: "master-1",
      puzzle:
        "030008000002000048100340560050060003400000701003000006960500280080019005005000009",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
  extreme: [
    {
      id: "extreme-1",
      puzzle:
        "030070000002000300000340007009060020400800001010020006900007000000410005005000009",
      solution:
        "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
    },
  ],
};

const DIFFICULTIES = [
  { key: "easy", label: "简单" },
  { key: "medium", label: "中等" },
  { key: "hard", label: "困难" },
  { key: "expert", label: "专家" },
  { key: "master", label: "大师" },
  { key: "extreme", label: "极限" },
];

const elements = {
  board: document.querySelector("#board"),
  difficultyBar: document.querySelector("#difficulty-bar"),
  numberPad: document.querySelector("#number-pad"),
  pauseMask: document.querySelector("#pause-mask"),
  message: document.querySelector("#message"),
  scoreValue: document.querySelector("#score-value"),
  filledCount: document.querySelector("#filled-count"),
  mistakeCount: document.querySelector("#mistake-count"),
  timeCount: document.querySelector("#time-count"),
  notesButton: document.querySelector("#notes-button"),
  undoButton: document.querySelector("#undo-button"),
  eraseButton: document.querySelector("#erase-button"),
  hintButton: document.querySelector("#hint-button"),
  pauseButton: document.querySelector("#pause-button"),
  newGameButton: document.querySelector("#new-game-button"),
  importButton: document.querySelector("#import-button"),
  saveButton: document.querySelector("#save-button"),
  saveSelect: document.querySelector("#save-select"),
  loadSaveButton: document.querySelector("#load-save-button"),
  deleteSaveButton: document.querySelector("#delete-save-button"),
};

const state = {
  difficulty: "extreme",
  puzzleId: "",
  fixed: [],
  values: Array(81).fill("0"),
  notes: Array.from({ length: 81 }, () => []),
  solution: "",
  selectedIndex: 0,
  focusNumber: null,
  notesMode: false,
  mistakes: 0,
  startTime: Date.now(),
  elapsedMs: 0,
  paused: false,
  completed: false,
  score: 0,
  undoStack: [],
};

let timerId = null;

function init() {
  renderDifficultyBar();
  renderNumberPad();
  bindEvents();
  refreshSaves();
  if (!restoreActiveGame()) {
    startNewGame("extreme");
  }
  startTimer();
}

function renderDifficultyBar() {
  elements.difficultyBar.innerHTML = "";

  DIFFICULTIES.forEach((difficulty) => {
    const button = document.createElement("button");
    button.className = "difficulty-pill";
    button.type = "button";
    button.textContent = difficulty.label;
    button.dataset.difficulty = difficulty.key;
    button.addEventListener("click", () => startNewGame(difficulty.key));
    elements.difficultyBar.append(button);
  });
}

function renderNumberPad() {
  elements.numberPad.innerHTML = "";

  for (let number = 1; number <= 9; number += 1) {
    const button = document.createElement("button");
    button.className = "number-button";
    button.type = "button";
    button.textContent = String(number);
    button.dataset.number = String(number);
    button.addEventListener("click", () => handleNumberSelection(String(number)));
    elements.numberPad.append(button);
  }
}

function bindEvents() {
  elements.undoButton.addEventListener("click", undoMove);
  elements.eraseButton.addEventListener("click", eraseSelectedCell);
  elements.notesButton.addEventListener("click", toggleNotesMode);
  elements.hintButton.addEventListener("click", applyHint);
  elements.pauseButton.addEventListener("click", togglePause);
  elements.newGameButton.addEventListener("click", () => startNewGame(state.difficulty));
  elements.importButton.addEventListener("click", importPuzzleFromPrompt);
  elements.saveButton.addEventListener("click", saveCurrentGame);
  elements.loadSaveButton.addEventListener("click", loadSelectedSave);
  elements.deleteSaveButton.addEventListener("click", deleteSelectedSave);

  window.addEventListener("keydown", handleKeydown);
}

function startNewGame(difficultyKey) {
  const options = PUZZLES[difficultyKey];
  const nextPuzzle = options[Math.floor(Math.random() * options.length)];

  loadGameState({
    difficulty: difficultyKey,
    puzzleId: nextPuzzle.id,
    puzzle: nextPuzzle.puzzle,
    solution: nextPuzzle.solution,
    values: nextPuzzle.puzzle.split(""),
    notes: Array.from({ length: 81 }, () => []),
    selectedIndex: findFirstEditableCell(nextPuzzle.puzzle),
    focusNumber: null,
    mistakes: 0,
    notesMode: false,
    elapsedMs: 0,
    paused: false,
    completed: false,
    undoStack: [],
  });

  setMessage(`${difficultyLabel(difficultyKey)}难度已载入。`, "success");
}

function loadGameState(game) {
  state.difficulty = game.difficulty;
  state.puzzleId = game.puzzleId;
  state.solution = game.solution;
  state.fixed = game.puzzle.split("").map((value) => value !== "0");
  state.values = [...game.values];
  state.notes = game.notes.map((entry) => [...entry]);
  state.selectedIndex = game.selectedIndex ?? 0;
  state.focusNumber = game.focusNumber ?? null;
  state.notesMode = Boolean(game.notesMode);
  state.mistakes = game.mistakes ?? 0;
  state.elapsedMs = game.elapsedMs ?? 0;
  state.paused = Boolean(game.paused);
  state.completed = Boolean(game.completed);
  state.undoStack = game.undoStack ? [...game.undoStack] : [];
  state.startTime = Date.now();
  state.score = computeScore();

  syncTimer();
  render();
}

function render() {
  renderDifficultyState();
  renderBoard();
  renderStatus();
  renderToolState();
  renderNumberPadState();
  persistActiveGame();
}

function renderDifficultyState() {
  const pills = elements.difficultyBar.querySelectorAll(".difficulty-pill");
  pills.forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.difficulty === state.difficulty);
  });
}

function renderBoard() {
  elements.board.innerHTML = "";

  for (let index = 0; index < 81; index += 1) {
    const cell = document.createElement("button");
    const row = Math.floor(index / 9);
    const col = index % 9;
    const value = state.values[index];
    const notes = state.notes[index];
    const isSelected = index === state.selectedIndex;
    const isFixed = state.fixed[index];
    const isRelated = state.selectedIndex !== null && sharesRegion(index, state.selectedIndex);
    const matchesFocus = state.focusNumber && value === state.focusNumber;
    const isInvalid = value !== "0" && value !== state.solution[index];

    cell.type = "button";
    cell.className = "cell";
    cell.dataset.index = String(index);
    cell.setAttribute("aria-label", `第${row + 1}行第${col + 1}列`);

    if ((row + 1) % 3 === 0 && row !== 8) {
      cell.classList.add("row-divider");
    }

    if (isFixed) {
      cell.classList.add("fixed");
    }

    if (isRelated) {
      cell.classList.add("related");
    }

    if (isSelected) {
      cell.classList.add("selected");
    }

    if (matchesFocus) {
      cell.classList.add("same-number");
    }

    if (isInvalid && !isFixed) {
      cell.classList.add("invalid");
    }

    if (value !== "0") {
      cell.textContent = value;
    } else if (notes.length > 0) {
      const notesGrid = document.createElement("div");
      notesGrid.className = "cell-notes";
      for (let note = 1; note <= 9; note += 1) {
        const slot = document.createElement("span");
        slot.textContent = notes.includes(String(note)) ? String(note) : "";
        notesGrid.append(slot);
      }
      cell.append(notesGrid);
    } else {
      cell.textContent = "";
    }

    cell.addEventListener("click", () => selectCell(index));
    elements.board.append(cell);
  }
}

function renderStatus() {
  const filled = state.values.filter((value) => value !== "0").length;
  const solved = state.values.reduce((count, value, index) => {
    return count + Number(value !== "0" && value === state.solution[index]);
  }, 0);

  elements.scoreValue.textContent = String(state.score);
  elements.filledCount.textContent = `${filled} / 81`;
  elements.mistakeCount.textContent = `${state.mistakes} / ${MAX_MISTAKES}`;
  elements.timeCount.textContent = formatTime(currentElapsedMs());

  if (solved === 81 && !state.completed) {
    state.elapsedMs = currentElapsedMs();
    state.completed = true;
    state.focusNumber = null;
    state.score = computeScore();
    renderStatus();
    setMessage("数独完成。当前进度已全部解开。", "success");
  }
}

function renderToolState() {
  elements.notesButton.classList.toggle("active", state.notesMode);
  elements.pauseButton.classList.toggle("active", state.paused);
  elements.pauseButton.textContent = state.paused ? "继续" : "暂停";
  elements.pauseMask.classList.toggle("hidden", !state.paused);
}

function renderNumberPadState() {
  const buttons = elements.numberPad.querySelectorAll(".number-button");
  buttons.forEach((button) => {
    button.classList.toggle("active", button.dataset.number === state.focusNumber);
  });
}

function selectCell(index) {
  state.selectedIndex = index;
  const value = state.values[index];
  if (value !== "0") {
    state.focusNumber = value;
  }
  render();
}

function handleNumberSelection(number) {
  if (state.paused || state.completed || state.mistakes >= MAX_MISTAKES) {
    state.focusNumber = number;
    render();
    return;
  }

  state.focusNumber = number;

  if (state.selectedIndex === null) {
    renderNumberPadState();
    return;
  }

  const index = state.selectedIndex;
  if (state.fixed[index]) {
    render();
    return;
  }

  if (state.notesMode) {
    pushUndoSnapshot();
    toggleNote(index, number);
    render();
    return;
  }

  placeNumber(index, number);
}

function placeNumber(index, number) {
  if (state.values[index] === number) {
    render();
    return;
  }

  pushUndoSnapshot();

  state.values[index] = number;
  state.notes[index] = [];
  removeNotesFromPeers(index, number);

  if (number !== state.solution[index]) {
    state.mistakes += 1;
    setMessage(`数字 ${number} 放置错误。`, "error");
  } else {
    setMessage(`已填写数字 ${number}。`, "success");
  }

  if (state.mistakes >= MAX_MISTAKES) {
    state.elapsedMs = currentElapsedMs();
    state.paused = true;
    setMessage("错误达到上限，本局已锁定。可加载存档或开始新游戏。", "error");
  }

  state.score = computeScore();
  render();
}

function toggleNote(index, number) {
  const currentNotes = state.notes[index];
  if (currentNotes.includes(number)) {
    state.notes[index] = currentNotes.filter((entry) => entry !== number);
  } else {
    state.notes[index] = [...currentNotes, number].sort();
  }
  setMessage(`笔记已${currentNotes.includes(number) ? "移除" : "添加"} ${number}。`, "success");
}

function eraseSelectedCell() {
  if (state.selectedIndex === null || state.fixed[state.selectedIndex] || state.paused) {
    return;
  }

  pushUndoSnapshot();
  state.values[state.selectedIndex] = "0";
  state.notes[state.selectedIndex] = [];
  state.score = computeScore();
  render();
  setMessage("当前格已清空。", "success");
}

function toggleNotesMode() {
  state.notesMode = !state.notesMode;
  renderToolState();
  setMessage(state.notesMode ? "笔记模式已开启。" : "笔记模式已关闭。", "success");
}

function applyHint() {
  if (state.selectedIndex === null || state.fixed[state.selectedIndex] || state.paused || state.completed) {
    return;
  }

  pushUndoSnapshot();
  const index = state.selectedIndex;
  const solutionValue = state.solution[index];
  state.values[index] = solutionValue;
  state.notes[index] = [];
  removeNotesFromPeers(index, solutionValue);
  state.focusNumber = solutionValue;
  state.score = computeScore();
  render();
  setMessage(`提示已填入 ${solutionValue}。`, "success");
}

function undoMove() {
  const snapshot = state.undoStack.pop();
  if (!snapshot) {
    setMessage("没有可撤销的操作。", "error");
    return;
  }

  state.values = [...snapshot.values];
  state.notes = snapshot.notes.map((entry) => [...entry]);
  state.mistakes = snapshot.mistakes;
  state.completed = false;
  if (state.mistakes < MAX_MISTAKES) {
    state.paused = false;
    state.startTime = Date.now();
  }
  state.score = computeScore();
  render();
  setMessage("已撤销上一步。", "success");
}

function togglePause() {
  if (state.completed || state.mistakes >= MAX_MISTAKES) {
    return;
  }

  if (!state.paused && !state.completed) {
    state.elapsedMs = currentElapsedMs();
  } else if (state.paused && !state.completed) {
    state.startTime = Date.now();
  }

  state.paused = !state.paused;
  renderToolState();
  elements.timeCount.textContent = formatTime(currentElapsedMs());
}

function handleKeydown(event) {
  if (event.target instanceof HTMLSelectElement) {
    return;
  }

  if (event.key >= "1" && event.key <= "9") {
    handleNumberSelection(event.key);
    return;
  }

  if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") {
    eraseSelectedCell();
    return;
  }

  if (event.key === "n" || event.key === "N") {
    toggleNotesMode();
    return;
  }

  if (event.key === " ") {
    event.preventDefault();
    togglePause();
    return;
  }

  const moveMap = {
    ArrowUp: -9,
    ArrowDown: 9,
    ArrowLeft: -1,
    ArrowRight: 1,
  };

  if (!(event.key in moveMap) || state.selectedIndex === null) {
    return;
  }

  const nextIndex = state.selectedIndex + moveMap[event.key];
  const sameRow =
    event.key === "ArrowLeft" || event.key === "ArrowRight"
      ? Math.floor(nextIndex / 9) === Math.floor(state.selectedIndex / 9)
      : true;

  if (nextIndex >= 0 && nextIndex < 81 && sameRow) {
    selectCell(nextIndex);
  }
}

function importPuzzleFromPrompt() {
  const raw = window.prompt("请输入 81 位题盘字符串，0 表示空格：");
  if (!raw) {
    return;
  }

  const normalized = raw.trim().replace(/\./g, "0");
  if (!/^[0-9]{81}$/.test(normalized)) {
    setMessage("题盘格式不正确，需要 81 位数字。", "error");
    return;
  }

  if (!isPuzzleConsistent(normalized)) {
    setMessage("题盘本身存在冲突，请检查重复数字。", "error");
    return;
  }

  const solved = solvePuzzle(normalized);
  if (!solved) {
    setMessage("题盘无法求解，请确认输入是否有效。", "error");
    return;
  }

  loadGameState({
    difficulty: "extreme",
    puzzleId: `custom-${Date.now()}`,
    puzzle: normalized,
    solution: solved,
    values: normalized.split(""),
    notes: Array.from({ length: 81 }, () => []),
    selectedIndex: findFirstEditableCell(normalized),
    focusNumber: null,
    mistakes: 0,
    notesMode: false,
    elapsedMs: 0,
    paused: false,
    completed: false,
    undoStack: [],
  });

  setMessage("自定义题盘已载入。", "success");
}

function saveCurrentGame() {
  const saves = getSaves();
  const suggestedName = `${difficultyLabel(state.difficulty)}-${new Date().toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  const name = window.prompt("输入存档名称：", suggestedName);

  if (name === null) {
    return;
  }

  saves.unshift({
    id: `save-${Date.now()}`,
    name: name.trim() || suggestedName,
    difficulty: state.difficulty,
    puzzleId: state.puzzleId,
    puzzle: state.fixed.map((isFixed, index) => (isFixed ? state.values[index] : "0")).join(""),
    solution: state.solution,
    values: [...state.values],
    notes: state.notes.map((entry) => [...entry]),
    selectedIndex: state.selectedIndex,
    focusNumber: state.focusNumber,
    mistakes: state.mistakes,
    notesMode: state.notesMode,
    elapsedMs: currentElapsedMs(),
    savedAt: Date.now(),
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(saves.slice(0, 12)));
  refreshSaves();
  setMessage("当前进度已保存。", "success");
}

function loadSelectedSave() {
  const selectedId = elements.saveSelect.value;
  const saves = getSaves();
  const match = saves.find((item) => item.id === selectedId);

  if (!match) {
    setMessage("没有找到对应存档。", "error");
    return;
  }

  loadGameState({
    ...match,
    paused: false,
    completed: match.values.every((value, index) => value === match.solution[index]),
    undoStack: [],
  });
  setMessage(`已加载存档：${match.name}。`, "success");
}

function deleteSelectedSave() {
  const selectedId = elements.saveSelect.value;
  if (!selectedId) {
    setMessage("没有可删除的存档。", "error");
    return;
  }

  const nextSaves = getSaves().filter((item) => item.id !== selectedId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSaves));
  refreshSaves();
  setMessage("存档已删除。", "success");
}

function refreshSaves() {
  const saves = getSaves();
  elements.saveSelect.innerHTML = "";

  if (saves.length === 0) {
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = "暂无存档";
    elements.saveSelect.append(empty);
    return;
  }

  saves.forEach((save) => {
    const option = document.createElement("option");
    option.value = save.id;
    option.textContent = `${save.name} · ${difficultyLabel(save.difficulty)} · ${formatTime(save.elapsedMs)}`;
    elements.saveSelect.append(option);
  });
}

function persistActiveGame() {
  if (!state.solution || state.values.length !== 81 || state.fixed.length !== 81) {
    return;
  }

  const payload = {
    difficulty: state.difficulty,
    puzzleId: state.puzzleId,
    puzzle: state.fixed.map((isFixed, index) => (isFixed ? state.values[index] : "0")).join(""),
    solution: state.solution,
    values: [...state.values],
    notes: state.notes.map((entry) => [...entry]),
    selectedIndex: state.selectedIndex,
    focusNumber: state.focusNumber,
    mistakes: state.mistakes,
    notesMode: state.notesMode,
    elapsedMs: currentElapsedMs(),
    paused: state.paused,
    completed: state.completed,
    savedAt: Date.now(),
  };

  localStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(payload));
}

function restoreActiveGame() {
  const raw = localStorage.getItem(ACTIVE_GAME_KEY);
  if (!raw) {
    return false;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!isRestorableGame(parsed)) {
      return false;
    }

    loadGameState({
      ...parsed,
      paused: Boolean(parsed.paused),
      completed: Boolean(parsed.completed),
      undoStack: [],
    });

    setMessage("已恢复上次未完成的对局。", "success");
    return true;
  } catch {
    return false;
  }
}

function getSaves() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pushUndoSnapshot() {
  state.undoStack.push({
    values: [...state.values],
    notes: state.notes.map((entry) => [...entry]),
    mistakes: state.mistakes,
  });

  if (state.undoStack.length > 50) {
    state.undoStack.shift();
  }
}

function isRestorableGame(game) {
  if (!game || typeof game !== "object") {
    return false;
  }

  if (
    typeof game.puzzle !== "string" ||
    typeof game.solution !== "string" ||
    !Array.isArray(game.values) ||
    !Array.isArray(game.notes)
  ) {
    return false;
  }

  if (game.puzzle.length !== 81 || game.solution.length !== 81 || game.values.length !== 81 || game.notes.length !== 81) {
    return false;
  }

  if (!/^[0-9]{81}$/.test(game.puzzle) || !/^[0-9]{81}$/.test(game.solution)) {
    return false;
  }

  if (!game.values.every((value) => typeof value === "string" && /^[0-9]$/.test(value))) {
    return false;
  }

  if (!game.notes.every((entry) => Array.isArray(entry) && entry.every((value) => typeof value === "string" && /^[1-9]$/.test(value)))) {
    return false;
  }

  return true;
}

function difficultyLabel(key) {
  return DIFFICULTIES.find((difficulty) => difficulty.key === key)?.label ?? "未知";
}

function sharesRegion(firstIndex, secondIndex) {
  const firstRow = Math.floor(firstIndex / 9);
  const firstCol = firstIndex % 9;
  const secondRow = Math.floor(secondIndex / 9);
  const secondCol = secondIndex % 9;

  if (firstRow === secondRow || firstCol === secondCol) {
    return true;
  }

  return (
    Math.floor(firstRow / 3) === Math.floor(secondRow / 3) &&
    Math.floor(firstCol / 3) === Math.floor(secondCol / 3)
  );
}

function removeNotesFromPeers(index, number) {
  const row = Math.floor(index / 9);
  const col = index % 9;

  for (let currentCol = 0; currentCol < 9; currentCol += 1) {
    const peerIndex = row * 9 + currentCol;
    if (peerIndex === index) {
      continue;
    }
    state.notes[peerIndex] = state.notes[peerIndex].filter((entry) => entry !== number);
  }

  for (let currentRow = 0; currentRow < 9; currentRow += 1) {
    const peerIndex = currentRow * 9 + col;
    if (peerIndex === index) {
      continue;
    }
    state.notes[peerIndex] = state.notes[peerIndex].filter((entry) => entry !== number);
  }
}

function computeScore() {
  const solvedCount = state.values.reduce((count, value, index) => {
    return count + Number(value !== "0" && value === state.solution[index]);
  }, 0);

  return Math.max(solvedCount * 10 - state.mistakes * 12, 0);
}

function currentElapsedMs() {
  if (state.paused || state.completed) {
    return state.elapsedMs;
  }
  return state.elapsedMs + (Date.now() - state.startTime);
}

function startTimer() {
  clearInterval(timerId);
  timerId = window.setInterval(() => {
    elements.timeCount.textContent = formatTime(currentElapsedMs());
    persistActiveGame();
  }, 1000);
}

function syncTimer() {
  if (state.paused || state.completed) {
    state.elapsedMs = currentElapsedMs();
  } else {
    state.startTime = Date.now();
  }
  elements.timeCount.textContent = formatTime(currentElapsedMs());
}

function formatTime(totalMs) {
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function setMessage(text, type = "") {
  elements.message.textContent = text;
  elements.message.className = "message";

  if (type) {
    elements.message.classList.add(type);
  }
}

function findFirstEditableCell(puzzle) {
  const index = puzzle.indexOf("0");
  return index >= 0 ? index : 0;
}

function solvePuzzle(puzzle) {
  const cells = puzzle.split("").map((value) => Number(value));

  function isValid(position, candidate) {
    const row = Math.floor(position / 9);
    const col = position % 9;

    for (let index = 0; index < 9; index += 1) {
      if (cells[row * 9 + index] === candidate) {
        return false;
      }
      if (cells[index * 9 + col] === candidate) {
        return false;
      }
    }

    const startRow = Math.floor(row / 3) * 3;
    const startCol = Math.floor(col / 3) * 3;

    for (let rowOffset = 0; rowOffset < 3; rowOffset += 1) {
      for (let colOffset = 0; colOffset < 3; colOffset += 1) {
        const boxIndex = (startRow + rowOffset) * 9 + startCol + colOffset;
        if (cells[boxIndex] === candidate) {
          return false;
        }
      }
    }

    return true;
  }

  function backtrack() {
    const position = cells.indexOf(0);
    if (position === -1) {
      return true;
    }

    for (let candidate = 1; candidate <= 9; candidate += 1) {
      if (!isValid(position, candidate)) {
        continue;
      }

      cells[position] = candidate;
      if (backtrack()) {
        return true;
      }
      cells[position] = 0;
    }

    return false;
  }

  return backtrack() ? cells.join("") : null;
}

function isPuzzleConsistent(puzzle) {
  const digits = puzzle.split("");

  function noDuplicates(indexes) {
    const seen = new Set();
    for (const index of indexes) {
      const value = digits[index];
      if (value === "0") {
        continue;
      }
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
    }
    return true;
  }

  for (let row = 0; row < 9; row += 1) {
    const rowIndexes = Array.from({ length: 9 }, (_, col) => row * 9 + col);
    if (!noDuplicates(rowIndexes)) {
      return false;
    }
  }

  for (let col = 0; col < 9; col += 1) {
    const colIndexes = Array.from({ length: 9 }, (_, row) => row * 9 + col);
    if (!noDuplicates(colIndexes)) {
      return false;
    }
  }

  for (let boxRow = 0; boxRow < 3; boxRow += 1) {
    for (let boxCol = 0; boxCol < 3; boxCol += 1) {
      const indexes = [];
      for (let rowOffset = 0; rowOffset < 3; rowOffset += 1) {
        for (let colOffset = 0; colOffset < 3; colOffset += 1) {
          indexes.push((boxRow * 3 + rowOffset) * 9 + boxCol * 3 + colOffset);
        }
      }
      if (!noDuplicates(indexes)) {
        return false;
      }
    }
  }

  return true;
}

init();

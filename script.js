const STORAGE_KEY = "typing-speed-test:personal-best-wpm";
const RESULT_VARIANTS = {
  complete: {
    icon: "./assets/images/icon-completed.svg",
    title: "Test Complete!",
    subtitle: "Solid run. Keep pushing to beat your high score.",
    buttonLabel: "Go Again",
    confetti: false
  },
  baseline: {
    icon: "./assets/images/icon-completed.svg",
    title: "Baseline Established!",
    subtitle: "You've set the bar. Now the real challenge begins-time to beat it.",
    buttonLabel: "Beat This Score",
    confetti: false
  },
  highScore: {
    icon: "./assets/images/icon-new-pb.svg",
    title: "High Score Smashed!",
    subtitle: "You're getting faster. That was incredible typing.",
    buttonLabel: "Go Again",
    confetti: true
  }
};

const MODE_LABELS = {
  timed: "Timed (60s)",
  passage: "Passage"
};

const DIFFICULTY_LABELS = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard"
};

const state = {
  passages: null,
  difficulty: "hard",
  mode: "timed",
  status: "idle",
  currentPassage: "",
  typedText: "",
  correctChars: 0,
  errorsTotal: 0,
  startedAt: 0,
  elapsedSeconds: 0,
  timerId: null,
  lastPassageIdByDifficulty: {
    easy: null,
    medium: null,
    hard: null
  },
  personalBest: null,
  finishReason: null
};

const elements = {
  personalBestValue: document.getElementById("personalBestValue"),
  wpmValue: document.getElementById("wpmValue"),
  accuracyValue: document.getElementById("accuracyValue"),
  timeValue: document.getElementById("timeValue"),
  passageShell: document.getElementById("passageShell"),
  passageText: document.getElementById("passageText"),
  startOverlay: document.getElementById("startOverlay"),
  startBtn: document.getElementById("startBtn"),
  restartBtn: document.getElementById("restartBtn"),
  typingInput: document.getElementById("typingInput"),
  testView: document.getElementById("testView"),
  resultsView: document.getElementById("resultsView"),
  resultIcon: document.getElementById("resultIcon"),
  resultTitle: document.getElementById("resultTitle"),
  resultSubtitle: document.getElementById("resultSubtitle"),
  resultWpm: document.getElementById("resultWpm"),
  resultAccuracy: document.getElementById("resultAccuracy"),
  resultCharsCorrect: document.getElementById("resultCharsCorrect"),
  resultCharsIncorrect: document.getElementById("resultCharsIncorrect"),
  goAgainBtn: document.getElementById("goAgainBtn"),
  goAgainText: document.getElementById("goAgainText"),
  confettiLayer: document.getElementById("confettiLayer"),
  difficultyValue: document.getElementById("difficultyValue"),
  modeValue: document.getElementById("modeValue")
};

const desktopDifficultyButtons = Array.from(document.querySelectorAll("[data-difficulty].pill-btn"));
const desktopModeButtons = Array.from(document.querySelectorAll("[data-mode].pill-btn"));
const dropdowns = Array.from(document.querySelectorAll(".dropdown"));
const dropdownTriggers = Array.from(document.querySelectorAll(".dropdown-trigger"));
const dropdownOptionsDifficulty = Array.from(document.querySelectorAll(".dropdown-option[data-difficulty]"));
const dropdownOptionsMode = Array.from(document.querySelectorAll(".dropdown-option[data-mode]"));

init();

async function init() {
  wireEvents();
  loadPersonalBest();
  updatePersonalBestUI();

  try {
    const response = await fetch("./data.json");

    if (!response.ok) {
      throw new Error("Unable to fetch passage data.");
    }

    const json = await response.json();
    state.passages = json;
  } catch (error) {
    console.error(error);
    state.passages = {
      easy: [{ id: "fallback-easy", text: "Typing tests help you build speed and accuracy over time." }],
      medium: [{ id: "fallback-medium", text: "Consistent practice and clean technique are the fastest route to better typing performance." }],
      hard: [{ id: "fallback-hard", text: "Fast typists stay relaxed, avoid rushing, and focus on rhythm instead of forcing every single keystroke." }]
    };
  }

  resetForNewPassage();
}

function wireEvents() {
  elements.startBtn.addEventListener("click", () => {
    if (state.status === "idle") {
      startTest();
    }

    focusTypingInput();
  });

  elements.passageShell.addEventListener("click", () => {
    focusTypingInput();
  });

  elements.passageShell.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      focusTypingInput();

      if (state.status === "idle") {
        startTest();
      }
    }
  });

  elements.typingInput.addEventListener("input", handleTypingInput);

  elements.restartBtn.addEventListener("click", () => {
    resetForNewPassage();
  });

  elements.goAgainBtn.addEventListener("click", () => {
    resetForNewPassage();
  });

  desktopDifficultyButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (state.difficulty === button.dataset.difficulty) {
        return;
      }

      state.difficulty = button.dataset.difficulty;
      onControlSelectionChanged();
    });
  });

  desktopModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (state.mode === button.dataset.mode) {
        return;
      }

      state.mode = button.dataset.mode;
      onControlSelectionChanged();
    });
  });

  dropdownTriggers.forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      const key = trigger.dataset.trigger;
      const container = document.querySelector(`.dropdown[data-dropdown="${key}"]`);
      const shouldOpen = !container.classList.contains("is-open");
      closeAllDropdowns();

      if (shouldOpen) {
        container.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  dropdownOptionsDifficulty.forEach((option) => {
    option.addEventListener("click", () => {
      closeAllDropdowns();

      if (state.difficulty === option.dataset.difficulty) {
        return;
      }

      state.difficulty = option.dataset.difficulty;
      onControlSelectionChanged();
    });
  });

  dropdownOptionsMode.forEach((option) => {
    option.addEventListener("click", () => {
      closeAllDropdowns();

      if (state.mode === option.dataset.mode) {
        return;
      }

      state.mode = option.dataset.mode;
      onControlSelectionChanged();
    });
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".dropdown")) {
      closeAllDropdowns();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAllDropdowns();
    }
  });
}

function onControlSelectionChanged() {
  syncControlsUI();
  resetForNewPassage();
}

function closeAllDropdowns() {
  dropdowns.forEach((dropdown) => {
    dropdown.classList.remove("is-open");
    const trigger = dropdown.querySelector(".dropdown-trigger");

    if (trigger) {
      trigger.setAttribute("aria-expanded", "false");
    }
  });
}

function resetForNewPassage() {
  clearTimer();
  state.status = "idle";
  state.finishReason = null;
  state.typedText = "";
  state.correctChars = 0;
  state.errorsTotal = 0;
  state.startedAt = 0;
  state.elapsedSeconds = 0;

  const passage = pickRandomPassage(state.difficulty);
  state.currentPassage = passage ? passage.text : "No passage available.";

  elements.typingInput.value = "";
  elements.testView.classList.remove("is-hidden");
  elements.resultsView.classList.add("is-hidden");
  elements.confettiLayer.classList.remove("show-confetti");
  elements.restartBtn.classList.add("is-hidden");
  elements.startOverlay.classList.remove("is-hidden");
  elements.passageShell.classList.add("is-blurred");

  syncControlsUI();
  renderPassage();
  updateStats();
}

function startTest() {
  if (state.status !== "idle") {
    return;
  }

  state.status = "running";
  state.startedAt = Date.now();
  state.elapsedSeconds = 0;

  elements.startOverlay.classList.add("is-hidden");
  elements.passageShell.classList.remove("is-blurred");
  elements.restartBtn.classList.remove("is-hidden");

  updateStats();
  renderPassage();
  focusTypingInput();

  state.timerId = window.setInterval(() => {
    if (state.status !== "running") {
      return;
    }

    state.elapsedSeconds = getCurrentElapsedSeconds();
    updateStats();

    if (state.mode === "timed" && state.elapsedSeconds >= 60) {
      state.elapsedSeconds = 60;
      finishTest("time");
    }
  }, 100);
}

function clearTimer() {
  if (!state.timerId) {
    return;
  }

  window.clearInterval(state.timerId);
  state.timerId = null;
}

function getCurrentElapsedSeconds() {
  if (!state.startedAt) {
    return 0;
  }

  return (Date.now() - state.startedAt) / 1000;
}

function handleTypingInput() {
  if (state.status === "finished") {
    elements.typingInput.value = state.typedText;
    return;
  }

  if (state.status === "idle") {
    startTest();
  }

  const inputValue = elements.typingInput.value;
  const typedValue = state.typedText;

  if (inputValue.startsWith(typedValue)) {
    const addedChunk = inputValue.slice(typedValue.length);

    for (const character of addedChunk) {
      applyCharacter(character);

      if (state.status === "finished") {
        break;
      }
    }
  } else if (typedValue.startsWith(inputValue)) {
    const removedCount = typedValue.length - inputValue.length;

    for (let index = 0; index < removedCount; index += 1) {
      applyBackspace();
    }
  }

  elements.typingInput.value = state.typedText;
  updateStats();
  renderPassage();

  if (state.status === "running") {
    focusTypingInput();
  }
}

function applyCharacter(character) {
  if (state.status !== "running") {
    return;
  }

  if (character === "\n" || character === "\r" || character === "\t") {
    return;
  }

  if (state.typedText.length >= state.currentPassage.length) {
    return;
  }

  const index = state.typedText.length;
  state.typedText += character;

  if (character === state.currentPassage[index]) {
    state.correctChars += 1;
  } else {
    state.errorsTotal += 1;
  }

  const reachedEnd = state.typedText.length >= state.currentPassage.length;

  if (reachedEnd) {
    finishTest("completed");
  }
}

function applyBackspace() {
  if (state.status !== "running") {
    return;
  }

  if (!state.typedText.length) {
    return;
  }

  const removeIndex = state.typedText.length - 1;
  const removedCharacter = state.typedText[removeIndex];
  state.typedText = state.typedText.slice(0, -1);

  if (removedCharacter === state.currentPassage[removeIndex]) {
    state.correctChars = Math.max(0, state.correctChars - 1);
  }
}

function finishTest(reason) {
  if (state.status !== "running") {
    return;
  }

  state.status = "finished";
  state.finishReason = reason;
  clearTimer();

  if (reason !== "time") {
    state.elapsedSeconds = getCurrentElapsedSeconds();
  }

  updateStats();
  renderPassage();
  elements.restartBtn.classList.add("is-hidden");

  const finalWpm = calculateWpm(state.correctChars, state.elapsedSeconds);
  const finalAccuracy = calculateAccuracy(state.correctChars, state.errorsTotal);
  const variant = resolveResultVariant(finalWpm);

  renderResultView({
    variant,
    wpm: finalWpm,
    accuracy: finalAccuracy,
    correctChars: state.correctChars,
    incorrectChars: state.errorsTotal
  });
}

function resolveResultVariant(finalWpm) {
  if (state.personalBest === null) {
    state.personalBest = finalWpm;
    savePersonalBest();
    return "baseline";
  }

  if (finalWpm > state.personalBest) {
    state.personalBest = finalWpm;
    savePersonalBest();
    return "highScore";
  }

  return "complete";
}

function renderResultView(result) {
  const variant = RESULT_VARIANTS[result.variant];
  elements.resultIcon.src = variant.icon;
  elements.resultTitle.textContent = variant.title;
  elements.resultSubtitle.textContent = variant.subtitle;
  elements.goAgainText.textContent = variant.buttonLabel;

  elements.resultWpm.textContent = String(result.wpm);
  elements.resultAccuracy.textContent = `${result.accuracy}%`;
  elements.resultCharsCorrect.textContent = String(result.correctChars);
  elements.resultCharsIncorrect.textContent = String(result.incorrectChars);

  elements.resultAccuracy.classList.toggle("is-low", result.accuracy < 95);
  elements.resultAccuracy.classList.toggle("is-high", result.accuracy >= 95);

  elements.confettiLayer.classList.toggle("show-confetti", variant.confetti);
  updatePersonalBestUI();

  elements.testView.classList.add("is-hidden");
  elements.resultsView.classList.remove("is-hidden");
}

function pickRandomPassage(difficulty) {
  const list = state.passages[difficulty] || [];

  if (!list.length) {
    return null;
  }

  if (list.length === 1) {
    state.lastPassageIdByDifficulty[difficulty] = list[0].id;
    return list[0];
  }

  let selected = null;
  const previousId = state.lastPassageIdByDifficulty[difficulty];

  while (!selected || selected.id === previousId) {
    selected = list[Math.floor(Math.random() * list.length)];
  }

  state.lastPassageIdByDifficulty[difficulty] = selected.id;
  return selected;
}

function renderPassage() {
  const fragment = document.createDocumentFragment();
  const shouldShowCursor = state.status === "running";
  const typedLength = state.typedText.length;

  for (let index = 0; index < state.currentPassage.length; index += 1) {
    const span = document.createElement("span");
    span.className = "char";
    span.textContent = state.currentPassage[index];

    if (index < typedLength) {
      if (state.typedText[index] === state.currentPassage[index]) {
        span.classList.add("char-correct");
      } else {
        span.classList.add("char-incorrect");
      }
    } else if (shouldShowCursor && index === typedLength) {
      span.classList.add("char-current");
    }

    fragment.appendChild(span);
  }

  elements.passageText.replaceChildren(fragment);
}

function updateStats() {
  let elapsed = 0;

  if (state.status === "running") {
    elapsed = getCurrentElapsedSeconds();
    state.elapsedSeconds = elapsed;
  } else {
    elapsed = state.elapsedSeconds;
  }

  const wpm = calculateWpm(state.correctChars, elapsed);
  const accuracy = calculateAccuracy(state.correctChars, state.errorsTotal);

  elements.wpmValue.textContent = String(wpm);
  elements.accuracyValue.textContent = `${accuracy}%`;
  elements.accuracyValue.classList.toggle("is-low", accuracy < 95);

  if (state.mode === "timed") {
    const remaining = Math.max(0, 60 - elapsed);
    elements.timeValue.textContent = formatCountdown(remaining);
  } else {
    elements.timeValue.textContent = formatCountup(elapsed);
  }

  elements.timeValue.classList.toggle("is-running", state.status === "running");
}

function calculateWpm(correctChars, elapsedSeconds) {
  if (elapsedSeconds < 1) {
    return 0;
  }

  return Math.round((correctChars / 5) / (elapsedSeconds / 60));
}

function calculateAccuracy(correctChars, errorsTotal) {
  const attempts = correctChars + errorsTotal;

  if (attempts === 0) {
    return 100;
  }

  return Math.round((correctChars / attempts) * 100);
}

function formatCountdown(secondsRemaining) {
  const seconds = Math.ceil(Math.max(0, secondsRemaining));

  if (seconds === 60) {
    return "0:60";
  }

  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function formatCountup(elapsedSeconds) {
  const whole = Math.floor(Math.max(0, elapsedSeconds));
  const minutes = Math.floor(whole / 60);
  const remainder = whole % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function syncControlsUI() {
  desktopDifficultyButtons.forEach((button) => {
    const isActive = button.dataset.difficulty === state.difficulty;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  desktopModeButtons.forEach((button) => {
    const isActive = button.dataset.mode === state.mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  dropdownOptionsDifficulty.forEach((option) => {
    const isActive = option.dataset.difficulty === state.difficulty;
    option.classList.toggle("is-active", isActive);
    option.setAttribute("aria-checked", String(isActive));
  });

  dropdownOptionsMode.forEach((option) => {
    const isActive = option.dataset.mode === state.mode;
    option.classList.toggle("is-active", isActive);
    option.setAttribute("aria-checked", String(isActive));
  });

  elements.difficultyValue.textContent = DIFFICULTY_LABELS[state.difficulty];
  elements.modeValue.textContent = MODE_LABELS[state.mode];
}

function loadPersonalBest() {
  const value = window.localStorage.getItem(STORAGE_KEY);

  if (value === null) {
    state.personalBest = null;
    return;
  }

  const parsed = Number(value);

  if (Number.isFinite(parsed) && parsed >= 0) {
    state.personalBest = parsed;
    return;
  }

  state.personalBest = null;
}

function savePersonalBest() {
  window.localStorage.setItem(STORAGE_KEY, String(state.personalBest));
}

function updatePersonalBestUI() {
  if (state.personalBest === null) {
    elements.personalBestValue.textContent = "Personal best: -- WPM";
    return;
  }

  elements.personalBestValue.textContent = `Personal best: ${state.personalBest} WPM`;
}

function focusTypingInput() {
  elements.typingInput.focus({ preventScroll: true });
}

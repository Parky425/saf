const STORAGE_KEY = "focustime-tasks";
const POMODORO_SECONDS = 25 * 60;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * 96;

const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyMessage = document.querySelector("#empty-message");
const filterButtons = document.querySelectorAll(".filter-button");
const totalCount = document.querySelector("#total-count");
const completedCount = document.querySelector("#completed-count");
const progressPercent = document.querySelector("#progress-percent");
const progressFill = document.querySelector("#progress-fill");
const progressTrack = document.querySelector(".progress-track");
const taskBadge = document.querySelector("#task-badge");
const timerDisplay = document.querySelector("#timer-display");
const timerProgress = document.querySelector("#timer-progress");
const startButton = document.querySelector("#start-button");
const pauseButton = document.querySelector("#pause-button");
const resetButton = document.querySelector("#reset-button");

let tasks = loadTasks();
let activeFilter = "all";
let remainingSeconds = POMODORO_SECONDS;
let timerInterval = null;

function loadTasks() {
  try {
    const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(savedTasks)) {
      return [];
    }

    return savedTasks.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.completed === "boolean"
    );
  } catch (error) {
    console.error("Не удалось загрузить сохранённые задачи:", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error("Не удалось сохранить задачи:", error);
  }
}

function getVisibleTasks() {
  if (activeFilter === "active") {
    return tasks.filter((task) => !task.completed);
  }

  if (activeFilter === "completed") {
    return tasks.filter((task) => task.completed);
  }

  return tasks;
}

function createTaskElement(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.completed ? " is-completed" : ""}`;

  const toggleButton = document.createElement("button");
  toggleButton.className = "task-checkbox";
  toggleButton.type = "button";
  toggleButton.setAttribute("aria-label", task.completed ? "Отметить как активную" : "Отметить как выполненную");
  toggleButton.setAttribute("aria-pressed", String(task.completed));

  if (task.completed) {
    toggleButton.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3.2 3L13 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  toggleButton.addEventListener("click", () => {
    task.completed = !task.completed;
    saveTasks();
    render();
  });

  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.setAttribute("aria-label", `Удалить задачу: ${task.title}`);
  deleteButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M10 11v6m4-6v6M6.5 7l.8 13h9.4l.8-13M9 7V4h6v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  deleteButton.addEventListener("click", () => {
    tasks = tasks.filter((currentTask) => currentTask.id !== task.id);
    saveTasks();
    render();
  });

  item.append(toggleButton, title, deleteButton);
  return item;
}

function renderTasks() {
  const visibleTasks = getVisibleTasks();
  taskList.replaceChildren(...visibleTasks.map(createTaskElement));
  emptyState.hidden = visibleTasks.length > 0;

  if (visibleTasks.length === 0 && tasks.length > 0) {
    emptyTitle.textContent = activeFilter === "active" ? "Активных задач нет" : "Выполненных задач пока нет";
    emptyMessage.textContent = activeFilter === "active"
      ? "Все задачи уже выполнены — отличная работа!"
      : "Выполни задачу, чтобы она появилась здесь.";
  } else {
    emptyTitle.textContent = "Пока здесь пусто";
    emptyMessage.textContent = "Добавь первую задачу — и начни двигаться к цели.";
  }
}

function renderStats() {
  const completed = tasks.filter((task) => task.completed).length;
  const percentage = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  totalCount.textContent = String(tasks.length);
  completedCount.textContent = String(completed);
  progressPercent.textContent = String(percentage);
  progressFill.style.width = `${percentage}%`;
  progressTrack.setAttribute("aria-valuenow", String(percentage));
  taskBadge.textContent = String(tasks.length);
}

function render() {
  renderTasks();
  renderStats();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();

  if (!title) {
    taskInput.focus();
    return;
  }

  tasks.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    title,
    completed: false
  });
  saveTasks();
  activeFilter = "all";
  updateFilterButtons();
  render();
  taskForm.reset();
  taskInput.focus();
});

function updateFilterButtons() {
  filterButtons.forEach((button) => {
    const isSelected = button.dataset.filter === activeFilter;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    updateFilterButtons();
    renderTasks();
  });
});

function updateTimerDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  timerProgress.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
  timerProgress.style.strokeDashoffset = String(
    TIMER_CIRCUMFERENCE * (1 - remainingSeconds / POMODORO_SECONDS)
  );
}

function stopTimer() {
  window.clearInterval(timerInterval);
  timerInterval = null;
  startButton.disabled = false;
  pauseButton.disabled = true;
}

startButton.addEventListener("click", () => {
  if (timerInterval !== null) {
    return;
  }

  if (remainingSeconds === 0) {
    remainingSeconds = POMODORO_SECONDS;
    updateTimerDisplay();
  }

  startButton.disabled = true;
  pauseButton.disabled = false;
  timerInterval = window.setInterval(() => {
    remainingSeconds -= 1;
    updateTimerDisplay();

    if (remainingSeconds === 0) {
      stopTimer();
      timerDisplay.setAttribute("aria-label", "Сессия завершена");
    }
  }, 1000);
});

pauseButton.addEventListener("click", stopTimer);

resetButton.addEventListener("click", () => {
  stopTimer();
  remainingSeconds = POMODORO_SECONDS;
  timerDisplay.setAttribute("aria-label", "Оставшееся время");
  updateTimerDisplay();
});

document.querySelector("#current-date").textContent = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long"
}).format(new Date());

render();
updateTimerDisplay();

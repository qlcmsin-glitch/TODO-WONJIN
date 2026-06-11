import "./firebase.js";
import {
  subscribeTodos,
  saveAllTodos,
  addTodoToDb,
  updateTodoInDb,
  deleteTodoFromDb,
  deleteDateFromDb,
} from "./todo-db.js";

const STORAGE_KEY = "calendar-todos";

const MONTH_NAMES = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

const state = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
  selectedDate: null,
  todos: {},
  editingId: null,
  editingDateKey: null,
  pickerMode: null,
  yearRangeStart: new Date().getFullYear() - 5,
  isSaving: false,
  firebaseReady: false,
};

const els = {
  app: document.getElementById("app"),
  yearBtn: document.getElementById("yearBtn"),
  monthBtn: document.getElementById("monthBtn"),
  calendarGrid: document.getElementById("calendarGrid"),
  prevMonth: document.getElementById("prevMonth"),
  nextMonth: document.getElementById("nextMonth"),
  goToday: document.getElementById("goToday"),
  selectedDateLabel: document.getElementById("selectedDateLabel"),
  todoCount: document.getElementById("todoCount"),
  todoForm: document.getElementById("todoForm"),
  todoInput: document.getElementById("todoInput"),
  addBtn: document.getElementById("addBtn"),
  todoList: document.getElementById("todoList"),
  emptyMessage: document.getElementById("emptyMessage"),
  todoSection: document.getElementById("todoSection"),
  monthlyModal: document.getElementById("monthlyModal"),
  monthlyTitle: document.getElementById("monthlyTitle"),
  monthlyCount: document.getElementById("monthlyCount"),
  monthlyList: document.getElementById("monthlyList"),
  monthlyEmpty: document.getElementById("monthlyEmpty"),
  openMonthlyBtn: document.getElementById("openMonthlyBtn"),
  closeMonthly: document.getElementById("closeMonthly"),
  viewTabs: document.getElementById("viewTabs"),
  pickerModal: document.getElementById("pickerModal"),
  pickerTitle: document.getElementById("pickerTitle"),
  pickerGrid: document.getElementById("pickerGrid"),
  yearPickerNav: document.getElementById("yearPickerNav"),
  yearRangeLabel: document.getElementById("yearRangeLabel"),
  prevYearRange: document.getElementById("prevYearRange"),
  nextYearRange: document.getElementById("nextYearRange"),
  closePicker: document.getElementById("closePicker"),
  editModal: document.getElementById("editModal"),
  editForm: document.getElementById("editForm"),
  editInput: document.getElementById("editInput"),
  cancelEdit: document.getElementById("cancelEdit"),
};

function loadTodosFromLocal() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

function saveTodosToLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
}

function todosToFirebaseFormat(todos) {
  const result = {};

  for (const [dateKey, items] of Object.entries(todos)) {
    if (Array.isArray(items)) {
      result[dateKey] = Object.fromEntries(items.map((todo) => [todo.id, todo]));
    } else if (items && typeof items === "object") {
      result[dateKey] = items;
    }
  }

  return result;
}

function normalizeTodos(raw) {
  if (!raw) return {};

  const normalized = {};

  for (const [dateKey, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      normalized[dateKey] = value;
    } else if (value && typeof value === "object") {
      normalized[dateKey] = Object.values(value).sort(
        (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
      );
    }
  }

  return normalized;
}

async function initFirebaseTodos() {
  let migrated = false;

  subscribeTodos(async (todos) => {
    if (!migrated && Object.keys(todos).length === 0) {
      const localTodos = loadTodosFromLocal();
      if (Object.keys(localTodos).length > 0) {
        migrated = true;
        try {
          await saveAllTodos(todosToFirebaseFormat(localTodos));
          return;
        } catch (error) {
          console.error("localStorage → Firebase 이전 실패:", error);
        }
      }
    }

    state.todos = normalizeTodos(todos);
    state.firebaseReady = true;
    saveTodosToLocal();
    renderCalendar();
    renderTodoList();
    renderMonthlyTodoList();
  });
}

function setSaving(isSaving) {
  state.isSaving = isSaving;
  els.addBtn.disabled = isSaving || !state.selectedDate;
  els.addBtn.textContent = isSaving ? "저장 중..." : "추가";
}

function formatDateKey(year, month, day) {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function formatDisplayDate(key) {
  const { year, month, day } = parseDateKey(key);
  const date = new Date(year, month, day);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  return `${year}년 ${month + 1}월 ${day}일 (${weekdays[date.getDay()]})`;
}

function formatShortDate(key) {
  const { month, day } = parseDateKey(key);
  const date = new Date(parseDateKey(key).year, month, day);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const holiday = getHolidayDisplayName(key);
  let label = `${day}일 (${weekdays[date.getDay()]})`;
  if (holiday) label += ` · ${holiday}`;
  return label;
}

function getMonthTodoEntries(year, month) {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  return Object.keys(state.todos)
    .filter((key) => key.startsWith(prefix))
    .sort()
    .map((dateKey) => ({ dateKey, todos: state.todos[dateKey] }));
}

function getTodosForDate(key) {
  return state.todos[key] || [];
}

function hasTodos(key) {
  return (state.todos[key]?.length ?? 0) > 0;
}

function renderCalendar() {
  const { currentYear, currentMonth } = state;

  els.yearBtn.textContent = `${currentYear}년`;
  els.monthBtn.textContent = MONTH_NAMES[currentMonth];
  els.calendarGrid.innerHTML = "";

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  const today = new Date();
  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  for (let i = 0; i < firstDay; i++) {
    const day = daysInPrevMonth - firstDay + i + 1;
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const key = formatDateKey(prevYear, prevMonth, day);
    els.calendarGrid.appendChild(createDayCell(day, key, { otherMonth: true }));
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = formatDateKey(currentYear, currentMonth, day);
    els.calendarGrid.appendChild(
      createDayCell(day, key, {
        today: key === todayKey,
        selected: key === state.selectedDate,
        hasTodos: hasTodos(key),
      })
    );
  }

  const totalCells = firstDay + daysInMonth;
  const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);

  for (let day = 1; day <= remaining; day++) {
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const key = formatDateKey(nextYear, nextMonth, day);
    els.calendarGrid.appendChild(createDayCell(day, key, { otherMonth: true }));
  }

  renderMonthlyTodoList();
}

function createDayCell(day, key, options = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "day-cell";
  btn.dataset.date = key;

  if (options.otherMonth) btn.classList.add("other-month");
  if (options.today) btn.classList.add("today");
  if (options.selected) btn.classList.add("selected");
  if (options.hasTodos) btn.classList.add("has-todos");
  if (isSunday(key)) btn.classList.add("sunday");
  if (isKoreanHoliday(key)) btn.classList.add("holiday");

  const holidayName = getHolidayDisplayName(key);
  if (holidayName) {
    btn.classList.add("has-holiday-label");
    btn.innerHTML = `
      <span class="day-num">${day}</span>
      <span class="holiday-label">${escapeHtml(holidayName)}</span>
      <span class="dot"></span>
    `;
  } else {
    btn.innerHTML = `<span class="day-num">${day}</span><span class="dot"></span>`;
  }

  btn.addEventListener("click", () => selectDate(key));
  return btn;
}

function isMobileView() {
  return window.matchMedia("(max-width: 768px)").matches;
}

function setMobileView(view) {
  if (!isMobileView()) return;

  els.app.dataset.view = view;
  els.viewTabs.querySelectorAll(".view-tab").forEach((tab) => {
    const isActive = tab.dataset.view === view;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-current", isActive ? "page" : "false");
  });

  els.monthlyModal.hidden = view !== "monthly";
}

function openMonthlyModal() {
  renderMonthlyTodoList();
  els.monthlyModal.hidden = false;
  lockBodyScroll();
}

function closeMonthlyModal() {
  if (isMobileView()) return;
  els.monthlyModal.hidden = true;
  unlockBodyScroll();
}

function selectDate(key) {
  state.selectedDate = key;
  els.todoInput.disabled = false;
  els.addBtn.disabled = false;
  renderCalendar();
  renderTodoList();

  if (isMobileView()) {
    setMobileView("calendar");
    els.todoSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    closeMonthlyModal();
    els.todoInput.focus();
  }
}

function createTodoItemElement(dateKey, todo) {
  const li = document.createElement("li");
  li.className = `todo-item${todo.completed ? " completed" : ""}`;
  li.dataset.id = todo.id;

  li.innerHTML = `
    <input type="checkbox" class="todo-checkbox" ${todo.completed ? "checked" : ""} aria-label="완료">
    <span class="todo-text">${escapeHtml(todo.text)}</span>
    <div class="todo-actions">
      <button type="button" class="edit-btn">수정</button>
      <button type="button" class="delete-btn">삭제</button>
    </div>
  `;

  li.querySelector(".todo-checkbox").addEventListener("change", (e) => {
    toggleTodo(dateKey, todo.id, e.target.checked);
  });

  li.querySelector(".edit-btn").addEventListener("click", () => {
    openEditModal(dateKey, todo.id, todo.text);
  });

  li.querySelector(".delete-btn").addEventListener("click", () => {
    deleteTodo(dateKey, todo.id);
  });

  return li;
}

function createMonthlyTodoItemElement(dateKey, todo) {
  const li = document.createElement("li");
  li.className = `monthly-todo-item${todo.completed ? " completed" : ""}`;
  li.dataset.id = todo.id;

  li.innerHTML = `
    <input type="checkbox" class="monthly-todo-checkbox" ${todo.completed ? "checked" : ""} aria-label="완료">
    <span class="monthly-todo-text">${escapeHtml(todo.text)}</span>
    <div class="monthly-todo-actions">
      <button type="button" class="monthly-edit-btn">수정</button>
      <button type="button" class="monthly-delete-btn">삭제</button>
    </div>
  `;

  li.querySelector(".monthly-todo-checkbox").addEventListener("change", (e) => {
    toggleTodo(dateKey, todo.id, e.target.checked);
  });

  li.querySelector(".monthly-edit-btn").addEventListener("click", () => {
    openEditModal(dateKey, todo.id, todo.text);
  });

  li.querySelector(".monthly-delete-btn").addEventListener("click", () => {
    deleteTodo(dateKey, todo.id);
  });

  return li;
}

function renderMonthlyTodoList() {
  const { currentYear, currentMonth } = state;
  const today = new Date();
  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  els.monthlyTitle.textContent = `${currentYear}년 ${MONTH_NAMES[currentMonth]} 할일`;
  const entries = getMonthTodoEntries(currentYear, currentMonth);
  const totalCount = entries.reduce((sum, entry) => sum + entry.todos.length, 0);

  els.monthlyCount.textContent = totalCount > 0 ? `총 ${totalCount}개` : "";

  if (entries.length === 0) {
    els.monthlyList.innerHTML = "";
    els.monthlyEmpty.classList.remove("hidden");
    return;
  }

  els.monthlyEmpty.classList.add("hidden");
  els.monthlyList.innerHTML = "";

  entries.forEach(({ dateKey, todos }) => {
    const group = document.createElement("article");
    group.className = "monthly-date-group";

    const dateHeader = document.createElement("div");
    dateHeader.className = "monthly-date-header";
    if (dateKey === todayKey) dateHeader.classList.add("is-today");
    if (dateKey === state.selectedDate) dateHeader.classList.add("is-selected");
    if (isSunday(dateKey) || isKoreanHoliday(dateKey)) dateHeader.classList.add("is-red-day");

    const dateLabel = document.createElement("span");
    dateLabel.className = "monthly-date-label";
    dateLabel.textContent = formatShortDate(dateKey);

    const goBtn = document.createElement("button");
    goBtn.type = "button";
    goBtn.className = "monthly-date-go";
    goBtn.textContent = "선택";
    goBtn.addEventListener("click", () => selectDate(dateKey));

    dateHeader.appendChild(dateLabel);
    dateHeader.appendChild(goBtn);

    const list = document.createElement("ul");
    list.className = "monthly-todo-list";

    todos.forEach((todo) => {
      list.appendChild(createMonthlyTodoItemElement(dateKey, todo));
    });

    group.appendChild(dateHeader);
    group.appendChild(list);
    els.monthlyList.appendChild(group);
  });
}

function renderTodoList() {
  if (!state.selectedDate) {
    els.selectedDateLabel.textContent = "날짜를 선택하세요";
    els.todoCount.textContent = "";
    els.todoList.innerHTML = "";
    els.emptyMessage.classList.remove("hidden");
    els.emptyMessage.textContent = "달력에서 날짜를 클릭하면 할일을 추가할 수 있습니다.";
    return;
  }

  const todos = getTodosForDate(state.selectedDate);
  els.selectedDateLabel.textContent = formatDisplayDate(state.selectedDate);
  els.todoCount.textContent = todos.length > 0 ? `${todos.length}개` : "";

  if (todos.length === 0) {
    els.todoList.innerHTML = "";
    els.emptyMessage.classList.remove("hidden");
    els.emptyMessage.textContent = "등록된 할일이 없습니다. 위에서 새 할일을 추가해 보세요.";
    return;
  }

  els.emptyMessage.classList.add("hidden");
  els.todoList.innerHTML = "";

  todos.forEach((todo) => {
    els.todoList.appendChild(createTodoItemElement(state.selectedDate, todo));
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed || !state.selectedDate || state.isSaving) return;

  const todo = {
    id: crypto.randomUUID(),
    text: trimmed,
    completed: false,
    createdAt: Date.now(),
  };

  setSaving(true);

  try {
    await addTodoToDb(state.selectedDate, todo);
  } catch (error) {
    console.error("할일 추가 실패:", error);
    alert("할일 추가에 실패했습니다. Firebase 연결을 확인해 주세요.");
  } finally {
    setSaving(false);
  }
}

async function toggleTodo(dateKey, id, completed) {
  const todos = state.todos[dateKey];
  if (!todos) return;

  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  try {
    await updateTodoInDb(dateKey, id, { completed });
  } catch (error) {
    console.error("할일 상태 변경 실패:", error);
    alert("할일 상태 변경에 실패했습니다.");
  }
}

async function deleteTodo(dateKey, id) {
  const todos = state.todos[dateKey];
  if (!todos) return;

  try {
    await deleteTodoFromDb(dateKey, id);
    if (todos.length === 1) {
      await deleteDateFromDb(dateKey);
    }
  } catch (error) {
    console.error("할일 삭제 실패:", error);
    alert("할일 삭제에 실패했습니다.");
  }
}

function lockBodyScroll() {
  document.body.style.overflow = "hidden";
}

function unlockBodyScroll() {
  if (els.pickerModal.hidden && els.editModal.hidden && els.monthlyModal.hidden) {
    document.body.style.overflow = "";
  }
}

function openEditModal(dateKey, id, text) {
  state.editingDateKey = dateKey;
  state.editingId = id;
  els.editInput.value = text;
  els.editModal.hidden = false;
  lockBodyScroll();
  els.editInput.focus();
  els.editInput.select();
}

function closeEditModal() {
  state.editingDateKey = null;
  state.editingId = null;
  els.editModal.hidden = true;
  els.editForm.reset();
  unlockBodyScroll();
}

async function updateTodo(dateKey, id, text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const todos = state.todos[dateKey];
  if (!todos) return;

  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  try {
    await updateTodoInDb(dateKey, id, { text: trimmed });
  } catch (error) {
    console.error("할일 수정 실패:", error);
    alert("할일 수정에 실패했습니다.");
  }
}

function openYearPicker() {
  state.pickerMode = "year";
  state.yearRangeStart = state.currentYear - 5;
  els.pickerTitle.textContent = "연도 선택";
  els.yearPickerNav.hidden = false;
  renderYearPicker();
  els.pickerModal.hidden = false;
  lockBodyScroll();
}

function openMonthPicker() {
  state.pickerMode = "month";
  els.pickerTitle.textContent = "월 선택";
  els.yearPickerNav.hidden = true;
  renderMonthPicker();
  els.pickerModal.hidden = false;
  lockBodyScroll();
}

function closePicker() {
  state.pickerMode = null;
  els.pickerModal.hidden = true;
  els.pickerGrid.innerHTML = "";
  unlockBodyScroll();
}

function renderYearPicker() {
  const start = state.yearRangeStart;
  const end = start + 11;
  els.yearRangeLabel.textContent = `${start} – ${end}`;
  els.pickerGrid.innerHTML = "";

  for (let year = start; year <= end; year++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "picker-item";
    btn.textContent = `${year}년`;
    if (year === state.currentYear) btn.classList.add("active");
    btn.addEventListener("click", () => {
      state.currentYear = year;
      closePicker();
      renderCalendar();
    });
    els.pickerGrid.appendChild(btn);
  }
}

function renderMonthPicker() {
  els.pickerGrid.innerHTML = "";

  MONTH_NAMES.forEach((name, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "picker-item";
    btn.textContent = name;
    if (index === state.currentMonth) btn.classList.add("active");
    btn.addEventListener("click", () => {
      state.currentMonth = index;
      closePicker();
      renderCalendar();
    });
    els.pickerGrid.appendChild(btn);
  });
}

function goToToday() {
  const today = new Date();
  state.currentYear = today.getFullYear();
  state.currentMonth = today.getMonth();
  const key = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  state.selectedDate = key;
  els.todoInput.disabled = false;
  els.addBtn.disabled = false;
  renderCalendar();
  renderTodoList();
  if (isMobileView()) setMobileView("calendar");
}

els.prevMonth.addEventListener("click", () => {
  if (state.currentMonth === 0) {
    state.currentMonth = 11;
    state.currentYear--;
  } else {
    state.currentMonth--;
  }
  renderCalendar();
});

els.nextMonth.addEventListener("click", () => {
  if (state.currentMonth === 11) {
    state.currentMonth = 0;
    state.currentYear++;
  } else {
    state.currentMonth++;
  }
  renderCalendar();
});

els.goToday.addEventListener("click", goToToday);

els.openMonthlyBtn.addEventListener("click", openMonthlyModal);
els.closeMonthly.addEventListener("click", closeMonthlyModal);
els.monthlyModal.addEventListener("click", (e) => {
  if (e.target === els.monthlyModal && !isMobileView()) closeMonthlyModal();
});

els.viewTabs.querySelectorAll(".view-tab").forEach((tab) => {
  tab.addEventListener("click", () => setMobileView(tab.dataset.view));
});

window.addEventListener("resize", () => {
  if (!isMobileView()) {
    els.app.dataset.view = "calendar";
    if (!els.monthlyModal.hidden) {
      lockBodyScroll();
    }
  } else {
    els.monthlyModal.hidden = els.app.dataset.view !== "monthly";
    unlockBodyScroll();
  }
});

els.yearBtn.addEventListener("click", openYearPicker);
els.monthBtn.addEventListener("click", openMonthPicker);
els.closePicker.addEventListener("click", closePicker);
els.pickerModal.addEventListener("click", (e) => {
  if (e.target === els.pickerModal) closePicker();
});
els.prevYearRange.addEventListener("click", () => {
  state.yearRangeStart -= 12;
  renderYearPicker();
});
els.nextYearRange.addEventListener("click", () => {
  state.yearRangeStart += 12;
  renderYearPicker();
});

els.todoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  await addTodo(els.todoInput.value);
  els.todoInput.value = "";
  if (!isMobileView()) els.todoInput.focus();
});

els.editForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.editingId && state.editingDateKey) {
    await updateTodo(state.editingDateKey, state.editingId, els.editInput.value);
    closeEditModal();
  }
});

els.cancelEdit.addEventListener("click", closeEditModal);

els.editModal.addEventListener("click", (e) => {
  if (e.target === els.editModal) closeEditModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!els.pickerModal.hidden) closePicker();
    else if (!els.editModal.hidden) closeEditModal();
    else if (!els.monthlyModal.hidden && !isMobileView()) closeMonthlyModal();
  }
});

goToToday();
initFirebaseTodos();

/**
 * Smart Task & Deadline Reminder Pro
 * Features:
 * - Dual Themes (Light/Dark)
 * - Dual Roles (Student vs Admin with CSV export)
 * - Real-Time Live Countdown Tickers (Updated Every 1s)
 * - Audio Chime & Floating Toast Notifications
 * - Task Filtering, Dynamic Search, and Metrics Progress Calculation
 */

// ===================================================
// 1. STATE & GLOBAL CONFIGURATION
// ===================================================
let currentUser = null; // { name, email, role }
let tasks = [];
let countdownTimerId = null;
let currentTheme = localStorage.getItem("taskflow_theme") || "dark";

// Sample Demo Tasks for Quick Testing
const DEMO_TASKS = [
  {
    id: "demo-1",
    title: "Submit Neural Networks Assignment",
    description: "Complete final training experiments and submit report on university portal.",
    deadline: new Date(Date.now() + 1000 * 60 * 45).toISOString(), // 45 mins from now
    reminder: new Date(Date.now() + 1000 * 60 * 10).toISOString(),
    priority: "High",
    category: "Academic",
    status: "Pending",
    owner: "john@example.com",
    reminded: false
  },
  {
    id: "demo-2",
    title: "Prepare Client Web UI Mockups",
    description: "Finalize responsive Figma layouts and send invoice preview.",
    deadline: new Date(Date.now() + 1000 * 60 * 60 * 26).toISOString(), // ~1 day
    reminder: new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString(),
    priority: "Medium",
    category: "Project",
    status: "Pending",
    owner: "john@example.com",
    reminded: false
  },
  {
    id: "demo-3",
    title: "Pay Semester Library Dues",
    description: "Clear outstanding book return fines online.",
    deadline: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours overdue
    reminder: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    priority: "Low",
    category: "Personal",
    status: "Pending",
    owner: "student2@college.edu",
    reminded: true
  }
];

// ===================================================
// 2. DOM REFERENCES
// ===================================================
const htmlEl = document.documentElement;
const themeToggleBtn = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

// Auth Elements
const authSection = document.getElementById("auth-section");
const loginForm = document.getElementById("login-form");
const userNameInput = document.getElementById("user-name");
const userEmailInput = document.getElementById("user-email");
const initialRoleSelect = document.getElementById("initial-role");
const demoLoginBtn = document.getElementById("demo-login-btn");

// Dashboard & User Elements
const dashboardSection = document.getElementById("dashboard-section");
const roleContainer = document.getElementById("role-container");
const roleSelect = document.getElementById("role-select");
const displayUserName = document.getElementById("display-user-name");
const displayUserEmail = document.getElementById("display-user-email");
const roleBadge = document.getElementById("role-badge");
const userAvatar = document.getElementById("user-avatar");
const logoutBtn = document.getElementById("logout-btn");
const exportBtn = document.getElementById("export-btn");
const adminBanner = document.getElementById("admin-banner");

// Metrics
const statTotal = document.getElementById("stat-total");
const statPending = document.getElementById("stat-pending");
const statCompleted = document.getElementById("stat-completed");
const statOverdue = document.getElementById("stat-overdue");
const progressBarFill = document.getElementById("progress-bar-fill");
const progressText = document.getElementById("progress-text");

// Task Form & List Elements
const taskForm = document.getElementById("task-form");
const taskTitle = document.getElementById("task-title");
const taskDesc = document.getElementById("task-desc");
const taskDeadline = document.getElementById("task-deadline");
const taskReminder = document.getElementById("task-reminder");
const taskPriority = document.getElementById("task-priority");
const taskCategory = document.getElementById("task-category");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");

// Toolbar Controls
const searchInput = document.getElementById("search-input");
const statusFilter = document.getElementById("status-filter");
const sortSelect = document.getElementById("sort-select");
const toastContainer = document.getElementById("toast-container");

// ===================================================
// 3. THEME CONTROLLER (LIGHT / DARK MODES)
// ===================================================
function initTheme() {
  htmlEl.setAttribute("data-theme", currentTheme);
  themeIcon.textContent = currentTheme === "dark" ? "☀️" : "🌙";
}

themeToggleBtn.addEventListener("click", () => {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  htmlEl.setAttribute("data-theme", currentTheme);
  themeIcon.textContent = currentTheme === "dark" ? "☀️" : "🌙";
  localStorage.setItem("taskflow_theme", currentTheme);
});

initTheme();

// ===================================================
// 4. AUTHENTICATION & ROLE MANAGEMENT
// ===================================================

function loginUser(name, email, role) {
  currentUser = { name, email, role };

  // Set avatar initials
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);

  userAvatar.textContent = initials || "U";
  displayUserName.textContent = name;
  displayUserEmail.textContent = email;
  roleSelect.value = role;

  updateRoleUI(role);

  // Load demo tasks into memory
  if (tasks.length === 0) {
    tasks = JSON.parse(JSON.stringify(DEMO_TASKS));
  }

  // Toggle View
  authSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  roleContainer.classList.remove("hidden");

  // Start Live Countdown Loop
  startCountdownLoop();

  // Show welcome toast
  showToast(`Welcome back, ${name}!`, `Logged in under ${role} Mode.`, "👋");

  renderDashboard();
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = userNameInput.value.trim();
  const email = userEmailInput.value.trim();
  const role = initialRoleSelect.value;
  if (name && email) loginUser(name, email, role);
});

// Quick Demo Login Shortcut
demoLoginBtn.addEventListener("click", () => {
  loginUser("Alex Morgan", "alex.morgan@university.edu", "Student");
});

// Role Switcher Handler in Navbar
roleSelect.addEventListener("change", (e) => {
  if (!currentUser) return;
  currentUser.role = e.target.value;
  updateRoleUI(currentUser.role);
  showToast("Role Updated", `Switched to ${currentUser.role} Mode view.`, "🔄");
  renderDashboard();
});

function updateRoleUI(role) {
  roleBadge.textContent = role;
  roleBadge.className = `badge ${role === "Admin" ? "badge-admin" : "badge-student"}`;
  
  if (role === "Admin") {
    adminBanner.classList.remove("hidden");
  } else {
    adminBanner.classList.add("hidden");
  }
}

// Logout Handler
logoutBtn.addEventListener("click", () => {
  if (countdownTimerId) clearInterval(countdownTimerId);
  currentUser = null;
  authSection.classList.remove("hidden");
  dashboardSection.classList.add("hidden");
  roleContainer.classList.add("hidden");
  loginForm.reset();
  showToast("Logged Out", "You have safely ended your session.", "🔒");
});

// ===================================================
// 5. TASK CRUD OPERATIONS
// ===================================================

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = taskTitle.value.trim();
  const description = taskDesc.value.trim();
  const deadline = taskDeadline.value;
  const reminder = taskReminder.value;
  const priority = taskPriority.value;
  const category = taskCategory.value;

  if (!title || !deadline || !reminder) {
    showToast("Validation Error", "Please provide title, deadline and reminder.", "⚠️");
    return;
  }

  const newTask = {
    id: "task-" + Date.now(),
    title,
    description,
    deadline: new Date(deadline).toISOString(),
    reminder: new Date(reminder).toISOString(),
    priority,
    category,
    status: "Pending",
    owner: currentUser.email,
    reminded: false,
    createdAt: new Date().toISOString()
  };

  tasks.unshift(newTask);
  taskForm.reset();
  showToast("Task Created", `"${title}" added with ${priority} priority.`, "✨");
  playNotificationSound(600, 0.1);
  renderDashboard();
});

function toggleTaskStatus(taskId) {
  const task = tasks.find((t) => t.id === taskId);
  if (task) {
    task.status = task.status === "Completed" ? "Pending" : "Completed";
    const msg = task.status === "Completed" ? "Task Marked as Completed!" : "Task Moved to Pending.";
    showToast("Status Changed", msg, task.status === "Completed" ? "✅" : "⏳");
    playNotificationSound(800, 0.08);
    renderDashboard();
  }
}

function deleteTask(taskId) {
  tasks = tasks.filter((t) => t.id !== taskId);
  showToast("Task Deleted", "Item permanently removed.", "🗑️");
  renderDashboard();
}

// ===================================================
// 6. METRICS, SEARCH & RENDERING ENGINE
// ===================================================

function renderDashboard() {
  const now = new Date();
  
  // Role scope filtering: Students only see their own tasks; Admins see all tasks
  const visibleTasks = tasks.filter((task) => {
    if (currentUser.role === "Admin") return true;
    return task.owner === currentUser.email;
  });

  // Calculate statistics
  let pendingCount = 0;
  let completedCount = 0;
  let overdueCount = 0;

  visibleTasks.forEach((t) => {
    const isOverdue = new Date(t.deadline) < now && t.status !== "Completed";
    if (t.status === "Completed") completedCount++;
    else if (isOverdue) overdueCount++;
    else pendingCount++;
  });

  statTotal.textContent = visibleTasks.length;
  statPending.textContent = pendingCount;
  statCompleted.textContent = completedCount;
  statOverdue.textContent = overdueCount;

  // Productivity Rate Calculation
  const total = visibleTasks.length;
  const rate = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  progressBarFill.style.width = `${rate}%`;
  progressText.textContent = `${rate}% Complete`;

  // Apply Search, Status Filter & Sorting
  const query = searchInput.value.toLowerCase().trim();
  const filter = statusFilter.value;
  const sort = sortSelect.value;

  let filtered = visibleTasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(query) ||
      t.category.toLowerCase().includes(query) ||
      (t.description && t.description.toLowerCase().includes(query));

    const isOverdue = new Date(t.deadline) < now && t.status !== "Completed";
    const currentStatus = isOverdue ? "Overdue" : t.status;

    if (!matchesSearch) return false;
    if (filter === "all") return true;
    if (filter === "Overdue") return isOverdue;
    return currentStatus === filter;
  });

  // Sorting
  filtered.sort((a, b) => {
    if (sort === "deadline-asc") return new Date(a.deadline) - new Date(b.deadline);
    if (sort === "deadline-desc") return new Date(b.deadline) - new Date(a.deadline);
    if (sort === "priority") {
      const pWeights = { High: 3, Medium: 2, Low: 1 };
      return pWeights[b.priority] - pWeights[a.priority];
    }
    return 0;
  });

  // Render HTML List
  taskList.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
  }

  filtered.forEach((task) => {
    const isOverdue = new Date(task.deadline) < now && task.status !== "Completed";
    const displayStatus = isOverdue ? "Overdue" : task.status;
    const countdown = formatCountdown(new Date(task.deadline), now, task.status === "Completed");

    const li = document.createElement("li");
    li.className = `task-item priority-${task.priority.toLowerCase()} ${
      task.status === "Completed" ? "completed" : ""
    }`;

    li.innerHTML = `
      <div class="task-header">
        <h4 class="task-title">${escapeHtml(task.title)}</h4>
        <div class="task-tags">
          <span class="tag-cat">${task.category}</span>
          <span class="badge tag-priority-${task.priority.toLowerCase()}">${task.priority}</span>
          <span class="badge tag-status-${displayStatus.toLowerCase()}">${displayStatus}</span>
        </div>
      </div>

      ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ""}

      <!-- Live Countdown Ticker -->
      <div class="countdown-box ${isOverdue ? "overdue" : ""}">
        <span>${isOverdue ? "🚨" : "⏱️"}</span>
        <span>${countdown}</span>
      </div>

      <div class="task-meta-grid">
        <span><strong>Deadline:</strong> ${new Date(task.deadline).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
        <span><strong>Reminder:</strong> ${new Date(task.reminder).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
        ${currentUser.role === "Admin" ? `<span><strong>User:</strong> ${task.owner}</span>` : ""}
      </div>

      <div class="task-actions">
        <button class="btn btn-sm btn-action-complete" onclick="toggleTaskStatus('${task.id}')">
          ${task.status === "Completed" ? "↺ Mark Pending" : "✓ Complete"}
        </button>
        <button class="btn btn-sm btn-action-delete" onclick="deleteTask('${task.id}')">
          ✕ Delete
        </button>
      </div>
    `;

    taskList.appendChild(li);
  });
}

// Real-Time Countdown Formatter (DD : HH : MM : SS)
function formatCountdown(targetDate, now, isCompleted) {
  if (isCompleted) return "Status: Completed 🎉";

  const diffMs = targetDate - now;
  const isOverdue = diffMs < 0;
  const absDiff = Math.abs(diffMs);

  const days = Math.floor(absDiff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((absDiff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((absDiff / 1000 / 60) % 60);
  const seconds = Math.floor((absDiff / 1000) % 60);

  const pad = (n) => String(n).padStart(2, "0");
  const timeString = `${days > 0 ? `${days}d ` : ""}${pad(hours)}h : ${pad(minutes)}m : ${pad(seconds)}s`;

  return isOverdue ? `Overdue by: -${timeString}` : `Remaining: ${timeString}`;
}

// Clickable Stat Cards for Instant Filtering
document.querySelectorAll(".stat-card").forEach((card) => {
  card.addEventListener("click", () => {
    const filter = card.getAttribute("data-filter");
    statusFilter.value = filter;
    renderDashboard();
  });
});

searchInput.addEventListener("input", renderDashboard);
statusFilter.addEventListener("change", renderDashboard);
sortSelect.addEventListener("change", renderDashboard);

// ===================================================
// 7. REAL-TIME COUNTDOWN & REMINDER ENGINE
// ===================================================

function startCountdownLoop() {
  if (countdownTimerId) clearInterval(countdownTimerId);

  // Ticks every 1 second for live countdowns & reminder checks
  countdownTimerId = setInterval(() => {
    checkReminders();
    renderDashboard();
  }, 1000);
}

function checkReminders() {
  const now = new Date();

  tasks.forEach((task) => {
    if (task.status !== "Completed" && !task.reminded) {
      const reminderTime = new Date(task.reminder);

      if (now >= reminderTime) {
        task.reminded = true;

        // Play synthetic chime sound
        playNotificationSound(880, 0.25);

        // Show prominent toast notification
        showToast(
          `🔔 DEADLINE REMINDER!`,
          `Task "${task.title}" is due on ${new Date(task.deadline).toLocaleTimeString()}`,
          "⏰"
        );
      }
    }
  });
}

// Web Audio API Synthesizer Chime (Zero External Audio Files Needed)
function playNotificationSound(frequency = 600, duration = 0.15) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    // Graceful fallback if autoplay policy blocks audio
  }
}

// Floating Toast Notification Creator
function showToast(title, message, icon = "ℹ️") {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div>
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-msg">${escapeHtml(message)}</div>
    </div>
  `;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = "opacity 0.4s ease, transform 0.4s ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateX(50px)";
    setTimeout(() => toast.remove(), 400);
  }, 4500);
}

// ===================================================
// 8. EXCEL / CSV DATA EXPORTER (FR-01 / FR-13 Compliance)
// ===================================================
exportBtn.addEventListener("click", () => {
  if (tasks.length === 0) {
    showToast("Export Failed", "No tasks available to export.", "⚠️");
    return;
  }

  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "Task ID,Title,Description,Priority,Category,Deadline,Reminder,Status,Owner\n";

  tasks.forEach((t) => {
    const row = [
      t.id,
      `"${(t.title || "").replace(/"/g, '""')}"`,
      `"${(t.description || "").replace(/"/g, '""')}"`,
      t.priority,
      t.category,
      t.deadline,
      t.reminder,
      t.status,
      t.owner
    ].join(",");
    csvContent += row + "\n";
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `TaskFlow_Export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showToast("Export Ready", "Tasks successfully downloaded as CSV sheet.", "📊");
});

// Helper: XSS Protection
function escapeHtml(str) {
  if (!str) return "";
  const d = document.createElement("div");
  d.innerText = str;
  return d.innerHTML;
}

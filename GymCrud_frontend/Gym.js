"use strict";

/**
 * Forge Fitness member dashboard.
 * Expected Spring Boot API:
 *   GET    /api/members       -> [{ id, firstName, lastName, contact, age, plan, joiningDate, endDate }]
 *   POST   /api/members       -> creates a member and returns the saved entity (including id)
 *   PUT    /api/members/{id}  -> updates and returns the saved entity
 *   DELETE /api/members/{id}  -> returns a successful HTTP status (200 or 204)
 * Dates are exchanged as yyyy-MM-dd strings. If your controller uses a different
 * property name or endpoint, update API_BASE / payload mapping below to match it.
 */

const API_ROOT = "http://localhost:5000";
const API_BASE = `${API_ROOT}/api`;
const EXPIRING_WITHIN_DAYS = 7;
const PLAN_MONTHS = Object.freeze({ "1 month": 1, "3 months": 3, "6 months": 6, "1 year": 12 });

let members = [];
let searchTerm = "";
let statusFilterValue = "all";
let lastFocusedElement = null;

const $ = (id) => document.getElementById(id);
const gymForm = $("gymForm");
const membersBody = $("membersBody");
const searchInput = $("searchInput");
const statusFilter = $("statusFilter");
const loadingState = $("loadingState");
const errorState = $("errorState");
const emptyState = $("emptyState");
const membersTable = $("membersTable");
const statTotal = $("statTotal");
const statActive = $("statActive");
const statExpiring = $("statExpiring");
const statExpired = $("statExpired");
const editModal = $("editModal");
const editForm = $("editForm");
const closeEditModal = $("closeEditModal");
const cancelEdit = $("cancelEdit");
const toastContainer = $("toastContainer");
const refreshMembersBtn = $("refreshMembersBtn");
const retryLoadBtn = $("retryLoadBtn");
const addMemberBtn = $("addMemberBtn");

 document.addEventListener("DOMContentLoaded", init);

function init() {
  if (!gymForm || !membersBody) return;

  gymForm.addEventListener("submit", handleAddMember);
  editForm.addEventListener("submit", handleSaveEdit);
  closeEditModal.addEventListener("click", hideEditModal);
  cancelEdit.addEventListener("click", hideEditModal);
  editModal.addEventListener("click", (event) => {
    if (event.target === editModal) hideEditModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !editModal.hidden) hideEditModal();
  });

  searchInput.addEventListener("input", debounce((event) => {
    searchTerm = event.target.value.trim().toLowerCase();
    renderTable();
  }, 160));

  statusFilter.addEventListener("change", (event) => {
    statusFilterValue = event.target.value;
    renderTable();
  });

  membersBody.addEventListener("click", handleTableClick);
  refreshMembersBtn.addEventListener("click", fetchMembers);
  retryLoadBtn.addEventListener("click", fetchMembers);

  // Keep phone fields numeric even when users paste a formatted number.
  [$("contact"), $("editContact")].forEach((input) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 10);
    });
  });

  // Pre-fill today's local date to reduce typing for a new record.
  $("joinDateInput").value = todayString();
  $("currentYear").textContent = String(new Date().getFullYear());

  setupNavigation();
setupPlanSelection();
setupAuthentication();
checkCurrentSession();
  // setupNavigation();
  // setupPlanSelection();
  // // fetchMembers();
}


/* =========================================
   AUTHENTICATION
   ========================================= */

let currentUser = null;
let csrfDetails = null;

function setupAuthentication() {
  $("showLoginBtn").addEventListener("click", () => {
    showAuthMode("login");
  });

  $("showRegisterBtn").addEventListener("click", () => {
    showAuthMode("register");
  });

  $("loginForm").addEventListener("submit", handleLogin);
  $("registerForm").addEventListener("submit", handleRegister);

  $("profileTrigger").addEventListener("click", () => {
    const menu = $("profileMenu");
    const isOpening = menu.hidden;

    menu.hidden = !isOpening;
    $("profileTrigger").setAttribute("aria-expanded", String(isOpening));
  });

  $("logoutBtn").addEventListener("click", handleLogout);

  document.addEventListener("click", (event) => {
    const area = $("profileArea");

    if (area && !area.contains(event.target)) {
      $("profileMenu").hidden = true;
      $("profileTrigger").setAttribute("aria-expanded", "false");
    }
  });
}

function showAuthMode(mode) {
  const isLogin = mode === "login";

  $("loginForm").hidden = !isLogin;
  $("registerForm").hidden = isLogin;

  $("showLoginBtn").classList.toggle("active", isLogin);
  $("showRegisterBtn").classList.toggle("active", !isLogin);

  $("showLoginBtn").setAttribute("aria-pressed", String(isLogin));
  $("showRegisterBtn").setAttribute("aria-pressed", String(!isLogin));

  $("authEyebrow").textContent = isLogin
    ? "YOUR NEXT CHAPTER STARTS HERE"
    : "START YOUR NEXT CHAPTER";

  $("authTitle").innerHTML = isLogin
    ? "WELCOME<br><span>BACK.</span>"
    : "JOIN THE<br><span>MOVEMENT.</span>";

  $("authDescription").textContent = isLogin
    ? "Sign in to access your Forge Fitness workspace."
    : "Create your account to access your Forge Fitness workspace.";

  clearAuthMessage();
}

function showAuthMessage(message, isError = true) {
  const element = $("authMessage");

  element.textContent = message;
  element.hidden = false;
  element.style.borderColor = isError ? "#68413b" : "#475b27";
  element.style.background = isError ? "#291b18" : "#202719";
  element.style.color = isError ? "#ffb6a7" : "#d9fa56";
}

function clearAuthMessage() {
  const element = $("authMessage");
  element.textContent = "";
  element.hidden = true;
}

function setAuthButtonLoading(buttonId, isLoading, loadingText, normalText) {
  const button = $(buttonId);

  button.disabled = isLoading;
  button.querySelector("span").textContent = isLoading
    ? loadingText
    : normalText;
}

/* Fetch a CSRF token using the existing backend endpoint. */
async function getCsrfDetails() {
  const response = await fetch(`${API_BASE}/auth/csrf`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`Could not obtain CSRF token (${response.status}).`);
  }

  const details = await response.json();

  if (!details.token || !details.headerName) {
    throw new Error(
      "The CSRF endpoint did not return token and headerName."
    );
  }

  csrfDetails = details;
  return details;
}

/*
 * Use this helper for backend requests.
 * It sends session cookies and adds CSRF headers to
 * POST, PUT, PATCH and DELETE requests.
 */
async function apiFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)) {
    const csrf = await getCsrfDetails();
    headers.set(csrf.headerName, csrf.token);
  }

  return fetch(url, {
    ...options,
    method,
    headers,
    credentials: "include"
  });
}

async function checkCurrentSession() {
  try {
    const response = await apiFetch(`${API_BASE}/auth/me`, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      showAuthenticationScreen();
      return;
    }

    const user = await response.json();

    if (!user || !user.email || !user.name) {
      showAuthenticationScreen();
      return;
    }

    enterAuthenticatedWorkspace(user);
  } catch (error) {
    console.error("Session check failed:", error);
    showAuthenticationScreen();
  }
}

function showAuthenticationScreen() {
  currentUser = null;

  document.body.classList.remove("is-authenticated");
  $("authScreen").hidden = false;
  $("profileArea").hidden = true;
  $("profileMenu").hidden = true;
  $("profileTrigger").setAttribute("aria-expanded", "false");
}

function enterAuthenticatedWorkspace(user) {
  currentUser = user;

  const name = user.name.trim();
  const firstName = name.split(/\s+/)[0];
  const initial = firstName.charAt(0).toUpperCase();

  $("profileAvatar").textContent = initial;
  $("profileMenuAvatar").textContent = initial;
  $("profileTriggerName").textContent = firstName;
  $("profileName").textContent = name;
  $("profileEmail").textContent = user.email;
  $("profileRole").textContent = user.role || "ROLE_USER";

  $("authScreen").hidden = true;
  $("profileArea").hidden = false;
  $("profileMenu").hidden = true;

  document.body.classList.add("is-authenticated");

  fetchMembers();
}

/* Login existing account. */
async function handleLogin(event) {
  event.preventDefault();
  clearAuthMessage();

  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPassword").value;

  setAuthButtonLoading(
    "loginSubmitBtn",
    true,
    "Signing in...",
    "Sign in to workspace"
  );

  try {
    const response = await apiFetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.message || result.error || "Invalid email or password."
      );
    }

    const meResponse = await apiFetch(`${API_BASE}/auth/me`, {
      headers: { Accept: "application/json" }
    });

    if (!meResponse.ok) {
      throw new Error("Login succeeded, but the user session could not be verified.");
    }

    const user = await meResponse.json();

    $("loginForm").reset();
    enterAuthenticatedWorkspace(user);
  } catch (error) {
    console.error("Login failed:", error);
    showAuthMessage(error.message || "Unable to sign in. Check the backend connection.");
  } finally {
    setAuthButtonLoading(
      "loginSubmitBtn",
      false,
      "Signing in...",
      "Sign in to workspace"
    );
  }
}

/* Register a new account. */
async function handleRegister(event) {
  event.preventDefault();
  clearAuthMessage();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim().toLowerCase();
  const password = $("registerPassword").value;

  if (!name) {
    showAuthMessage("Please enter your full name.");
    return;
  }

  if (password.length < 8) {
    showAuthMessage("Your password must contain at least 8 characters.");
    return;
  }

  setAuthButtonLoading(
    "registerSubmitBtn",
    true,
    "Creating account...",
    "Create your account"
  );

  try {
    const response = await apiFetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ name, email, password })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.message || result.error || "Unable to create your account."
      );
    }

    /*
     * Your current backend registers and authenticates the
     * new user in the same request. Verify that session.
     */
    const meResponse = await apiFetch(`${API_BASE}/auth/me`, {
      headers: { Accept: "application/json" }
    });

    if (!meResponse.ok) {
      throw new Error(
        "Account created, but the session could not be verified. Please sign in."
      );
    }

    const user = await meResponse.json();

    $("registerForm").reset();
    enterAuthenticatedWorkspace(user);
  } catch (error) {
    console.error("Registration failed:", error);
    showAuthMessage(error.message || "Unable to register. Check the backend connection.");
  } finally {
    setAuthButtonLoading(
      "registerSubmitBtn",
      false,
      "Creating account...",
      "Create your account"
    );
  }
}

/* Sign out and invalidate the server-side session. */
async function handleLogout() {
  const button = $("logoutBtn");
  button.disabled = true;
  button.textContent = "Signing out...";

  try {
    const response = await apiFetch(`${API_ROOT}/logout`, {
      method: "POST",
      headers: { Accept: "application/json" }
    });

    /*
     * Spring Security's default logout may redirect to
     * /login. A redirect is expected with the default setup.
     */
    if (!response.ok) {
      throw new Error(`Sign-out failed (${response.status}).`);
    }

    csrfDetails = null;
    showAuthenticationScreen();
    showAuthMode("login");
    showAuthMessage("You have signed out.", false);
  } catch (error) {
    console.error("Sign-out failed:", error);
    toast(error.message || "Could not sign out. Please try again.", "error");
  } finally {
    button.disabled = false;
    button.innerHTML = '<span aria-hidden="true">↪</span> Sign out';
  }
}


function setupNavigation() {
  const toggle = $("navToggle");
  const navLinks = $("navLinks");
  if (!toggle || !navLinks) return;

  toggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
    });
  });

  const sections = [...document.querySelectorAll("main section[id]")];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.querySelectorAll(".nav-link").forEach((link) => {
        link.classList.toggle("active", link.getAttribute("href") === `#${visible.target.id}`);
      });
    }, { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.15, 0.35] });
    sections.forEach((section) => observer.observe(section));
  }
}

function setupPlanSelection() {
  document.querySelectorAll("[data-select-plan]").forEach((button) => {
    button.addEventListener("click", () => {
      const select = $("plan");
      select.value = button.dataset.selectPlan;
      $("member-form").scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => select.focus({ preventScroll: true }), 350);
      toast(`${select.value} plan selected. Complete the member details below.`, "success");
    });
  });
}

// ------------------------------ API calls ------------------------------
async function fetchMembers() {
  setLoading(true);
  try {
    const response = await apiFetch(`${API_BASE}/members`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("The member endpoint did not return a JSON array.");
    members = data;
    hideStates();
    renderAll();
  } catch (error) {
    console.error("Failed to load members:", error);
    showState(errorState, "Couldn't load member records. Check that your Spring Boot backend is running and /api/members is available.");
    membersTable.hidden = true;
    $("resultCount").textContent = "Unavailable";
    toast("Couldn't reach the member API. Check the backend and try again.", "error");
  } finally {
    setLoading(false);
  }
}

async function createMember(member) {
  const response = await apiFetch(`${API_BASE}/members`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify(member)
  });

  if (!response.ok) {
    throw new Error(`Failed to create member: ${response.status}`);
  }

  return response.json();
}

async function updateMember(id, payload) {
  const response = await apiFetch(`${API_BASE}/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(await getResponseError(response));
  if (response.status === 204) return { id, ...payload };
  return response.json();
}

async function deleteMemberRequest(id) {
  const response = await apiFetch(`${API_BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok) throw new Error(await getResponseError(response));
}

async function getResponseError(response) {
  let detail = "";
  try {
    const payload = await response.json();
    detail = payload.message || payload.error || "";
  } catch (_) {
    // Some Spring Boot errors return plain text or an empty response body.
  }
  return detail || `Server returned ${response.status}`;
}

// ------------------------------ Add member ------------------------------
async function handleAddMember(event) {
  event.preventDefault();
  const details = readMemberForm(false);
  const validationError = validateMemberInput(details);
  if (validationError) {
    toast(validationError, "error");
    focusInvalidField(details, false);
    return;
  }

  const payload = buildPayload(details);
  addMemberBtn.disabled = true;
  addMemberBtn.innerHTML = "<span>Adding member…</span><span aria-hidden=\"true\">↻</span>";

  try {
    const created = await createMember(payload);
    members.push(created);
    renderAll();
    gymForm.reset();
    $("joinDateInput").value = todayString();
    toast(`${details.firstName} ${details.lastName} was added successfully.`, "success");
  } catch (error) {
    console.error("Failed to add member:", error);
    toast(`Couldn't add this member. ${error.message}`, "error");
  } finally {
    addMemberBtn.disabled = false;
    addMemberBtn.innerHTML = "<span>Add member</span><span aria-hidden=\"true\">↗</span>";
  }
}



function readMemberForm(isEdit) {
  const prefix = isEdit ? "edit" : "";

  const get = (base) => {
    const id = isEdit
      ? `${prefix}${base[0].toUpperCase()}${base.slice(1)}`
      : base === "joinDate"
        ? "joinDateInput"
        : base;

    return document.getElementById(id);
  };

  return {
    id: isEdit ? $("editId").value : undefined,
    firstName: get("firstname").value.trim(),
    lastName: get("lastname").value.trim(),
    contact: get("contact").value.trim(),
    age: get("age").value,
    plan: get("plan").value,
    joinDate: get("joinDate").value
  };
}


function buildPayload(details) {
  return {
    firstName: details.firstName,
    lastName: details.lastName,
    contact: details.contact,
    age: Number(details.age),
    plan: details.plan,
    joiningDate: details.joinDate,
    endDate: calculateEndDate(details.joinDate, details.plan)
  };
}

function focusInvalidField(details, isEdit = false) {
  const prefix = isEdit ? "edit" : "";
  const fieldId = (name) => isEdit ? `${prefix}${name[0].toUpperCase()}${name.slice(1)}` : name;
  const fields = [
    [Boolean(details.firstName), $(fieldId("firstname"))], [Boolean(details.lastName), $(fieldId("lastname"))],
    [/^\d{10}$/.test(details.contact), $(fieldId("contact"))],
    [Number(details.age) >= 10 && Number(details.age) <= 100 && Number.isInteger(Number(details.age)), $(fieldId("age"))],
    [Boolean(details.plan), $(fieldId("plan"))], [Boolean(details.joinDate), $(fieldId("joinDate"))]
  ];
  const invalid = fields.find(([valid]) => !valid);
  if (invalid) invalid[1].focus();
}

// ------------------------------ Edit member -----------------------------
function openEditModal(id) {
  const member = members.find((item) => String(item.id) === String(id));
  if (!member) return;

  lastFocusedElement = document.activeElement;
  $("editId").value = member.id;
  $("editFirstname").value = member.firstName ?? "";
  $("editLastname").value = member.lastName ?? "";
  $("editContact").value = member.contact ?? "";
  $("editAge").value = member.age ?? "";
  $("editPlan").value = member.plan ?? "1 month";
  $("editJoinDate").value = normalizeDateInput(member.joiningDate);
  editModal.hidden = false;
  document.body.style.overflow = "hidden";
  $("editFirstname").focus();
}

function hideEditModal() {
  editModal.hidden = true;
  document.body.style.overflow = "";
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") lastFocusedElement.focus();
}

async function handleSaveEdit(event) {
  event.preventDefault();
  const details = readMemberForm(true);
  const validationError = validateMemberInput(details);
  if (validationError) {
    toast(validationError, "error");
    focusInvalidField(details, true);
    return;
  }

  try {
    const payload = buildPayload(details);
    const updated = await updateMember(details.id, payload);
    members = members.map((member) => String(member.id) === String(details.id) ? { ...member, ...updated, id: updated.id ?? member.id } : member);
    renderAll();
    hideEditModal();
    toast("Member details updated.", "success");
  } catch (error) {
    console.error("Failed to update member:", error);
    toast(`Couldn't save those changes. ${error.message}`, "error");
  }
}

// ------------------------------ Delete member ---------------------------
async function handleDelete(id) {
  const member = members.find((item) => String(item.id) === String(id));
  if (!member) return;
  const confirmed = window.confirm(`Remove ${member.firstName} ${member.lastName} from the member directory? This cannot be undone.`);
  if (!confirmed) return;

  try {
    await deleteMemberRequest(id);
    members = members.filter((item) => String(item.id) !== String(id));
    renderAll();
    toast("Member removed from the directory.", "success");
  } catch (error) {
    console.error("Failed to delete member:", error);
    toast(`Couldn't remove this member. ${error.message}`, "error");
  }
}

function handleTableClick(event) {
  const editButton = event.target.closest(".text-btn.edit");
  const deleteButton = event.target.closest(".text-btn.delete");
  if (editButton) openEditModal(editButton.dataset.id);
  if (deleteButton) handleDelete(deleteButton.dataset.id);
}

// ------------------------------ Rendering -------------------------------
function renderAll() {
  renderTable();
  renderStats();
}

function getFilteredMembers() {
  return members.filter((member) => {
    const fullName = `${member.firstName ?? ""} ${member.lastName ?? ""}`.toLowerCase();
    const values = [fullName, member.contact, member.plan, member.age].map((value) => String(value ?? "").toLowerCase());
    const matchesSearch = !searchTerm || values.some((value) => value.includes(searchTerm));
    const status = computeStatus(member.endDate).key;
    const matchesStatus = statusFilterValue === "all" || status === statusFilterValue;
    return matchesSearch && matchesStatus;
  });
}

function renderTable() {
  const filtered = getFilteredMembers();
  $("resultCount").textContent = `${filtered.length} ${filtered.length === 1 ? "record" : "records"}`;

  if (members.length === 0) {
    membersTable.hidden = true;
    showState(emptyState, "There are no member records yet. Add your first member to get started.");
    return;
  }
  if (filtered.length === 0) {
    membersTable.hidden = true;
    const hasFilters = Boolean(searchTerm) || statusFilterValue !== "all";
    showState(emptyState, hasFilters ? "No records match your search or status filter. Try changing your filters." : "No member records found.");
    return;
  }

  hideStates();
  membersTable.hidden = false;
  membersBody.innerHTML = filtered.map(rowTemplate).join("");
}

function rowTemplate(member) {
  const status = computeStatus(member.endDate);
  const fullName = `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim();
  const initials = `${String(member.firstName ?? "M").trim().charAt(0)}${String(member.lastName ?? "").trim().charAt(0)}`.toUpperCase();
  const shortId = member.id === undefined || member.id === null ? "MEMBER" : `ID · ${String(member.id).slice(0, 8)}`;
  return `
    <tr>
      <td data-label="Member"><div class="member-cell"><span class="member-avatar" aria-hidden="true">${escapeHtml(initials || "M")}</span><span><span class="member-name">${escapeHtml(fullName || "Unnamed member")}</span><span class="member-id">${escapeHtml(shortId)}</span></span></div></td>
      <td data-label="Age">${escapeHtml(member.age ?? "—")}</td>
      <td data-label="Contact">${escapeHtml(member.contact ?? "—")}</td>
      <td data-label="Plan"><span class="plan-chip">${escapeHtml(member.plan ?? "—")}</span></td>
      <td data-label="Joined">${escapeHtml(formatDate(member.joiningDate))}</td>
      <td data-label="Expires">${escapeHtml(formatDate(member.endDate))}</td>
      <td data-label="Status"><span class="badge ${status.className}">${status.label}</span></td>
      <td data-label="Actions"><div class="action-cell"><button type="button" class="text-btn edit" data-id="${escapeHtml(member.id)}">Edit</button><button type="button" class="text-btn delete" data-id="${escapeHtml(member.id)}">Delete</button></div></td>
    </tr>`;
}

function renderStats() {
  const total = members.length;
  const active = members.filter((member) => computeStatus(member.endDate).key === "active").length;
  const expiring = members.filter((member) => computeStatus(member.endDate).key === "expiring").length;
  const expired = members.filter((member) => computeStatus(member.endDate).key === "expired").length;
  countUp(statTotal, total);
  countUp(statActive, active);
  countUp(statExpiring, expiring);
  countUp(statExpired, expired);
}

function setLoading(isLoading) {
  refreshMembersBtn.disabled = isLoading;
  refreshMembersBtn.style.opacity = isLoading ? ".55" : "1";
  refreshMembersBtn.style.cursor = isLoading ? "wait" : "pointer";
  if (isLoading) {
    showState(loadingState, "Loading member records…");
    membersTable.hidden = true;
  }
}

function showState(element, message) {
  hideStates();
  // Keep the error UI's retry button and supporting icon in place.
  if (element === errorState) {
    const text = element.querySelector("span:nth-child(2)");
    if (text) text.textContent = message;
  } else if (element === emptyState) {
    const text = element.querySelector("span:not(.empty-illustration)");
    if (text) text.textContent = message;
    const strong = element.querySelector("strong");
    if (strong) strong.textContent = members.length === 0 ? "Your directory is empty" : "No matching records";
  } else {
    const text = element.querySelector("span:last-child");
    if (text) text.textContent = message;
  }
  element.hidden = false;
}

function hideStates() {
  [loadingState, errorState, emptyState].forEach((element) => { element.hidden = true; });
}

// ------------------------------ Business rules --------------------------
function calculateEndDate(joinDateString, plan) {
  const months = PLAN_MONTHS[plan] ?? 1;
  const [year, month, day] = joinDateString.split("-").map(Number);
  if (!year || !month || !day) return "";
  const zeroBasedMonth = month - 1 + months;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonth = zeroBasedMonth % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

function computeStatus(endDateString) {
  if (!endDateString) return { key: "active", label: "Active", className: "badge-active" };
  const today = dateOnly(todayString());
  const endDate = dateOnly(normalizeDateInput(endDateString));
  if (!endDate) return { key: "active", label: "Active", className: "badge-active" };
  const daysLeft = Math.round((endDate.getTime() - today.getTime()) / 86400000);
  if (daysLeft < 0) return { key: "expired", label: "Expired", className: "badge-expired" };
  if (daysLeft <= EXPIRING_WITHIN_DAYS) return { key: "expiring", label: "Expiring soon", className: "badge-expiring" };
  return { key: "active", label: "Active", className: "badge-active" };
}

function validateMemberInput({ firstName, lastName, contact, age, plan, joinDate }) {
  if (!firstName || !lastName) return "First and last name are required.";
  if (firstName.length > 60 || lastName.length > 60) return "Names must be 60 characters or fewer.";
  if (!/^\d{10}$/.test(contact)) return "Contact number must be exactly 10 digits.";
  const ageNumber = Number(age);
  if (!age || !Number.isInteger(ageNumber) || ageNumber < 10 || ageNumber > 100) return "Age must be a whole number between 10 and 100.";
  if (!Object.prototype.hasOwnProperty.call(PLAN_MONTHS, plan)) return "Select a valid membership plan.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joinDate) || !dateOnly(joinDate)) return "Choose a valid joining date.";
  return null;
}

// ------------------------------ Utilities -------------------------------
function dateOnly(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString || "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function normalizeDateInput(value) {
  if (!value) return "";
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function formatDate(dateString) {
  const normalized = normalizeDateInput(dateString);
  const date = dateOnly(normalized);
  if (!date) return dateString ? String(dateString) : "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function debounce(callback, delay) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), delay);
  };
}

function countUp(element, target) {
  if (!element) return;
  const start = Number(element.textContent) || 0;
  if (start === target) return;
  const steps = Math.min(Math.abs(target - start), 18) || 1;
  const increment = (target - start) / steps;
  let current = start;
  let step = 0;
  if (element._countTimer) window.clearInterval(element._countTimer);
  element._countTimer = window.setInterval(() => {
    step += 1;
    current += increment;
    element.textContent = String(step >= steps ? target : Math.round(current));
    if (step >= steps) window.clearInterval(element._countTimer);
  }, 15);
}

function toast(message, type = "success") {
  const element = document.createElement("div");
  element.className = `toast ${type}`;
  element.setAttribute("role", type === "error" ? "alert" : "status");
  element.textContent = message;
  toastContainer.appendChild(element);
  window.setTimeout(() => element.remove(), 4200);
}
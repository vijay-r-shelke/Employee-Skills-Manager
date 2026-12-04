"use strict";

let employees = [
  { id: 1, name: "Asha", skills: ["React"], experience: 3 },
  { id: 2, name: "Raj", skills: ["React", "Node"], experience: 5 },
];

let editingId = null;
let pendingDeleteId = null;
let lastDeleteTrigger = null;
let formMessageTimeout;
let searchMessageTimeout;

const $ = (id) => document.getElementById(id);

const addPanel = $("addPanel");
const searchPanel = $("searchPanel");
const mainContent = $("mainContent");
const openAdd = $("openAdd");
const openSearch = $("openSearch");
const closeSearch = $("closeSearch");
const form = $("employeeForm");
const employeeId = $("employeeId");
const employeeName = $("employeeName");
const employeeSkills = $("employeeSkills");
const employeeExperience = $("employeeExperience");
const employeeIdError = $("employeeIdError");
const employeeNameError = $("employeeNameError");
const employeeSkillsError = $("employeeSkillsError");
const employeeExperienceError = $("employeeExperienceError");
const formTitle = $("formTitle");
const saveButton = $("saveButton");
const cancelButton = $("cancelButton");
const formMessage = $("formMessage");
const findId = $("findId");
const skillFilter = $("skillFilter");
const sortExperience = $("sortExperience");
const searchMessage = $("searchMessage");
const rows = $("employeeRows");
const employeeCount = $("employeeCount");
const averageExperience = $("averageExperience");
const emptyState = $("emptyState");
const resultSummary = $("resultSummary");
const clearFilters = $("clearFilters");
const apiButton = $("apiButton");
const deleteDialog = $("deleteDialog");
const deleteDescription = $("deleteDescription");

function findEmployeeById(id) {
  const employee = employees.find((item) => item.id === id);
  if (!employee) {
    throw new Error(`No employee found with ID ${id}.`);
  }
  return employee;
}

function addEmployee(employee) {
  if (employees.some((item) => item.id === employee.id)) {
    throw new Error(`Employee ID ${employee.id} already exists.`);
  }
  employees.push(employee);
}

function updateEmployee(id, data) {
  const index = employees.findIndex((employee) => employee.id === id);
  if (index < 0) {
    throw new Error("Employee not found.");
  }
  employees[index] = { ...employees[index], ...data, id };
}

function deleteEmployee(id) {
  const index = employees.findIndex((employee) => employee.id === id);
  if (index < 0) {
    throw new Error("Employee not found.");
  }
  return employees.splice(index, 1)[0];
}

function setError(input, element, text) {
  input.classList.add("invalid");
  input.setAttribute("aria-invalid", "true");
  element.textContent = text;
}

function clearError(input, element) {
  input.classList.remove("invalid");
  input.setAttribute("aria-invalid", "false");
  element.textContent = "";
}

function validateId() {
  clearError(employeeId, employeeIdError);
  const raw = employeeId.value.trim();
  const id = Number(raw);

  if (!raw) {
    setError(employeeId, employeeIdError, "Employee ID is required.");
    return false;
  }
  if (!Number.isInteger(id) || id <= 0) {
    setError(employeeId, employeeIdError, "Enter a positive whole number.");
    return false;
  }
  if (employees.some((employee) => employee.id === id && employee.id !== editingId)) {
    setError(
      employeeId,
      employeeIdError,
      `Employee ID ${id} is already in use.`,
    );
    return false;
  }
  return true;
}

function validateName() {
  clearError(employeeName, employeeNameError);
  const name = employeeName.value.trim();

  if (!name) {
    setError(employeeName, employeeNameError, "Employee name is required.");
    return false;
  }
  if (name.length < 2) {
    setError(employeeName, employeeNameError, "Enter at least 2 characters.");
    return false;
  }
  if (!/^[\p{L}][\p{L}\p{M}\s.'-]*$/u.test(name)) {
    setError(
      employeeName,
      employeeNameError,
      "Use letters and common name punctuation only.",
    );
    return false;
  }
  return true;
}

function getSkills() {
  const uniqueSkills = new Map();
  employeeSkills.value
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean)
    .forEach((skill) => {
      const key = skill.toLowerCase();
      if (!uniqueSkills.has(key)) {
        uniqueSkills.set(key, skill);
      }
    });
  return [...uniqueSkills.values()];
}

function validateSkills() {
  clearError(employeeSkills, employeeSkillsError);
  const skills = getSkills();

  if (!skills.length) {
    setError(employeeSkills, employeeSkillsError, "Enter at least one skill.");
    return false;
  }
  if (skills.length > 12 || skills.some((skill) => skill.length > 30)) {
    setError(
      employeeSkills,
      employeeSkillsError,
      "Use up to 12 skills, 30 characters each.",
    );
    return false;
  }
  return true;
}

function validateExperience() {
  clearError(employeeExperience, employeeExperienceError);
  const raw = employeeExperience.value.trim();
  const value = Number(raw);

  if (!raw) {
    setError(
      employeeExperience,
      employeeExperienceError,
      "Experience is required.",
    );
    return false;
  }
  if (!Number.isFinite(value) || value < 0 || value > 60) {
    setError(
      employeeExperience,
      employeeExperienceError,
      "Enter a value from 0 to 60.",
    );
    return false;
  }
  if (!Number.isInteger(value * 2)) {
    setError(
      employeeExperience,
      employeeExperienceError,
      "Use increments of 0.5.",
    );
    return false;
  }
  return true;
}

function validateForm() {
  const checks = [
    { ok: validateId(), element: employeeId },
    { ok: validateName(), element: employeeName },
    { ok: validateSkills(), element: employeeSkills },
    { ok: validateExperience(), element: employeeExperience },
  ];
  const invalidCheck = checks.find((check) => !check.ok);

  if (invalidCheck) {
    showMessage("Please correct the highlighted fields.", "error");
    invalidCheck.element.focus();
    return false;
  }
  return true;
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = String(value);
  return element.innerHTML;
}

function showMessage(text, type = "", element = formMessage) {
  const isSearchMessage = element === searchMessage;
  const baseClass = isSearchMessage ? "search-message" : "message";
  element.textContent = text;
  element.className = `${baseClass} ${type}`.trim();

  const timeout = isSearchMessage ? searchMessageTimeout : formMessageTimeout;
  clearTimeout(timeout);
  if (type === "error" && text) {
    const timeoutId = setTimeout(() => {
      element.textContent = "";
      element.className = baseClass;
      if (isSearchMessage) {
        searchMessageTimeout = null;
      } else {
        formMessageTimeout = null;
      }
    }, 4000);

    if (isSearchMessage) {
      searchMessageTimeout = timeoutId;
    } else {
      formMessageTimeout = timeoutId;
    }
  } else if (isSearchMessage) {
    searchMessageTimeout = null;
  } else {
    formMessageTimeout = null;
  }
}

function resetForm() {
  form.reset();
  editingId = null;
  employeeId.disabled = false;
  formTitle.textContent = "Add Employee";
  saveButton.textContent = "Add Employee";
  [
    [employeeId, employeeIdError],
    [employeeName, employeeNameError],
    [employeeSkills, employeeSkillsError],
    [employeeExperience, employeeExperienceError],
  ].forEach(([input, error]) => clearError(input, error));
}

function closeAddPanel(returnFocus = true) {
  addPanel.classList.add("hidden");
  mainContent.classList.remove("hidden");
  openAdd.setAttribute("aria-expanded", "false");
  if (returnFocus) {
    openAdd.focus();
  }
}

function closeSearchPanel(returnFocus = true) {
  searchPanel.classList.add("hidden");
  openSearch.classList.remove("active");
  openSearch.setAttribute("aria-expanded", "false");
  if (returnFocus) {
    openSearch.focus();
  }
}

function render() {
  let list = [...employees];
  const query = skillFilter.value.trim().toLowerCase();

  if (query) {
    list = list.filter((employee) =>
      employee.skills.some((skill) => skill.toLowerCase().includes(query)),
    );
  }
  if (sortExperience.value === "asc") {
    list.sort((a, b) => a.experience - b.experience);
  }
  if (sortExperience.value === "desc") {
    list.sort((a, b) => b.experience - a.experience);
  }

  rows.innerHTML = "";
  list.forEach((employee) => {
    const row = document.createElement("tr");
    row.dataset.id = employee.id;
    row.innerHTML =
      `<td>${employee.id}</td>` +
      `<td>${escapeHtml(employee.name)}</td>` +
      `<td>${employee.skills
        .map((skill) => `<span class="skill">${escapeHtml(skill)}</span>`)
        .join("")}</td>` +
      `<td>${employee.experience} years</td>` +
      `<td><div class="row-actions">` +
      `<button type="button" class="btn edit" data-action="edit" data-id="${employee.id}">Edit</button>` +
      `<button type="button" class="btn delete" data-action="delete" data-id="${employee.id}" aria-label="Delete ${escapeHtml(employee.name)}">Delete</button>` +
      `</div></td>`;
    rows.appendChild(row);
  });

  employeeCount.textContent = employees.length;
  const averageExperienceValue = employees.length
    ? employees.reduce((sum, employee) => sum + employee.experience, 0) /
      employees.length
    : 0;
  averageExperience.textContent = `${averageExperienceValue.toFixed(1)} years`;
  const filtered = Boolean(query || sortExperience.value);
  resultSummary.textContent = filtered
    ? `Showing ${list.length} of ${employees.length} employees.`
    : `Showing all ${employees.length} employees.`;
  clearFilters.classList.toggle("hidden", !filtered);
  emptyState.classList.toggle("hidden", list.length !== 0);
}

openAdd.addEventListener("click", () => {
  closeSearchPanel(false);
  resetForm();
  showMessage("");
  addPanel.classList.remove("hidden");
  mainContent.classList.add("hidden");
  openAdd.setAttribute("aria-expanded", "true");
  setTimeout(() => employeeId.focus(), 0);
});

openSearch.addEventListener("click", () => {
  closeAddPanel(false);
  resetForm();
  searchPanel.classList.remove("hidden");
  mainContent.classList.remove("hidden");
  openSearch.classList.add("active");
  openSearch.setAttribute("aria-expanded", "true");
  setTimeout(() => findId.focus(), 0);
});

function cancelAdd() {
  resetForm();
  showMessage("");
  closeAddPanel(false);
  const summary = $("employeeSummary");
  summary.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => summary.focus({ preventScroll: true }), 250);
}

cancelButton.addEventListener("click", cancelAdd);
closeSearch.addEventListener("click", () => closeSearchPanel(true));

form.addEventListener("submit", (event) => {
  event.preventDefault();
  showMessage("");
  if (!validateForm()) {
    return;
  }

  const data = {
    id: Number(employeeId.value),
    name: employeeName.value.trim().replace(/\s+/g, " "),
    skills: getSkills(),
    experience: Number(employeeExperience.value),
  };

  try {
    if (editingId === null) {
      addEmployee(data);
    } else {
      updateEmployee(editingId, data);
    }
    resetForm();
    render();
    closeAddPanel(false);
    const target = $("employeeSummary");
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => target.focus({ preventScroll: true }), 250);
  } catch (error) {
    showMessage(error.message, "error");
  }
});

[
  [employeeId, employeeIdError, validateId],
  [employeeName, employeeNameError, validateName],
  [employeeSkills, employeeSkillsError, validateSkills],
  [employeeExperience, employeeExperienceError, validateExperience],
].forEach(([input, error, validate]) => {
  input.addEventListener("blur", validate);
  input.addEventListener("input", () => {
    if (error.textContent) {
      validate();
    }
  });
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const id = Number(button.dataset.id);
  if (button.dataset.action === "edit") {
    const employee = findEmployeeById(id);
    closeSearchPanel(false);
    editingId = id;
    employeeId.value = employee.id;
    employeeName.value = employee.name;
    employeeSkills.value = employee.skills.join(", ");
    employeeExperience.value = employee.experience;
    employeeId.disabled = true;
    formTitle.textContent = "Update Employee";
    saveButton.textContent = "Save Changes";
    addPanel.classList.remove("hidden");
    mainContent.classList.add("hidden");
    openAdd.setAttribute("aria-expanded", "true");
    setTimeout(() => employeeName.focus(), 0);
  } else {
    const employee = findEmployeeById(id);
    pendingDeleteId = id;
    lastDeleteTrigger = button;
    deleteDescription.textContent = `Delete ${employee.name}? This action cannot be undone.`;
    deleteDialog.classList.remove("hidden");
    $("confirmDelete").focus();
  }
});

function closeDelete() {
  deleteDialog.classList.add("hidden");
  pendingDeleteId = null;
  if (lastDeleteTrigger && document.body.contains(lastDeleteTrigger)) {
    lastDeleteTrigger.focus();
  }
  lastDeleteTrigger = null;
}

$("keepEmployee").addEventListener("click", closeDelete);
$("confirmDelete").addEventListener("click", () => {
  if (pendingDeleteId === null) {
    return;
  }
  deleteEmployee(pendingDeleteId);
  closeDelete();
  render();
});

skillFilter.addEventListener("input", render);
sortExperience.addEventListener("change", render);
clearFilters.addEventListener("click", () => {
  skillFilter.value = "";
  sortExperience.value = "";
  render();
  skillFilter.focus();
});

function findAndHighlight() {
  showMessage("", "", searchMessage);
  const id = Number(findId.value);
  const raw = findId.value.trim();

  if (!raw || !Number.isInteger(id) || id <= 0) {
    showMessage(
      "Enter a positive whole-number employee ID.",
      "error",
      searchMessage,
    );
    findId.focus();
    return;
  }

  try {
    const employee = findEmployeeById(id);
    skillFilter.value = "";
    sortExperience.value = "";
    render();
    const row = rows.querySelector(`[data-id="${id}"]`);
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      row.classList.add("found");
      setTimeout(() => row.classList.remove("found"), 1800);
    }
    showMessage(`Found ${employee.name}.`, "", searchMessage);
  } catch (error) {
    showMessage(error.message, "error", searchMessage);
  }
}

$("findButton").addEventListener("click", findAndHighlight);
findId.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    findAndHighlight();
  }
});

apiButton.addEventListener("click", async () => {
  try {
    apiButton.disabled = true;
    apiButton.textContent = "Loading...";
    const data = await new Promise((resolve) => {
      setTimeout(
        () =>
          resolve(
            employees.map((employee) => ({
              ...employee,
              skills: [...employee.skills],
            })),
          ),
        1000,
      );
    });
    showMessage(
      `API call successful. ${data.length} employees received.`,
      "",
      searchMessage,
    );
  } catch (error) {
    showMessage(`API error: ${error.message}`, "error", searchMessage);
  } finally {
    apiButton.disabled = false;
    apiButton.textContent = "Simulate API Call";
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }
  if (!deleteDialog.classList.contains("hidden")) {
    closeDelete();
    return;
  }
  if (!addPanel.classList.contains("hidden")) {
    cancelAdd();
    return;
  }
  if (!searchPanel.classList.contains("hidden")) {
    closeSearchPanel(true);
  }
});

render();

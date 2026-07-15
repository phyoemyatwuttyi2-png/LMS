const setError = (input, message) => {
  const error = input.closest(".field")?.querySelector(".error");
  if (error) error.textContent = message;
};

const validateRequiredFields = (form) => {
  let valid = true;
  const fields = [...form.querySelectorAll("input[required], textarea[required], select[required]")];

  fields.forEach((field) => {
    const value = field.value.trim();
    let message = "";

    if (!value) {
      message = "This field is required.";
    } else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      message = "Enter a valid email address.";
    } else if (field.type === "password" && value.length < 6) {
      message = "Use at least 6 characters.";
    }

    setError(field, message);
    if (message) valid = false;
  });

  return valid;
};

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateRequiredFields(event.currentTarget)) return;
    window.location.href = "dashboard.html";
  });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const valid = validateRequiredFields(form);
    const password = form.elements.password;
    const confirmPassword = form.elements.confirmPassword;

    if (password.value && confirmPassword.value && password.value !== confirmPassword.value) {
      setError(confirmPassword, "Passwords do not match.");
      return;
    }

    if (!valid) return;

    const employee = {
      name: form.elements.fullName.value.trim(),
      phone: form.elements.phone.value.trim(),
      email: form.elements.email.value.trim(),
      department: form.elements.department.value.trim(),
      position: form.elements.position.value.trim()
    };

    localStorage.setItem("employeeProfile", JSON.stringify(employee));
    window.location.href = "dashboard.html";
  });
}

const employee = JSON.parse(localStorage.getItem("employeeProfile") || "null");
if (employee) {
  document.querySelectorAll(".avatar, .profile-photo").forEach((avatar) => {
    avatar.textContent = employee.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  });

  const summaryName = document.querySelector(".profile-summary h3");
  if (summaryName) summaryName.textContent = employee.name;

  const summaryRole = document.querySelector(".profile-summary p:last-of-type");
  if (summaryRole) summaryRole.textContent = `${employee.position} - Staff`;

  const profileValues = {
    Name: employee.name,
    Email: employee.email,
    "Phone Number": employee.phone,
    Department: employee.department,
    Position: employee.position
  };

  document.querySelectorAll(".profile-details dl div").forEach((row) => {
    const label = row.querySelector("dt").textContent;
    if (profileValues[label]) row.querySelector("dd").textContent = profileValues[label];
  });
}

const openModal = (modal) => {
  if (!modal) return;
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
};

// --- Leave form: single-day toggle behavior
function initLeaveFormToggle() {
  const leaveForm = document.getElementById('leaveRequestForm');
  if (!leaveForm) return;
  const singleToggle = document.getElementById('singleDayToggle');
  const startInput = document.getElementById('leaveStartDate');
  const endInput = document.getElementById('leaveEndDate');
  const endField = document.getElementById('endDateField');

  const update = () => {
    const single = singleToggle && singleToggle.checked;
    if (single) {
      // hide end date and remove required
      if (endField) endField.style.display = 'none';
      if (endInput) endInput.required = false;
      if (startInput && endInput) endInput.value = startInput.value || '';
    } else {
      if (endField) endField.style.display = '';
      if (endInput) endInput.required = true;
    }
  };

  // synchronize start -> end when single day checked
  if (singleToggle) singleToggle.addEventListener('change', update);
  if (startInput) startInput.addEventListener('change', () => {
    if (singleToggle && singleToggle.checked && endInput) endInput.value = startInput.value;
  });

  // validate that start <= end for multi-day
  const validateDates = () => {
    if (!startInput || !endInput) return true;
    const startVal = startInput.value;
    const endVal = endInput.value;
    if (!startVal || !endVal) return true;
    const s = new Date(startVal);
    const e = new Date(endVal);
    if (s > e) {
      setError(endInput, 'End date must be on or after start date.');
      return false;
    }
    setError(endInput, '');
    return true;
  };

  if (endInput) endInput.addEventListener('change', validateDates);
  if (startInput) startInput.addEventListener('change', validateDates);

  // ensure state on load
  update();

  // augment form submit to validate dates
  leaveForm.addEventListener('submit', (e) => {
    const single = singleToggle && singleToggle.checked;
    if (!single) {
      if (!validateDates()) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        // ensure end input present
      }
    } else {
      // copy start to end so saved request has both values
      if (startInput && endInput) endInput.value = startInput.value;
    }
  });
}

document.addEventListener('DOMContentLoaded', initLeaveFormToggle);

const closeModal = (modal) => {
  if (!modal) return;
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
};

const showToast = (message) => {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("active");
  window.setTimeout(() => toast.classList.remove("active"), 2400);
};

document.querySelectorAll("[data-modal-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const modal = document.getElementById(button.dataset.modalTarget);
    openModal(modal);
  });
});

document.querySelectorAll(".modal-close").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.closest(".modal-backdrop")));
});

document.querySelectorAll(".modal-backdrop").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal(modal);
  });
});

document.querySelectorAll(".action-form").forEach((form) => {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateRequiredFields(form)) return;

    const values = [...new FormData(form).entries()]
      .map(([label, value]) => [label, value instanceof File ? value.name : value])
      .filter((entry) => entry[1]);

    if (form.dataset.formType === "leave" || form.dataset.formType === "report") {
      const request = Object.fromEntries(values);
      request.requestType = form.dataset.formType;
      request.submittedAt = new Date().toISOString();
      localStorage.setItem("pendingRequest", JSON.stringify(request));
      form.reset();
      closeModal(form.closest(".modal-backdrop"));
      showToast(`${form.dataset.formType === "leave" ? "Leave" : "Report"} request saved. Add team lead details next.`);
      window.location.href = "teamlead.html";
      return;
    }

    // Manager leave form: record manager action (approve/reject/request info)
    if (form.dataset.formType === "manager-leave") {
      const obj = Object.fromEntries(values);
      obj.recordedAt = new Date().toISOString();
      const saved = JSON.parse(localStorage.getItem("managerLeaveActions") || "[]");
      saved.push(obj);
      localStorage.setItem("managerLeaveActions", JSON.stringify(saved));
      form.reset();
      closeModal(form.closest(".modal-backdrop"));
      showToast("Manager action recorded.");
      // stay on leave page
      window.location.href = "leave.html";
      return;
    }

    const list = document.getElementById(form.dataset.resultList);
    const item = document.createElement("article");
    item.className = "submission-item";
    item.innerHTML = values
      .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
      .join("");

    const emptyText = list?.querySelector(".muted");
    if (emptyText && emptyText.textContent === form.dataset.emptyText) emptyText.remove();
    list?.appendChild(item);

    // Persist submissions into localStorage if list maps to a type name
    const resultList = form.dataset.resultList || "";
    let typeFromList = null;
    if (resultList.endsWith("Requests")) typeFromList = resultList.replace(/Requests$/, "").toLowerCase();
    else if (resultList.endsWith("Submissions")) typeFromList = resultList.replace(/Submissions$/, "").toLowerCase();

    if (typeFromList) {
      const obj = Object.fromEntries(values);
      obj.submittedAt = new Date().toISOString();
      const saved = getSavedRequests(typeFromList);
      saved.push(obj);
      saveRequests(typeFromList, saved);
      // re-render saved list
      renderSavedRequests(typeFromList, form.dataset.resultList);
    }

    form.reset();
    closeModal(form.closest(".modal-backdrop"));
    showToast("Submitted successfully.");
  });
});

const profileEditForm = document.getElementById("profileEditForm");
if (profileEditForm) {
  const profileRows = [...document.querySelectorAll(".profile-details dl div")];

  document.querySelector("[data-modal-target='profileModal']")?.addEventListener("click", () => {
    profileRows.forEach((row) => {
      const label = row.querySelector("dt").textContent;
      const input = profileEditForm.elements[label];
      if (input) input.value = row.querySelector("dd").textContent;
    });
  });

  profileEditForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateRequiredFields(profileEditForm)) return;

    const values = Object.fromEntries(new FormData(profileEditForm).entries());
    profileRows.forEach((row) => {
      const label = row.querySelector("dt").textContent;
      if (values[label]) row.querySelector("dd").textContent = values[label];
    });

    const updatedEmployee = {
      name: values.Name,
      email: values.Email,
      phone: values["Phone Number"],
      department: values.Department,
      position: values.Position
    };
    localStorage.setItem("employeeProfile", JSON.stringify(updatedEmployee));

    document.querySelectorAll(".profile-photo, .avatar").forEach((avatar) => {
      avatar.textContent = updatedEmployee.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase();
    });

    closeModal(profileEditForm.closest(".modal-backdrop"));
    showToast("Profile updated.");
  });
}

const photoButton = document.querySelector("[data-photo-upload]");
const photoInput = document.getElementById("photoInput");
if (photoButton && photoInput) {
  photoButton.addEventListener("click", () => photoInput.click());
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      document.querySelectorAll(".profile-photo, .avatar").forEach((photo) => {
        photo.textContent = "";
        photo.style.background = `url("${reader.result}") center/cover`;
      });
      localStorage.setItem("employeePhoto", reader.result);
      showToast("Profile photo updated.");
    });
    reader.readAsDataURL(file);
  });
}

const storedPhoto = localStorage.getItem("employeePhoto");
if (storedPhoto) {
  document.querySelectorAll(".profile-photo, .avatar").forEach((photo) => {
    photo.textContent = "";
    photo.style.background = `url("${storedPhoto}") center/cover`;
  });
}

document.querySelectorAll(".nav-item").forEach((item) => {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  const itemPage = item.getAttribute("href");
  item.classList.toggle("active", itemPage === currentPage);
});

const themeToggle = document.getElementById("themeToggle");
if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("theme", document.body.classList.contains("dark") ? "dark" : "light");
  });
}

if (localStorage.getItem("theme") === "dark") {
  document.body.classList.add("dark");
}

const menuToggle = document.getElementById("menuToggle");
if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-open");
  });
}

const todayLabel = document.getElementById("todayLabel");
if (todayLabel) {
  const formatShort = (d) => {
    const dt = new Date(d);
    const day = String(dt.getDate()).padStart(2, "0");
    const month = dt.toLocaleString("en", { month: "short" });
    const year = String(dt.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  };
  todayLabel.textContent = formatShort(new Date());
}

// --- Notifications: dynamic count and list (stored in localStorage)
const getNotifications = () => JSON.parse(localStorage.getItem("notifications") || "[]");
const setNotifications = (list) => localStorage.setItem("notifications", JSON.stringify(list));

const escapeHtml = (str) => String(str)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

const renderNotificationCount = () => {
  const count = getNotifications().length;
  document.querySelectorAll("[data-notification-count]").forEach((el) => {
    el.textContent = count;
  });
};

const renderNotificationsList = () => {
  const container = document.querySelector('.timeline');
  if (!container) return;
  const notes = getNotifications();
  if (!notes.length) {
    container.innerHTML = '<p class="muted">No notifications.</p>';
    return;
  }
  const work = () => {
    container.innerHTML = notes
      .map((n) => `<p><strong>${escapeHtml(n.title)}</strong> ${escapeHtml(n.message)}</p>`)
      .join("");
  };
  if ('requestIdleCallback' in window) requestIdleCallback(work, { timeout: 200 });
  else setTimeout(work, 0);
};

const getPendingRequest = () => JSON.parse(localStorage.getItem("pendingRequest") || "null");
const clearPendingRequest = () => localStorage.removeItem("pendingRequest");
const getSavedRequests = (type) => JSON.parse(localStorage.getItem(`${type}Requests`) || "[]");
const saveRequests = (type, requests) => localStorage.setItem(`${type}Requests`, JSON.stringify(requests));

const canViewLeaveHistory = () => {
  const userRole = localStorage.getItem("userRole");
  if (userRole) {
    return ["Team Lead", "Manager", "Admin"].includes(userRole);
  }
  const profile = JSON.parse(localStorage.getItem("employeeProfile") || "null");
  if (!profile || !profile.position) return false;
  return ["Team Lead", "Manager", "Admin"].some((r) => profile.position.includes(r));
};

const renderSavedRequests = (type, elementId) => {
  const list = document.getElementById(elementId);
  if (!list) return;
  // permission check for leave history
  if (type === "leave" && !canViewLeaveHistory()) {
    list.innerHTML = '<p class="muted">You do not have permission to view leave history.</p>';
    return;
  }
  const requests = getSavedRequests(type);
  if (!requests.length) return;

  const existingEmpty = list.querySelector(".muted");
  if (existingEmpty) existingEmpty.remove();

  const work = () => {
    list.innerHTML = requests
      .map((request) => {
        const details = Object.entries(request)
          .filter(([label]) => label !== "teamLead" && label !== "submittedAt" && label !== "requestType")
          .map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`)
          .join("");

        const leadInfo = request.teamLead
          ? `<div><span>Team Lead</span><strong>${escapeHtml(request.teamLead.name)} (${escapeHtml(request.teamLead.email)})</strong></div>`
          : "";

        return `<article class="submission-item">${details}${leadInfo}</article>`;
      })
      .join("");
  };
  if ('requestIdleCallback' in window) requestIdleCallback(work, { timeout: 200 });
  else setTimeout(work, 0);
};

const renderPendingRequestSummary = () => {
  const summary = document.getElementById("pendingRequestSummary");
  if (!summary) return;

  const request = getPendingRequest();
  if (!request) {
    summary.innerHTML = '<p class="muted">No pending request. Submit a request first.</p>';
    return;
  }

  const fields = Object.entries(request)
    .filter(([label]) => label !== "teamLead" && label !== "submittedAt" && label !== "requestType")
    .map(([label, value]) => `<label class="field"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></label>`)
    .join("");

  summary.innerHTML = `
    <div class="form-grid">
      <label class="field"><span>Request Type</span><strong>${escapeHtml(request.requestType || "-")}</strong></label>
      ${fields}
    </div>
  `;
};

const teamLeadForm = document.getElementById("teamLeadForm");
if (teamLeadForm) {
  renderPendingRequestSummary();

  teamLeadForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateRequiredFields(teamLeadForm)) return;

    const pending = getPendingRequest();
    if (!pending) {
      showToast("No pending request. Submit a request first.");
      return;
    }

    const values = [...new FormData(teamLeadForm).entries()]
      .map(([label, value]) => [label, value instanceof File ? value.name : value])
      .filter((entry) => entry[1]);

    const teamLead = {
      name: values.find(([label]) => label === "Team Lead Name")?.[1] || "",
      email: values.find(([label]) => label === "Team Lead Email")?.[1] || ""
    };

    const savedRequests = getSavedRequests(pending.requestType);
    savedRequests.push({ ...pending, teamLead, submittedAt: new Date().toISOString() });
    saveRequests(pending.requestType, savedRequests);
    clearPendingRequest();

    showToast(`${escapeHtml(pending.requestType)} request saved with team lead details.`);
    window.location.href = pending.requestType === "report" ? "reports.html" : "leave.html";
  });
}

// Overtime calendar removed per user request

// Seed example notifications if none exist (helps demo dynamic behavior)
if (!localStorage.getItem("notifications")) {
  const sample = [
    { title: "System", message: "Password policy updated." },
    { title: "Leave", message: "Annual leave approved." },
    { title: "Announcement", message: "Town hall at 3:00 PM." }
  ];
  setNotifications(sample);
}

renderNotificationCount();
renderNotificationsList();
renderSavedRequests("leave", "leaveRequests");
renderSavedRequests("report", "reportSubmissions");
renderPendingRequestSummary();
renderSavedRequests("overtime", "overtimeRequests");
// calendar removed — no calendar initialization

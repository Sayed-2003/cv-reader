const form = document.getElementById("analyzeForm");
const submitBtn = document.getElementById("submitBtn");
const errorBox = document.getElementById("errorBox");
const loading = document.getElementById("loading");
const results = document.getElementById("results");

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

function renderList(el, items, emptyText) {
  el.innerHTML = "";
  if (!items || items.length === 0) {
    const li = document.createElement("li");
    li.textContent = emptyText;
    li.className = "empty-note";
    el.appendChild(li);
    return;
  }
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    el.appendChild(li);
  });
}

function renderCandidateInfo(data) {
  const dl = document.createElement("dl");
  const rows = [
    ["Name", data.name],
    ["Email", data.email],
    ["Phone", data.phone],
  ];
  rows.forEach(([label, value]) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.style.margin = "0";
    dd.textContent = value || "Not found";
    dl.appendChild(dt);
    dl.appendChild(dd);
  });
  const container = document.getElementById("candidateInfo");
  container.innerHTML = "";
  container.appendChild(dl);
}

function renderSkills(skills) {
  const container = document.getElementById("skillsList");
  container.innerHTML = "";
  if (!skills || skills.length === 0) {
    container.innerHTML = '<span class="empty-note">No skills detected</span>';
    return;
  }
  skills.forEach((skill) => {
    const pill = document.createElement("span");
    pill.className = "skill-pill";
    pill.textContent = skill;
    container.appendChild(pill);
  });
}

function renderExperience(experience) {
  const container = document.getElementById("experienceList");
  container.innerHTML = "";
  if (!experience || experience.length === 0) {
    container.innerHTML = '<p class="empty-note">No experience entries detected</p>';
    return;
  }
  experience.forEach((exp) => {
    const div = document.createElement("div");
    div.className = "exp-item";
    div.innerHTML = `
      <div class="exp-title">${escapeHtml(exp.title || "Unknown role")}</div>
      <div class="exp-meta">${escapeHtml(exp.company || "")}${exp.duration ? " · " + escapeHtml(exp.duration) : ""}</div>
      <div class="exp-summary">${escapeHtml(exp.summary || "")}</div>
    `;
    container.appendChild(div);
  });
}

function renderEducation(education) {
  const container = document.getElementById("educationList");
  container.innerHTML = "";
  if (!education || education.length === 0) {
    container.innerHTML = '<p class="empty-note">No education entries detected</p>';
    return;
  }
  education.forEach((edu) => {
    const div = document.createElement("div");
    div.className = "edu-item";
    div.innerHTML = `
      <div class="edu-degree">${escapeHtml(edu.degree || "Unknown")}</div>
      <div class="edu-meta">${escapeHtml(edu.institution || "")}${edu.year ? " · " + escapeHtml(edu.year) : ""}</div>
    `;
    container.appendChild(div);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();
  results.classList.add("hidden");

  const cvInput = document.getElementById("cv");
  const jobDescription = document.getElementById("jobDescription").value.trim();

  if (!cvInput.files[0]) {
    showError("Please select a PDF file.");
    return;
  }
  if (!jobDescription) {
    showError("Please paste a job description.");
    return;
  }
  if (jobDescription.length > 8000) {
    showError("Job description is too long (max 8000 characters). Please trim it down.");
    return;
  }

  const formData = new FormData();
  formData.append("cv", cvInput.files[0]);
  formData.append("jobDescription", jobDescription);

  submitBtn.disabled = true;
  loading.classList.remove("hidden");

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    document.getElementById("scoreValue").textContent = data.matchScore ?? "—";
    document.getElementById("matchSummary").textContent = data.matchSummary || "";
    renderList(document.getElementById("strengthsList"), data.strengths, "No strengths identified");
    renderList(document.getElementById("gapsList"), data.gaps, "No gaps identified");
    renderCandidateInfo(data);
    renderSkills(data.skills);
    renderExperience(data.experience);
    renderEducation(data.education);

    results.classList.remove("hidden");
  } catch (err) {
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    submitBtn.disabled = false;
    loading.classList.add("hidden");
  }
});

const STORAGE_KEY = "resume-atelier-data";

const defaultResumeData = () => ({
  personal: {
    fullName: "",
    headline: "",
    contactEmail: "",
    phone: "",
    location: "",
    website: "",
    summary: ""
  },
  professional: {
    experience: "",
    skills: "",
    projects: ""
  },
  academical: {
    education: "",
    certifications: ""
  },
  others: {
    languages: "",
    extras: ""
  },
  template: "classic",
  downloadFormat: "pdf"
});

const initialState = {
  authMode: "login",
  currentAccountId: null,
  activeProfileId: null,
  activeTab: "profiles",
  accounts: []
};

let state = loadState();
let uiMessages = {
  auth: "",
  app: ""
};

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return cloneValue(initialState);
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      ...cloneValue(initialState),
      ...parsed
    };
  } catch (error) {
    console.error("Failed to load saved app state", error);
    return cloneValue(initialState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function getCurrentAccount() {
  return state.accounts.find((account) => account.id === state.currentAccountId) || null;
}

function getActiveProfile() {
  const account = getCurrentAccount();
  if (!account) {
    return null;
  }

  return account.profiles.find((profile) => profile.id === state.activeProfileId) || account.profiles[0] || null;
}

function createProfile(profileName, targetRole) {
  const account = getCurrentAccount();
  if (!account) {
    return null;
  }

  const profile = {
    id: makeId("profile"),
    profileName: profileName.trim(),
    targetRole: targetRole.trim(),
    updatedAt: new Date().toISOString(),
    resume: defaultResumeData()
  };

  account.profiles.unshift(profile);
  state.activeProfileId = profile.id;
  saveState();
  return profile;
}

function updateActiveProfile(mutator) {
  const profile = getActiveProfile();
  if (!profile) {
    return;
  }

  mutator(profile);
  profile.updatedAt = new Date().toISOString();
  saveState();
}

function setMessage(elementId, text) {
  if (elementId === "authMessage") {
    uiMessages.auth = text || "";
  }

  if (elementId === "appMessage") {
    uiMessages.app = text || "";
  }

  const node = document.getElementById(elementId);
  if (node) {
    node.textContent = text || "";
  }
}

function render() {
  renderAuthView();
  renderAppView();
}

function renderAuthView() {
  const authView = document.getElementById("authView");
  const appView = document.getElementById("appView");
  const isLoggedIn = Boolean(state.currentAccountId);

  authView.classList.toggle("hidden", isLoggedIn);
  appView.classList.toggle("hidden", !isLoggedIn);

  if (isLoggedIn) {
    authView.innerHTML = "";
    return;
  }

  authView.innerHTML = document.getElementById("authTemplate").innerHTML;

  const authTitle = document.getElementById("authTitle");
  const authSubmit = document.getElementById("authSubmit");
  const nameField = document.getElementById("nameField");
  const toggleButtons = document.querySelectorAll("[data-auth-mode]");
  const authForm = document.getElementById("authForm");

  const updateModeUi = () => {
    const signupMode = state.authMode === "signup";
    authTitle.textContent = signupMode ? "Create your account" : "Welcome back";
    authSubmit.textContent = signupMode ? "Create account" : "Login";
    nameField.classList.toggle("hidden", !signupMode);
    toggleButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.authMode === state.authMode);
    });
  };

  toggleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.authMode = button.dataset.authMode;
      saveState();
      updateModeUi();
      setMessage("authMessage", "");
    });
  });

  authForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(authForm);
    const email = String(formData.get("email")).trim().toLowerCase();
    const password = String(formData.get("password")).trim();
    const name = String(formData.get("name") || "").trim();

    if (!email || !password) {
      setMessage("authMessage", "Please enter both email and password.");
      return;
    }

    if (state.authMode === "signup") {
      if (!name) {
        setMessage("authMessage", "Please add your full name to create an account.");
        return;
      }

      const existing = state.accounts.find((account) => account.email === email);
      if (existing) {
        setMessage("authMessage", "An account with this email already exists. Please log in.");
        state.authMode = "login";
        saveState();
        render();
        return;
      }

      const account = {
        id: makeId("acct"),
        name,
        email,
        password,
        profiles: []
      };

      state.accounts.push(account);
      state.currentAccountId = account.id;
      createProfile("Primary Resume", "General Application");
      render();
      return;
    }

    const match = state.accounts.find((account) => account.email === email && account.password === password);
    if (!match) {
      setMessage("authMessage", "Invalid credentials. Try again or create a new account.");
      return;
    }

    state.currentAccountId = match.id;
    state.activeProfileId = match.profiles[0]?.id || null;
    saveState();
    render();
  });

  updateModeUi();
  setMessage("authMessage", uiMessages.auth);
}

function renderAppView() {
  const appView = document.getElementById("appView");
  const account = getCurrentAccount();

  if (!account) {
    appView.innerHTML = "";
    return;
  }

  appView.innerHTML = document.getElementById("appTemplate").innerHTML;
  document.getElementById("welcomeTitle").textContent = `${account.name}'s resume workspace`;
  document.getElementById("profileCount").textContent = String(account.profiles.length);

  wireGlobalActions();
  renderProfiles();
  renderActiveProfile();
  setMessage("appMessage", uiMessages.app);
}

function wireGlobalActions() {
  document.getElementById("logoutBtn").addEventListener("click", () => {
    state.currentAccountId = null;
    state.activeProfileId = null;
    state.authMode = "login";
    saveState();
    render();
  });

  document.getElementById("createProfileBtn").addEventListener("click", () => {
    state.activeTab = "profiles";
    saveState();
    syncActiveTab();
    document.querySelector('#profileForm input[name="profileName"]').focus();
  });

  document.getElementById("jumpToCreateBtn").addEventListener("click", () => {
    document.querySelector('#profileForm input[name="profileName"]').focus();
  });

  document.getElementById("profileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const profileName = String(formData.get("profileName") || "").trim();
    const targetRole = String(formData.get("targetRole") || "").trim();

    if (!profileName) {
      setMessage("appMessage", "Profile name is required.");
      return;
    }

    createProfile(profileName, targetRole);
    state.activeTab = "details";
    saveState();
    event.currentTarget.reset();
    setMessage("appMessage", `Profile "${profileName}" created.`);
    renderAppView();
  });

  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const targetTab = button.dataset.tab;
      state.activeTab = targetTab;
      saveState();
      document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.toggle("active", btn === button));
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.panel === targetTab);
      });
    });
  });
}

function renderProfiles() {
  const profileList = document.getElementById("profileList");
  const account = getCurrentAccount();

  profileList.innerHTML = "";
  account.profiles.forEach((profile) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `profile-item${profile.id === state.activeProfileId ? " active" : ""}`;
    button.innerHTML = `
      <h4>${escapeHtml(profile.profileName)}</h4>
      <p>${escapeHtml(profile.targetRole || "No target role added yet")}</p>
    `;
    button.addEventListener("click", () => {
      state.activeProfileId = profile.id;
      saveState();
      renderAppView();
    });
    profileList.appendChild(button);
  });
}

function renderActiveProfile() {
  const emptyState = document.getElementById("emptyState");
  const workspace = document.getElementById("activeWorkspace");
  const profile = getActiveProfile();

  emptyState.classList.toggle("hidden", Boolean(profile));
  workspace.classList.toggle("hidden", !profile);

  if (!profile) {
    return;
  }

  populateDetailsForm(profile);
  renderProfileOverview();
  renderTemplates(profile);
  renderPreview(profile);
  syncActiveTab();
  wireDetailsForm();
  wireFormatForm();
  wirePreviewActions();
}

function syncActiveTab() {
  const activeTab = state.activeTab || "details";
  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === activeTab);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === activeTab);
  });
}

function renderProfileOverview() {
  const container = document.getElementById("profileOverview");
  const account = getCurrentAccount();
  if (!container || !account) {
    return;
  }

  container.innerHTML = "";
  account.profiles.forEach((profile) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `overview-card${profile.id === state.activeProfileId ? " active" : ""}`;
    card.innerHTML = `
      <h4>${escapeHtml(profile.profileName)}</h4>
      <p>${escapeHtml(profile.targetRole || "No target role added yet")}</p>
      <p>Updated ${new Date(profile.updatedAt).toLocaleDateString()}</p>
    `;
    card.addEventListener("click", () => {
      state.activeProfileId = profile.id;
      state.activeTab = "details";
      saveState();
      renderAppView();
    });
    container.appendChild(card);
  });
}

function populateDetailsForm(profile) {
  const form = document.getElementById("detailsForm");
  const data = profile.resume;
  const fields = {
    fullName: data.personal.fullName,
    headline: data.personal.headline,
    contactEmail: data.personal.contactEmail,
    phone: data.personal.phone,
    location: data.personal.location,
    website: data.personal.website,
    summary: data.personal.summary,
    experience: data.professional.experience,
    skills: data.professional.skills,
    projects: data.professional.projects,
    education: data.academical.education,
    certifications: data.academical.certifications,
    languages: data.others.languages,
    extras: data.others.extras
  };

  Object.entries(fields).forEach(([name, value]) => {
    const field = form.elements.namedItem(name);
    if (field) {
      field.value = value;
    }
  });
}

function wireDetailsForm() {
  const form = document.getElementById("detailsForm");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    updateActiveProfile((profile) => {
      profile.resume.personal = {
        fullName: String(formData.get("fullName") || "").trim(),
        headline: String(formData.get("headline") || "").trim(),
        contactEmail: String(formData.get("contactEmail") || "").trim(),
        phone: String(formData.get("phone") || "").trim(),
        location: String(formData.get("location") || "").trim(),
        website: String(formData.get("website") || "").trim(),
        summary: String(formData.get("summary") || "").trim()
      };
      profile.resume.professional = {
        experience: String(formData.get("experience") || "").trim(),
        skills: String(formData.get("skills") || "").trim(),
        projects: String(formData.get("projects") || "").trim()
      };
      profile.resume.academical = {
        education: String(formData.get("education") || "").trim(),
        certifications: String(formData.get("certifications") || "").trim()
      };
      profile.resume.others = {
        languages: String(formData.get("languages") || "").trim(),
        extras: String(formData.get("extras") || "").trim()
      };
    });
    setMessage("appMessage", "Resume details saved.");
    renderAppView();
  });
}

function renderTemplates(profile) {
  const templateGrid = document.getElementById("templateGrid");
 const templates = [
  { id: "classic", title: "Classic", description: "Balanced and clean..." },
  { id: "modern", title: "Modern", description: "Bold sidebar..." },
  { id: "executive", title: "Executive", description: "Structured..." },

  { id: "minimal", title: "Minimal", description: "Simple and clean minimal design." },
  { id: "creative", title: "Creative", description: "Colorful design for creative roles." },
  { id: "professional", title: "Professional", description: "Formal corporate style." },
  { id: "compact", title: "Compact", description: "Fits more content in less space." },
  { id: "elegant", title: "Elegant", description: "Stylish and smooth typography." },
  { id: "dark", title: "Dark Mode", description: "Dark themed resume." },
  { id: "timeline", title: "Timeline", description: "Experience in timeline format." },
  { id: "boxed", title: "Boxed", description: "Sections inside boxes." },
  { id: "split", title: "Split", description: "Two-column balanced layout." },
  { id: "modernplus", title: "Modern Plus", description: "Enhanced modern layout." }
];
  templateGrid.innerHTML = "";
  templates.forEach((template) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `template-card${profile.resume.template === template.id ? " active" : ""}`;
    card.dataset.template = template.id;
    card.innerHTML = `
      <h4>${template.title}</h4>
      <p>${template.description}</p>
    `;
    card.addEventListener("click", () => {
      updateActiveProfile((activeProfile) => {
        activeProfile.resume.template = template.id;
      });
      state.activeTab = "templates";
      saveState();
      renderAppView();
    });
    templateGrid.appendChild(card);
  });

  const chosenFormat = document.querySelector(`input[name="downloadFormat"][value="${profile.resume.downloadFormat}"]`);
  if (chosenFormat) {
    chosenFormat.checked = true;
  }
}

function wireFormatForm() {
  const form = document.getElementById("formatForm");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const downloadFormat = String(formData.get("downloadFormat"));
    updateActiveProfile((profile) => {
      profile.resume.downloadFormat = downloadFormat;
    });
    setMessage("appMessage", `Download format saved as ${downloadFormat.toUpperCase()}.`);
    renderAppView();
  });
}

function renderPreview(profile) {
  const container = document.getElementById("resumePreview");
  container.innerHTML = buildResumeMarkup(profile, profile.resume);
}

function wirePreviewActions() {
  document.getElementById("downloadBtn").addEventListener("click", () => {
    const profile = getActiveProfile();
    if (profile) {
      state.activeTab = "preview";
      saveState();
      downloadResume(profile);
    }
  });

  document.getElementById("printBtn").addEventListener("click", () => {
    state.activeTab = "preview";
    saveState();
    window.print();
  });
}

function formatBlock(text) {
  return String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function tokenizeItems(text) {
  return String(text || "")
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildSection(title, lines) {
  if (!lines.length) {
    return "";
  }

  return `
    <section class="resume-section">
      <h2>${title}</h2>
      <div class="resume-lines">
        ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      </div>
    </section>
  `;
}

function buildResumeMarkup(profile, data) {
  const personal = data.personal;
  const headerName = personal.fullName || profile.profileName;
  const headerRole = personal.headline || profile.targetRole || "Resume Profile";
  const meta = [personal.contactEmail, personal.phone, personal.location, personal.website]
    .filter(Boolean)
    .map((item) => `<span>${escapeHtml(item)}</span>`)
    .join("");

  const summary = buildSection("Summary", formatBlock(personal.summary));
  const experience = buildSection("Experience", formatBlock(data.professional.experience));
  const skills = buildSection("Skills", tokenizeItems(data.professional.skills));
  const projects = buildSection("Projects", formatBlock(data.professional.projects));
  const education = buildSection("Education", formatBlock(data.academical.education));
  const certifications = buildSection("Certifications", formatBlock(data.academical.certifications));
  const languages = buildSection("Languages", tokenizeItems(data.others.languages));
  const extras = buildSection("Other Details", formatBlock(data.others.extras));

  if (data.template === "modern") {
    return `
      <article class="resume-layout modern">
        <div class="resume-side">
          <header class="resume-header">
            <h1>${escapeHtml(headerName)}</h1>
            <p>${escapeHtml(headerRole)}</p>
          </header>
          <div class="resume-meta">${meta}</div>
          ${skills}
          ${languages}
          ${certifications}
        </div>
        <div class="resume-main">
          ${summary}
          ${experience}
          ${projects}
          ${education}
          ${extras}
        </div>
      </article>
    `;
  }

  if (data.template === "executive") {
    return `
      <article class="resume-layout executive">
        <header class="resume-header">
          <h1>${escapeHtml(headerName)}</h1>
          <p>${escapeHtml(headerRole)}</p>
          <div class="resume-meta">${meta}</div>
        </header>
        ${summary}
        ${experience}
        ${projects}
        ${education}
        ${skills}
        ${certifications}
        ${languages}
        ${extras}
      </article>
    `;
  }
if (data.template === "minimal") {
  return `
    <article class="resume-layout minimal">
      <header class="resume-header">
        <h1>${escapeHtml(headerName)}</h1>
        <p>${escapeHtml(headerRole)}</p>
      </header>
      ${summary}
      ${experience}
      ${education}
    </article>
  `;
}

if (data.template === "dark") {
  return `
    <article class="resume-layout dark">
      <header class="resume-header">
        <h1>${escapeHtml(headerName)}</h1>
        <p>${escapeHtml(headerRole)}</p>
        <div class="resume-meta">${meta}</div>
      </header>
      ${summary}
      ${experience}
      ${skills}
      ${projects}
    </article>
  `;
}

if (data.template === "split") {
  return `
    <article class="resume-layout split">
      <div class="left">
        ${summary}
        ${skills}
      </div>
      <div class="right">
        ${experience}
        ${education}
      </div>
    </article>
  `;
}

  return `
    <article class="resume-layout classic">
      <header class="resume-header">
        <h1>${escapeHtml(headerName)}</h1>
        <p>${escapeHtml(headerRole)}</p>
        <div class="resume-meta">${meta}</div>
      </header>
      ${summary}
      ${experience}
      ${projects}
      ${skills}
      ${education}
      ${certifications}
      ${languages}
      ${extras}
    </article>
  `;
 
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildPlainTextResume(profile) {
  const data = profile.resume;
  const parts = [
    data.personal.fullName || profile.profileName,
    data.personal.headline || profile.targetRole,
    [data.personal.contactEmail, data.personal.phone, data.personal.location, data.personal.website].filter(Boolean).join(" | "),
    "",
    "SUMMARY",
    data.personal.summary,
    "",
    "EXPERIENCE",
    data.professional.experience,
    "",
    "PROJECTS",
    data.professional.projects,
    "",
    "SKILLS",
    data.professional.skills,
    "",
    "EDUCATION",
    data.academical.education,
    "",
    "CERTIFICATIONS",
    data.academical.certifications,
    "",
    "LANGUAGES",
    data.others.languages,
    "",
    "OTHER DETAILS",
    data.others.extras
  ];

  return parts.join("\n").trim();
}

function downloadResume(profile) {
  const format = profile.resume.downloadFormat;
  const safeName = (profile.profileName || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  let content = "";
  let type = "";
  let extension = "";

  if (format === "txt") {
    content = buildPlainTextResume(profile);
    type = "text/plain;charset=utf-8";
    extension = "txt";
  } else if (format === "html") {
    content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(profile.profileName)}</title>
  <style>

    body { margin: 0; padding: 24px; background: #f6efe3; font-family: "Trebuchet MS", "Segoe UI", sans-serif; color: #1f2523; }
    .resume-preview-shell { padding: 24px; background: #fffaf2; border-radius: 24px; }
    .resume-preview { background: #fff; box-shadow: 0 16px 40px rgba(38, 35, 27, 0.12); }
    .resume-layout { padding: 34px; display: grid; gap: 18px; }
    .resume-header h1 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: 2.4rem; }
    .resume-header p { margin: 4px 0; }
    .resume-meta { color: #55615c; display: flex; flex-wrap: wrap; gap: 12px 18px; }
    .resume-section { display: grid; gap: 10px; }
    .resume-section h2 { margin: 0; font-size: 0.92rem; letter-spacing: 0.18em; text-transform: uppercase; }
    .resume-lines { display: grid; gap: 8px; line-height: 1.6; }
    .resume-lines p { margin: 0; }
    .resume-layout.classic .resume-header { border-bottom: 2px solid rgba(31, 37, 35, 0.12); padding-bottom: 18px; }
    .resume-layout.classic .resume-section h2 { color: #8f3f23; }
    .resume-layout.modern { display: grid; grid-template-columns: minmax(220px, 280px) 1fr; gap: 0; }
    .resume-layout.modern .resume-side { background: linear-gradient(180deg, #1f2523, #236c66); color: #fff; padding: 32px 24px; display: grid; gap: 20px; }
    .resume-layout.modern .resume-main { padding: 32px; display: grid; gap: 18px; }
    .resume-layout.modern .resume-section h2 { color: #236c66; }
    .resume-layout.executive .resume-header { background: linear-gradient(135deg, rgba(239, 212, 182, 0.6), rgba(198, 93, 59, 0.14)); border-radius: 20px; padding: 24px; }
    .resume-layout.executive .resume-section { padding: 18px 20px; border: 1px solid rgba(31, 37, 35, 0.08); border-radius: 20px; }
/* ===== MINIMAL (Clean + Premium) ===== */
/* ===== MAIN LAYOUT ===== */
.resume-layout.custom-modern {
  display: grid;
  grid-template-columns: 280px 1fr;
  font-family: "Segoe UI", sans-serif;
  background: #f4f4f4;
  color: #333;
}

/* ===== LEFT SIDEBAR ===== */
.resume-layout.custom-modern .sidebar {
  background: #2f3941;
  color: #fff;
  padding: 30px 20px;
}

.sidebar .profile-img {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  margin-bottom: 20px;
}

.sidebar h3 {
  margin-top: 20px;
  font-size: 14px;
  text-transform: uppercase;
  letter-spacing: 1px;
  border-bottom: 1px solid rgba(255,255,255,0.3);
  padding-bottom: 5px;
}

.sidebar p,
.sidebar li {
  font-size: 13px;
  margin: 5px 0;
}

.sidebar ul {
  padding-left: 15px;
}

/* ===== RIGHT CONTENT ===== */
.resume-layout.custom-modern .main {
  background: #ffffff;
  padding: 40px;
}

/* HEADER */
.main .header h1 {
  margin: 0;
  font-size: 28px;
  letter-spacing: 1px;
}

.main .header p {
  margin: 5px 0 20px;
  color: #666;
}

/* SECTION TITLES */
.main h2 {
  font-size: 16px;
  margin-top: 20px;
  text-transform: uppercase;
  border-bottom: 2px solid #ddd;
  padding-bottom: 5px;
}

/* CONTENT TEXT */
.main p {
  font-size: 14px;
  line-height: 1.6;
}

/* EXPERIENCE BLOCK */
.experience-item {
  margin-bottom: 15px;
}

.experience-item h4 {
  margin: 0;
  font-size: 14px;
}

.experience-item span {
  font-size: 12px;
  color: #888;
}

/* BULLETS */
.main ul {
  padding-left: 18px;
}

.main li {
  font-size: 13px;
  margin: 4px 0;
}.resume-layout.minimal h2 {
  border-bottom: 2px solid #e0e0e0;
  padding-bottom: 6px;
}


/* ===== DARK (Modern Glass Style) ===== */
.resume-layout.dark {
  background: linear-gradient(135deg, #141414, #1f1f1f);
  color: #f5f5f5;
  padding: 40px;
  border-radius: 12px;
}

.resume-layout.dark .resume-header h1 {
  color: #ffffff;
}

.resume-layout.dark h2 {
  color: #4fd1c5;
  border-bottom: 1px solid rgba(255,255,255,0.2);
}

.resume-layout.dark .resume-section {
  background: rgba(255,255,255,0.05);
  padding: 15px;
  border-radius: 10px;
}


/* ===== SPLIT (Professional Dashboard Style) ===== */
.resume-layout.split {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 30px;
}

.resume-layout.split .left {
  background: #f8f9fb;
  padding: 25px;
  border-radius: 12px;
  box-shadow: 0 6px 18px rgba(0,0,0,0.05);
}

.resume-layout.split .right {
  padding: 25px;
}

.resume-layout.split h2 {
  color: #2a6f97;
}


/* ===== BOXED (Card UI) ===== */
.resume-layout.boxed .resume-section {
  background: #ffffff;
  border: none;
  padding: 18px;
  border-radius: 14px;
  box-shadow: 0 8px 20px rgba(0,0,0,0.08);
}

.resume-layout.boxed h2 {
  color: #444;
}


/* ===== TIMELINE (Elegant Career Flow) ===== */
.resume-layout.timeline .resume-section {
  border-left: 4px solid #2a9d8f;
  padding-left: 18px;
  margin-left: 10px;
  position: relative;
}

.resume-layout.timeline .resume-section::before {
  content: "";
  width: 10px;
  height: 10px;
  background: #2a9d8f;
  border-radius: 50%;
  position: absolute;
  left: -7px;
  top: 10px;
}


/* ===== ELEGANT (Luxury Style) ===== */
.resume-layout.elegant {
  font-family: "Georgia", serif;
  padding: 40px;
  color: #3b3b3b;
}

.resume-layout.elegant h1 {
  font-size: 34px;
  letter-spacing: 1px;
}

.resume-layout.elegant h2 {
  color: #a67c52;
  text-transform: uppercase;
  letter-spacing: 2px;
}


/* ===== COMPACT (Space Efficient) ===== */
.resume-layout.compact {
  font-size: 13px;
  line-height: 1.4;
}

.resume-layout.compact h2 {
  font-size: 14px;
}


/* ===== CREATIVE (Sidebar + Gradient Stylish) ===== */
.resume-layout.creative {
  display: grid;
  grid-template-columns: 260px 1fr;
  font-family: "Segoe UI", sans-serif;
  background: linear-gradient(120deg, #f6d365, #fda085);
  border-radius: 15px;
  overflow: hidden;
}

/* ===== LEFT SIDEBAR ===== */
.resume-layout.creative .sidebar {
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  padding: 30px 20px;
}

.resume-layout.creative .sidebar .profile-img {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  margin-bottom: 20px;
  border: 3px solid #fff;
}

.resume-layout.creative .sidebar h3 {
  margin-top: 20px;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 1px;
  border-bottom: 1px solid rgba(255,255,255,0.3);
  padding-bottom: 5px;
}

.resume-layout.creative .sidebar p,
.resume-layout.creative .sidebar li {
  font-size: 13px;
  margin: 5px 0;
}

.resume-layout.creative .sidebar ul {
  padding-left: 15px;
}

/* ===== RIGHT CONTENT ===== */
.resume-layout.creative .main {
  background: #ffffff;
  padding: 40px;
  color: #333;
}

/* HEADER */
.resume-layout.creative .main .header h1 {
  margin: 0;
  font-size: 28px;
  letter-spacing: 1px;
}

.resume-layout.creative .main .header p {
  margin: 5px 0 20px;
  color: #666;
}

/* SECTION TITLES */
.resume-layout.creative .main h2 {
  font-size: 15px;
  margin-top: 20px;
  text-transform: uppercase;
  border-bottom: 2px solid #fda085;
  padding-bottom: 5px;
  color: #7a1e1e;
}

/* TEXT */
.resume-layout.creative .main p {
  font-size: 14px;
  line-height: 1.6;
}

/* EXPERIENCE */
.resume-layout.creative .experience-item {
  margin-bottom: 15px;
}

.resume-layout.creative .experience-item h4 {
  margin: 0;
  font-size: 14px;
}

.resume-layout.creative .experience-item span {
  font-size: 12px;
  color: #888;
}

/* LISTS */
.resume-layout.creative .main ul {
  padding-left: 18px;
}

.resume-layout.creative .main li {
  font-size: 13px;
  margin: 4px 0;
}
/* ===== PROFESSIONAL (Corporate Look) ===== */
.resume-layout.professional {
  font-family: "Times New Roman", serif;
  padding: 35px;
  color: #222;
}

.resume-layout.professional h2 {
  border-left: 4px solid #1f4e79;
  padding-left: 10px;
  color: #1f4e79;
}
  </style>
</head>
<body>
  <div class="resume-preview-shell">
    <div class="resume-preview">
      ${buildResumeMarkup(profile, profile.resume)}
    </div>
  </div>
</body>
</html>`;
    type = "text/html;charset=utf-8";
    extension = "html";
  } else {
    setMessage("appMessage", "PDF export opens the print dialog so you can save it as a PDF.");
    window.print();
    return;
  }

  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeName}.${extension}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  setMessage("appMessage", `Resume downloaded as ${extension.toUpperCase()}.`);
}

render();
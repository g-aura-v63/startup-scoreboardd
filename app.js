import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const THEME_KEY = "startup_scoreboard_theme_v1";
const GUEST_STORAGE_KEY = "startup_scoreboard_ideas_v1";
const DEFAULT_SCORE = 3;

const DIMENSIONS = [
  { key: "problem", title: "Problem severity", question: "How painful is the problem?", shortCode: "Prob" },
  { key: "market", title: "Market opportunity", question: "How many potential customers exist?", shortCode: "Mkt" },
  { key: "willingness", title: "Willingness to pay", question: "Will people actually spend money?", shortCode: "Pay" },
  { key: "competition", title: "Competition", question: "What alternatives already exist?", shortCode: "Comp" },
  { key: "feasibility", title: "Technical feasibility", question: "Can we realistically build it?", shortCode: "Tech" },
  { key: "scalability", title: "Scalability", question: "Can this grow beyond a small customer base?", shortCode: "Scale" },
];

const SAMPLE_IDEAS = [
  {
    id: "sample-1",
    name: "Automated lab inventory & reagent reorder",
    note: "Tracks wet-lab stock with barcode scans and auto-orders before stockouts.",
    scores: { problem: 5, market: 4, willingness: 5, competition: 3, feasibility: 4, scalability: 4 },
    ideation: {
      painPoints: "Lab technicians lose experiments when reagents expire or run out unexpectedly.",
      stakeholders: "University wet-lab researchers, lab managers, procurement teams.",
      problemStatement: "Barcode-first reagent tracking with automated low-stock reorder alerts.",
    },
    validation: {
      mentor: "Confirmed strong recurring need across bioengineering labs.",
      survey: "18 of 22 lab leads reported at least 2 stockouts per semester.",
      primaryData: "Shadowed 3 campus labs during weekly inventory audits.",
      secondaryData: "Lab consumables market growing 8.4% YoY.",
    },
    prototype: {
      url: "https://example.com/lab-inventory-prototype",
      testingData: "Tested QR scanning flow with 5 lab assistants; average check-in under 12 seconds.",
    },
    createdAt: Date.now() - 1000 * 60 * 60 * 3,
    updatedAt: Date.now() - 1000 * 60 * 60 * 3,
  },
  {
    id: "sample-2",
    name: "Neighborhood tool-lending locker",
    note: "QR-unlocked hardware shed for apartment complexes and HOAs.",
    scores: { problem: 3, market: 3, willingness: 3, competition: 4, feasibility: 3, scalability: 2 },
    ideation: {
      painPoints: "Residents buy expensive drills for single-use home fixes.",
      stakeholders: "Apartment residents, property managers.",
      problemStatement: "Shared smart locker stocked with essential maintenance tools.",
    },
    validation: { mentor: "", survey: "", primaryData: "", secondaryData: "" },
    prototype: { url: "", testingData: "" },
    createdAt: Date.now() - 1000 * 60 * 60 * 2,
    updatedAt: Date.now() - 1000 * 60 * 60 * 2,
  },
  {
    id: "sample-3",
    name: "Custom printed bookmarks for indie bookshops",
    note: "On-demand illustrated cardstock inserts sold wholesale.",
    scores: { problem: 2, market: 2, willingness: 2, competition: 2, feasibility: 4, scalability: 1 },
    ideation: { painPoints: "", stakeholders: "", problemStatement: "" },
    validation: { mentor: "", survey: "", primaryData: "", secondaryData: "" },
    prototype: { url: "", testingData: "" },
    createdAt: Date.now() - 1000 * 60 * 60,
    updatedAt: Date.now() - 1000 * 60 * 60,
  },
];

// Firebase runtime handles
let fb = null;
let ownedPagesUnsub = null;
let sharedPagesUnsub = null;
let activeIdeasUnsub = null;
let creatingDefaultPage = false;

// Application State
let currentUser = null;
let currentUserProfile = null;
let ownedPages = [];
let sharedPages = [];
let publicViewedPage = null;
let activePageId = "local";
let ideas = loadGuestIdeas();
let sortMode = "highest";
let editingId = null;
let activeSection = "ideation";
let pendingShareAction = null;
let feedbackTimeout = null;
let copyTimeout = null;

const currentScores = createDefaultScores();

// DOM Elements
const themeToggleBtn = document.getElementById("theme-toggle");
const themeIconEl = document.getElementById("theme-icon");
const themeLabelEl = document.getElementById("theme-label");

const authPortalLink = document.getElementById("auth-portal-link");
const googleSignInBtn = document.getElementById("google-signin-btn");
const googleSignOutBtn = document.getElementById("google-signout-btn");
const userProfileEl = document.getElementById("user-profile");
const userAvatarEl = document.getElementById("user-avatar");
const userInitialsEl = document.getElementById("user-initials");
const userNameEl = document.getElementById("user-name");
const userCollegeBadgeEl = document.getElementById("user-college-badge");
const guestBannerEl = document.getElementById("guest-banner");
const authNoticeEl = document.getElementById("auth-notice");

const ownedPagesTabsEl = document.getElementById("owned-pages-tabs");
const newPageBtn = document.getElementById("new-page-btn");
const newPageForm = document.getElementById("new-page-form");
const newPageInput = document.getElementById("new-page-input");
const cancelNewPageBtn = document.getElementById("cancel-new-page-btn");

const sharedDividerEl = document.getElementById("shared-divider");
const sharedDropdownWrap = document.getElementById("shared-dropdown-wrap");
const sharedMenuBtn = document.getElementById("shared-menu-btn");
const sharedMenuLabel = document.getElementById("shared-menu-label");
const sharedMenuList = document.getElementById("shared-menu-list");

const ownerPageActionsEl = document.getElementById("owner-page-actions");
const renamePageBtn = document.getElementById("rename-page-btn");
const sharePageBtn = document.getElementById("share-page-btn");
const deletePageBtn = document.getElementById("delete-page-btn");
const renamePageForm = document.getElementById("rename-page-form");
const renamePageInput = document.getElementById("rename-page-input");
const cancelRenameBtn = document.getElementById("cancel-rename-btn");
const deletePageConfirmEl = document.getElementById("delete-page-confirm");
const confirmDeletePageBtn = document.getElementById("confirm-delete-page-btn");
const cancelDeletePageBtn = document.getElementById("cancel-delete-page-btn");

const sharedPageMetaEl = document.getElementById("shared-page-meta");
const sharedOwnerTextEl = document.getElementById("shared-owner-text");
const sharedRoleBadgeEl = document.getElementById("shared-role-badge");
const backToMineBtn = document.getElementById("back-to-mine-btn");

const evaluationCardEl = document.getElementById("evaluation-card");
const formEl = document.getElementById("evaluation-form");
const viewOnlyBadgeEl = document.getElementById("view-only-badge");
const editingBadgeEl = document.getElementById("editing-badge");

const tabBtnIdeation = document.getElementById("tab-btn-ideation");
const tabBtnValidation = document.getElementById("tab-btn-validation");
const tabBtnPrototype = document.getElementById("tab-btn-prototype");
const panelIdeation = document.getElementById("panel-ideation");
const panelValidation = document.getElementById("panel-validation");
const panelPrototype = document.getElementById("panel-prototype");

const nameInput = document.getElementById("idea-name");
const noteInput = document.getElementById("idea-note");
const nameErrorEl = document.getElementById("name-error");
const slidersContainer = document.getElementById("sliders-container");

const painPointsInput = document.getElementById("idea-pain-points");
const stakeholdersInput = document.getElementById("idea-stakeholders");
const problemStatementInput = document.getElementById("idea-problem-statement");

const valMentorInput = document.getElementById("idea-validation-mentor");
const valSurveyInput = document.getElementById("idea-validation-survey");
const valPrimaryInput = document.getElementById("idea-validation-primary");
const valSecondaryInput = document.getElementById("idea-validation-secondary");

const prototypeUrlInput = document.getElementById("idea-prototype-url");
const openPrototypeBtn = document.getElementById("open-prototype-btn");
const prototypeUrlErrorEl = document.getElementById("prototype-url-error");
const testingDataInput = document.getElementById("idea-testing-data");

const totalScoreNumberEl = document.getElementById("total-score-number");
const totalTierDotEl = document.getElementById("total-tier-dot");
const totalTierTextEl = document.getElementById("total-tier-text");
const saveBtn = document.getElementById("save-btn");
const resetBtn = document.getElementById("reset-btn");
const saveFeedbackEl = document.getElementById("save-feedback");

const activePagePillEl = document.getElementById("active-page-pill");
const ideaCountEl = document.getElementById("idea-count");
const exportCsvBtn = document.getElementById("export-csv-btn");
const sortButtons = document.querySelectorAll(".sort-btn");
const scoreboardListEl = document.getElementById("scoreboard-list");

const shareModalEl = document.getElementById("share-modal");
const closeShareModalBtn = document.getElementById("close-share-modal");
const shareModalTitleEl = document.getElementById("share-modal-title");
const inviteForm = document.getElementById("invite-form");
const inviteEmailInput = document.getElementById("invite-email");
const inviteRoleSelect = document.getElementById("invite-role");
const inviteErrorEl = document.getElementById("invite-error");
const collaboratorsListEl = document.getElementById("collaborators-list");
const publicLinkToggle = document.getElementById("public-link-toggle");
const publicLinkBoxEl = document.getElementById("public-link-box");
const publicLinkInput = document.getElementById("public-link-input");
const copyLinkBtn = document.getElementById("copy-link-btn");

const shareConsentBoxEl = document.getElementById("share-consent-box");
const shareConsentTargetEl = document.getElementById("share-consent-target");
const shareConsentCheckbox = document.getElementById("share-consent-checkbox");
const shareConsentErrorEl = document.getElementById("share-consent-error");
const confirmShareConsentBtn = document.getElementById("confirm-share-consent-btn");
const cancelShareConsentBtn = document.getElementById("cancel-share-consent-btn");

// ---------- Theme Management ----------

function getInitialTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

function applyTheme(theme, persist = false) {
  document.documentElement.setAttribute("data-theme", theme);
  const isDark = theme === "dark";
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  themeToggleBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
  themeLabelEl.textContent = isDark ? "Light theme" : "Dark theme";
  themeIconEl.innerHTML = isDark
    ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
    : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }
}

// ---------- Core Score & Helper Utilities ----------

function createDefaultScores() {
  const scores = {};
  for (const dim of DIMENSIONS) scores[dim.key] = DEFAULT_SCORE;
  return scores;
}

function calculateTotal(scores) {
  return DIMENSIONS.reduce((sum, dim) => sum + Number(scores?.[dim.key] ?? DEFAULT_SCORE), 0);
}

function getTier(total) {
  if (total <= 14) return { key: "low", className: "tier-low", label: "Low (6–14)", shortLabel: "Low" };
  if (total <= 22) return { key: "mid", className: "tier-mid", label: "Mid (15–22)", shortLabel: "Mid" };
  return { key: "high", className: "tier-high", label: "High (23–30)", shortLabel: "High" };
}

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idea-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function isValidHttpUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function showAuthNotice(message, isError = false) {
  if (!message) {
    authNoticeEl.hidden = true;
    authNoticeEl.textContent = "";
    authNoticeEl.classList.remove("is-error");
    return;
  }
  authNoticeEl.textContent = message;
  authNoticeEl.classList.toggle("is-error", isError);
  authNoticeEl.hidden = false;
}

// ---------- Guest LocalStorage Persistence ----------

function loadGuestIdeas() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.id === "string" && typeof item.name === "string" && item.scores);
  } catch {
    return [];
  }
}

function saveGuestIdeas(list) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

// ---------- Active Page & Role Resolution ----------

function getActivePage() {
  if (activePageId === "local") {
    return {
      id: "local",
      title: "Local Board",
      ownerUid: "local",
      ownerEmail: "",
      isPublicRead: false,
      collaborators: {},
      isLocal: true,
    };
  }
  return (
    ownedPages.find((p) => p.id === activePageId) ||
    sharedPages.find((p) => p.id === activePageId) ||
    (publicViewedPage && publicViewedPage.id === activePageId ? publicViewedPage : null)
  );
}

function getActivePageRole() {
  const page = getActivePage();
  if (!page) return "viewer";
  if (page.isLocal) return "owner";

  if (currentUser) {
    if (page.ownerUid === currentUser.uid) return "owner";
    const email = (currentUser.email || "").toLowerCase();
    const collabRole = page.collaborators?.[email];
    if (collabRole === "editor") return "editor";
    if (collabRole === "viewer") return "viewer";
  }

  return "viewer";
}

function canEditActivePage() {
  const role = getActivePageRole();
  return role === "owner" || role === "editor";
}

// ---------- 3-Section Tabs & Form Helpers ----------

function setActiveSection(section) {
  activeSection = section;
  const map = [
    { key: "ideation", btn: tabBtnIdeation, panel: panelIdeation },
    { key: "validation", btn: tabBtnValidation, panel: panelValidation },
    { key: "prototype", btn: tabBtnPrototype, panel: panelPrototype },
  ];
  for (const item of map) {
    const isActive = item.key === section;
    item.btn.classList.toggle("is-active", isActive);
    item.btn.setAttribute("aria-selected", String(isActive));
    item.panel.hidden = !isActive;
  }
}

function updateTabCompletionIndicators() {
  const hasIdeation = Boolean(
    nameInput.value.trim() ||
    painPointsInput.value.trim() ||
    stakeholdersInput.value.trim() ||
    problemStatementInput.value.trim()
  );
  const hasValidation = Boolean(
    valMentorInput.value.trim() ||
    valSurveyInput.value.trim() ||
    valPrimaryInput.value.trim() ||
    valSecondaryInput.value.trim()
  );
  const hasPrototype = Boolean(prototypeUrlInput.value.trim() || testingDataInput.value.trim());

  tabBtnIdeation.classList.toggle("has-data", hasIdeation);
  tabBtnValidation.classList.toggle("has-data", hasValidation);
  tabBtnPrototype.classList.toggle("has-data", hasPrototype);
}

function updatePrototypeOpenButton() {
  const valid = isValidHttpUrl(prototypeUrlInput.value);
  openPrototypeBtn.disabled = !valid;
  if (valid || !prototypeUrlInput.value.trim()) {
    prototypeUrlErrorEl.hidden = true;
  }
}

function extractFormSections() {
  return {
    ideation: {
      painPoints: painPointsInput.value.trim(),
      stakeholders: stakeholdersInput.value.trim(),
      problemStatement: problemStatementInput.value.trim(),
    },
    validation: {
      mentor: valMentorInput.value.trim(),
      survey: valSurveyInput.value.trim(),
      primaryData: valPrimaryInput.value.trim(),
      secondaryData: valSecondaryInput.value.trim(),
    },
    prototype: {
      url: prototypeUrlInput.value.trim(),
      testingData: testingDataInput.value.trim(),
    },
  };
}

function normalizeIdeaSections(idea) {
  return {
    ideation: {
      painPoints: idea?.ideation?.painPoints || "",
      stakeholders: idea?.ideation?.stakeholders || "",
      problemStatement: idea?.ideation?.problemStatement || "",
    },
    validation: {
      mentor: idea?.validation?.mentor || "",
      survey: idea?.validation?.survey || "",
      primaryData: idea?.validation?.primaryData || "",
      secondaryData: idea?.validation?.secondaryData || "",
    },
    prototype: {
      url: idea?.prototype?.url || "",
      testingData: idea?.prototype?.testingData || "",
    },
  };
}

function areSectionsEqual(a, b) {
  return (
    a.ideation.painPoints === b.ideation.painPoints &&
    a.ideation.stakeholders === b.ideation.stakeholders &&
    a.ideation.problemStatement === b.ideation.problemStatement &&
    a.validation.mentor === b.validation.mentor &&
    a.validation.survey === b.validation.survey &&
    a.validation.primaryData === b.validation.primaryData &&
    a.validation.secondaryData === b.validation.secondaryData &&
    a.prototype.url === b.prototype.url &&
    a.prototype.testingData === b.prototype.testingData
  );
}

// ---------- Sliders & Evaluation Form ----------

function renderSliders() {
  slidersContainer.innerHTML = "";
  for (const dim of DIMENSIONS) {
    const row = document.createElement("div");
    row.className = "slider-row";
    row.dataset.dimension = dim.key;

    const value = currentScores[dim.key];
    const inputId = `slider-${dim.key}`;

    row.innerHTML = `
      <div class="slider-row-top">
        <div class="slider-copy">
          <label for="${inputId}" class="slider-label">${escapeHtml(dim.title)}</label>
          <p class="slider-helper">${escapeHtml(dim.question)}</p>
        </div>
        <span class="score-pill" id="pill-${dim.key}">${value}/5</span>
      </div>
      <div class="slider-control">
        <div class="slider-track-bg" aria-hidden="true"></div>
        <div class="slider-rail" aria-hidden="true">
          <div class="slider-track-fill" id="fill-${dim.key}"></div>
          <div class="slider-ticks" id="ticks-${dim.key}">
            <span class="tick-dot" data-step="1"></span>
            <span class="tick-dot" data-step="2"></span>
            <span class="tick-dot" data-step="3"></span>
            <span class="tick-dot" data-step="4"></span>
            <span class="tick-dot" data-step="5"></span>
          </div>
        </div>
        <input
          id="${inputId}"
          class="range-input"
          type="range"
          min="1"
          max="5"
          step="1"
          value="${value}"
          aria-label="${escapeHtml(dim.title)}"
          aria-valuetext="${value} out of 5"
        />
      </div>
      <div class="slider-scale-labels" aria-hidden="true">
        <span>1 · Weak</span>
        <span>5 · Strong</span>
      </div>
    `;

    const rangeEl = row.querySelector(".range-input");
    rangeEl.addEventListener("input", (event) => {
      if (!canEditActivePage()) return;
      const nextVal = Number(event.target.value);
      currentScores[dim.key] = nextVal;
      syncSliderVisual(dim.key, nextVal);
      updateTotalScoreDisplay();
    });

    slidersContainer.appendChild(row);
    syncSliderVisual(dim.key, value);
  }
}

function syncSliderVisual(key, value) {
  const rangeEl = document.getElementById(`slider-${key}`);
  const pillEl = document.getElementById(`pill-${key}`);
  const fillEl = document.getElementById(`fill-${key}`);
  const ticksEl = document.getElementById(`ticks-${key}`);

  if (rangeEl) {
    rangeEl.value = String(value);
    rangeEl.setAttribute("aria-valuetext", `${value} out of 5`);
  }
  if (pillEl) pillEl.textContent = `${value}/5`;
  if (fillEl) fillEl.style.setProperty("--fill-pct", `${((value - 1) / 4) * 100}%`);
  if (ticksEl) {
    ticksEl.querySelectorAll(".tick-dot").forEach((dot) => {
      dot.classList.toggle("is-filled", Number(dot.dataset.step) <= value);
    });
  }
}

function syncAllSliders() {
  for (const dim of DIMENSIONS) syncSliderVisual(dim.key, currentScores[dim.key]);
  updateTotalScoreDisplay();
}

function updateTotalScoreDisplay() {
  const total = calculateTotal(currentScores);
  const tier = getTier(total);
  totalScoreNumberEl.textContent = String(total);
  totalTierDotEl.className = `tier-dot ${tier.className}`;
  totalTierTextEl.textContent = tier.label;
}

function setEditingState(id) {
  editingId = id;
  editingBadgeEl.hidden = !editingId || !canEditActivePage();
}

function clearValidationError() {
  nameErrorEl.hidden = true;
  nameInput.classList.remove("has-error");
}

function showFeedback(message) {
  if (feedbackTimeout) clearTimeout(feedbackTimeout);
  saveFeedbackEl.textContent = message;
  saveFeedbackEl.hidden = false;
  feedbackTimeout = setTimeout(() => {
    saveFeedbackEl.hidden = true;
  }, 2800);
}

function resetEvaluationForm() {
  nameInput.value = "";
  noteInput.value = "";
  painPointsInput.value = "";
  stakeholdersInput.value = "";
  problemStatementInput.value = "";
  valMentorInput.value = "";
  valSurveyInput.value = "";
  valPrimaryInput.value = "";
  valSecondaryInput.value = "";
  prototypeUrlInput.value = "";
  testingDataInput.value = "";
  prototypeUrlErrorEl.hidden = true;

  clearValidationError();
  setEditingState(null);
  const defaults = createDefaultScores();
  for (const dim of DIMENSIONS) currentScores[dim.key] = defaults[dim.key];
  syncAllSliders();
  updateTabCompletionIndicators();
  updatePrototypeOpenButton();
  saveFeedbackEl.hidden = true;
}

function applyRolePermissionsUI() {
  const editable = canEditActivePage();
  evaluationCardEl.classList.toggle("is-readonly", !editable);
  viewOnlyBadgeEl.hidden = editable;
  editingBadgeEl.hidden = !editable || !editingId;

  const editableInputs = [
    nameInput,
    noteInput,
    painPointsInput,
    stakeholdersInput,
    problemStatementInput,
    valMentorInput,
    valSurveyInput,
    valPrimaryInput,
    valSecondaryInput,
    prototypeUrlInput,
    testingDataInput,
  ];
  editableInputs.forEach((el) => {
    el.disabled = !editable;
  });

  saveBtn.disabled = !editable;
  resetBtn.disabled = !editable;

  slidersContainer.querySelectorAll(".range-input").forEach((input) => {
    input.disabled = !editable;
  });

  updatePrototypeOpenButton();
}

// ---------- Idea CRUD (Local or Active Firestore Page) ----------

async function handleSaveIdea(event) {
  event.preventDefault();
  if (!canEditActivePage()) return;

  const trimmedName = nameInput.value.trim();
  const trimmedNote = noteInput.value.trim();
  const sections = extractFormSections();

  if (!trimmedName) {
    setActiveSection("ideation");
    nameErrorEl.hidden = false;
    nameInput.classList.add("has-error");
    nameInput.focus();
    return;
  }

  if (sections.prototype.url && !isValidHttpUrl(sections.prototype.url)) {
    setActiveSection("prototype");
    prototypeUrlErrorEl.hidden = false;
    prototypeUrlInput.focus();
    return;
  }
  prototypeUrlErrorEl.hidden = true;
  clearValidationError();

  const snapshotScores = { ...currentScores };
  const total = calculateTotal(snapshotScores);
  const now = Date.now();

  if (activePageId === "local") {
    saveLocalIdea(trimmedName, trimmedNote, snapshotScores, sections, now);
    return;
  }

  if (!fb) return;
  const ideasColRef = fb.collection(fb.db, "pages", activePageId, "ideas");

  try {
    if (editingId) {
      const targetRef = fb.doc(fb.db, "pages", activePageId, "ideas", editingId);
      await fb.updateDoc(targetRef, {
        name: trimmedName,
        note: trimmedNote,
        scores: snapshotScores,
        total,
        ...sections,
        updatedAt: now,
        updatedBy: (currentUser?.email || "").toLowerCase(),
      });
      showFeedback(`Updated "${trimmedName}" in the scoreboard.`);
      return;
    }

    const exactExisting = ideas.find(
      (item) =>
        item.name.toLowerCase() === trimmedName.toLowerCase() &&
        (item.note || "") === trimmedNote &&
        DIMENSIONS.every((d) => item.scores?.[d.key] === snapshotScores[d.key]) &&
        areSectionsEqual(normalizeIdeaSections(item), sections)
    );

    if (exactExisting) {
      await fb.updateDoc(fb.doc(fb.db, "pages", activePageId, "ideas", exactExisting.id), { updatedAt: now });
      showFeedback(`"${trimmedName}" is already saved on this page.`);
      return;
    }

    await fb.addDoc(ideasColRef, {
      name: trimmedName,
      note: trimmedNote,
      scores: snapshotScores,
      total,
      ...sections,
      createdAt: now,
      updatedAt: now,
      updatedBy: (currentUser?.email || "").toLowerCase(),
    });
    setEditingState(null);
    showFeedback(`Saved "${trimmedName}" to this page.`);
  } catch (err) {
    showAuthNotice(`Could not save idea: ${err.message}`, true);
  }
}

function saveLocalIdea(trimmedName, trimmedNote, snapshotScores, sections, now) {
  if (editingId) {
    const idx = ideas.findIndex((item) => item.id === editingId);
    if (idx !== -1) {
      ideas[idx] = {
        ...ideas[idx],
        name: trimmedName,
        note: trimmedNote,
        scores: snapshotScores,
        ...sections,
        updatedAt: now,
      };
      saveGuestIdeas(ideas);
      renderScoreboard();
      showFeedback(`Updated "${trimmedName}" in the scoreboard.`);
      return;
    }
  }

  const exactExisting = ideas.find(
    (item) =>
      item.name.toLowerCase() === trimmedName.toLowerCase() &&
      (item.note || "") === trimmedNote &&
      DIMENSIONS.every((d) => item.scores?.[d.key] === snapshotScores[d.key]) &&
      areSectionsEqual(normalizeIdeaSections(item), sections)
  );

  if (exactExisting) {
    exactExisting.updatedAt = now;
    saveGuestIdeas(ideas);
    renderScoreboard();
    showFeedback(`"${trimmedName}" is already saved on the scoreboard.`);
    return;
  }

  ideas.unshift({
    id: generateId(),
    name: trimmedName,
    note: trimmedNote,
    scores: snapshotScores,
    ...sections,
    createdAt: now,
    updatedAt: now,
  });
  saveGuestIdeas(ideas);
  setEditingState(null);
  renderScoreboard();
  showFeedback(`Saved "${trimmedName}" to the scoreboard.`);
}

function loadIdeaIntoWorkspace(id) {
  const target = ideas.find((item) => item.id === id);
  if (!target) return;

  const sections = normalizeIdeaSections(target);
  nameInput.value = target.name || "";
  noteInput.value = target.note || "";
  painPointsInput.value = sections.ideation.painPoints;
  stakeholdersInput.value = sections.ideation.stakeholders;
  problemStatementInput.value = sections.ideation.problemStatement;
  valMentorInput.value = sections.validation.mentor;
  valSurveyInput.value = sections.validation.survey;
  valPrimaryInput.value = sections.validation.primaryData;
  valSecondaryInput.value = sections.validation.secondaryData;
  prototypeUrlInput.value = sections.prototype.url;
  testingDataInput.value = sections.prototype.testingData;
  prototypeUrlErrorEl.hidden = true;
  clearValidationError();

  for (const dim of DIMENSIONS) {
    currentScores[dim.key] = Number(target.scores?.[dim.key] ?? DEFAULT_SCORE);
  }

  setEditingState(target.id);
  syncAllSliders();
  updateTabCompletionIndicators();
  updatePrototypeOpenButton();
  applyRolePermissionsUI();
  renderScoreboard();

  if (window.matchMedia("(max-width: 920px)").matches) {
    evaluationCardEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function deleteIdea(id) {
  if (!canEditActivePage()) return;

  if (activePageId === "local") {
    ideas = ideas.filter((item) => item.id !== id);
    if (editingId === id) setEditingState(null);
    saveGuestIdeas(ideas);
    renderScoreboard();
    return;
  }

  if (!fb) return;
  try {
    await fb.deleteDoc(fb.doc(fb.db, "pages", activePageId, "ideas", id));
    if (editingId === id) setEditingState(null);
  } catch (err) {
    showAuthNotice(`Could not delete idea: ${err.message}`, true);
  }
}

// ---------- Scoreboard Rendering & CSV Export ----------

function getSortedIdeas() {
  const copy = [...ideas];
  if (sortMode === "highest") {
    copy.sort((a, b) => {
      const diff = calculateTotal(b.scores) - calculateTotal(a.scores);
      if (diff !== 0) return diff;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  } else {
    copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  return copy;
}

function renderScoreboard() {
  const activePage = getActivePage();
  const editable = canEditActivePage();

  activePagePillEl.textContent = activePage ? activePage.title : "Board";
  ideaCountEl.textContent = String(ideas.length);
  exportCsvBtn.disabled = ideas.length === 0;
  scoreboardListEl.innerHTML = "";

  if (ideas.length === 0) {
    const emptyEl = document.createElement("div");
    emptyEl.className = "empty-state";
    emptyEl.innerHTML = `
      <h3 class="empty-title">No evaluated ideas yet</h3>
      <p class="empty-desc">
        ${editable
          ? "Score an idea on the left and save it to compare dimensions side by side."
          : "This shared page does not have any scored ideas yet."}
      </p>
      ${activePageId === "local" ? `<button type="button" id="load-samples-btn" class="btn-link-subtle">Load 3 example ideas</button>` : ""}
    `;
    const sampleBtn = emptyEl.querySelector("#load-samples-btn");
    if (sampleBtn) {
      sampleBtn.addEventListener("click", () => {
        ideas = SAMPLE_IDEAS.map((item) => ({
          ...item,
          scores: { ...item.scores },
          ideation: { ...item.ideation },
          validation: { ...item.validation },
          prototype: { ...item.prototype },
        }));
        saveGuestIdeas(ideas);
        renderScoreboard();
      });
    }
    scoreboardListEl.appendChild(emptyEl);
    return;
  }

  for (const idea of getSortedIdeas()) {
    const total = calculateTotal(idea.scores);
    const tier = getTier(total);
    const progressPct = Math.round((total / 30) * 100);
    const isSelected = editingId === idea.id;

    const card = document.createElement("article");
    card.className = `idea-card${isSelected ? " is-editing" : ""}`;
    card.tabIndex = 0;
    card.setAttribute(
      "aria-label",
      `${editable ? "Edit" : "Inspect"} ${idea.name}, total score ${total} out of 30`
    );

    const miniBarsHtml = DIMENSIONS.map((dim) => {
      const val = Number(idea.scores?.[dim.key] ?? DEFAULT_SCORE);
      const heightPct = (val / 5) * 100;
      const barTone = val <= 2 ? "is-weak" : val === 3 ? "is-mid" : "is-strong";
      const tooltip = `${dim.title}: ${val}/5`;
      return `
        <div class="mini-bar-col" data-tooltip="${escapeHtml(tooltip)}" tabindex="0" aria-label="${escapeHtml(tooltip)}">
          <div class="mini-bar-well" aria-hidden="true">
            <div class="mini-bar-fill ${barTone}" style="height: ${heightPct}%"></div>
          </div>
          <span class="mini-bar-code">${escapeHtml(dim.shortCode)}</span>
        </div>
      `;
    }).join("");

    const actionHint = editable
      ? isSelected
        ? "Editing"
        : "Click to edit"
      : isSelected
        ? "Inspecting"
        : "Click to inspect";

    card.innerHTML = `
      <div class="idea-card-top">
        <div class="idea-card-heading">
          <h3 class="idea-card-name">${escapeHtml(idea.name)}</h3>
          ${idea.note ? `<p class="idea-card-note">${escapeHtml(idea.note)}</p>` : ""}
        </div>
        <div class="idea-card-score-wrap">
          <span class="tier-dot ${tier.className}" title="${escapeHtml(tier.label)}" aria-hidden="true"></span>
          <div class="idea-card-score">${total}<span>/30</span></div>
        </div>
      </div>

      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill ${tier.className}" style="width: ${progressPct}%"></div>
      </div>

      <div class="idea-card-bottom">
        <div class="mini-bars" aria-label="Dimension breakdown">
          ${miniBarsHtml}
        </div>
        <div class="card-actions">
          <span class="edit-hint">${actionHint}</span>
          ${
            editable
              ? `<button type="button" class="btn-delete" aria-label="Delete ${escapeHtml(idea.name)}">Delete</button>`
              : ""
          }
        </div>
      </div>
    `;

    if (editable) {
      const deleteBtn = card.querySelector(".btn-delete");
      deleteBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteIdea(idea.id);
      });
    }

    card.addEventListener("click", () => loadIdeaIntoWorkspace(idea.id));
    card.addEventListener("keydown", (event) => {
      if (event.target !== card) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        loadIdeaIntoWorkspace(idea.id);
      }
    });

    scoreboardListEl.appendChild(card);
  }
}

function exportCsv() {
  if (ideas.length === 0) return;
  const activePage = getActivePage();
  const slug = (activePage?.title || "startup-scoreboard")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const headers = [
    "Page",
    "Idea Name",
    "Note",
    "Total Score",
    "Tier",
    ...DIMENSIONS.map((d) => d.title),
    "Pain Points",
    "Stakeholders",
    "Problem Statement/ Idea",
    "Validation from mentor",
    "Survey",
    "Primary Data",
    "Secondary Data",
    "Prototype URL",
    "Testing Data",
    "Created At",
    "Updated At",
  ];

  const rows = getSortedIdeas().map((idea) => {
    const total = calculateTotal(idea.scores);
    const tier = getTier(total).shortLabel;
    const sections = normalizeIdeaSections(idea);
    return [
      activePage?.title || "Local Board",
      idea.name,
      idea.note || "",
      `${total}/30`,
      tier,
      ...DIMENSIONS.map((d) => idea.scores?.[d.key] ?? DEFAULT_SCORE),
      sections.ideation.painPoints,
      sections.ideation.stakeholders,
      sections.ideation.problemStatement,
      sections.validation.mentor,
      sections.validation.survey,
      sections.validation.primaryData,
      sections.validation.secondaryData,
      sections.prototype.url,
      sections.prototype.testingData,
      idea.createdAt ? new Date(idea.createdAt).toISOString() : "",
      idea.updatedAt ? new Date(idea.updatedAt).toISOString() : "",
    ];
  });

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(","));
  const blob = new Blob([csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "startup-scoreboard"}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------- Page Switcher Bar & Multi-Page Controls ----------

function renderPageBar() {
  const activePage = getActivePage();
  const role = getActivePageRole();
  const isSignedIn = Boolean(currentUser);
  const viewingPublicLink = Boolean(publicViewedPage && activePageId === publicViewedPage.id);

  ownedPagesTabsEl.innerHTML = "";
  hideInlinePageForms();

  if (!isSignedIn) {
    const localTab = document.createElement("button");
    localTab.type = "button";
    localTab.className = `page-tab${activePageId === "local" ? " is-active" : ""}`;
    localTab.innerHTML = `<span class="page-tab-label">Local Board</span><span class="page-tab-badge">Guest</span>`;
    localTab.addEventListener("click", () => selectLocalBoard());
    ownedPagesTabsEl.appendChild(localTab);

    if (publicViewedPage) {
      const sharedTab = document.createElement("button");
      sharedTab.type = "button";
      sharedTab.className = `page-tab${viewingPublicLink ? " is-active" : ""}`;
      sharedTab.innerHTML = `<span class="page-tab-label">${escapeHtml(publicViewedPage.title)}</span><span class="page-tab-badge">Shared</span>`;
      sharedTab.addEventListener("click", () => selectFirestorePage(publicViewedPage.id));
      ownedPagesTabsEl.appendChild(sharedTab);
    }

    newPageBtn.hidden = true;
    sharedDividerEl.hidden = true;
    sharedDropdownWrap.hidden = true;
    ownerPageActionsEl.hidden = true;

    if (viewingPublicLink) {
      sharedPageMetaEl.hidden = false;
      sharedOwnerTextEl.textContent = publicViewedPage.ownerEmail ? `Shared by ${publicViewedPage.ownerEmail}` : "Public link";
      sharedRoleBadgeEl.textContent = "View only";
      backToMineBtn.textContent = "Back to local board";
      backToMineBtn.hidden = false;
    } else {
      sharedPageMetaEl.hidden = true;
      backToMineBtn.hidden = true;
    }
    return;
  }

  for (const page of ownedPages) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.role = "tab";
    const isActive = page.id === activePageId;
    tab.className = `page-tab${isActive ? " is-active" : ""}`;
    tab.setAttribute("aria-selected", String(isActive));
    tab.innerHTML = `<span class="page-tab-label">${escapeHtml(page.title)}</span>`;
    tab.addEventListener("click", () => selectFirestorePage(page.id));
    ownedPagesTabsEl.appendChild(tab);
  }

  newPageBtn.hidden = false;
  sharedDividerEl.hidden = false;
  sharedDropdownWrap.hidden = false;

  const isViewingShared = Boolean(activePage && !activePage.isLocal && activePage.ownerUid !== currentUser.uid);
  sharedMenuLabel.textContent = `Shared with me (${sharedPages.length})`;
  sharedMenuBtn.classList.toggle("is-viewing-shared", isViewingShared);

  sharedMenuList.innerHTML = "";
  if (sharedPages.length === 0) {
    sharedMenuList.innerHTML = `<div class="shared-menu-empty">No pages shared with your email yet.</div>`;
  } else {
    for (const sp of sharedPages) {
      const spRole = sp.collaborators?.[(currentUser.email || "").toLowerCase()] === "editor" ? "Editor" : "Viewer";
      const itemBtn = document.createElement("button");
      itemBtn.type = "button";
      itemBtn.role = "menuitem";
      itemBtn.className = `shared-menu-item${sp.id === activePageId ? " is-selected" : ""}`;
      itemBtn.innerHTML = `
        <div class="shared-menu-item-info">
          <span class="shared-menu-item-title">${escapeHtml(sp.title)}</span>
          <span class="shared-menu-item-owner">${escapeHtml(sp.ownerEmail || "Shared page")}</span>
        </div>
        <span class="role-badge">${spRole}</span>
      `;
      itemBtn.addEventListener("click", () => {
        closeSharedMenu();
        selectFirestorePage(sp.id);
      });
      sharedMenuList.appendChild(itemBtn);
    }
  }

  if (activePage && role === "owner" && !activePage.isLocal) {
    ownerPageActionsEl.hidden = false;
    deletePageBtn.disabled = ownedPages.length <= 1;
    deletePageBtn.title = ownedPages.length <= 1 ? "Keep at least one page" : "Delete this page";
    sharedPageMetaEl.hidden = true;
  } else if (activePage && !activePage.isLocal) {
    ownerPageActionsEl.hidden = true;
    sharedPageMetaEl.hidden = false;
    sharedOwnerTextEl.textContent = activePage.ownerEmail ? `Shared by ${activePage.ownerEmail}` : "Shared page";
    sharedRoleBadgeEl.textContent = role === "editor" ? "Editor" : "View only";
    backToMineBtn.textContent = "Back to my pages";
    backToMineBtn.hidden = ownedPages.length === 0;
  } else {
    ownerPageActionsEl.hidden = true;
    sharedPageMetaEl.hidden = true;
  }
}

function hideInlinePageForms() {
  newPageForm.hidden = true;
  renamePageForm.hidden = true;
  deletePageConfirmEl.hidden = true;
}

function closeSharedMenu() {
  sharedMenuList.hidden = true;
  sharedMenuBtn.setAttribute("aria-expanded", "false");
}

function selectLocalBoard() {
  if (activeIdeasUnsub) {
    activeIdeasUnsub();
    activeIdeasUnsub = null;
  }
  activePageId = "local";
  ideas = loadGuestIdeas();
  resetEvaluationForm();
  applyRolePermissionsUI();
  renderPageBar();
  renderScoreboard();
}

function selectFirestorePage(pageId) {
  if (!fb || !pageId) return;
  if (activePageId === pageId && activeIdeasUnsub) return;

  if (activeIdeasUnsub) {
    activeIdeasUnsub();
    activeIdeasUnsub = null;
  }

  activePageId = pageId;
  ideas = [];
  resetEvaluationForm();
  applyRolePermissionsUI();
  renderPageBar();
  renderScoreboard();

  const ideasQuery = fb.collection(fb.db, "pages", pageId, "ideas");
  activeIdeasUnsub = fb.onSnapshot(
    ideasQuery,
    (snapshot) => {
      ideas = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      renderScoreboard();
    },
    (err) => {
      showAuthNotice(`Unable to read ideas on this page: ${err.message}`, true);
    }
  );
}

async function createNewPage(title) {
  if (!fb || !currentUser) return;
  const trimmed = title.trim() || `Startup Page ${ownedPages.length + 1}`;
  try {
    const docRef = await fb.addDoc(fb.collection(fb.db, "pages"), {
      title: trimmed,
      ownerUid: currentUser.uid,
      ownerEmail: (currentUser.email || "").toLowerCase(),
      isPublicRead: false,
      collaborators: {},
      createdAt: Date.now(),
    });
    hideInlinePageForms();
    selectFirestorePage(docRef.id);
  } catch (err) {
    showAuthNotice(`Could not create page: ${err.message}`, true);
  }
}

async function renameActivePage(nextTitle) {
  if (!fb || !currentUser) return;
  const page = getActivePage();
  const trimmed = nextTitle.trim();
  if (!page || page.isLocal || page.ownerUid !== currentUser.uid || !trimmed) return;

  try {
    await fb.updateDoc(fb.doc(fb.db, "pages", page.id), { title: trimmed });
    hideInlinePageForms();
  } catch (err) {
    showAuthNotice(`Could not rename page: ${err.message}`, true);
  }
}

async function deleteActivePage() {
  if (!fb || !currentUser || ownedPages.length <= 1) return;
  const page = getActivePage();
  if (!page || page.isLocal || page.ownerUid !== currentUser.uid) return;

  try {
    const ideasSnap = await fb.getDocs(fb.collection(fb.db, "pages", page.id, "ideas"));
    const batch = fb.writeBatch(fb.db);
    ideasSnap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
    batch.delete(fb.doc(fb.db, "pages", page.id));
    await batch.commit();

    const fallback = ownedPages.find((p) => p.id !== page.id);
    hideInlinePageForms();
    if (fallback) {
      selectFirestorePage(fallback.id);
    }
  } catch (err) {
    showAuthNotice(`Could not delete page: ${err.message}`, true);
  }
}

// ---------- Per-Page Share Modal & Mandatory Consent ----------

function resetShareConsentPrompt() {
  pendingShareAction = null;
  shareConsentCheckbox.checked = false;
  shareConsentErrorEl.hidden = true;
  shareConsentBoxEl.hidden = true;
}

function openShareConsentPrompt(action) {
  pendingShareAction = action;
  shareConsentCheckbox.checked = false;
  shareConsentErrorEl.hidden = true;

  if (action.type === "invite") {
    const roleLabel = action.role === "editor" ? "Editor" : "Viewer";
    shareConsentTargetEl.textContent = `Recipient: ${action.email} (${roleLabel})`;
  } else {
    shareConsentTargetEl.textContent = "Target: Anyone with the read-only link (Viewer)";
  }

  shareConsentBoxEl.hidden = false;
  shareConsentCheckbox.focus();
}

function openShareModal() {
  const page = getActivePage();
  if (!page || page.isLocal || getActivePageRole() !== "owner") return;

  inviteErrorEl.hidden = true;
  inviteEmailInput.value = "";
  inviteRoleSelect.value = "viewer";
  resetShareConsentPrompt();
  renderShareModalContent(page);
  shareModalEl.hidden = false;
  inviteEmailInput.focus();
}

function closeShareModal() {
  resetShareConsentPrompt();
  shareModalEl.hidden = true;
}

function renderShareModalContent(page) {
  if (!page) return;
  shareModalTitleEl.textContent = `Share "${page.title}"`;

  const entries = Object.entries(page.collaborators || {}).sort((a, b) => a[0].localeCompare(b[0]));
  collaboratorsListEl.innerHTML = "";

  if (entries.length === 0) {
    collaboratorsListEl.innerHTML = `<p class="collaborators-empty">No collaborators invited yet.</p>`;
  } else {
    for (const [email, role] of entries) {
      const row = document.createElement("div");
      row.className = "collaborator-row";
      row.innerHTML = `
        <span class="collaborator-email" title="${escapeHtml(email)}">${escapeHtml(email)}</span>
        <div class="collaborator-actions">
          <span class="collaborator-role-pill">${escapeHtml(role)}</span>
          <button type="button" class="btn-remove-collab" data-email="${escapeHtml(email)}">Remove</button>
        </div>
      `;
      row.querySelector(".btn-remove-collab").addEventListener("click", () => removeCollaborator(email));
      collaboratorsListEl.appendChild(row);
    }
  }

  const isPublic = Boolean(page.isPublicRead);
  publicLinkToggle.checked = isPublic;
  publicLinkBoxEl.hidden = !isPublic;
  const shareUrl = `${window.location.origin}${window.location.pathname}?page=${encodeURIComponent(page.id)}`;
  publicLinkInput.value = shareUrl;
}

function handleInviteCollaborator(event) {
  event.preventDefault();
  const page = getActivePage();
  if (!fb || !page || page.isLocal || getActivePageRole() !== "owner") return;

  const email = inviteEmailInput.value.trim().toLowerCase();
  const role = inviteRoleSelect.value === "editor" ? "editor" : "viewer";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    inviteErrorEl.textContent = "Please enter a valid email address.";
    inviteErrorEl.hidden = false;
    inviteEmailInput.focus();
    return;
  }

  if (email === (currentUser?.email || "").toLowerCase()) {
    inviteErrorEl.textContent = "You already own this page.";
    inviteErrorEl.hidden = false;
    return;
  }

  inviteErrorEl.hidden = true;
  openShareConsentPrompt({ type: "invite", email, role });
}

async function handlePublicToggleChange() {
  const page = getActivePage();
  if (!fb || !page || page.isLocal || getActivePageRole() !== "owner") return;

  if (publicLinkToggle.checked) {
    // Hold toggle off until user explicitly confirms sharing consent
    publicLinkToggle.checked = false;
    openShareConsentPrompt({ type: "public_link" });
    return;
  }

  resetShareConsentPrompt();
  try {
    await fb.updateDoc(fb.doc(fb.db, "pages", page.id), { isPublicRead: false });
  } catch (err) {
    publicLinkToggle.checked = Boolean(page.isPublicRead);
    showAuthNotice(`Could not disable public link: ${err.message}`, true);
  }
}

async function confirmShareWithConsent() {
  const page = getActivePage();
  if (!fb || !page || page.isLocal || getActivePageRole() !== "owner" || !pendingShareAction) return;

  if (!shareConsentCheckbox.checked) {
    shareConsentErrorEl.hidden = false;
    shareConsentCheckbox.focus();
    return;
  }

  shareConsentErrorEl.hidden = true;
  const consentEntry = {
    target: pendingShareAction.type === "invite" ? pendingShareAction.email : "Anyone with the read-only link",
    role: pendingShareAction.type === "invite" ? pendingShareAction.role : "viewer",
    action: pendingShareAction.type === "invite" ? "collaborator_invite" : "public_read_link",
    consentText: "I Consent the given user to view/edit my Problem Statement/Idea",
    consentedBy: (currentUser?.email || "").toLowerCase(),
    consentedAt: Date.now(),
  };

  const nextLog = [...(Array.isArray(page.shareConsentLog) ? page.shareConsentLog : []), consentEntry];
  const updatePayload = { shareConsentLog: nextLog };

  if (pendingShareAction.type === "invite") {
    updatePayload.collaborators = {
      ...(page.collaborators || {}),
      [pendingShareAction.email]: pendingShareAction.role,
    };
  } else {
    updatePayload.isPublicRead = true;
  }

  confirmShareConsentBtn.disabled = true;
  try {
    await fb.updateDoc(fb.doc(fb.db, "pages", page.id), updatePayload);
    if (pendingShareAction.type === "invite") {
      inviteEmailInput.value = "";
    }
    resetShareConsentPrompt();
  } catch (err) {
    shareConsentErrorEl.textContent = `Could not complete share action: ${err.message}`;
    shareConsentErrorEl.hidden = false;
  } finally {
    confirmShareConsentBtn.disabled = false;
  }
}

async function removeCollaborator(email) {
  const page = getActivePage();
  if (!fb || !page || page.isLocal || getActivePageRole() !== "owner") return;

  const nextCollaborators = { ...(page.collaborators || {}) };
  delete nextCollaborators[email];

  try {
    await fb.updateDoc(fb.doc(fb.db, "pages", page.id), { collaborators: nextCollaborators });
  } catch (err) {
    inviteErrorEl.textContent = `Could not remove collaborator: ${err.message}`;
    inviteErrorEl.hidden = false;
  }
}

// ---------- Firebase Auth, Profile & Firestore Subscriptions ----------

function renderAuthUI() {
  if (!currentUser) {
    authPortalLink.hidden = false;
    googleSignInBtn.hidden = false;
    userProfileEl.hidden = true;
    guestBannerEl.hidden = false;
    return;
  }

  authPortalLink.hidden = true;
  googleSignInBtn.hidden = true;
  userProfileEl.hidden = false;
  guestBannerEl.hidden = true;

  const firstName =
    currentUserProfile?.firstName ||
    (currentUser.displayName ? currentUser.displayName.split(" ")[0] : null) ||
    currentUser.email ||
    "Founder";
  userNameEl.textContent = firstName;

  if (currentUserProfile?.college) {
    userCollegeBadgeEl.textContent = currentUserProfile.college;
    userCollegeBadgeEl.hidden = false;
  } else {
    userCollegeBadgeEl.hidden = true;
  }

  if (currentUser.photoURL) {
    userAvatarEl.src = currentUser.photoURL;
    userAvatarEl.alt = firstName;
    userAvatarEl.hidden = false;
    userInitialsEl.hidden = true;
  } else {
    userAvatarEl.hidden = true;
    userInitialsEl.textContent = String(firstName).slice(0, 2).toUpperCase();
    userInitialsEl.hidden = false;
  }
}

function clearFirestoreListeners() {
  if (ownedPagesUnsub) {
    ownedPagesUnsub();
    ownedPagesUnsub = null;
  }
  if (sharedPagesUnsub) {
    sharedPagesUnsub();
    sharedPagesUnsub = null;
  }
  if (activeIdeasUnsub) {
    activeIdeasUnsub();
    activeIdeasUnsub = null;
  }
}

async function loadPublicUrlPageIfRequested(requestedPageId) {
  if (!fb || !requestedPageId) return false;
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, "pages", requestedPageId));
    if (!snap.exists()) {
      showAuthNotice("The requested shared page was not found.", true);
      return false;
    }
    publicViewedPage = { id: snap.id, ...snap.data() };
    selectFirestorePage(publicViewedPage.id);
    return true;
  } catch {
    showAuthNotice("This page is private or you do not have access to view it.", true);
    return false;
  }
}

function subscribeUserPages(user, requestedPageId) {
  clearFirestoreListeners();
  const emailLower = (user.email || "").toLowerCase();

  const ownedQuery = fb.query(fb.collection(fb.db, "pages"), fb.where("ownerUid", "==", user.uid));
  ownedPagesUnsub = fb.onSnapshot(
    ownedQuery,
    async (snapshot) => {
      ownedPages = snapshot.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

      if (ownedPages.length === 0 && !creatingDefaultPage) {
        creatingDefaultPage = true;
        try {
          await fb.addDoc(fb.collection(fb.db, "pages"), {
            title: "Startup Page 1",
            ownerUid: user.uid,
            ownerEmail: emailLower,
            isPublicRead: false,
            collaborators: {},
            createdAt: Date.now(),
          });
        } finally {
          creatingDefaultPage = false;
        }
        return;
      }

      const activeStillExists = getActivePage() && activePageId !== "local";
      if (!activeStillExists) {
        if (requestedPageId) {
          const matchedOwned = ownedPages.find((p) => p.id === requestedPageId);
          if (matchedOwned) {
            selectFirestorePage(matchedOwned.id);
          } else {
            const loaded = await loadPublicUrlPageIfRequested(requestedPageId);
            if (!loaded && ownedPages[0]) selectFirestorePage(ownedPages[0].id);
          }
        } else if (ownedPages[0]) {
          selectFirestorePage(ownedPages[0].id);
        }
      } else {
        applyRolePermissionsUI();
        renderPageBar();
        renderScoreboard();
        if (!shareModalEl.hidden && getActivePageRole() === "owner") {
          renderShareModalContent(getActivePage());
        }
      }
    },
    (err) => {
      showAuthNotice(`Could not load your pages: ${err.message}`, true);
    }
  );

  if (emailLower) {
    const sharedQuery = fb.query(
      fb.collection(fb.db, "pages"),
      fb.where(new fb.FieldPath("collaborators", emailLower), "in", ["viewer", "editor"])
    );
    sharedPagesUnsub = fb.onSnapshot(
      sharedQuery,
      (snapshot) => {
        sharedPages = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        renderPageBar();
        applyRolePermissionsUI();
      },
      () => {
        // Ignore shared query errors gracefully
      }
    );
  }
}

async function loadUserProfileOrRedirect(user) {
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, "users", user.uid));
    if (snap.exists()) {
      const data = snap.data();
      if (data.firstName && data.college && data.acceptedTerms && data.acceptedConsent) {
        currentUserProfile = data;
        return true;
      }
    }
    // First-time Google user without MIT ADT profile -> complete profile on auth.html
    const nextTarget = encodeURIComponent(`scoreboard.html${window.location.search}`);
    window.location.href = `auth.html?complete=1&next=${nextTarget}`;
    return false;
  } catch {
    currentUserProfile = null;
    return true;
  }
}

async function initFirebase() {
  const requestedPageId = new URLSearchParams(window.location.search).get("page");

  if (!isFirebaseConfigured()) {
    if (requestedPageId) {
      showAuthNotice("Add your Firebase credentials in firebase-config.js to open shared cloud pages.", true);
    }
    return;
  }

  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
    ]);

    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    fb = {
      auth,
      db,
      provider,
      signInWithPopup: authMod.signInWithPopup,
      signOut: authMod.signOut,
      onAuthStateChanged: authMod.onAuthStateChanged,
      collection: fsMod.collection,
      doc: fsMod.doc,
      getDoc: fsMod.getDoc,
      getDocs: fsMod.getDocs,
      addDoc: fsMod.addDoc,
      updateDoc: fsMod.updateDoc,
      deleteDoc: fsMod.deleteDoc,
      onSnapshot: fsMod.onSnapshot,
      query: fsMod.query,
      where: fsMod.where,
      writeBatch: fsMod.writeBatch,
      FieldPath: fsMod.FieldPath,
    };

    fb.onAuthStateChanged(fb.auth, async (user) => {
      currentUser = user;
      currentUserProfile = null;
      showAuthNotice("");

      if (user) {
        const ok = await loadUserProfileOrRedirect(user);
        if (!ok) return;
        renderAuthUI();
        subscribeUserPages(user, requestedPageId);
      } else {
        renderAuthUI();
        clearFirestoreListeners();
        ownedPages = [];
        sharedPages = [];
        if (requestedPageId) {
          const loaded = await loadPublicUrlPageIfRequested(requestedPageId);
          if (!loaded) selectLocalBoard();
        } else {
          publicViewedPage = null;
          selectLocalBoard();
        }
      }
    });
  } catch (err) {
    showAuthNotice(`Firebase initialization failed: ${err.message}`, true);
  }
}

// ---------- Event Listeners ----------

themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark", true);
});

googleSignInBtn.addEventListener("click", async () => {
  if (!isFirebaseConfigured() || !fb) {
    window.location.href = "auth.html?next=scoreboard.html";
    return;
  }
  try {
    showAuthNotice("");
    await fb.signInWithPopup(fb.auth, fb.provider);
  } catch (err) {
    if (err.code !== "auth/popup-closed-by-user") {
      showAuthNotice(`Google sign-in failed: ${err.message}`, true);
    }
  }
});

googleSignOutBtn.addEventListener("click", async () => {
  if (!fb) return;
  try {
    await fb.signOut(fb.auth);
  } catch (err) {
    showAuthNotice(`Sign-out failed: ${err.message}`, true);
  }
});

[tabBtnIdeation, tabBtnValidation, tabBtnPrototype].forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveSection(btn.dataset.section);
  });
});

[
  nameInput,
  painPointsInput,
  stakeholdersInput,
  problemStatementInput,
  valMentorInput,
  valSurveyInput,
  valPrimaryInput,
  valSecondaryInput,
  testingDataInput,
].forEach((el) => {
  el.addEventListener("input", updateTabCompletionIndicators);
});

prototypeUrlInput.addEventListener("input", () => {
  updateTabCompletionIndicators();
  updatePrototypeOpenButton();
});

openPrototypeBtn.addEventListener("click", () => {
  const url = prototypeUrlInput.value.trim();
  if (!isValidHttpUrl(url)) {
    prototypeUrlErrorEl.hidden = false;
    return;
  }
  prototypeUrlErrorEl.hidden = true;
  window.open(url, "_blank", "noopener,noreferrer");
});

newPageBtn.addEventListener("click", () => {
  hideInlinePageForms();
  newPageInput.value = `Startup Page ${ownedPages.length + 1}`;
  newPageForm.hidden = false;
  newPageInput.focus();
  newPageInput.select();
});

cancelNewPageBtn.addEventListener("click", () => {
  newPageForm.hidden = true;
});

newPageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  createNewPage(newPageInput.value);
});

renamePageBtn.addEventListener("click", () => {
  const page = getActivePage();
  if (!page) return;
  hideInlinePageForms();
  renamePageInput.value = page.title;
  renamePageForm.hidden = false;
  renamePageInput.focus();
  renamePageInput.select();
});

cancelRenameBtn.addEventListener("click", () => {
  renamePageForm.hidden = true;
});

renamePageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renameActivePage(renamePageInput.value);
});

deletePageBtn.addEventListener("click", () => {
  hideInlinePageForms();
  deletePageConfirmEl.hidden = false;
});

cancelDeletePageBtn.addEventListener("click", () => {
  deletePageConfirmEl.hidden = true;
});

confirmDeletePageBtn.addEventListener("click", () => {
  deleteActivePage();
});

sharedMenuBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  const nextOpen = sharedMenuList.hidden;
  sharedMenuList.hidden = !nextOpen;
  sharedMenuBtn.setAttribute("aria-expanded", String(nextOpen));
});

document.addEventListener("click", (event) => {
  if (!sharedDropdownWrap.contains(event.target)) {
    closeSharedMenu();
  }
});

backToMineBtn.addEventListener("click", () => {
  if (window.location.search) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  publicViewedPage = null;
  if (currentUser && ownedPages[0]) {
    selectFirestorePage(ownedPages[0].id);
  } else {
    selectLocalBoard();
  }
});

sharePageBtn.addEventListener("click", openShareModal);
closeShareModalBtn.addEventListener("click", closeShareModal);
shareModalEl.addEventListener("click", (event) => {
  if (event.target === shareModalEl) closeShareModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSharedMenu();
    if (!shareModalEl.hidden) closeShareModal();
  }
});

inviteForm.addEventListener("submit", handleInviteCollaborator);
publicLinkToggle.addEventListener("change", handlePublicToggleChange);
confirmShareConsentBtn.addEventListener("click", confirmShareWithConsent);
cancelShareConsentBtn.addEventListener("click", resetShareConsentPrompt);
shareConsentCheckbox.addEventListener("change", () => {
  if (shareConsentCheckbox.checked) shareConsentErrorEl.hidden = true;
});

copyLinkBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(publicLinkInput.value);
    copyLinkBtn.textContent = "Copied";
    if (copyTimeout) clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => {
      copyLinkBtn.textContent = "Copy link";
    }, 1800);
  } catch {
    publicLinkInput.select();
  }
});

nameInput.addEventListener("input", () => {
  if (nameInput.value.trim()) clearValidationError();
});

formEl.addEventListener("submit", handleSaveIdea);
resetBtn.addEventListener("click", () => {
  resetEvaluationForm();
  renderScoreboard();
});
exportCsvBtn.addEventListener("click", exportCsv);

sortButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextSort = btn.dataset.sort;
    if (!nextSort || nextSort === sortMode) return;
    sortMode = nextSort;
    sortButtons.forEach((other) => {
      const active = other.dataset.sort === sortMode;
      other.classList.toggle("is-active", active);
      other.setAttribute("aria-pressed", String(active));
    });
    renderScoreboard();
  });
});

// ---------- Initialize ----------

applyTheme(getInitialTheme(), false);
renderAuthUI();
setActiveSection("ideation");
renderSliders();
updateTotalScoreDisplay();
updateTabCompletionIndicators();
updatePrototypeOpenButton();
applyRolePermissionsUI();
renderPageBar();
renderScoreboard();
initFirebase();

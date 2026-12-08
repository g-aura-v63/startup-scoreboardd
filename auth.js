import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const THEME_KEY = "startup_scoreboard_theme_v1";
const ALLOWED_UNIVERSITY = "MIT ADT UNIVERSITY";
const ALLOWED_COLLEGES = new Set([
  "School of Computing",
  "School of AI",
  "School of Engineering & Sciences",
  "School of Design",
  "School of Fine Arts",
]);

const root = document.documentElement;
const themeBtn = document.getElementById("themeBtn");

const alreadySignedInEl = document.getElementById("already-signed-in");
const signedInTitleEl = document.getElementById("signed-in-title");
const signedInMetaEl = document.getElementById("signed-in-meta");
const goScoreboardLink = document.getElementById("go-scoreboard-link");
const authSignOutBtn = document.getElementById("auth-signout-btn");

const authEntryView = document.getElementById("auth-entry-view");
const tabSignIn = document.getElementById("tab-signin");
const tabSignUp = document.getElementById("tab-signup");
const signInForm = document.getElementById("signin-form");
const signUpForm = document.getElementById("signup-form");
const googleContinueBtn = document.getElementById("google-continue-btn");

const signInEmailInput = document.getElementById("signin-email");
const signInPasswordInput = document.getElementById("signin-password");
const signInSubmitBtn = document.getElementById("signin-submit-btn");

const signUpFirstInput = document.getElementById("signup-first");
const signUpLastInput = document.getElementById("signup-last");
const signUpEmailInput = document.getElementById("signup-email");
const signUpPasswordInput = document.getElementById("signup-password");
const signUpUniversitySelect = document.getElementById("signup-university");
const signUpCollegeSelect = document.getElementById("signup-college");
const signUpTermsCheckbox = document.getElementById("signup-terms");
const signUpConsentCheckbox = document.getElementById("signup-consent");
const signUpSubmitBtn = document.getElementById("signup-submit-btn");

const profileCompleteView = document.getElementById("profile-complete-view");
const completeEmailNote = document.getElementById("complete-email-note");
const completeForm = document.getElementById("complete-form");
const completeFirstInput = document.getElementById("complete-first");
const completeLastInput = document.getElementById("complete-last");
const completeUniversitySelect = document.getElementById("complete-university");
const completeCollegeSelect = document.getElementById("complete-college");
const completeTermsCheckbox = document.getElementById("complete-terms");
const completeConsentCheckbox = document.getElementById("complete-consent");
const completeSubmitBtn = document.getElementById("complete-submit-btn");
const completeCancelBtn = document.getElementById("complete-cancel-btn");

const authFeedbackEl = document.getElementById("auth-feedback");

const termsModalEl = document.getElementById("terms-modal");
const openTermsSignUpBtn = document.getElementById("open-terms-signup");
const openTermsCompleteBtn = document.getElementById("open-terms-complete");
const closeTermsModalBtn = document.getElementById("close-terms-modal");
const acceptTermsModalBtn = document.getElementById("accept-terms-modal-btn");

let fb = null;
let pendingUser = null;
let redirecting = false;

const params = new URLSearchParams(window.location.search);
const rawNext = params.get("next") || "scoreboard.html";
// Prevent open redirect: allow only relative same-folder HTML targets
const nextDestination = /^[a-zA-Z0-9_-]+\.html(\?.*)?$/.test(rawNext) ? rawNext : "scoreboard.html";
goScoreboardLink.href = nextDestination;

// ---------- Theme Sync ----------
function syncThemeLabel() {
  const dark = root.dataset.theme === "dark";
  themeBtn.textContent = dark ? "Light theme" : "Dark theme";
}

syncThemeLabel();

themeBtn.addEventListener("click", () => {
  const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = nextTheme;
  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch {}
  syncThemeLabel();
});

// ---------- Tabs & Modals ----------
function setAuthMode(mode) {
  const isSignUp = mode === "signup";
  tabSignIn.classList.toggle("is-active", !isSignUp);
  tabSignIn.setAttribute("aria-selected", String(!isSignUp));
  tabSignUp.classList.toggle("is-active", isSignUp);
  tabSignUp.setAttribute("aria-selected", String(isSignUp));
  signInForm.hidden = isSignUp;
  signUpForm.hidden = !isSignUp;
  showFeedback("");
}

tabSignIn.addEventListener("click", () => setAuthMode("signin"));
tabSignUp.addEventListener("click", () => setAuthMode("signup"));

if (params.get("mode") === "signup") {
  setAuthMode("signup");
}

function openTermsModal() {
  termsModalEl.hidden = false;
  closeTermsModalBtn.focus();
}

function closeTermsModal() {
  termsModalEl.hidden = true;
}

openTermsSignUpBtn.addEventListener("click", openTermsModal);
openTermsCompleteBtn.addEventListener("click", openTermsModal);
closeTermsModalBtn.addEventListener("click", closeTermsModal);
acceptTermsModalBtn.addEventListener("click", closeTermsModal);
termsModalEl.addEventListener("click", (e) => {
  if (e.target === termsModalEl) closeTermsModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !termsModalEl.hidden) closeTermsModal();
});

function showFeedback(message, isError = false) {
  if (!message) {
    authFeedbackEl.hidden = true;
    authFeedbackEl.textContent = "";
    authFeedbackEl.classList.remove("is-error");
    return;
  }
  authFeedbackEl.textContent = message;
  authFeedbackEl.classList.toggle("is-error", isError);
  authFeedbackEl.hidden = false;
}

function isProfileComplete(data) {
  return Boolean(
    data &&
    typeof data.firstName === "string" &&
    data.firstName.trim() &&
    typeof data.lastName === "string" &&
    data.lastName.trim() &&
    data.university === ALLOWED_UNIVERSITY &&
    ALLOWED_COLLEGES.has(data.college) &&
    data.acceptedTerms === true &&
    data.acceptedConsent === true
  );
}

function showProfileCompletion(user, existingData = null) {
  pendingUser = user;
  authEntryView.hidden = true;
  alreadySignedInEl.hidden = true;
  profileCompleteView.hidden = false;

  completeEmailNote.textContent = `Signed in as ${user.email || "Google user"}. Please complete your MIT ADT University profile to continue.`;

  const nameParts = (user.displayName || "").trim().split(/\s+/);
  completeFirstInput.value = existingData?.firstName || nameParts[0] || "";
  completeLastInput.value = existingData?.lastName || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "");
  completeUniversitySelect.value = ALLOWED_UNIVERSITY;
  completeCollegeSelect.value = ALLOWED_COLLEGES.has(existingData?.college) ? existingData.college : "";
  completeTermsCheckbox.checked = Boolean(existingData?.acceptedTerms);
  completeConsentCheckbox.checked = Boolean(existingData?.acceptedConsent);
}

function showAlreadySignedIn(user, profile) {
  authEntryView.hidden = true;
  profileCompleteView.hidden = true;
  alreadySignedInEl.hidden = false;
  signedInTitleEl.textContent = `Welcome, ${profile.firstName}`;
  signedInMetaEl.textContent = `${profile.college} · ${profile.university} (${user.email})`;
}

function showEntryView() {
  pendingUser = null;
  alreadySignedInEl.hidden = true;
  profileCompleteView.hidden = true;
  authEntryView.hidden = false;
}

function formatFirebaseAuthError(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") return "An account with this email already exists. Try signing in instead.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email or password.";
  }
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/invalid-email") return "Please enter a valid email address.";
  if (code === "auth/popup-closed-by-user") return "";
  return err?.message || "Authentication failed.";
}

// ---------- Firebase Init ----------
async function initAuth() {
  if (!isFirebaseConfigured()) {
    showFeedback("Firebase is not configured in firebase-config.js.", true);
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

    fb = { auth, db, provider, ...authMod, ...fsMod };

    fb.onAuthStateChanged(fb.auth, async (user) => {
      if (redirecting) return;
      if (!user) {
        showEntryView();
        return;
      }

      try {
        const snap = await fb.getDoc(fb.doc(fb.db, "users", user.uid));
        const profile = snap.exists() ? snap.data() : null;
        if (isProfileComplete(profile)) {
          showAlreadySignedIn(user, profile);
        } else {
          showProfileCompletion(user, profile);
        }
      } catch (err) {
        showFeedback(`Could not load user profile: ${err.message}`, true);
      }
    });
  } catch (err) {
    showFeedback(`Firebase initialization failed: ${err.message}`, true);
  }
}

// ---------- Form Handlers ----------
signInForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!fb) return;

  const email = signInEmailInput.value.trim();
  const password = signInPasswordInput.value;

  if (!email || !password) {
    showFeedback("Please enter both email and password.", true);
    return;
  }

  showFeedback("");
  signInSubmitBtn.disabled = true;
  try {
    const cred = await fb.signInWithEmailAndPassword(fb.auth, email, password);
    const snap = await fb.getDoc(fb.doc(fb.db, "users", cred.user.uid));
    if (snap.exists() && isProfileComplete(snap.data())) {
      redirecting = true;
      window.location.href = nextDestination;
    } else {
      showProfileCompletion(cred.user, snap.exists() ? snap.data() : null);
    }
  } catch (err) {
    const msg = formatFirebaseAuthError(err);
    if (msg) showFeedback(msg, true);
  } finally {
    signInSubmitBtn.disabled = false;
  }
});

signUpForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!fb) return;

  const firstName = signUpFirstInput.value.trim();
  const lastName = signUpLastInput.value.trim();
  const email = signUpEmailInput.value.trim();
  const password = signUpPasswordInput.value;
  const university = signUpUniversitySelect.value;
  const college = signUpCollegeSelect.value;

  if (!firstName || !lastName) {
    showFeedback("First Name and Last Name are required.", true);
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showFeedback("Please enter a valid email address.", true);
    return;
  }
  if (!password || password.length < 6) {
    showFeedback("Password must be at least 6 characters.", true);
    return;
  }
  if (university !== ALLOWED_UNIVERSITY) {
    showFeedback("Please select MIT ADT UNIVERSITY.", true);
    return;
  }
  if (!ALLOWED_COLLEGES.has(college)) {
    showFeedback("Please select your College.", true);
    return;
  }
  if (!signUpTermsCheckbox.checked || !signUpConsentCheckbox.checked) {
    showFeedback("You must check both 'Terms and Conditions' and 'Consent' to sign up.", true);
    return;
  }

  showFeedback("");
  signUpSubmitBtn.disabled = true;
  redirecting = true;
  try {
    const cred = await fb.createUserWithEmailAndPassword(fb.auth, email, password);
    await fb.updateProfile(cred.user, { displayName: `${firstName} ${lastName}` });

    const now = Date.now();
    await fb.setDoc(fb.doc(fb.db, "users", cred.user.uid), {
      firstName,
      lastName,
      email: email.toLowerCase(),
      university,
      college,
      acceptedTerms: true,
      acceptedConsent: true,
      consentedAt: now,
      createdAt: now,
    });

    window.location.href = nextDestination;
  } catch (err) {
    redirecting = false;
    const msg = formatFirebaseAuthError(err);
    if (msg) showFeedback(msg, true);
  } finally {
    signUpSubmitBtn.disabled = false;
  }
});

googleContinueBtn.addEventListener("click", async () => {
  if (!fb) return;
  showFeedback("");
  googleContinueBtn.disabled = true;
  try {
    const cred = await fb.signInWithPopup(fb.auth, fb.provider);
    const snap = await fb.getDoc(fb.doc(fb.db, "users", cred.user.uid));
    if (snap.exists() && isProfileComplete(snap.data())) {
      redirecting = true;
      window.location.href = nextDestination;
    } else {
      showProfileCompletion(cred.user, snap.exists() ? snap.data() : null);
    }
  } catch (err) {
    const msg = formatFirebaseAuthError(err);
    if (msg) showFeedback(msg, true);
  } finally {
    googleContinueBtn.disabled = false;
  }
});

completeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!fb || !pendingUser) return;

  const firstName = completeFirstInput.value.trim();
  const lastName = completeLastInput.value.trim();
  const university = completeUniversitySelect.value;
  const college = completeCollegeSelect.value;

  if (!firstName || !lastName) {
    showFeedback("First Name and Last Name are required.", true);
    return;
  }
  if (university !== ALLOWED_UNIVERSITY || !ALLOWED_COLLEGES.has(college)) {
    showFeedback("Please select your University and College.", true);
    return;
  }
  if (!completeTermsCheckbox.checked || !completeConsentCheckbox.checked) {
    showFeedback("You must check both 'Terms and Conditions' and 'Consent' to continue.", true);
    return;
  }

  showFeedback("");
  completeSubmitBtn.disabled = true;
  redirecting = true;

  try {
    const now = Date.now();
    await fb.setDoc(
      fb.doc(fb.db, "users", pendingUser.uid),
      {
        firstName,
        lastName,
        email: (pendingUser.email || "").toLowerCase(),
        university,
        college,
        acceptedTerms: true,
        acceptedConsent: true,
        consentedAt: now,
        createdAt: now,
      },
      { merge: true }
    );
    window.location.href = nextDestination;
  } catch (err) {
    redirecting = false;
    showFeedback(`Could not save profile: ${err.message}`, true);
  } finally {
    completeSubmitBtn.disabled = false;
  }
});

async function handleSignOut() {
  if (!fb) return;
  try {
    await fb.signOut(fb.auth);
    showFeedback("");
  } catch (err) {
    showFeedback(`Sign out failed: ${err.message}`, true);
  }
}

authSignOutBtn.addEventListener("click", handleSignOut);
completeCancelBtn.addEventListener("click", handleSignOut);

initAuth();

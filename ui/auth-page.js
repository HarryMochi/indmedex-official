import { signIn, signUp } from "./auth-client.js";

const refs = {
  tabLogin: document.getElementById("tabLogin"),
  tabSignup: document.getElementById("tabSignup"),
  loginForm: document.getElementById("loginForm"),
  signupForm: document.getElementById("signupForm"),
  loginEmail: document.getElementById("loginEmail"),
  loginPassword: document.getElementById("loginPassword"),
  signupEmail: document.getElementById("signupEmail"),
  signupPassword: document.getElementById("signupPassword"),
  loginBtn: document.getElementById("loginBtn"),
  signupBtn: document.getElementById("signupBtn"),
  authStatus: document.getElementById("authStatus")
};

function setStatus(message, isError = false) {
  refs.authStatus.textContent = message;
  refs.authStatus.style.color = isError ? "#a33140" : "#5f6674";
}

function setMode(mode) {
  const isSignup = mode === "signup";
  refs.signupForm.hidden = !isSignup;
  refs.loginForm.hidden = isSignup;

  refs.tabSignup.classList.toggle("primary-btn", isSignup);
  refs.tabSignup.classList.toggle("secondary-btn", !isSignup);
  refs.tabLogin.classList.toggle("primary-btn", !isSignup);
  refs.tabLogin.classList.toggle("secondary-btn", isSignup);

  const url = new URL(window.location.href);
  url.searchParams.set("mode", isSignup ? "signup" : "login");
  history.replaceState(null, "", url.toString());
}

async function handleSignup() {
  const email = refs.signupEmail.value.trim();
  const password = refs.signupPassword.value.trim();

  if (!email || password.length < 6) {
    setStatus("Please enter a valid email and password (min 6 chars).", true);
    return;
  }

  refs.signupBtn.disabled = true;
  setStatus("Creating account...");

  try {
    const data = await signUp(email, password);
    if (data?.user) {
      setStatus("Account created. If email confirmation is enabled, check your inbox.");
    } else {
      setStatus("Signup request sent. Please check your email.");
    }
  } catch (error) {
    setStatus(String(error.message ?? error), true);
  } finally {
    refs.signupBtn.disabled = false;
  }
}

async function handleLogin() {
  const email = refs.loginEmail.value.trim();
  const password = refs.loginPassword.value.trim();

  if (!email || !password) {
    setStatus("Please enter your email and password.", true);
    return;
  }

  refs.loginBtn.disabled = true;
  setStatus("Signing in...");

  try {
    await signIn(email, password);
    setStatus("Login successful. Redirecting...");
    setTimeout(() => {
      window.location.href = "./account.html";
    }, 400);
  } catch (error) {
    setStatus(String(error.message ?? error), true);
  } finally {
    refs.loginBtn.disabled = false;
  }
}

function bindEvents() {
  refs.tabLogin.addEventListener("click", () => setMode("login"));
  refs.tabSignup.addEventListener("click", () => setMode("signup"));
  refs.loginBtn.addEventListener("click", handleLogin);
  refs.signupBtn.addEventListener("click", handleSignup);
}

const queryMode = new URL(window.location.href).searchParams.get("mode");
setMode(queryMode === "signup" ? "signup" : "login");
bindEvents();
setStatus("Use login or create account to continue.");

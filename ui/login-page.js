import { signIn } from "./auth-client.js";

const redirectParam = new URL(window.location.href).searchParams.get("redirect");

const refs = {
  loginEmail: document.getElementById("loginEmail"),
  loginPassword: document.getElementById("loginPassword"),
  loginBtn: document.getElementById("loginBtn"),
  loginStatus: document.getElementById("loginStatus"),
  createAccountLink: document.getElementById("loginCreateAccountLink")
};

function setStatus(message, isError = false) {
  refs.loginStatus.textContent = message;
  refs.loginStatus.style.color = isError ? "#a33140" : "#5f6674";
}

function resolvePostLoginPath() {
  if (redirectParam === "checkout") {
    return "./checkout.html";
  }

  return "./account.html";
}

function applyRedirectLinks() {
  if (!redirectParam || !refs.createAccountLink) {
    return;
  }

  refs.createAccountLink.href = `./signup.html?redirect=${encodeURIComponent(redirectParam)}`;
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
      window.location.href = resolvePostLoginPath();
    }, 400);
  } catch (error) {
    setStatus(String(error.message ?? error), true);
  } finally {
    refs.loginBtn.disabled = false;
  }
}

refs.loginBtn.addEventListener("click", handleLogin);
applyRedirectLinks();
setStatus("Use your account credentials.");

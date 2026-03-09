import { signUp } from "./auth-client.js";

const redirectParam = new URL(window.location.href).searchParams.get("redirect");

const refs = {
  signupEmail: document.getElementById("signupEmail"),
  signupPassword: document.getElementById("signupPassword"),
  signupBtn: document.getElementById("signupBtn"),
  signupStatus: document.getElementById("signupStatus"),
  loginLink: document.getElementById("signupLoginLink")
};

function setStatus(message, isError = false) {
  refs.signupStatus.textContent = message;
  refs.signupStatus.style.color = isError ? "#a33140" : "#5f6674";
}

function toFriendlyAuthError(error) {
  const message = String(error?.message ?? error ?? "Unknown error");
  if (/rate limit/i.test(message)) {
    return "Email rate limit exceeded. Wait 60-120 seconds, or disable Confirm email in Supabase while developing.";
  }

  return message;
}

function resolvePostSignupPath() {
  if (redirectParam === "checkout") {
    return "./checkout.html";
  }

  return "./index.html";
}

function applyRedirectLinks() {
  if (!redirectParam || !refs.loginLink) {
    return;
  }

  refs.loginLink.href = `./login.html?redirect=${encodeURIComponent(redirectParam)}`;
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
    const postSignupPath = resolvePostSignupPath();
    const emailRedirectTo = new URL(postSignupPath, window.location.href).toString();
    const data = await signUp(email, password, emailRedirectTo);

    if (data?.access_token && data?.refresh_token) {
      setStatus("Account created. Redirecting...");
      setTimeout(() => {
        window.location.href = postSignupPath;
      }, 400);
      return;
    }

    setStatus("Account created. Check your email to confirm your account.");
  } catch (error) {
    setStatus(toFriendlyAuthError(error), true);
  } finally {
    refs.signupBtn.disabled = false;
  }
}

refs.signupBtn.addEventListener("click", handleSignup);
applyRedirectLinks();
setStatus("Create an account to continue.");

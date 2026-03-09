import { consumeAuthSessionFromUrl, getStoredSession, updatePassword } from "./auth-client.js";

const refs = {
  passwordInput: document.getElementById("newPassword"),
  confirmInput: document.getElementById("confirmPassword"),
  updateBtn: document.getElementById("updatePasswordBtn"),
  status: document.getElementById("resetStatus")
};

function setStatus(message, isError = false) {
  refs.status.textContent = message;
  refs.status.style.color = isError ? "#a33140" : "#5f6674";
}

function hasRecoverySession() {
  return Boolean(getStoredSession()?.accessToken);
}

function initRecoverySession() {
  const callback = consumeAuthSessionFromUrl();
  if (callback?.error) {
    setStatus(callback.error, true);
    return false;
  }

  if (callback?.type && callback.type !== "recovery") {
    setStatus("Invalid reset link type.", true);
    return false;
  }

  if (!hasRecoverySession()) {
    setStatus("This reset link is invalid or expired. Please request a new one.", true);
    return false;
  }

  return true;
}

async function handleUpdatePassword() {
  const password = refs.passwordInput.value.trim();
  const confirmPassword = refs.confirmInput.value.trim();

  if (password.length < 6) {
    setStatus("Password must be at least 6 characters.", true);
    return;
  }

  if (password !== confirmPassword) {
    setStatus("Passwords do not match.", true);
    return;
  }

  refs.updateBtn.disabled = true;
  setStatus("Updating password...");

  try {
    await updatePassword(password);
    setStatus("Password updated successfully. Redirecting to login...");
    setTimeout(() => {
      window.location.href = "./login.html";
    }, 700);
  } catch (error) {
    setStatus(String(error.message ?? error), true);
    refs.updateBtn.disabled = false;
  }
}

const canProceed = initRecoverySession();
if (canProceed) {
  refs.updateBtn.addEventListener("click", handleUpdatePassword);
  setStatus("Enter your new password.");
} else {
  refs.updateBtn.disabled = true;
}
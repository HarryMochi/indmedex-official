import { sendPasswordReset } from "./auth-client.js";

const refs = {
  emailInput: document.getElementById("resetEmail"),
  sendBtn: document.getElementById("sendResetBtn"),
  status: document.getElementById("forgotStatus")
};

function setStatus(message, isError = false) {
  refs.status.textContent = message;
  refs.status.style.color = isError ? "#a33140" : "#5f6674";
}

function toFriendlyAuthError(error) {
  const message = String(error?.message ?? error ?? "Unknown error");
  if (/rate limit/i.test(message)) {
    return "Email rate limit exceeded. Wait 60-120 seconds before requesting another reset email.";
  }

  return message;
}

function getResetRedirectUrl() {
  return new URL("./reset-password.html", window.location.href).toString();
}

async function handleSendReset() {
  const email = refs.emailInput.value.trim();
  if (!email) {
    setStatus("Please enter your email.", true);
    return;
  }

  refs.sendBtn.disabled = true;
  setStatus("Sending reset email...");

  try {
    await sendPasswordReset(email, getResetRedirectUrl());
    setStatus("Reset email sent. Check your inbox.");
  } catch (error) {
    setStatus(toFriendlyAuthError(error), true);
  } finally {
    refs.sendBtn.disabled = false;
  }
}

refs.sendBtn.addEventListener("click", handleSendReset);
setStatus("Enter your account email to reset your password.");

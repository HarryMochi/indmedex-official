import { fetchCurrentUser } from "./auth-client.js";

const refs = {
  accountStatus: document.getElementById("accountStatus"),
  accountEmail: document.getElementById("accountEmail"),
  accountId: document.getElementById("accountId")
};

async function init() {
  try {
    const user = await fetchCurrentUser();
    if (!user) {
      refs.accountStatus.textContent = "You are not logged in. Redirecting to login...";
      setTimeout(() => {
        window.location.href = "./login.html";
      }, 800);
      return;
    }

    refs.accountStatus.textContent = "Logged in successfully.";
    refs.accountEmail.textContent = user.email ?? "-";
    refs.accountId.textContent = user.id ?? "-";
  } catch (error) {
    refs.accountStatus.textContent = `Failed loading account: ${String(error.message ?? error)}`;
    refs.accountStatus.style.color = "#a33140";
  }
}

init();

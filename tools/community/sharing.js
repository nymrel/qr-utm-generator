"use strict";

const endpoint = "https://nymrel-safereturn.johnsonjjalen.workers.dev/";
const timerKey = "safereturn.active";
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const showTime = (stamp) =>
  new Date(stamp).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "long",
  });

async function sharedRequest(action, key, due, previous) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, key, due, previous }),
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Unavailable timer");
  return response.json();
}

function mountSharing(panel, finish) {
  const box = document.createElement("section");
  box.className = "panel";
  box.hidden = true;
  box.innerHTML =
    "<h2>Share a live check-in</h2><p>Optional for trips up to seven days. Send the private link yourself. Anyone with it can see the due time and status. The server deletes both 24 hours after the deadline. This tab keeps a private control key through reloads.</p>" +
    "<p>Ask your contact to keep the link open and agree on a backup. If you close this tab you may lose the controls. A shared timer cannot call emergency services.</p>" +
    button("createTimer", "Create private link", "primary") +
    '<div id="sharedActions" hidden><label>Link for your contact<input id="watchLink" readonly></label>' +
    '<div class="row">' +
    button("markSafe", "Mark arrived", "primary") +
    button("cancelTimer", "Cancel shared check-in") +
    "</div></div>" +
    '<p id="sharingState" role="status"></p>' +
    button("forgetTimer", "Forget controls without cancelling");
  const forget = box.querySelector("#forgetTimer");
  forget.hidden = true;
  panel.querySelector(".columns").before(box);
  const status = byId("sharingState");
  const create = byId("createTimer");
  const actions = byId("sharedActions");
  const link = byId("watchLink");
  link.onclick = () => link.select();
  let key = null;
  let due;
  let saving = false;
  forget.onclick = () => {
    if (
      !confirm(
        "The shared timer may still be active. Tell your contact directly. Remove the controls from this tab?",
      )
    )
      return;
    try {
      sessionStorage.removeItem(timerKey);
    } catch {}
    key = null;
    link.value = "";
    actions.hidden = true;
    forget.hidden = true;
    box.hidden = true;
    finish();
  };
  function busy(on) {
    saving = on;
    for (const control of box.querySelectorAll("button")) control.disabled = on;
    byId("finish").disabled = on;
    byId("accepted").disabled = on;
    byId("trip").querySelector("button").disabled = on;
  }

  async function save(action, next) {
    if (saving) return false;
    busy(true);
    forget.hidden = true;
    status.textContent = "Checking the server…";
    try {
      if (!key) {
        key = hex(crypto.getRandomValues(new Uint8Array(32)));
        sessionStorage.setItem(timerKey, key);
      }
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(key),
      );
      const viewer = hex(new Uint8Array(digest));
      const result = await sharedRequest(
        action,
        action === "read" ? viewer : key,
        next,
        due,
      );
      if (result.state !== "waiting") {
        status.textContent =
          result.state === "arrived"
            ? "Arrival recorded. Confirm receipt directly."
            : "Shared check-in cancelled. Tell your contact.";
        sessionStorage.removeItem(timerKey);
        key = null;
        link.value = "";
        actions.hidden = true;
        create.hidden = true;
        finish();
        return false;
      }
      due = result.due;
      link.value = location.origin + location.pathname + "#watch=" + viewer;
      actions.hidden = false;
      create.hidden = true;
      status.textContent =
        "Shared deadline: " +
        showTime(due) +
        ". Confirm with your contact that they opened the link.";
      return due === next;
    } catch {
      forget.hidden = false;
      status.textContent =
        "Update unconfirmed. Retry or contact your person directly. The previous deadline may still apply.";
      return false;
    } finally {
      busy(false);
    }
  }
  byId("markSafe").onclick = () => save("arrived");
  byId("cancelTimer").onclick = () => save("cancelled");
  try {
    key = sessionStorage.getItem(timerKey);
  } catch {
    create.disabled = true;
  }
  if (key) {
    box.hidden = false;
    create.textContent = "Retry shared timer";
    create.onclick = () => save("read");
    void save("read");
  }

  return {
    prepare(when) {
      due = when.getTime();
      box.hidden = false;
      if (!key) {
        status.textContent = "";
        create.hidden = false;
        create.textContent = "Create private link";
        create.onclick = () => {
          if (due <= Date.now() || due > Date.now() + 7 * 86400000) {
            status.textContent = "Choose a future check-in within seven days.";
            return;
          }
          void save("create", due);
        };
      }
    },
    async extend(when) {
      return !key || save("extend", when.getTime());
    },
    end() {
      if (!key) {
        box.hidden = true;
        finish();
      } else
        status.textContent =
          "Choose Mark arrived or Cancel shared check-in before ending this plan.";
    },
    canStart() {
      if (!key) return true;
      status.textContent = "Finish the previous shared check-in first.";
      return false;
    },
  };
}

function showWatcher() {
  const key = location.hash.slice("#watch=".length);
  document.title = "Trusted contact · Nymrel";
  const main = byId("main");
  for (const child of main.children) child.hidden = true;
  const panel = document.createElement("section");
  panel.id = "watcher";
  panel.innerHTML =
    '<h1>Trusted contact</h1><div class="panel"><p>Accept only if you know the sender and have agreed what to do. Keep this page open with internet access. Background tabs may pause. You will see a reminder at the deadline and a follow-up after 15 minutes if no arrival is recorded.</p>' +
    "<p>This link reports the sender’s check-in status. Confirm their safety directly. No emergency services are contacted.</p>" +
    '<label class="check"><input type="checkbox" id="watchNotify">Request device reminders while watching</label><div class="row">' +
    button("watchStart", "Watch check-in", "primary") +
    button("watchStop", "Stop watching") +
    "</div>" +
    '<p id="watchTime"></p><h2 role="alert" id="watchStatus"></h2><p id="watchFresh"></p></div>';
  main.append(panel);
  const start = byId("watchStart");
  const stop = byId("watchStop");
  const message = byId("watchStatus");
  const freshness = byId("watchFresh");
  stop.hidden = true;
  let running = false;
  let pending = false;
  let generation = 0;
  let timer;
  let lastAlert = "";
  function end() {
    clearInterval(timer);
    generation++;
    pending = false;
    running = false;
    window.removeEventListener("offline", offline);
    stop.hidden = true;
    start.hidden = false;
    window.removeEventListener("online", poll);
    document.removeEventListener("visibilitychange", poll);
  }
  stop.onclick = () => {
    end();
    message.textContent = "Watching stopped. Tell the sender.";
    freshness.textContent = "";
  };
  function offline() {
    generation++;
    pending = false;
    message.textContent = "Status unavailable. Contact the sender directly.";
    freshness.textContent = "Offline. Reconnect to check again.";
  }
  async function poll() {
    if (!running || pending) return;
    const cycle = generation;
    pending = true;
    try {
      const data = await sharedRequest("read", key);
      if (!running || cycle !== generation) return;
      byId("watchTime").textContent = "Check-in due " + showTime(data.due);
      freshness.textContent = "Last confirmed " + showTime(data.now);
      if (data.state !== "waiting") {
        message.textContent =
          data.state === "arrived"
            ? "Arrival recorded. Confirm directly."
            : "Sender cancelled the check-in.";
        end();
        start.hidden = true;
        return;
      }
      const late = data.now - data.due;
      const stage = late >= 900000 ? 2 : late >= 0 ? 1 : 0;
      const text = [
        "Waiting for check-in.",
        "Check-in due. Contact the sender now.",
        "15 minutes overdue. Follow your agreed plan now.",
      ][stage];
      if (message.textContent !== text) message.textContent = text;
      if (
        byId("watchNotify").checked &&
        stage &&
        lastAlert !== data.due + "-" + stage &&
        window.Notification?.permission === "granted" &&
        navigator.serviceWorker?.controller
      ) {
        try {
          const reg = await navigator.serviceWorker.ready;
          if (running && cycle === generation) {
            await reg.showNotification("SafeReturn", {
              body: text,
              tag: "contact-" + key.slice(0, 12),
            });
            lastAlert = data.due + "-" + stage;
          }
        } catch {
          freshness.textContent +=
            " Device notification failed. Keep this page visible.";
        }
      }
    } catch {
      if (running && cycle === generation) {
        message.textContent =
          "Status unavailable. Contact the sender directly.";
        freshness.textContent =
          "Check your connection or ask for a current link. Retrying every 30 seconds.";
      }
    } finally {
      if (cycle === generation) pending = false;
    }
  }
  start.onclick = () => {
    running = true;
    start.hidden = true;
    stop.hidden = false;
    message.textContent = "Checking…";
    window.addEventListener("offline", offline);
    if (
      byId("watchNotify").checked &&
      window.Notification?.permission === "default"
    )
      Notification.requestPermission().catch(() => {});
    window.addEventListener("online", poll);
    document.addEventListener("visibilitychange", poll);
    timer = setInterval(poll, 30000);
    void poll();
  };
  return () => {
    end();
    panel.remove();
  };
}

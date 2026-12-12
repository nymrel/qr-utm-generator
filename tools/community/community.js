"use strict";

const byId = (id) => document.getElementById(id);
const value = (id) => byId(id).value.trim();
const escapeText = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const tools = [
  [
    "lifeline",
    "Nymrel Lifeline",
    "Show a message in another language and plan where to meet if you get separated.",
    "M4 4h16v13H9l-5 4z M7 11h3l2-4 2 7 1-3h2",
    lifeline,
  ],
  [
    "carecircle",
    "CareCircle",
    "Assign care tasks and appointments, then share a handoff with the next caregiver.",
    "M12 20S2 14 2 8a5 5 0 0 1 10 0 5 5 0 0 1 10 0c0 6-10 12-10 12Z",
    careCircle,
  ],
  [
    "safereturn",
    "SafeReturn",
    "Agree on a check-in time, set a reminder and send an arrival message.",
    "M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2",
    safeReturn,
  ],
  [
    "reliefmap",
    "ReliefMap",
    "Find US disaster shelters, search by ZIP and explore Portland resources.",
    "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z M12 6a3 3 0 1 0 .01 0",
    reliefMap,
  ],
  [
    "accesspath",
    "AccessPath",
    "Find Portland light rail trips with wheelchair boarding and up to one same-platform transfer.",
    "M5 5h11a4 4 0 1 1 0 8H8a3 3 0 1 0 0 6h11 M16 16l3 3-3 3 M5 3a2 2 0 1 0 .01 0",
    accessPath,
  ],
  [
    "paperwork",
    "Paperwork Relief",
    "Turn a letter or benefits notice into a checklist of dates, documents and next steps.",
    "M5 2h10l4 4v16H5z M14 2v6h5 M8 12h8 M8 16h6",
    paperwork,
  ],
];

function field(id, title, type = "text", required = false) {
  const attrs = 'id="' + id + '" ' + (required ? "required" : "");
  const input =
    type === "area"
      ? '<textarea rows="4" maxlength="16000" ' + attrs + "></textarea>"
      : '<input type="' + type + '" maxlength="220" ' + attrs + ">";
  return "<label>" + title + input + "</label>";
}

function select(id, label, items) {
  return (
    "<label>" +
    label +
    '<select id="' +
    id +
    '">' +
    items.map((item) => "<option>" + escapeText(item) + "</option>").join("") +
    "</select></label>"
  );
}

function button(id, label, style = "secondary") {
  return (
    '<button type="button" class="' +
    style +
    '" id="' +
    id +
    '">' +
    label +
    "</button>"
  );
}

function columns(form, output) {
  return (
    '<div class="columns"><section class="panel editor">' +
    form +
    '</section><section class="panel output">' +
    output +
    "</section></div>"
  );
}

function link(url, label) {
  return (
    '<a href="' +
    escapeText(url) +
    '" target="_blank" rel="noopener">' +
    escapeText(label) +
    "</a>"
  );
}

function download(name, text, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// Only fixed titles enter calendar files. Keep names, notes and destinations local.
function saveCalendar(filename, events) {
  const utc = (date) =>
    date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nymrel//Community Tools//EN",
  ];
  for (const { when, title, advance } of events) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@nymrel.com",
      "DTSTAMP:" + utc(new Date()),
      "DTSTART:" + utc(when),
      "DTEND:" + utc(new Date(when.getTime() + 300000)),
      "SUMMARY:" + title,
    );
    if (advance && when.getTime() - advance * 60000 > Date.now()) {
      lines.push(
        "BEGIN:VALARM",
        "TRIGGER:-PT" + advance + "M",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + title + " in " + advance + " minutes",
        "END:VALARM",
      );
    }
    lines.push(
      "BEGIN:VALARM",
      "TRIGGER:PT0S",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + title,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  download(filename, lines.join("\r\n"), "text/calendar");
}

function exportButtons(panel, getText) {
  const actions = document.createElement("div");
  actions.className = "row";
  const save = document.createElement("button");
  save.textContent = "Save text";
  save.onclick = () => download(panel.id + ".txt", getText());
  const print = document.createElement("button");
  print.className = "secondary";
  print.textContent = "Print or save PDF";
  print.onclick = () => window.print();
  actions.append(save, print);
  panel.querySelector(".output").append(actions);
}

let disposeWatcher;
function navigate() {
  disposeWatcher?.();
  disposeWatcher = undefined;
  if (/^#watch=[a-f0-9]{64}$/.test(location.hash)) {
    byId("back").hidden = false;
    disposeWatcher = showWatcher();
    return;
  }
  const id = location.hash.substring(1);
  const current = tools.find((tool) => tool[0] === id);
  byId("back").hidden = !current;
  for (const panel of byId("main").children) panel.hidden = true;
  const key = current ? id : "home";
  let panel = byId(key);
  if (!panel) {
    panel = document.createElement("div");
    panel.id = key;
    byId("main").append(panel);
    if (current) {
      panel.innerHTML =
        '<h1 tabindex="-1">' +
        current[1] +
        '</h1><p class="intro">' +
        current[2] +
        "</p>";
      current[4](panel);
      if (id === "reliefmap") nationwide(panel);
      if (id === "accesspath") accessiblePlaces(panel);
      if (id === "paperwork") paperworkFiles(panel);
    } else {
      panel.innerHTML =
        '<h1 tabindex="-1">Community tools</h1><p class="intro">Free tools for planning ahead and finding help. No sign-in needed.</p><div class="grid">' +
        tools
          .map(
            ([slug, name, description, path]) =>
              '<a class="tile" href="#' +
              slug +
              '"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
              path +
              '"/></svg><strong>' +
              name +
              "</strong><span>" +
              description +
              "</span></a>",
          )
          .join("") +
        "</div>";
    }
  }
  panel.hidden = false;
  document.title = (current ? current[1] : "Community tools") + " · Nymrel";
  panel.querySelector("h1").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function lifeline(panel) {
  const fields = [
    "near",
    "far",
    "trusted",
    "pickup",
    "profileName",
    "allergies",
    "medicines",
    "accessNeeds",
    "evacuation",
    "supplies",
  ];
  const phrases = {
    English: [
      "I need help. Please call emergency services.",
      "I cannot speak right now. Please ask yes or no questions.",
      "Please call my emergency contact.",
      "I need a wheelchair-accessible exit.",
      "I need an interpreter.",
    ],
    Español: [
      "Necesito ayuda. Llame a los servicios de emergencia, por favor.",
      "Ahora no puedo hablar. Haga preguntas de sí o no, por favor.",
      "Llame a mi contacto de emergencia, por favor.",
      "Necesito una salida accesible para sillas de ruedas.",
      "Necesito un intérprete.",
    ],
    Français: [
      "J’ai besoin d’aide. Appelez les secours, s’il vous plaît.",
      "Je ne peux pas parler pour le moment. Posez des questions auxquelles je peux répondre par oui ou non.",
      "Veuillez appeler ma personne à contacter en cas d’urgence.",
      "J’ai besoin d’une sortie accessible en fauteuil roulant.",
      "J’ai besoin d’un interprète.",
    ],
    简体中文: [
      "我需要帮助。请拨打当地紧急求助电话。",
      "我现在不能说话。请问我可以用是或否回答的问题。",
      "请给我的紧急联系人打电话。",
      "我需要一个轮椅可以通行的出口。",
      "我需要一位口译员。",
    ],
  };
  const codes = ["en", "es", "fr", "zh-Hans"];
  for (const [name, code, ...messages] of languages) {
    phrases[name] = messages;
    codes.push(code);
  }
  panel.insertAdjacentHTML(
    "beforeend",
    columns(
      "<h2>Communication card</h2><p>Translations are drafts. Review with a fluent speaker before relying on a printed card.</p>" +
        select("message", "What you want to say", phrases.English) +
        select("language", "Show in", Object.keys(phrases)) +
        "<h2>Family meeting plan</h2>" +
        field("near", "First meeting place") +
        field("far", "Alternate place outside the area") +
        field("trusted", "Out-of-area contact and phone") +
        field("pickup", "Who helps with pickup or transport?") +
        field("evacuation", "Evacuation route and backup destination") +
        field(
          "supplies",
          "Where are your supplies, chargers and copies of documents?",
        ) +
        "<details><summary>Optional medical card</summary><p>Enter only details you want to share. Printing and text exports include these details in plain text.</p>" +
        field("profileName", "Name") +
        field("allergies", "Allergies and reactions") +
        field("medicines", "Current medicines") +
        field("accessNeeds", "Communication or mobility needs") +
        "</details>" +
        '<a href="../emergency-card/index.html" target="_blank" rel="noopener">Make a wallet contact card</a>',
      '<h2>Show this message</h2><p id="phrase" aria-live="polite"></p>' +
        button("enlarge", "Full screen") +
        '<label class="check screen"><input type="checkbox" id="allPhrases"><span>Include all five messages in the selected language and English</span></label><div id="phraseSheet" hidden></div>' +
        '<h2 class="entry">If we get separated</h2><div id="plan" class="pre"></div><article id="medical" class="pre entry" hidden></article>' +
        "<p>Only travel if it is safe. Follow local emergency instructions.</p>",
    ),
  );
  function update() {
    const index = byId("language").selectedIndex;
    byId("phrase").lang = codes[index];
    byId("phrase").dir = "auto";
    byId("phrase").textContent =
      phrases[value("language")][byId("message").selectedIndex];
    const sheet = byId("phraseSheet");
    sheet.hidden = !byId("allPhrases").checked;
    sheet.replaceChildren();
    if (!sheet.hidden) {
      phrases[value("language")].forEach((phrase, i) => {
        const row = document.createElement("div");
        row.className = "entry";
        const translation = document.createElement("strong");
        translation.lang = byId("phrase").lang;
        translation.dir = "auto";
        translation.textContent = phrase;
        row.append(translation);
        if (index) row.append(document.createElement("br"), phrases.English[i]);
        sheet.append(row);
      });
    }
    const medical = ["profileName", "allergies", "medicines", "accessNeeds"];
    const filled = medical.filter((id) => value(id));
    byId("medical").hidden = !filled.length;
    byId("medical").textContent = filled.length
      ? "Emergency information\n" +
        [...filled, "trusted"]
          .filter((id) => value(id))
          .map((id) => byId(id).labels[0].textContent + " — " + value(id))
          .join("\n")
      : "";
    byId("plan").textContent = fields
      .filter((id, i) => !medical.includes(id) && (i < 4 || value(id)))
      .map(
        (id) =>
          byId(id).labels[0].textContent +
          "\n" +
          (value(id) || "________________"),
      )
      .join("\n\n");
  }
  panel.oninput = update;
  encryptedFile(
    panel,
    "Keep an encrypted emergency profile",
    () =>
      Object.fromEntries(
        [...fields, "language", "message"].map((id) => [id, value(id)]),
      ),
    (data) => {
      const ids = [...fields, "language", "message"];
      if (
        !ids.every((id) => typeof data[id] === "string") ||
        !Object.hasOwn(phrases, data.language) ||
        !phrases.English.includes(data.message)
      )
        throw Error();
      for (const id of ids) byId(id).value = data[id];
      update();
    },
  );
  byId("enlarge").hidden = !document.fullscreenEnabled;
  byId("enlarge").onclick = () => byId("phrase").requestFullscreen();
  update();
  exportButtons(
    panel,
    () =>
      (byId("phraseSheet").hidden
        ? byId("phrase").textContent
        : byId("phraseSheet").innerText) +
      "\n\n" +
      byId("plan").textContent +
      "\n\n" +
      byId("medical").textContent,
  );
}

function careCircle(panel) {
  let entries = [];
  const kinds = ["Task", "Appointment", "Handoff", "Medication log"];
  panel.insertAdjacentHTML(
    "beforeend",
    columns(
      '<form id="careForm"><h2>Add to the schedule</h2>' +
        select("kind", "Type", kinds) +
        '<p id="medNote" hidden>Record a dose already taken, with its name, amount and actual time. Check the existing log first.</p>' +
        field("task", "What needs doing?", "text", true) +
        field("carer", "Assigned to", "text", true) +
        field("due", "When (local time)", "datetime-local", true) +
        "<button>Add to plan</button></form><p>Keep private details out of shared copies. Download a plan to continue on another device.</p>" +
        button("savePlan", "Download editable plan") +
        '<label>Open a saved plan<input type="file" id="loadPlan" accept=".json"></label><p role="alert" id="careError"></p>',
      '<h2>Care handoff</h2><p class="screen">Import reminders into your calendar. Alerts use the type and time only. Check your calendar settings and remove old reminders after changes.</p><p role="status" id="progress"></p><div id="agenda"></div>',
    ),
  );
  byId("kind").onchange = () => {
    byId("medNote").hidden = value("kind") !== "Medication log";
  };
  const format = (item) =>
    item.kind +
    " · " +
    item.due.replace("T", " ") +
    "\n" +
    item.task +
    " — " +
    item.carer;
  function refresh() {
    entries.sort((a, b) => a.due.localeCompare(b.due));
    byId("progress").textContent = entries.length
      ? entries.filter((item) => !item.done).length +
        " remaining of " +
        entries.length
      : "Add your first task or open a saved plan.";
    byId("agenda").replaceChildren();
    entries.forEach((item, index) => {
      const div = document.createElement("div");
      div.className = "entry";
      div.innerHTML =
        '<label class="check"><input type="checkbox"><span class="pre">' +
        escapeText(format(item)) +
        "</span></label>" +
        button("remove" + index, "Remove");
      if (!item.done && new Date(item.due) > new Date()) {
        const reminder = document.createElement("button");
        reminder.type = "button";
        reminder.textContent = "Save reminder (.ics)";
        reminder.onclick = () =>
          saveCalendar("care.ics", [
            {
              when: new Date(item.due),
              title: "CareCircle " + item.kind,
              advance: 15,
            },
          ]);
        div.append(" ", reminder);
      }
      const box = div.querySelector("input");
      box.checked = item.done;
      box.disabled = item.kind === "Medication log";
      box.onchange = () => {
        item.done = box.checked;
        refresh();
        byId("agenda").querySelectorAll("input")[index].focus();
      };
      div.querySelector("button").onclick = () => {
        entries.splice(index, 1);
        refresh();
      };
      byId("agenda").append(div);
    });
  }
  byId("careForm").onsubmit = (event) => {
    event.preventDefault();
    if (!value("task") || !value("carer")) return;
    const logged = value("kind") === "Medication log";
    if (logged && new Date(value("due")) > new Date()) {
      byId("careError").textContent =
        "Enter the actual time for a past dose. Use Task for a future reminder.";
      return;
    }
    byId("careError").textContent = "";
    byId("medNote").hidden = true;
    entries.push({
      kind: value("kind"),
      task: value("task"),
      carer: value("carer"),
      due: value("due"),
      done: logged,
    });
    event.target.reset();
    refresh();
  };
  function validatePlan(items) {
    if (
      !Array.isArray(items) ||
      !items.every(
        (item) =>
          kinds.includes(item.kind) &&
          (item.kind !== "Medication log" ||
            (item.done && Date.parse(item.due) <= Date.now())) &&
          typeof item.done === "boolean" &&
          [item.task, item.carer].every(
            (text) =>
              typeof text === "string" && text.trim() && text.length <= 220,
          ) &&
          typeof item.due === "string" &&
          /^\d{4,}-\d\d-\d\dT\d\d:\d\d$/.test(item.due) &&
          Number.isFinite(Date.parse(item.due)),
      )
    )
      throw Error();
  }
  encryptedFile(
    panel,
    "Share an encrypted handoff",
    () => entries,
    (items) => {
      validatePlan(items);
      entries = items;
      refresh();
    },
  );
  byId("savePlan").onclick = () =>
    download("care-plan.json", JSON.stringify(entries), "application/json");
  byId("loadPlan").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    byId("careError").textContent = "";
    try {
      if (file.size > 2000000) throw Error();
      const items = JSON.parse(await file.text());
      validatePlan(items);
      if (
        entries.length &&
        !confirm("Replace this tab’s plan with the saved plan?")
      )
        return;
      entries = items;
      refresh();
    } catch {
      byId("careError").textContent =
        "Choose a valid CareCircle JSON file. Your current plan is still here.";
    }
  };
  refresh();
  exportButtons(panel, () =>
    entries
      .map((item) => (item.done ? "[Done] " : "[Open] ") + format(item))
      .join("\n\n"),
  );
}

function safeReturn(panel) {
  panel.insertAdjacentHTML(
    "beforeend",
    columns(
      "<h2>Agree on a plan</h2><p>Ask someone to expect your check-in. Text messages require you to send them. An optional private link can alert a contact who keeps it open.</p>" +
        '<form id="trip">' +
        field("phone", "Trusted person’s mobile number", "tel", true) +
        field("destination", "Where will you be?", "text", true) +
        field(
          "returnTime",
          "Check in by (your local time)",
          "datetime-local",
          true,
        ) +
        field("ifLate", "What should they do if you miss it?", "area", true) +
        '<button>Prepare check-in</button></form><p role="alert" id="tripError"></p>',
      '<h2>Check-in</h2><p id="timer" role="status">Prepare a plan, then send it to your contact.</p>' +
        '<div id="ready" hidden><p class="pre" id="tripText"></p><a class="button" id="sendPlan">Open text draft</a>' +
        "<p>Send the draft in your messages app. Import the reminder into your calendar and confirm alerts are enabled. To replace this plan, end it first and update your contact.</p>" +
        button("calendar", "Download reminder (.ics)") +
        "<details><summary>Trusted contact follow-up</summary><p>Ask your contact to import this separate calendar file. It prompts them at check-in time and again 15 minutes later. They should follow your agreed plan if they have not heard from you. Both reminders run even after you arrive unless removed.</p>" +
        button("buddy", "Save contact reminders (.ics)") +
        "</details>" +
        "<p>Includes a 10-minute warning when time permits. Calendar reminders are separate from this page.</p>" +
        '<label class="check screen"><input type="checkbox" id="notifyMe"><span>Show a device reminder at check-in and 15 minutes later while this tab is running.</span></label><p id="alertState" role="status"></p>' +
        "<h3>Running late?</h3>" +
        button("delay", "Draft a 30-minute extension") +
        '<div id="extension" hidden><p id="delayText"></p><a class="button" id="sendDelay">Open update draft</a><p>Keep the original check-in until your contact agrees. Then replace your calendar reminder.</p>' +
        button("accepted", "Contact confirmed the new time") +
        "</div>" +
        '<h3>When you arrive</h3><p id="arrival"></p><a class="button" id="sendArrival">Open arrival draft</a>' +
        "<p>Confirm delivery with your contact before ending this plan.</p>" +
        button("finish", "End and clear plan") +
        "</div>",
    ),
  );
  const form = byId("trip");
  const optIn = byId("notifyMe");
  const state = byId("alertState");
  let interval;
  let active;
  function lockPlan(locked) {
    for (const field of form.elements) field.disabled = locked;
  }
  function clearPlan() {
    if (active) {
      active.abort();
      active = null;
    }
    lockPlan(false);
    clearInterval(interval);
    byId("notifyMe").checked = false;
    byId("notifyMe").onchange = null;
    byId("alertState").textContent = "";
    byId("extension").hidden = true;
    byId("delayText").textContent = "";
    byId("sendDelay").removeAttribute("href");
    byId("delay").onclick = byId("accepted").onclick = null;
    byId("ready").hidden = true;
    byId("timer").textContent = "Prepare a plan, then send it to your contact.";
    byId("tripError").textContent = "";
    for (const id of ["sendPlan", "sendArrival"])
      byId(id).removeAttribute("href");
    byId("tripText").textContent = byId("arrival").textContent = "";
    byId("calendar").onclick = byId("buddy").onclick = null;
  }

  const sharing = mountSharing(panel, () => {
    clearPlan();
    form.reset();
  });
  byId("finish").onclick = () => sharing.end();
  form.onsubmit = (event) => {
    event.preventDefault();
    if (active || !sharing.canStart()) return;
    const phone = value("phone").replace(/[ ().-]/g, "");
    const when = new Date(value("returnTime"));
    if (
      !/^\+?\d{7,15}$/.test(phone) ||
      !(when > new Date()) ||
      !value("destination") ||
      !value("ifLate")
    ) {
      byId("tripError").textContent =
        "Check your plan, use 7–15 phone digits and choose a future time.";
      return;
    }
    // Date silently moves a nonexistent spring-forward time into the next hour.
    if (when.getHours() !== Number(value("returnTime").slice(11, 13))) {
      byId("tripError").textContent =
        "That local hour is skipped by a clock change. Choose a different time.";
      return;
    }
    startPlan(when);
  };
  function startPlan(when) {
    const keepReminder =
      optIn.checked && window.Notification?.permission === "granted";
    clearPlan();
    const phone = value("phone").replace(/[ ().-]/g, "");
    lockPlan(true);
    sharing.prepare(when);
    active = new AbortController();
    const { signal } = active;
    const time = when.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "long",
    });
    const plan =
      "My plan: " +
      value("destination") +
      ". I’ll check in by " +
      time +
      ". If I miss it: " +
      value("ifLate") +
      " Please confirm you got this.";
    const arrival =
      "I’m checking in safely for my plan: " +
      value("destination") +
      ". Please confirm receipt.";
    byId("tripText").textContent = plan;
    byId("arrival").textContent = arrival;
    const sms = "sms:" + phone + "?body=";
    byId("sendPlan").href = sms + encodeURIComponent(plan);
    byId("sendArrival").href = sms + encodeURIComponent(arrival);
    byId("ready").hidden = false;
    optIn.checked = keepReminder;
    const enabled =
      "Device reminders enabled. Keep this tab open and use a calendar backup.";
    if (keepReminder) state.textContent = enabled;
    optIn.onchange = async () => {
      if (!optIn.checked) {
        void closeAlerts();
        state.textContent = "Reminders off.";
        return;
      }
      try {
        if (
          !navigator.serviceWorker?.controller ||
          (await Notification.requestPermission()) !== "granted"
        )
          throw Error();
        if (!signal.aborted && optIn.checked) {
          state.textContent = enabled;
          tick();
        }
      } catch {
        if (signal.aborted) return;
        optIn.checked = false;
        state.textContent =
          "Device alerts unavailable. Import the calendar reminder instead.";
      }
    };
    let lastStage = 0;
    const tag = "check-in-" + crypto.randomUUID();
    async function closeAlerts() {
      if (!navigator.serviceWorker?.controller || !lastStage) return;
      try {
        const registration = await navigator.serviceWorker.ready;
        const notifications = await registration.getNotifications({ tag });
        for (const notification of notifications) notification.close();
      } catch {
        // Some mobile browsers support display only.
      }
    }
    signal.addEventListener("abort", closeAlerts, { once: true });
    function tick() {
      const minutes = Math.ceil((when - Date.now()) / 60000);
      const stage = minutes <= -15 ? 2 : minutes <= 0 ? 1 : 0;
      if (
        stage > lastStage &&
        optIn.checked &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        lastStage = stage;
        navigator.serviceWorker.ready
          .then(async (reg) => {
            if (signal.aborted || !optIn.checked || lastStage !== stage) return;
            await reg.showNotification("SafeReturn", {
              body:
                stage === 1
                  ? "Check in with your contact now."
                  : "If you still need to check in, contact your person now.",
              tag,
            });
            if (signal.aborted || !optIn.checked) await closeAlerts();
          })
          .catch(() => {
            if (signal.aborted || !optIn.checked) return;
            state.textContent =
              "Reminder unavailable. Contact your person directly.";
          });
      }
      byId("timer").textContent =
        minutes > 0
          ? minutes + " min until check-in"
          : "Check-in due. Contact your person now. No automatic alert was sent.";
    }
    tick();
    interval = setInterval(tick, 15000);
    window.addEventListener("pageshow", tick, { signal });
    document.addEventListener("visibilitychange", tick, { signal });
    byId("calendar").onclick = () =>
      saveCalendar("check-in.ics", [
        {
          when,
          title: "Check in with your trusted contact",
          advance: 10,
        },
      ]);
    byId("buddy").onclick = () =>
      saveCalendar("contact-reminders.ics", [
        { when, title: "Check for the agreed arrival message" },
        {
          when: new Date(when.getTime() + 900000),
          title: "If still missing check-in follow the agreed plan",
        },
      ]);
    byId("delay").onclick = () => {
      const proposed = new Date(
        Math.max(when.getTime(), Date.now()) + 30 * 60000,
      );
      proposed.setUTCSeconds(0, 0);
      const display = proposed.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "long",
      });
      const message =
        "I’m running late for " +
        value("destination") +
        ". Can we move my check-in to " +
        display +
        "? Please confirm.";
      byId("delayText").textContent = message;
      byId("sendDelay").href = sms + encodeURIComponent(message);
      byId("extension").hidden = false;
      byId("accepted").onclick = async () => {
        if (proposed <= new Date()) {
          byId("tripError").textContent =
            "That time has passed. Draft a new extension.";
          return;
        }
        if (!(await sharing.extend(proposed)) || signal.aborted) return;
        const local = new Date(
          proposed.getTime() - proposed.getTimezoneOffset() * 60000,
        );
        byId("returnTime").value = local.toISOString().slice(0, 16);
        // Preserve the exact instant even during a repeated autumn hour.
        startPlan(proposed);
      };
    };
  }
}

function reliefMap(panel) {
  const library = "https://multcolib.org/hours-and-locations";
  // Approximate address matches from the U.S. Census Geocoder, December 2026.
  const locations = new Map([
    ["Blanchet House", [45.526613, -122.673918]],
    ["Transition Projects Resource Center", [45.527999, -122.676311]],
    ["Central Library", [45.519284, -122.68258]],
    ["Kenton Library", [45.582558, -122.686805]],
    ["Holgate Library", [45.490307, -122.582118]],
    ["Midland Library", [45.516865, -122.537816]],
    ["East County Library", [45.504556, -122.436497]],
  ]);
  let origin;
  function miles(name) {
    const [lat, lon] = locations.get(name);
    const rad = Math.PI / 180;
    const a =
      Math.sin(((lat - origin.latitude) * rad) / 2) ** 2 +
      Math.cos(lat * rad) *
        Math.cos(origin.latitude * rad) *
        Math.sin(((lon - origin.longitude) * rad) / 2) ** 2;
    return 7918 * Math.asin(Math.sqrt(Math.min(1, a)));
  }
  const places = [
    [
      "Food",
      "Blanchet House",
      "310 NW Glisan St, Portland, OR 97209",
      "Free meals. Check meal times before leaving.",
      "https://blanchethouse.org/",
      "503-241-4340",
    ],
    [
      "Shelter referrals",
      "Transition Projects Resource Center",
      "650 NW Irving St, Portland, OR 97209",
      "Ask about shelter access and support services. Call to confirm availability.",
      "https://www.tprojects.org/resource-center/",
      "503-280-4700",
    ],
    [
      "Community support",
      "Transition Projects Resource Center",
      "650 NW Irving St, Portland, OR 97209",
      "Showers, laundry and mail services. Check sign-up times.",
      "https://www.tprojects.org/resource-center/",
      "503-280-4700",
    ],
    ["Cool spaces", "Central Library", "801 SW 10th Ave, Portland, OR 97205"],
    ["Cool spaces", "Kenton Library", "8226 N Denver Ave, Portland, OR 97217"],
    [
      "Cool spaces",
      "Holgate Library",
      "7905 SE Holgate Blvd, Portland, OR 97206",
    ],
    ["Cool spaces", "Midland Library", "805 SE 122nd Ave, Portland, OR 97233"],
    [
      "Cool spaces",
      "East County Library",
      "475 NW Division St, Gresham, OR 97030",
    ],
  ];
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="bar">' +
      select("service", "What do you need?", [
        "All services",
        ...new Set(places.map((place) => place[0])),
      ]) +
      field("search", "Filter by name, street or ZIP", "search") +
      "</div>" +
      columns(
        '<h2>Where to start</h2><p>Call <a href="tel:211">211</a> for local referrals. Ask about eligibility, hours and space before traveling.</p>' +
          "<p>" +
          link("https://www.211info.org/", "Oregon & SW Washington 211") +
          "</p><p>" +
          link(
            "https://foodfinder.oregonfoodbank.org/",
            "Oregon Food Bank map",
          ) +
          "</p><p>" +
          link("https://multco.us/hot", "County cooling centers and alerts") +
          "</p><p>" +
          link("https://www.211.org/", "Find help elsewhere in the US") +
          "</p>" +
          "<small>Directory checked December 12, 2026. Hours and capacity can change. Directions open Google Maps with the listed destination.</small>",
        "<h2>Local resources</h2>" +
          button("nearby", "Sort by my location") +
          '<p id="locationNote" role="status">Optional. Your location stays in this tab.</p><p id="resultCount" role="status"></p><div id="places"></div>',
      ),
  );
  const saved = new Set();
  const shortlist = document.createElement("section");
  shortlist.hidden = true;
  shortlist.id = "shortlist";
  byId("places").before(shortlist);
  function renderSaved() {
    shortlist.hidden = saved.size === 0;
    shortlist.innerHTML =
      "<h3>My resource list</h3><p>Call ahead to confirm hours and availability. For referrals, call 211.</p>";
    const lines = [];
    for (const place of saved) {
      const [kind, name, address, info, source, phone] = place;
      const text = [
        kind + " · " + name,
        address,
        phone,
        info,
        source || library,
      ]
        .filter(Boolean)
        .join("\n");
      lines.push(text);
      const card = document.createElement("article");
      card.className = "pre entry";
      card.textContent = text;
      const remove = document.createElement("button");
      remove.className = "secondary";
      remove.textContent = "Remove";
      remove.onclick = () => {
        saved.delete(place);
        renderSaved();
        filter();
      };
      card.append(document.createElement("br"), remove);
      shortlist.append(card);
    }
    shortlist.insertAdjacentHTML(
      "beforeend",
      '<div class="row">' +
        button("saveList", "Save list", "primary") +
        button("printList", "Print list") +
        "</div>",
    );
    byId("saveList").onclick = () =>
      download(
        "resources.txt",
        "Call ahead to confirm hours and availability. For referrals, call 211.\n\n" +
          lines.join("\n\n"),
      );
    byId("printList").onclick = () => window.print();
  }
  function filter() {
    const results = places.filter(
      (place) =>
        (value("service") === "All services" ||
          place[0] === value("service")) &&
        place
          .slice(0, 4)
          .join(" ")
          .toLowerCase()
          .includes(value("search").toLowerCase()),
    );
    if (origin) results.sort((a, b) => miles(a[1]) - miles(b[1]));
    byId("resultCount").textContent = results.length
      ? results.length + " listings"
      : "No local matches. Try a wider search or call 211.";
    byId("places").innerHTML = results
      .map(
        ([kind, name, address, info, source, phone]) =>
          '<article class="entry"><small>' +
          kind +
          (origin ? " · " + miles(name).toFixed(1) + " mi" : "") +
          "</small><h3>" +
          name +
          "</h3><p>" +
          address +
          "</p><p>" +
          (info ||
            "Indoor space during library hours. Check the county heat page for activated cooling centers.") +
          "</p>" +
          (phone
            ? '<a href="tel:+1' +
              phone.replaceAll("-", "") +
              '">' +
              phone +
              "</a><br>"
            : "") +
          link(source || library, "Provider hours") +
          " · " +
          link(
            "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(address),
            "Directions",
          ) +
          "</article>",
      )
      .join("");
    byId("places")
      .querySelectorAll("article")
      .forEach((article, index) => {
        const place = results[index];
        const add = document.createElement("button");
        add.className = "secondary";
        add.textContent = saved.has(place) ? "Added to list" : "Add to list";
        add.disabled = saved.has(place);
        add.onclick = () => {
          saved.add(place);
          add.disabled = true;
          add.textContent = "Added to list";
          renderSaved();
        };
        article.append(document.createElement("br"), add);
      });
  }
  const nearby = byId("nearby");
  const note = byId("locationNote");
  nearby.onclick = () => {
    if (origin) {
      origin = null;
      note.textContent = "Location cleared.";
      nearby.textContent = "Sort by my location";
      filter();
      return;
    }
    const unavailable = () => {
      note.textContent = "Location unavailable. Filter by name, street or ZIP.";
      nearby.disabled = false;
    };
    if (!navigator.geolocation) return unavailable();
    nearby.disabled = true;
    note.textContent = "Locating…";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        origin = position.coords;
        nearby.disabled = false;
        nearby.textContent = "Clear location";
        note.textContent =
          "Approximate straight-line distances. Check the route before traveling.";
        filter();
      },
      unavailable,
      { timeout: 10000 },
    );
  };
  panel.oninput = filter;
  filter();
}

// A station name can cover several platforms. Only join trips at the exact same stop ID.
function transferOptions(from, to) {
  const options = new Map();
  for (const [first, outbound] of rail.patterns) {
    const start = outbound.findIndex((id) => rail.names[id] === from);
    if (start < 0) continue;
    for (const [second, inbound] of rail.patterns) {
      if (first === second) continue;
      const end = inbound.findIndex((id) => rail.names[id] === to);
      if (end <= 0) continue;
      for (let i = start + 1; i < outbound.length; i++) {
        const stop = outbound[i];
        const j = inbound.indexOf(stop);
        if (j < 0 || j >= end) continue;
        const key = [first, second, stop].join("-");
        const legs = i - start + end - j;
        if (!options.has(key) || legs < options.get(key).legs) {
          options.set(key, {
            first,
            second,
            board: outbound[start],
            stop,
            exit: inbound[end],
            legs,
          });
        }
      }
    }
  }
  if (!options.size)
    return "No direct or same-platform match. Check the trip planner for other transfers.";
  const stopLink = (id) =>
    link(
      "https://trimet.org/home/stop/" + id,
      rail.names[id] + " (#" + id + ")",
    );
  return (
    "<p>Possible same-platform transfers. Verify that both trains run when you need them.</p>" +
    [...options.values()]
      .sort((a, b) => a.legs - b.legs)
      .slice(0, 3)
      .map(
        (option) =>
          '<article class="entry"><h3>' +
          escapeText(option.first) +
          " to " +
          escapeText(option.second) +
          "</h3>Board at " +
          stopLink(option.board) +
          "<br>Change trains at " +
          stopLink(option.stop) +
          "<br>Exit at " +
          stopLink(option.exit) +
          "</article>",
      )
      .join("")
  );
}

function accessPath(panel) {
  const stations = [...new Set(Object.values(rail.names))].sort((a, b) =>
    a.localeCompare(b),
  );
  const date = (raw) =>
    raw.slice(0, 4) + "-" + raw.slice(4, 6) + "-" + raw.slice(6);
  panel.insertAdjacentHTML(
    "beforeend",
    columns(
      "<h2>Choose stations</h2>" +
        select("from", "Start", stations) +
        select("to", "Destination", stations) +
        button("swap", "Reverse trip") +
        "<p>Station pairs use published wheelchair boarding and vehicle flags. Check travel times, elevators, street access and disruptions separately.</p>" +
        "<p>" +
        link("https://trimet.org/alerts/", "Service alerts") +
        " · " +
        link("https://trimet.org/", "Plan a timed trip") +
        "</p>" +
        "<small>Independent guide using " +
        link(
          "https://developer.trimet.org/GTFS.shtml",
          "TriMet schedule data",
        ) +
        " for " +
        date(rail.start) +
        " through " +
        date(rail.end) +
        ".</small>",
      '<h2>Trip options</h2><div id="connections" aria-live="polite"></div><p>Confirm train direction, service times and elevator status with TriMet before traveling.</p>' +
        "<h3>Station features</h3><p>Look for raised lettering and Braille at stations and boarding ramps on trains. " +
        link("https://trimet.org/access/max.htm", "Accessibility guide") +
        "</p><h3>Confirm before leaving</h3>" +
        [
          "Step-free entrances and working lifts",
          "A clear path from the platform to my destination",
          "An alternate route if access changes",
        ]
          .map(
            (text) =>
              '<label class="check"><input type="checkbox"><span>' +
              text +
              "</span></label>",
          )
          .join("") +
        button("tripPrint", "Print trip"),
    ),
  );
  byId("from").value = "Beaverton TC";
  byId("to").value = "Portland Int'l Airport";
  function update() {
    const from = value("from");
    const to = value("to");
    panel.querySelectorAll("input").forEach((box) => (box.checked = false));
    const direct = new Map();
    for (const [line, path] of rail.patterns) {
      const start = path.findIndex((id) => rail.names[id] === from);
      const end = path.findIndex((id) => rail.names[id] === to);
      if (start < 0 || end <= start) continue;
      const key = [line, path[start], path[end]].join("-");
      direct.set(
        key,
        '<article class="entry"><h3>' +
          escapeText(line) +
          " Line</h3>" +
          link(
            "https://trimet.org/home/stop/" + path[start],
            "Board at " + from + " (#" + path[start] + ")",
          ) +
          "<br>" +
          link(
            "https://trimet.org/home/stop/" + path[end],
            "Exit at " + to + " (#" + path[end] + ")",
          ) +
          "</article>",
      );
    }
    const stale = Date.now() > Date.parse(date(rail.end) + "T23:59:59-08:00");
    byId("connections").innerHTML = stale
      ? "Schedule expired. Use the operator’s trip planner."
      : from === to
        ? "Choose two different stations."
        : [...direct.values()].join("") || transferOptions(from, to);
  }
  byId("swap").onclick = () => {
    const previous = value("from");
    byId("from").value = value("to");
    byId("to").value = previous;
    update();
  };
  byId("from").onchange = byId("to").onchange = update;
  byId("tripPrint").onclick = () => window.print();
  update();
}

function paperwork(panel) {
  let tasks = [];
  const glossary = [
    [
      "proof of residency",
      "A record showing where you live. Check which records this office accepts.",
    ],
    ["verification", "Evidence the office uses to check a fact."],
    [
      "household",
      "People counted together under this program’s rules. Check whom to include.",
    ],
    ["gross income", "Income before deductions such as taxes."],
    ["net income", "Income after the deductions the program allows."],
    ["recertification", "A review to see whether you still qualify."],
    [
      "appeal",
      "A request to review a decision. Check the notice for how and when to file.",
    ],
    ["submit", "Send or give the requested items to the office."],
    [
      "postmarked",
      "Stamped by the postal service. Check whether the office also requires receipt by a date.",
    ],
    ["attestation", "A statement confirming that information is true."],
  ];
  panel.insertAdjacentHTML(
    "beforeend",
    columns(
      "<h2>Read a notice</h2><p>Paste English instructions only. Leave out names, account numbers and other identifiers.</p>" +
        field("notice", "Instructions", "area") +
        '<div class="row">' +
        button("extract", "Make checklist", "primary") +
        button("clearNotice", "Clear all") +
        "</div><p>Matching uses keywords. Compare every item and date with the original notice. The tool cannot decide eligibility or file an application.</p>" +
        "<p>" +
        link(
          "https://www.usa.gov/benefit-finder",
          "US government benefit finder",
        ) +
        "</p>",
      '<h2>Review checklist</h2><p role="status" id="paperStatus"></p><div id="items"></div>' +
        '<form id="extra" class="screen">' +
        field("extraItem", "Add a missing step", "text", true) +
        "<button>Add step</button></form>" +
        '<div id="terms"></div>',
    ),
  );
  function render() {
    byId("items").replaceChildren();
    const pending = tasks.filter((item) => !item.done).length;
    byId("paperStatus").textContent = tasks.length
      ? pending + " remaining of " + tasks.length
      : "Your steps will appear here.";
    tasks.forEach((task, index) => {
      const label = document.createElement("label");
      label.className = "check";
      label.innerHTML =
        '<input type="checkbox"><span><strong>' +
        task.type +
        "</strong><br>" +
        escapeText(task.text) +
        "</span>";
      const box = label.querySelector("input");
      box.checked = task.done;
      box.onchange = () => {
        task.done = box.checked;
        render();
        byId("items").querySelectorAll("input[type=checkbox]")[index].focus();
      };
      byId("items").append(label);
      if (task.type === "Confirm deadline") {
        const controls = document.createElement("div");
        controls.className = "entry";
        const date = document.createElement("input");
        date.type = "datetime-local";
        date.setAttribute("aria-label", "Reminder for " + task.text);
        date.value = task.reminder || "";
        const save = document.createElement("button");
        save.textContent = "Save reminder (.ics)";
        const hint = document.createElement("p");
        function updateReminder() {
          task.reminder = date.value;
          save.disabled = task.done || !(new Date(date.value) > new Date());
          hint.textContent = task.done
            ? "Completed"
            : date.value && save.disabled
              ? "Choose a future reminder time."
              : "Confirm the deadline with the office. Choose your own reminder time (local).";
        }
        date.oninput = updateReminder;
        save.onclick = () => {
          updateReminder();
          if (!save.disabled)
            saveCalendar("paperwork.ics", [
              {
                when: new Date(task.reminder),
                title: "Review paperwork deadline",
              },
            ]);
        };
        updateReminder();
        controls.append(hint, date, save);
        byId("items").append(controls);
      }
    });
  }
  byId("extra").onsubmit = (event) => {
    event.preventDefault();
    if (value("extraItem"))
      tasks.push({ type: "My step", text: value("extraItem"), done: false });
    event.target.reset();
    render();
  };
  byId("extract").onclick = () => {
    const notice = value("notice");
    if (!notice) {
      byId("notice").focus();
      return;
    }
    if (tasks.length && !confirm("Replace your current checklist?")) return;
    tasks = notice
      .split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => {
        let type = "Review";
        if (
          /\b(due|by|before|within|deadline|days?|postmarked)\b|\d[/-]\d/i.test(
            text,
          )
        )
          type = "Confirm deadline";
        else if (
          /\b(proof|copies|copy|documents?|verification|attach|bring)\b/i.test(
            text,
          )
        )
          type = "Check documents";
        else if (
          /\b(call|send|sign|submit|apply|return|complete)\b/i.test(text)
        )
          type = "Take action";
        return { type, text, done: false };
      });
    const terms = glossary.filter(([term]) =>
      notice.toLowerCase().includes(term),
    );
    byId("terms").innerHTML = terms.length
      ? "<h3>Plain language</h3>" +
        terms
          .map(
            ([term, definition]) =>
              "<p><strong>" + term + "</strong> — " + definition + "</p>",
          )
          .join("")
      : "";
    render();
  };
  byId("clearNotice").onclick = () => {
    byId("notice").value =
      byId("extraItem").value =
      byId("terms").textContent =
        "";
    tasks = [];
    render();
  };
  render();
  exportButtons(
    panel,
    () =>
      tasks
        .map(
          (task) =>
            (task.done ? "[x] " : "[ ] ") +
            task.type +
            " — " +
            task.text +
            (task.reminder && !task.done
              ? "\nReminder (local) " + task.reminder.replace("T", " ")
              : ""),
        )
        .join("\n") +
      "\n\n" +
      byId("terms").innerText,
  );
}

window.addEventListener("hashchange", navigate);
navigate();

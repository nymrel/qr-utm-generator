"use strict";

function encryptedFile(panel, label, read, restore) {
  const section = document.createElement("details");
  section.className = "entry";
  section.innerHTML =
    "<summary>" +
    label +
    "</summary><p>Keep a private copy on your device. Choose a unique passphrase of at least 12 characters. It cannot be recovered. Share the passphrase separately.</p>" +
    '<label>Passphrase<input type="password" autocomplete="new-password" minlength="12"></label>' +
    '<button type="button">Save encrypted file</button><label>Open encrypted file<input type="file" accept=".nymrel"></label><p role="status"></p>';
  panel.querySelector(".editor").append(section);
  const password = section.querySelector("input");
  const file = section.querySelector("[type=file]");
  const save = section.querySelector("button");
  const status = section.querySelector("p:last-child");
  const bytes = new TextEncoder();
  async function processFile(input) {
    if (password.value.length < 12) {
      status.textContent = "Enter at least 12 characters first.";
      password.focus();
      return;
    }
    save.disabled = file.disabled = password.disabled = true;
    try {
      if (input && input.size > 3000000) throw Error();
      const data = input
        ? new Uint8Array(await input.arrayBuffer())
        : crypto.getRandomValues(new Uint8Array(28));
      const material = await crypto.subtle.importKey(
        "raw",
        bytes.encode(password.value),
        "PBKDF2",
        false,
        ["deriveKey"],
      );
      const key = await crypto.subtle.deriveKey(
        {
          name: "PBKDF2",
          salt: data.slice(0, 16),
          iterations: 600000,
          hash: "SHA-256",
        },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
      const algorithm = {
        name: "AES-GCM",
        iv: data.slice(16, 28),
        additionalData: bytes.encode(panel.id + "-v1"),
      };
      if (input) {
        const plain = await crypto.subtle.decrypt(
          algorithm,
          key,
          data.slice(28),
        );
        const payload = JSON.parse(new TextDecoder().decode(plain));
        if (!confirm("Replace the current plan with this saved copy?")) {
          status.textContent = "Open canceled.";
          return;
        }
        restore(payload);
        status.textContent = "Opened on this device.";
      } else {
        const encrypted = await crypto.subtle.encrypt(
          algorithm,
          key,
          bytes.encode(JSON.stringify(read())),
        );
        download(
          panel.id + ".nymrel",
          new Blob([data, encrypted]),
          "application/octet-stream",
        );
        status.textContent = "Encrypted file prepared. Check your downloads.";
      }
    } catch {
      status.textContent = input
        ? "Could not open the file. Check the tool and passphrase."
        : "Could not encrypt this file. Try a secure, current browser.";
    } finally {
      password.value = "";
      save.disabled = file.disabled = password.disabled = false;
    }
  }
  save.onclick = () => processFile(null);
  file.onchange = () => {
    const selected = file.files[0];
    file.value = "";
    if (selected) processFile(selected);
  };
}

function nationwide(panel) {
  const section = document.createElement("section");
  section.className = "panel";
  section.innerHTML =
    "<h2>Across the United States</h2><p>Choose a service and enter a ZIP code to search Findhelp. Opening the link shares the ZIP code with that directory.</p>" +
    '<div class="bar">' +
    field("postal", "US ZIP code") +
    select("need", "Support", [
      "Food pantries",
      "Housing",
      "Health care",
      "Transportation",
      "Financial assistance",
    ]) +
    "</div>" +
    '<a id="finder" class="button" rel="noopener" target="_blank" hidden>Search Findhelp</a>' +
    "<h3>Disaster shelters</h3><p>Check FEMA’s national feed for shelters listed as open. Confirm current availability with local officials before traveling. Regular housing shelters are listed separately in Findhelp.</p>" +
    button("shelters", "Check FEMA listings") +
    '<p id="freshness" role="status"></p><div id="national" role="region" aria-label="FEMA shelter listings"></div>';
  panel.append(section);
  byId("postal").inputMode = "numeric";
  byId("postal").maxLength = 5;
  function change() {
    const paths = ["food/food-pantry", "housing", "health", "transit", "money"];
    const valid = /^[0-9]{5}$/.test(value("postal"));
    byId("finder").hidden = !valid;
    if (valid)
      byId("finder").href =
        "https://www.findhelp.org/" +
        paths[byId("need").selectedIndex] +
        "?postal=" +
        value("postal");
    else byId("finder").removeAttribute("href");
  }
  section.oninput = change;
  byId("shelters").onclick = async () => {
    const status = byId("freshness");
    const results = byId("national");
    results.replaceChildren();
    results.removeAttribute("tabindex");
    status.textContent = "Checking FEMA…";
    byId("shelters").disabled = true;
    try {
      const url =
        "https://gis.fema.gov/arcgis/rest/services/NSS/OpenShelters/MapServer/0/query?where=1%3D1&outFields=shelter_name,address,city,state,zip,shelter_status&returnGeometry=false&f=json";
      const response = await fetch(url, {
        cache: "no-store",
        credentials: "omit",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      const records = data.features
        .map((row) => row.attributes)
        .filter((row) => row.shelter_status === "OPEN" && row.shelter_name);
      records.sort((a, b) => String(a.state).localeCompare(String(b.state)));
      for (const row of records) {
        const card = document.createElement("article");
        card.className = "entry";
        const heading = document.createElement("h3");
        heading.textContent = row.shelter_name;
        const address = [row.address, row.city, row.state, row.zip]
          .filter(Boolean)
          .join(", ");
        card.append(heading, document.createTextNode(address));
        results.append(card);
      }
      if (records.length) results.tabIndex = 0;
      status.textContent =
        "FEMA returned " +
        records.length +
        " open listings nationwide at " +
        new Date().toLocaleString() +
        ". This is retrieval time. Status may lag." +
        (data.exceededTransferLimit ? " Partial results." : "");
    } catch {
      status.textContent =
        "Could not verify current listings. Call 211 for local referrals.";
    } finally {
      byId("shelters").disabled = false;
    }
  };
}

function accessiblePlaces(panel) {
  const places = [
    [
      "Washington Park",
      "Accessible restrooms and play area. Check the specific entrance for your destination.",
      "https://www.portland.gov/parks/washington-park",
      ["Restrooms", "Play areas"],
    ],
    [
      "Gabriel Park",
      "Accessible restroom, playground and picnic tables near SW 37th and Vermont.",
      "https://www.portland.gov/parks/gabriel-park",
      ["Restrooms", "Play areas", "Picnic areas"],
    ],
    [
      "Peninsula Park",
      "Accessible restroom and picnic area.",
      "https://www.portland.gov/parks/peninsula-park",
      ["Restrooms", "Picnic areas"],
    ],
    [
      "Oregon Zoo",
      "Marked parking by the main entrance. All-user restrooms at Entry Plaza. Some paths are steep. Check the accessibility map before visiting.",
      "https://www.oregonzoo.org/visit/accessibility",
      ["Restrooms", "Entrance parking"],
    ],
  ];
  const section = document.createElement("section");
  section.className = "panel";
  section.innerHTML =
    "<h2>Portland visitor access</h2><p>Checked December 12, 2026. Check the venue for closures, accessible entrances and current hours.</p>" +
    select("amenity", "I need", [
      "Restrooms",
      "Entrance parking",
      "Play areas",
      "Picnic areas",
    ]) +
    '<div id="venues"></div>';
  panel.append(section);
  function render() {
    byId("venues").innerHTML = places
      .filter((place) => place[3].includes(value("amenity")))
      .map(
        ([name, description, url]) =>
          '<article class="entry"><h3>' +
          link(url, name) +
          "</h3><p>" +
          description +
          "</p>" +
          link(
            "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(name + ", Portland, Oregon"),
            "Check directions",
          ) +
          "</article>",
      )
      .join("");
  }
  byId("amenity").onchange = render;
  render();
}

function paperworkFiles(panel) {
  const box = document.createElement("div");
  box.innerHTML =
    '<label>Load a plain text notice (.txt)<input id="documentFile" type="file" accept=".txt,text/plain"></label><p role="status" id="fileStatus"></p>';
  byId("notice").parentElement.before(box);
  byId("documentFile").onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const status = byId("fileStatus");
    try {
      if (!/\.txt$/i.test(file.name) || file.size > 64000) throw Error();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (!text.trim() || text.length > 16000 || text.includes("\0"))
        throw Error();
      if (
        value("notice") &&
        !confirm("Replace your current notice and checklist?")
      )
        return;
      byId("clearNotice").click();
      byId("notice").value = text;
      byId("extract").click();
      status.textContent =
        "Read locally. Compare the checklist with your original.";
    } catch {
      status.textContent =
        "Use UTF-8 plain text up to 16,000 characters. For a PDF or scan, paste the instructions instead.";
    }
  };
  byId("clearNotice").addEventListener(
    "click",
    () => (byId("fileStatus").textContent = ""),
  );
  const help = document.createElement("section");
  help.className = "panel";
  help.innerHTML =
    "<h2>US benefit guides</h2>" +
    select("benefits", "What do you need help with?", [
      "Food",
      "Rent",
      "Health insurance",
      "Utility bills",
      "Disability benefits",
    ]) +
    '<div id="benefitLink"></div>';
  panel.append(help);
  function guide() {
    const paths = [
      "food-help",
      "rental-housing-programs",
      "health-insurance",
      "help-with-energy-bills",
      "disability-services",
    ];
    byId("benefitLink").innerHTML = link(
      "https://www.usa.gov/" + paths[byId("benefits").selectedIndex],
      "Check eligibility and application steps on USA.gov",
    );
  }
  byId("benefits").onchange = guide;
  guide();
}

async function prepareOffline() {
  const status = document.getElementById("offlineState");
  try {
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    status.textContent =
      "Core tools saved for offline use. Download a copy of your plan before closing this tab.";
  } catch {
    status.textContent =
      "Offline setup unavailable. Use a secure browser and save a copy of any plan.";
  }
}
prepareOffline();
navigator.serviceWorker?.addEventListener("message", (event) => {
  if (event.data === "show-check-in") location.hash = "safereturn";
});

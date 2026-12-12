const byId = id => document.getElementById(id);
const form = document.querySelector("form");

function phone(input) {
  const value = input.value.trim();
  const normalized = value.replace(/[ ().-]/g, "");
  const valid = /^\+?[0-9]{7,15}$/.test(normalized);
  input.setCustomValidity(valid || (!input.required && !value)
    ? "" : "Use 7 to 15 digits with an optional leading + and no extension.");
  return valid ? normalized : "";
}

function render() {
  const owner = byId("owner").value.trim();
  const contact = byId("contact").value.trim();
  const primary = phone(byId("primary"));
  const backup = phone(byId("backup"));
  byId("contact").setCustomValidity(contact ? "" : "Enter a name or relationship.");
  byId("holder").textContent = owner;
  byId("ownerLabel").hidden = !owner;
  byId("person").textContent = contact || "Contact name";
  byId("number").textContent = primary || "Phone number";
  byId("fallback").hidden = !backup;
  byId("second").textContent = backup;

  const qr = byId("qr");
  qr.textContent = "Enter a phone number";
  if (primary) {
    const code = qrcode(0, "M");
    code.addData("tel:" + primary);
    code.make();
    qr.innerHTML = code.createSvgTag(5, 20);
  }

  // Fit the entire line on the printed card, including wide characters.
  let overflow = false;
  for (const line of document.querySelectorAll(".line")) {
    line.style.fontSize = "";
    if (line.scrollWidth > line.clientWidth) {
      const size = 5 * line.clientWidth / line.scrollWidth;
      line.style.fontSize = size + "cqw";
      if (size < 3.4) overflow = true;
    }
  }
  byId("warning").textContent = overflow ? "Shorten the name so it stays legible on paper." : "";
}

form.addEventListener("input", render);
form.addEventListener("reset", () => setTimeout(render, 0));
form.addEventListener("submit", event => {
  event.preventDefault();
  render();
  if (form.reportValidity() && !byId("warning").textContent) window.print();
});
window.addEventListener("pageshow", render);
window.addEventListener("resize", render);
render();

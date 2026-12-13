(function () {
  "use strict";

  // ---------- Nedräkning till julafton ----------
  function pad(n) { return String(n).padStart(2, "0"); }

  function tick() {
    var now = new Date();
    var year = now.getFullYear();
    var eve = new Date(year, 11, 24, 0, 0, 0);
    var afterChristmas = new Date(year, 11, 27, 0, 0, 0);
    var label = document.getElementById("countdown-label");
    var box = document.getElementById("countdown");

    if (now >= eve && now < afterChristmas) {
      box.classList.add("done");
      box.innerHTML = '<p class="today">Det är jul! God jul · ¡Feliz Navidad!</p>';
      label.textContent = "";
      return false;
    }
    if (now >= afterChristmas) eve = new Date(year + 1, 11, 24, 0, 0, 0);

    var s = Math.floor((eve - now) / 1000);
    document.getElementById("cd-days").textContent = Math.floor(s / 86400);
    document.getElementById("cd-hours").textContent = pad(Math.floor(s / 3600) % 24);
    document.getElementById("cd-mins").textContent = pad(Math.floor(s / 60) % 60);
    document.getElementById("cd-secs").textContent = pad(s % 60);
    return true;
  }
  if (tick()) {
    var timer = setInterval(function () { if (!tick()) clearInterval(timer); }, 1000);
  }

  // ---------- Hemlig tomte ----------
  var data = window.JULAFTON;
  var form = document.getElementById("tomte-form");
  var result = document.getElementById("tomte-result");
  var errorEl = document.getElementById("error");
  var pwInput = document.getElementById("password");
  var btn = document.getElementById("reveal-btn");
  var selected = null;

  if (!data || !data.people || !Object.keys(data.people).length) {
    document.getElementById("tomte-closed").hidden = false;
    return;
  }
  form.hidden = false;

  var whoEl = document.getElementById("who");
  Object.keys(data.people).forEach(function (name) {
    var opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    whoEl.appendChild(opt);
  });
  whoEl.addEventListener("change", function () {
    selected = whoEl.value || null;
    errorEl.textContent = "";
    if (selected) pwInput.focus();
  });

  function fromB64(s) {
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // Samma normalisering som i generate.mjs.
  function norm(s) { return s.normalize("NFC").trim().toLowerCase(); }

  async function unlock(giver, password) {
    var entry = data.people[giver];
    var enc = new TextEncoder();
    var subtle = window.crypto.subtle;
    var base = await subtle.importKey("raw", enc.encode(norm(password)), "PBKDF2", false, ["deriveKey"]);
    var key = await subtle.deriveKey(
      { name: "PBKDF2", salt: fromB64(entry.salt), iterations: data.iterations, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    var plain = await subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(entry.iv), additionalData: enc.encode(giver) },
      key,
      fromB64(entry.data)
    );
    return new TextDecoder().decode(plain).trim();
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errorEl.textContent = "";
    if (!selected) { errorEl.textContent = "Välj ditt namn först."; return; }
    if (!pwInput.value.trim()) { errorEl.textContent = "Skriv ditt lösenord."; pwInput.focus(); return; }
    if (!window.crypto || !window.crypto.subtle) {
      errorEl.textContent = "Din webbläsare stöds inte. Prova en annan, eller be om hjälp.";
      return;
    }

    btn.disabled = true;
    btn.textContent = "Tomten letar…";
    try {
      var receiver = await unlock(selected, pwInput.value);
      document.getElementById("result-giver").textContent = selected;
      document.getElementById("result-receiver").textContent = receiver + "!";
      form.hidden = true;
      result.hidden = false;
      pwInput.value = "";
    } catch (err) {
      errorEl.textContent = "Fel lösenord för " + selected + ". Kolla meddelandet du fick och försök igen.";
      pwInput.select();
    } finally {
      btn.disabled = false;
      btn.textContent = "Visa min mottagare";
    }
  });

  document.getElementById("hide-btn").addEventListener("click", function () {
    result.hidden = true;
    form.hidden = false;
    document.getElementById("result-receiver").textContent = "";
  });
})();

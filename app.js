"use strict";

const themeToggle = document.querySelector("#theme-toggle");
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const themeKey = "trackit-theme";
let themePreference;
try {
  const saved = localStorage.getItem(themeKey);
  if (saved === "light" || saved === "dark") themePreference = saved;
} catch {
  // Use the device setting when browser storage is unavailable.
}

function applyTheme() {
  const theme = themePreference ?? (systemTheme.matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute("aria-checked", String(theme === "dark"));
  const appearance = document.querySelector("#profile-appearance");
  if (appearance) appearance.value = themePreference ?? "";
}

function setThemePreference(theme) {
  themePreference = theme || undefined;
  try {
    if (themePreference) localStorage.setItem(themeKey, themePreference);
    else localStorage.removeItem(themeKey);
  } catch {
    // Keep the selection for the current page session.
  }
  applyTheme();
}

themeToggle.addEventListener("click", () => {
  setThemePreference(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});
systemTheme.addEventListener("change", applyTheme);
applyTheme();
themeToggle.hidden = false;

const main = document.querySelector("main");
const headerClock = document.querySelector("#trackit-clock");
const clockFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit"
});

function updateHeaderClock() {
  const now = new Date();
  headerClock.dateTime = now.toISOString();
  headerClock.textContent = clockFormat.format(now);
  window.setTimeout(updateHeaderClock, 60000 - (now.getTime() % 60000));
}

updateHeaderClock();

const categories = ["Electronics", "Bags", "Keys", "Accessories", "Other"];
const sample = [
  { id: "headphones", type: "Found", name: "Wireless headphones", category: "Electronics", location: "Public library", date: "2026-11-24", description: "Black over-ear headphones found near the reading area. Share a distinguishing detail if they might be yours.", imageId: "headphones" },
  { id: "backpack", type: "Lost", name: "Navy backpack", category: "Bags", location: "Milwaukee Intermodal Station, Milwaukee, WI", date: "2026-11-23", description: "Navy backpack with a small reflective zipper pull, last seen by the benches in the waiting area.", imageId: "30202" },
  { id: "keys", type: "Found", name: "Keys on a green lanyard", category: "Keys", location: "Riverside Park · Main entrance", date: "2026-11-22", description: "A set of keys on a green lanyard was found near the main entrance. Describe the keychain to help confirm ownership.", imageId: "keys" }
];
const samplePhotoCredits = {
  headphones: { author: "Digitalpush", source: "https://commons.wikimedia.org/wiki/File:Sony-WH-1000XM3-kabellose-Bluetooth-Noise-Cancelling-Kopfhoerer.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" },
  keys: { author: "Alejandro Navarro López", source: "https://commons.wikimedia.org/wiki/File:Llaves_casa.jpg", license: "CC0 1.0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/" }
};
const storageKey = "trackit-prototype-v1";
let state = { reports: [], threads: {} };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && Array.isArray(saved.reports) && saved.threads) {
    state = {
      ...saved,
      reports: saved.reports.map(({ location, ...item }) => ({
        ...item,
        publicArea: item.publicArea ?? "",
        privateLocation: item.privateLocation ?? location ?? ""
      }))
    };
  }
} catch {
  // The prototype can still run for this page session if browser storage is unavailable.
}

function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    return "";
  } catch (error) {
    if (error.name === "QuotaExceededError") return "Storage is full. Try again with a smaller photo or without a photo.";
    state = next;
    return "Browser storage is unavailable. This change will last until you close or reload this page.";
  }
}

const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const formatDate = value => new Date(value + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const icon = symbol => `<span class="icon" aria-hidden="true">${symbol}</span>`;
const all = () => [...state.reports, ...sample, ...sampleCatalog];
const claimFor = item => state.claims?.[item.id];
const isClosed = item => item.resolved || claimFor(item)?.status === "Returned";
const publicArea = item => item.publicArea ?? item.location ?? "";
const areaLabel = item => publicArea(item) || "Area not shared";
const badge = item => `<span class="badge ${isClosed(item) ? "resolved" : item.type.toLowerCase()}">${claimFor(item)?.status === "Returned" ? "Returned" : item.resolved ? "Resolved" : item.type}</span>`;
const button = (url, label, style = "") => `<a class="btn ${style}" href="#${url}">${label}</a>`;
const heading = (title, subtitle) => `<div class="intro"><h1 class="page-title">${title}</h1><p class="muted">${subtitle}</p></div>`;

function googleMapsUrl(location) {
  const url = new URL("https://www.google.com/maps/search/");
  url.search = new URLSearchParams({ api: "1", query: location.trim() });
  return url.href;
}

function photo(item, className = "") {
  const lazy = className ? "" : ' loading="lazy"';
  if (/^(?:[0-9]+|headphones|keys)$/.test(item.imageId || "")) {
    return `<img class="${className} sample-photo" src="sample-images/${item.imageId}.webp?v=2" alt="Sample photo of ${safe(item.name)}" decoding="async"${lazy}>`;
  }
  return /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(item.photo || "")
    ? `<img class="${className}" src="${item.photo}" alt="Photo of ${safe(item.name)}"${lazy}>` : "";
}

function card(item, fromSearch = false) {
  const image = photo(item);
  return `<a class="listing" href="#item/${item.id}${fromSearch ? "/search" : ""}">
    <div class="listing-media">
      ${image || '<span class="listing-no-photo">No photo available</span>'}
      ${badge(item)}
    </div>
    <h3>${safe(item.name)}</h3><p>${safe(areaLabel(item))}</p><p><small>${formatDate(item.date)}${item.imageId ? " · Sample listing" : ""}</small></p>
  </a>`;
}

function home() {
  const actions = [
    ["report/lost", "Report Lost Item", "Tell us what went missing.", "21189"],
    ["report/found", "Report Found Item", "Help return something you found.", "42073"],
    ["reports", "My Reports", "Check your reports and claim status."]
  ];
  const recent = all().filter(item => !isClosed(item)).slice(0, 3);
  main.innerHTML = `<section class="hero">
    <div><p class="eyebrow">Lost &amp; Found</p>
    <h1>Lost something?<br><span>Let’s find it.</span></h1>
    <p>Search lost and found listings by item name or public area.</p>
    <form id="home-search" class="home-search" role="search" aria-label="Search TrackIt listings">
      <input type="search" name="query" aria-label="Item or public area" placeholder="e.g. Navy backpack" maxlength="150" enterkeyhint="search">
      <button type="submit" class="btn primary">Search items</button>
    </form></div>
    <img src="trackit.webp" alt="">
    </section>
    <section><div class="section-head"><h2>Report or track an item</h2></div>
    <div class="grid">${actions.map(([url, title, text, imageId]) => `<a class="action" href="#${url}">
      ${imageId ? `<span class="icon action-photo" aria-hidden="true"><img src="sample-images/${imageId}.webp?v=2" alt="" width="58" height="58"></span>` : icon("☷")}
      <h3>${title}</h3><p>${text}</p>
    </a>`).join("")}</div></section>
    <section><div class="section-head"><h2>Recent listings</h2><a class="text-link" href="#search/all">View all items</a></div>
    <div class="grid">${recent.length ? recent.map(item => card(item)).join("") : '<p class="panel empty muted">There are no open listings yet.</p>'}</div></section>`;
  main.querySelector("#home-search").addEventListener("submit", event => {
    event.preventDefault();
    Object.assign(searchFilters, defaultSearchFilters, { query: event.currentTarget.elements.query.value.trim() });
    location.hash = "search";
  });
}

function options() {
  return categories.map(category => `<option>${category}</option>`).join("");
}

const allowedPhotoTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const validPhoto = file => allowedPhotoTypes.includes(file.type) && file.size <= 1048576;
let reportPreviewUrl;
function releaseReportPreview() {
  if (reportPreviewUrl) URL.revokeObjectURL(reportPreviewUrl);
  reportPreviewUrl = undefined;
}

function report(kind) {
  const type = kind === "found" ? "Found" : "Lost";
  const today = new Date();
  const maxDate = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(value => String(value).padStart(2, "0")).join("-");
  main.innerHTML = `<section class="narrow">${heading(`Report ${type} Item`, "Include details that can help someone recognize the item.")}
    <form class="panel">
      <div class="form-grid">
        <label>Item name<input name="name" required maxlength="80" placeholder="e.g. Navy backpack"></label>
        <label>Category<select name="category" required><option value="">Choose a category</option>${options()}</select></label>
        <div>
          <label>Public area (optional)<input name="publicArea" maxlength="100" placeholder="e.g. Bay View, Milwaukee" aria-describedby="location-hint"></label>
          <small id="location-hint" class="location-hint">Use a neighborhood or city. This area can appear in listings and on the map.</small>
          ${type === "Lost" ? '<a id="location-preview" class="text-link map-link" target="_blank" rel="noopener noreferrer" hidden>Check public area on Google Maps</a>' : ""}
        </div>
        <label>Date ${type.toLowerCase()}<input name="date" type="date" required max="${maxDate}"></label>
        <label class="wide">Private exact location (optional)<input name="privateLocation" maxlength="100" autocomplete="off" placeholder="e.g. Address, room number, or pickup spot"><small>Saved in this browser for your own reference.</small></label>
        <label class="wide">Public description<textarea name="description" rows="4" required maxlength="1000" placeholder="Color, brand, or distinguishing features"></textarea><small>Keep addresses and pickup details in the private field.</small></label>
        <div class="wide">
          <label>Photo (optional)<input name="photo" type="file" accept="${allowedPhotoTypes.join(",")}" aria-describedby="photo-hint"></label>
          <small class="location-hint" id="photo-hint">JPEG, PNG, WebP, or GIF up to 1 MB.</small>
          <div class="report-photo-preview" hidden>
            <img alt="Selected item photo">
            <button type="button" class="btn secondary">Remove photo</button>
          </div>
          <p class="error" id="photo-error" role="alert"></p>
        </div>
      </div>
      <p class="error report-submit-error" role="alert"></p>
      <div class="actions"><button type="submit" class="btn primary">Submit report</button>${button("home", "Cancel", "secondary")}</div>
    </form></section>`;
  const form = main.querySelector("form");
  const photoField = form.elements.photo;
  const photoPreview = form.querySelector(".report-photo-preview");
  const photoImage = photoPreview.querySelector("img");
  const photoError = form.querySelector("#photo-error");
  const updatePhoto = () => {
    releaseReportPreview();
    photoPreview.hidden = true;
    photoImage.removeAttribute("src");
    photoError.textContent = "";
    const file = photoField.files[0];
    if (!file) return;
    if (!validPhoto(file)) {
      photoField.value = "";
      photoError.textContent = "Choose a supported image no larger than 1 MB.";
      return;
    }
    reportPreviewUrl = URL.createObjectURL(file);
    photoImage.src = reportPreviewUrl;
    photoPreview.hidden = false;
  };
  photoField.addEventListener("change", updatePhoto);
  photoPreview.querySelector("button").addEventListener("click", () => {
    photoField.value = "";
    updatePhoto();
    photoField.focus();
  });
  if (type === "Lost") {
    const locationField = form.elements.publicArea;
    const preview = form.querySelector("#location-preview");
    const updatePreview = () => {
      const location = locationField.value.trim();
      preview.hidden = !location;
      if (location) preview.href = googleMapsUrl(location);
      else preview.removeAttribute("href");
    };
    locationField.addEventListener("input", updatePreview);
    updatePreview();
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const fields = new FormData(form);
    const error = form.querySelector(".report-submit-error");
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const item = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), type };
    for (const key of ["name", "category", "date", "description"]) {
      item[key] = fields.get(key).trim();
      if (!item[key]) {
        error.textContent = "Fill in all required fields.";
        form.elements[key].focus();
        return;
      }
    }
    item.publicArea = fields.get("publicArea").trim();
    item.privateLocation = fields.get("privateLocation").trim();
    const file = fields.get("photo");
    if (file.name && !validPhoto(file)) {
      photoError.textContent = "Choose a supported image no larger than 1 MB.";
      photoField.focus();
      return;
    }
    error.textContent = "";
    submit.disabled = true;
    submit.textContent = "Saving report…";
    try {
      if (file.size) {
        item.photo = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      if (!form.isConnected) return;
      const notice = save({ ...state, reports: [item, ...state.reports] });
      if (notice && state.reports[0] !== item) { error.textContent = notice; return; }
      confirmationNotice = notice;
      location.hash = `submitted/${item.id}`;
    } catch {
      error.textContent = "The photo could not be read. Choose another photo and try again.";
    } finally {
      submit.disabled = false;
      submit.textContent = "Submit report";
    }
  });
}

let confirmationNotice = "";
function submitted(item) {
  main.innerHTML = `<section class="panel narrow">${icon("✓")}${heading("Report submitted", `Your ${item.type.toLowerCase()} report for <strong>${safe(item.name)}</strong> has been added to the listings.`)}
    ${confirmationNotice ? `<p role="status">${safe(confirmationNotice)}</p>` : ""}
    <div class="actions">${button(`item/${item.id}`, "View this report", "primary")}${printReportButton()}${button("reports", "View My Reports", "secondary")}${button("home", "Back to Home", "secondary")}</div></section>`;
  addPrintReport(item);
}

function printReportButton() {
  return '<button class="btn secondary" type="button" id="print-report">Print or save as PDF</button>';
}

function addPrintReport(item) {
  main.insertAdjacentHTML("beforeend", `<article class="report-print">
    <header><p>TrackIt · Lost &amp; Found</p><h1>${item.type} item report</h1></header>
    <h2>${safe(item.name)}</h2>
    <dl>
      <div><dt>Category</dt><dd>${safe(item.category)}</dd></div>
      <div><dt>Status</dt><dd>${isClosed(item) ? "Closed" : "Open"}</dd></div>
      <div><dt>Date ${item.type.toLowerCase()}</dt><dd>${formatDate(item.date)}</dd></div>
      <div><dt>Public area</dt><dd>${safe(areaLabel(item))}</dd></div>
    </dl>
    <h3>Description</h3><p class="description">${safe(item.description)}</p>
    ${photo(item, "report-print-photo")}
    <footer>Report reference: ${safe(item.id)}</footer>
  </article>`);
  const printButton = main.querySelector("#print-report");
  printButton.addEventListener("click", async () => {
    const image = main.querySelector(".report-print-photo");
    printButton.disabled = true;
    try {
      if (image) await image.decode().catch(() => {});
      if (printButton.isConnected) window.print();
    } finally {
      printButton.disabled = false;
    }
  });
}

const defaultSearchFilters = { query: "", type: "", category: "", recent: false, sort: "best", page: 1 };
const searchFilters = { ...defaultSearchFilters };
const searchPageSize = 12;

function normalizeSearch(value) {
  return (value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function matchScore(item, query, words) {
  const name = normalizeSearch(item.name);
  const category = normalizeSearch(item.category);
  const area = normalizeSearch(publicArea(item));
  const description = normalizeSearch(item.description);
  let score = 0;
  for (const word of words) {
    if (name.includes(word)) score += 4;
    else if (category.includes(word)) score += 3;
    else if (area.includes(word)) score += 2;
    else if (description.includes(word)) score += 1;
    else return -1;
  }
  return score + (query && name.includes(query) ? 5 : 0);
}

function search() {
  main.innerHTML = `${heading("Search Items", "Search by item name, description, or public area.")}
    <form class="search-tools panel" role="search" aria-label="Search listings">
      <label>Search listings<input type="search" name="query" enterkeyhint="search" autocomplete="off" maxlength="150" placeholder="e.g. black backpack or Milwaukee"></label>
      <fieldset class="search-types"><legend>Report type</legend>
        ${[["", "All"], ["Lost", "Lost"], ["Found", "Found"]].map(([value, label]) =>
          `<label class="search-chip"><input type="radio" name="type" value="${value}"><span>${label}</span></label>`).join("")}
      </fieldset>
      <div class="search-options">
        <label>Category<select name="category"><option value="">All categories</option>${options()}</select></label>
        <label class="search-chip recent-chip"><input type="checkbox" name="recent"><span>Last 7 days</span></label>
      </div>
    </form>
    <div class="search-summary"><p id="result-count" role="status" class="muted"></p>
      <label>Sort <select name="sort"><option value="best">Best match</option><option value="newest">Newest date</option><option value="oldest">Oldest date</option></select></label>
      <button type="button" class="btn secondary" id="clear-search">Clear search</button>
    </div>
    <div id="results" class="grid"></div>
    <div class="search-pages" role="group" aria-label="Search result pages" hidden>
      <button type="button" class="btn secondary" id="search-previous">Previous</button>
      <span id="search-page-label"></span>
      <button type="button" class="btn secondary" id="search-next">Next</button>
    </div>`;
  const queryInput = main.querySelector('[name="query"]');
  const categorySelect = main.querySelector('[name="category"]');
  const recentInput = main.querySelector('[name="recent"]');
  const sortSelect = main.querySelector('[name="sort"]');
  const types = [...main.querySelectorAll('[name="type"]')];
  const clear = main.querySelector("#clear-search");
  const pages = main.querySelector(".search-pages");
  const previous = main.querySelector("#search-previous");
  const next = main.querySelector("#search-next");
  const count = main.querySelector("#result-count");
  const update = () => {
    const query = normalizeSearch(searchFilters.query);
    const words = query ? [...new Set(query.split(" "))] : [];
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 6);
    const matches = all().filter(item => !isClosed(item)
      && (!searchFilters.type || item.type === searchFilters.type)
      && (!searchFilters.category || item.category === searchFilters.category)
      && (!searchFilters.recent || new Date(item.date + "T00:00:00") >= cutoff))
      .map(item => ({ item, score: words.length ? matchScore(item, query, words) : 0 }))
      .filter(result => result.score >= 0)
      .sort((a, b) => {
        if (searchFilters.sort === "oldest") return a.item.date.localeCompare(b.item.date);
        const relevance = searchFilters.sort === "best" ? b.score - a.score : 0;
        return relevance || b.item.date.localeCompare(a.item.date);
      });
    const filtered = Boolean(searchFilters.type || searchFilters.category || searchFilters.recent);
    const pageCount = Math.max(1, Math.ceil(matches.length / searchPageSize));
    searchFilters.page = Math.min(searchFilters.page, pageCount);
    const start = (searchFilters.page - 1) * searchPageSize;
    const visible = matches.slice(start, start + searchPageSize);
    count.textContent = pageCount > 1 ? `Showing ${start + 1}–${start + visible.length} of ${matches.length} results`
      : `${matches.length} ${matches.length === 1 ? "result" : "results"}`;
    main.querySelector("#results").innerHTML = visible.length ? visible.map(({ item }) => card(item, true)).join("") : `<div class="panel empty search-empty"><h2>No matching items</h2><p class="muted">${filtered ? "Try a broader search or remove a filter." : "Try fewer words, an item name, or a nearby neighborhood."}</p><div class="actions">${button("report/lost", "Report a lost item", "secondary")}</div></div>`;
    pages.hidden = pageCount < 2;
    previous.disabled = searchFilters.page === 1;
    next.disabled = searchFilters.page === pageCount;
    main.querySelector("#search-page-label").textContent = `Page ${searchFilters.page} of ${pageCount}`;
    clear.disabled = !(searchFilters.query || filtered || searchFilters.sort !== defaultSearchFilters.sort);
  };
  const syncControls = () => {
    queryInput.value = searchFilters.query;
    categorySelect.value = searchFilters.category;
    recentInput.checked = searchFilters.recent;
    sortSelect.value = searchFilters.sort;
    types.forEach(input => { input.checked = input.value === searchFilters.type; });
  };
  for (const control of [queryInput, categorySelect, recentInput, sortSelect, ...types]) {
    control.addEventListener(control === queryInput ? "input" : "change", () => {
      searchFilters[control.name] = control === recentInput ? control.checked : control.value;
      searchFilters.page = 1;
      update();
    });
  }
  for (const [control, direction] of [[previous, -1], [next, 1]]) {
    control.addEventListener("click", () => {
      searchFilters.page += direction;
      update();
      count.tabIndex = -1;
      count.focus();
    });
  }
  main.querySelector(".search-tools").addEventListener("submit", event => {
    event.preventDefault();
    const count = main.querySelector("#result-count");
    count.tabIndex = -1;
    count.focus();
  });
  clear.addEventListener("click", () => {
    Object.assign(searchFilters, defaultSearchFilters);
    syncControls();
    main.querySelector("#result-count").setAttribute("tabindex", "-1");
    main.querySelector("#result-count").focus();
    update();
  });
  syncControls();
  update();
}

function profileInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase() || "TI";
}

function updateHeaderZip() {
  const link = document.querySelector("#header-zip");
  link.hidden = !state.zipCode;
  link.textContent = state.zipCode ? `ZIP ${state.zipCode}` : "";
}

let signupNotice = "";

async function accountRequest(action, data = {}) {
  const response = await fetch(`/api/account/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Start the TrackIt server to use accounts.");
  }
  if (!response.ok) throw new Error(result.error || "The account request could not be completed.");
  return result.account;
}

function account(signingIn) {
  const viaServer = location.protocol !== "file:";
  main.innerHTML = `<section class="narrow">
    <a class="text-link" href="#profile">Back to Profile</a>
    ${heading(signingIn ? "Sign in to TrackIt" : "Create a TrackIt account", "Use an email address and password to access your local TrackIt account.")}
    <div id="account-content" class="panel">
      ${viaServer ? "" : `<div class="account-preview-notice">
        <p class="muted">You’re viewing the file preview. Open the local server to fill out this form.</p>
        <a class="btn primary" href="http://127.0.0.1:8000/#account${signingIn ? "/signin" : ""}">Open the working account form</a>
        <details><summary>Server setup</summary><p>From the TrackIt prototype folder, run <code>python server.py</code>.</p></details>
      </div>`}
      <form class="signup-form account-form" aria-describedby="account-note">
        <fieldset${viaServer ? "" : " disabled"}>
          <legend>${signingIn ? "Sign-in details" : "Account details"}</legend>
          ${signingIn ? "" : `<label>Display name<input name="displayName" autocomplete="nickname" maxlength="40" required placeholder="e.g. Alex Morgan" value="${safe(state.displayName)}"></label>`}
          <label>Email address<input type="email" name="email" autocomplete="username" maxlength="254" required placeholder="you@example.com" value="${safe(state.signupEmail)}"></label>
          <label for="account-password">Password</label>
          <div class="account-password">
            <input id="account-password" type="password" name="password" autocomplete="${signingIn ? "current-password" : "new-password"}" maxlength="128"${signingIn ? "" : ' minlength="12" aria-describedby="account-password-hint"'} required>
            <button type="button" class="btn secondary" id="account-password-toggle" aria-controls="account-password${signingIn ? "" : " account-confirm-password"}">Show password</button>
          </div>
          ${signingIn ? "" : `<small id="account-password-hint">Use at least 12 characters.</small>
            <label>Confirm password<input id="account-confirm-password" type="password" name="confirmation" autocomplete="new-password" maxlength="128" required aria-describedby="account-password-error"></label>
            <p class="error" id="account-password-error" role="alert"></p>`}
        </fieldset>
        <p class="muted" id="account-note">Your account is saved on the local TrackIt server. Reports and claims stay in the browser where you created them.</p>
        <p class="error" role="alert"></p>
        <div class="actions"><button class="btn primary" type="submit"${viaServer ? "" : " disabled"}>${signingIn ? "Sign in" : "Create account"}</button>
          ${button(signingIn ? "account" : "account/signin", signingIn ? "Create an account" : "Sign in instead", "secondary")}</div>
      </form>
    </div>
  </section>`;
  if (!viaServer) return;
  const content = main.querySelector("#account-content");
  const form = content.querySelector("form");
  const password = form.elements.password;
  const confirmation = form.elements.confirmation;
  const confirmError = form.querySelector("#account-password-error");
  const toggle = form.querySelector("#account-password-toggle");
  toggle.addEventListener("click", () => {
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    if (confirmation) confirmation.type = password.type;
    toggle.textContent = show ? "Hide password" : "Show password";
  });
  if (confirmation) {
    const clearMismatch = () => {
      confirmError.textContent = "";
      confirmation.removeAttribute("aria-invalid");
    };
    password.addEventListener("input", clearMismatch);
    confirmation.addEventListener("input", clearMismatch);
  }
  const showAccount = (user, message = "") => {
    if (!content.isConnected) return;
    main.querySelector("h1").textContent = "Your TrackIt account";
    document.title = "Your TrackIt account | TrackIt";
    content.innerHTML = `<h2>${safe(user.name)}</h2><p class="muted">${safe(user.email)}</p>
      <p class="message-status" role="status">${safe(message || "You’re signed in.")}</p>
      <p class="error" role="alert"></p>
      <div class="actions">${button("profile", "Open Profile", "primary")}<button type="button" class="btn secondary" id="account-signout">Sign out</button></div>`;
    if (message) {
      const status = content.querySelector(".message-status");
      status.tabIndex = -1;
      status.focus();
    }
    const signout = content.querySelector("#account-signout");
    signout.addEventListener("click", async () => {
      signout.disabled = true;
      try {
        await accountRequest("signout");
        if (content.isConnected) {
          if (location.hash === "#account/signin") account(true);
          else location.hash = "account/signin";
        }
      } catch (error) {
        content.querySelector(".error").textContent = error.message;
        signout.disabled = false;
      }
    });
  };
  const errorLine = form.querySelector(":scope > .error");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const name = form.elements.displayName?.value.trim();
    if (!signingIn && !name) {
      errorLine.textContent = "Enter a display name.";
      form.elements.displayName.focus();
      return;
    }
    if (confirmation && password.value !== confirmation.value) {
      confirmError.textContent = "The passwords don’t match.";
      confirmation.setAttribute("aria-invalid", "true");
      confirmation.focus();
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    errorLine.textContent = "";
    try {
      const user = await accountRequest(signingIn ? "signin" : "create", {
        name, email: form.elements.email.value.trim(), password: password.value
      });
      showAccount(user, signingIn ? "Signed in." : "Account created. You’re signed in.");
    } catch (error) {
      errorLine.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  accountRequest("session").then(user => {
    if (user && form.isConnected) showAccount(user);
  }).catch(() => {});
}

function signup() {
  const hasSignup = Boolean(state.signupEmail);
  main.innerHTML = `<section class="narrow">
    <a class="text-link" href="#profile">Back to Profile</a>
    ${heading(hasSignup ? "Sign-up details" : "Sign up for TrackIt", hasSignup ? "Update the name and email saved with your profile." : "Create a profile to keep your TrackIt details in one place.")}
    <form class="panel signup-form" aria-describedby="signup-note">
      <label>Display name<input name="displayName" autocomplete="nickname" maxlength="40" required placeholder="e.g. Alex M." value="${safe(state.displayName)}"></label>
      <label>Email address<input type="email" name="email" autocomplete="email" maxlength="254" required value="${safe(state.signupEmail)}" placeholder="you@example.com"></label>
      <p class="muted" id="signup-note">Your profile and email are saved in this browser. This form is separate from the email updates signup.</p>
      <p class="error" role="alert"></p>
      <div class="actions"><button type="submit" class="btn primary">${hasSignup ? "Save changes" : "Sign up"}</button>${button("profile", "Cancel", "secondary")}</div>
    </form>
    <p><a class="text-link" href="#account">Create an account with a password</a></p>
  </section>`;
  const form = main.querySelector(".signup-form");
  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = form.elements.displayName;
    const email = form.elements.email;
    const error = form.querySelector(".error");
    const displayName = name.value.trim();
    if (!displayName) {
      error.textContent = "Enter a display name.";
      name.focus();
      return;
    }
    if (!email.reportValidity()) return;
    const next = { ...state, displayName, signupEmail: email.value.trim() };
    const notice = save(next);
    if (state !== next) {
      error.textContent = notice;
      return;
    }
    signupNotice = notice || (hasSignup ? "Sign-up details saved." : "Sign-up complete. Your profile is ready.");
    location.hash = "profile";
  });
}

function profile() {
  const displayName = state.displayName || "";
  const zipCode = state.zipCode || "";
  const profileForm = (creating = false) => `<form id="profile-name-form" class="profile-name-form">
    <label>Display name<input name="displayName" autocomplete="nickname" maxlength="40" required placeholder="e.g. Alex M." aria-describedby="profile-name-hint" value="${safe(displayName)}"></label>
    <div class="row profile-name-meta"><small id="profile-name-hint">Use a first name or nickname.</small><small id="profile-name-count" aria-hidden="true"></small></div>
    <label>ZIP code (optional)<input name="zipCode" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="[0-9]{5}" placeholder="e.g. 53202" aria-describedby="profile-zip-hint" value="${safe(zipCode)}"></label>
    <small id="profile-zip-hint">Enter a 5-digit U.S. ZIP code to show it beside the clock on this device.</small>
    <p class="error" id="profile-name-error" role="alert"></p>
    <div class="profile-form-actions"><button class="btn primary">${creating ? "Create profile" : "Save changes"}</button>
      ${creating ? "" : '<button type="button" class="btn secondary" id="cancel-profile-edit">Cancel</button>'}</div>
  </form>`;
  const namePreview = `<div class="profile-identity profile-preview">
    <span class="profile-avatar" id="profile-preview-initials" aria-hidden="true">TI</span>
    <div><h2 id="profile-preview-name">Your display name</h2><p>Profile preview</p></div>
  </div>`;
  const openReports = state.reports.filter(item => !isClosed(item)).length;
  const activeClaims = all().filter(item => ["Requested", "Pickup arranged", "Shipped"].includes(claimFor(item)?.status)).length;
  main.innerHTML = `<section class="narrow">
    <h1 class="page-title">${displayName ? "Profile" : "Create your profile"}</h1>
    ${displayName ? `<div class="profile-identity profile-summary"><span class="profile-avatar" aria-hidden="true">${safe(profileInitials(displayName))}</span>
      <div><h2 data-profile-name>${safe(displayName)}</h2><p>Display name</p></div>
      <button type="button" class="btn secondary" id="edit-profile" aria-expanded="false" aria-controls="profile-editor">Edit profile</button>
    </div>
    <div id="profile-editor" class="panel profile-setup" hidden>
      ${namePreview}
      <div>${profileForm()}<p class="muted profile-storage-note">Changes are saved in this browser.</p></div>
    </div>` : `<div class="panel profile-setup">
      ${namePreview}
      <div>${profileForm(true)}<p class="muted profile-storage-note">Your profile is saved in this browser.</p><p class="profile-storage-note"><a class="text-link" href="#signup">Sign up with an email address</a></p></div>
    </div>`}
    <p class="message-status" id="profile-status" role="status">${safe(signupNotice)}</p>
    <section class="panel profile-panel"><h2>Your activity</h2>
      <dl class="profile-activity">
        <div><dt>Open reports</dt><dd>${openReports}</dd></div>
        <div><dt>Claims in progress</dt><dd>${activeClaims}</dd></div>
      </dl>
      <a class="text-link" href="#reports">View My Reports and claims</a>
    </section>
    <section class="panel profile-panel"><h2>Settings</h2>
      <p><a class="text-link" href="#account">Create an account or sign in</a></p>
      ${displayName ? `<p><a class="text-link" href="#signup">${state.signupEmail ? "Manage sign-up details" : "Sign up with an email address"}</a></p>` : ""}
      <details class="location-settings"><summary>Location privacy</summary>
        <p>Listings and maps use the public area you choose. Exact locations are saved in this browser for your reference. To review a location, open a listing in My Reports and select Manage report location.</p>
      </details>
      <details class="location-settings"><summary>Appearance</summary>
        <label>Theme<select id="profile-appearance"><option value="">Device setting</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      </details>
    </section>
  </section>`;
  signupNotice = "";
  const form = main.querySelector("#profile-name-form");
  const nameField = form.elements.displayName;
  const zipField = form.elements.zipCode;
  const error = main.querySelector("#profile-name-error");
  const updateName = () => {
    const name = nameField.value.trim();
    main.querySelector("#profile-name-count").textContent = `${nameField.value.length} / ${nameField.maxLength}`;
    main.querySelector("#profile-preview-initials").textContent = profileInitials(name);
    main.querySelector("#profile-preview-name").textContent = name || "Your display name";
  };
  nameField.addEventListener("input", () => {
    error.textContent = "";
    nameField.removeAttribute("aria-invalid");
    updateName();
  });
  zipField.addEventListener("input", () => { error.textContent = ""; });
  updateName();
  const edit = main.querySelector("#edit-profile");
  if (edit) {
    const editor = main.querySelector("#profile-editor");
    const closeEditor = () => {
      editor.hidden = true;
      edit.setAttribute("aria-expanded", "false");
      nameField.value = displayName;
      zipField.value = zipCode;
      error.textContent = "";
      nameField.removeAttribute("aria-invalid");
      updateName();
      edit.focus();
    };
    edit.addEventListener("click", () => {
      if (!editor.hidden) { closeEditor(); return; }
      main.querySelector("#profile-status").textContent = "";
      editor.hidden = false;
      edit.setAttribute("aria-expanded", "true");
      nameField.focus();
    });
    main.querySelector("#cancel-profile-edit").addEventListener("click", closeEditor);
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameField.value.trim();
    const zip = zipField.value.trim();
    if (!name) {
      error.textContent = "Enter a display name.";
      nameField.setAttribute("aria-invalid", "true");
      nameField.focus();
      return;
    }
    if (zip && !/^[0-9]{5}$/.test(zip)) {
      error.textContent = "Enter a 5-digit ZIP code.";
      zipField.focus();
      return;
    }
    if (name === displayName && zip === zipCode) {
      edit.click();
      return;
    }
    const next = { ...state, displayName: name, zipCode: zip };
    const notice = save(next);
    if (state !== next) {
      error.textContent = notice;
      return;
    }
    updateHeaderZip();
    profile();
    const feedback = main.querySelector("#profile-status");
    feedback.textContent = notice || (displayName ? "Profile changes saved." : "Profile created.");
    feedback.tabIndex = -1;
    feedback.focus();
  });
  const appearance = main.querySelector("#profile-appearance");
  appearance.value = themePreference ?? "";
  appearance.addEventListener("change", () => setThemePreference(appearance.value));
}

let reportFilter = "all";
function reports() {
  const claims = all().filter(claimFor).sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));
  const groups = {
    all: state.reports,
    open: state.reports.filter(item => !isClosed(item)),
    closed: state.reports.filter(isClosed)
  };
  const newReportActions = `<div class="actions">${button("report/lost", "Report Lost Item", "primary")}${button("report/found", "Report Found Item", "secondary")}</div>`;
  main.innerHTML = `<div class="reports-header">
      ${heading("My Reports", "Manage the items you’ve reported and follow your claims.")}
      ${groups.all.length ? newReportActions : ""}
    </div>
    <div class="reports-layout">
      <section class="panel reports-panel" aria-labelledby="submitted-reports">
        <h2 id="submitted-reports">Submitted reports</h2>
        ${groups.all.length ? `<div class="report-filters" role="group" aria-label="Filter by report status">
          ${Object.entries(groups).map(([key, items]) => `<button type="button" class="btn secondary" data-report-filter="${key}" aria-pressed="false">${key[0].toUpperCase() + key.slice(1)} <span>(${items.length})</span></button>`).join("")}
        </div>
        <p id="report-filter-status" class="report-filter-status" role="status"></p>
        <div id="personal-reports" class="threads"></div>` : `<div class="reports-intro">${icon("⊕")}
          <h3>No reports yet</h3><p class="muted">Lost something or found an item? Submit a report and track its status here.</p>
          ${newReportActions}
        </div>`}
      </section>
      <section class="panel reports-panel" aria-labelledby="item-claims">
        <h2 id="item-claims">Item claims</h2>
        <div class="threads">${claims.length ? claims.map(item => `<a class="listing report-entry" href="#claim/${safe(item.id)}"><div class="row"><h3>${safe(item.name)}</h3><span class="badge ${isClosed(item) ? "resolved" : ""}">${safe(claimFor(item).status)}</span></div><span class="text-link">View claim</span></a>`).join("") : `<div class="reports-intro">
          <h3>No claims yet</h3><p class="muted">If you recognize something you lost, open its found listing to start a claim.</p>
          <div class="actions">${button("search/found", "Browse found items", "secondary")}</div>
        </div>`}</div>
      </section>
    </div>`;
  if (!groups.all.length) return;
  const filters = [...main.querySelectorAll("[data-report-filter]")];
  function update() {
    const items = groups[reportFilter];
    filters.forEach(filter => filter.setAttribute("aria-pressed", String(filter.dataset.reportFilter === reportFilter)));
    main.querySelector("#report-filter-status").textContent = `${items.length} ${reportFilter === "all" ? "" : reportFilter + " "}${items.length === 1 ? "report" : "reports"}`;
    main.querySelector("#personal-reports").innerHTML = items.length ? items.map(item => `<a class="listing report-entry" href="#item/${safe(item.id)}">
      <div class="row"><h3>${safe(item.name)}</h3>${badge(item)}</div>
      <p>${safe(areaLabel(item))} · ${formatDate(item.date)}</p><span class="text-link">Manage report</span>
    </a>`).join("") : `<p class="muted">No ${reportFilter} reports.</p>`;
  }
  filters.forEach(filter => filter.addEventListener("click", () => {
    reportFilter = filter.dataset.reportFilter;
    update();
  }));
  update();
}

function detail(item, fromSearch = false) {
  const owned = state.reports.includes(item);
  const credit = Object.hasOwn(samplePhotoCredits, item.imageId) ? samplePhotoCredits[item.imageId] : null;
  const backToSearch = fromSearch || !owned;
  const mapLocation = item.type === "Lost" ? publicArea(item).trim() : "";
  const mapQuery = mapLocation && new URLSearchParams({ q: mapLocation, output: "embed" });
  main.innerHTML = `<section class="narrow"><a class="text-link" href="#${backToSearch ? "search" : "reports"}">Back to ${backToSearch ? "Search Items" : "My Reports"}</a>
    ${heading(safe(item.name), safe(item.category))}<article class="panel">
      <div class="row">${badge(item)}</div>
      ${photo(item, "detail-image")}
      ${credit ? `<small>Sample photo by <a class="text-link" href="${credit.source}">${credit.author}</a> · <a class="text-link" href="${credit.licenseUrl}">${credit.license}</a> · Resized</small>` : ""}
      <dl class="details"><div><dt>Report type</dt><dd>${item.type}</dd></div><div><dt>Public area</dt><dd>${safe(areaLabel(item))}</dd></div><div><dt>Date ${item.type.toLowerCase()}</dt><dd>${formatDate(item.date)}</dd></div></dl>
      ${mapQuery ? `<section class="location-map">
        <div class="row"><h2>Public area map</h2><a class="text-link map-link" href="${safe(googleMapsUrl(mapLocation))}" target="_blank" rel="noopener noreferrer">Open in Google Maps</a></div>
        <iframe src="https://maps.google.com/maps?${safe(mapQuery)}" title="Google Map of ${safe(mapLocation)}" loading="lazy" referrerpolicy="no-referrer" allowfullscreen></iframe>
      </section>` : ""}
      <h2>Description</h2><p class="description">${safe(item.description)}</p>
      ${owned ? `<details class="location-settings"><summary>Manage report location</summary>
        <form id="location-settings">
          <label>Public area (optional)<input name="publicArea" maxlength="100" value="${safe(publicArea(item))}"><small>Use a neighborhood or city.</small></label>
          <label>Private exact location (optional)<input name="privateLocation" autocomplete="off" maxlength="100" value="${safe(item.privateLocation)}"><small>Saved in this browser for your own reference.</small></label>
          <button class="btn secondary">Save location</button>
        </form></details>` : ""}
      <div class="actions">${owned ? `<button class="btn primary" id="resolve">${item.resolved ? "Reopen report" : "Mark as resolved"}</button>${printReportButton()}` : isClosed(item) ? "" : button(`chat/${item.id}`, "Message reporter", item.type === "Found" ? "secondary" : "primary")}
        ${claimFor(item) ? button(`claim/${item.id}`, "View claim", "primary") : item.type === "Found" && !owned && !isClosed(item) ? button(`claim/${item.id}`, "Claim this item", "primary") : ""}
      </div>
      <p class="error" role="status"></p>
    </article></section>`;
  if (owned) addPrintReport(item);
  main.querySelector("#location-settings")?.addEventListener("submit", event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const updated = { ...item, publicArea: fields.get("publicArea").trim(), privateLocation: fields.get("privateLocation").trim() };
    const next = { ...state, reports: state.reports.map(report => report === item ? updated : report) };
    const notice = save(next);
    if (state === next) {
      detail(updated, fromSearch);
      main.querySelector(".location-settings summary").focus();
    }
    main.querySelector(".error").textContent = notice || "Location saved.";
  });
  main.querySelector("#resolve")?.addEventListener("click", () => {
    const next = { ...state, reports: state.reports.map(report => report === item ? { ...item, resolved: !item.resolved } : report) };
    const notice = save(next);
    if (state === next) {
      detail(next.reports.find(report => report.id === item.id), fromSearch);
      main.querySelector("#resolve").focus();
    }
    main.querySelector(".error").textContent = notice;
  });
}

const shippingCarriers = {
  fedex: { name: "FedEx", url: "https://www.fedex.com/fedextrack/", parameter: "trknbr" },
  ups: { name: "UPS", url: "https://www.ups.com/track", parameter: "tracknum" }
};

function shipmentTrackingLink(shipment) {
  if (!shipment || !Object.hasOwn(shippingCarriers, shipment.carrier)) return "";
  const carrier = shippingCarriers[shipment.carrier];
  const url = new URL(carrier.url);
  url.searchParams.set(carrier.parameter, shipment.trackingNumber);
  return `<h3>Return shipment</h3><p>${carrier.name} tracking number <strong>${safe(shipment.trackingNumber)}</strong></p>
    <div class="actions">
      ${location.protocol === "file:" ? "" : '<button class="btn primary" id="check-tracking" type="button">Check shipment status</button>'}
      <a class="btn secondary" href="${safe(url.href)}" target="_blank" rel="noopener noreferrer">Track on ${carrier.name}</a>
    </div>
    ${location.protocol === "file:" ? '<p class="muted">Open TrackIt through its local server to check carrier status here.</p>' : '<p class="message-status" id="carrier-status" role="status"></p>'}`;
}

function bindShipmentTracking(shipment) {
  const check = main.querySelector("#check-tracking");
  if (!check) return;
  const status = main.querySelector("#carrier-status");
  check.addEventListener("click", async () => {
    check.disabled = true;
    status.textContent = "Checking with the carrier…";
    try {
      const response = await fetch("/api/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(shipment)
      });
      const result = await response.json();
      status.textContent = response.ok
        ? `${result.environment === "sandbox" ? "Sandbox status: " : "Carrier status: "}${result.status}`
        : result.error || "Tracking is unavailable. Use the carrier tracking link.";
    } catch {
      status.textContent = "Tracking is unavailable. Use the carrier tracking link.";
    } finally {
      check.disabled = false;
    }
  });
}

function claimPage(item) {
  const claim = claimFor(item);
  const owned = state.reports.includes(item);
  const canRequest = !claim && !owned && !isClosed(item);
  const canReview = owned || sample.includes(item) || Boolean(item.imageId);
  const stage = claim?.status;
  main.innerHTML = `<section class="narrow"><a class="text-link" href="#item/${safe(item.id)}">Back to listing</a>
    ${heading("Item claim", safe(item.name))}
    <div class="panel">
      <p class="muted">Claims and pickup details are saved in this browser for the prototype.</p>
      ${claim ? `<div class="section-head"><h2>Claim status</h2><span class="badge">${safe(stage)}</span></div>
        <h3>Ownership detail</h3><p class="description">${safe(claim.proof)}</p>
        ${shipmentTrackingLink(claim.shipment)}
        ${claim.pickup ? `<h3>${claim.pickupStation ? "Police station pickup" : "Pickup plan"}</h3>
          ${claim.pickupStation ? `<p class="description">${safe(claim.pickupStation)}</p><a class="text-link map-link" href="${safe(googleMapsUrl(claim.pickupStation))}" target="_blank" rel="noopener noreferrer">Open station in Google Maps</a>` : ""}
          <p class="description">${safe(claim.pickup)}</p>` : ""}` : ""}
      ${canRequest ? `<form class="claim-form" data-step="request">
        <label>Private ownership detail<textarea name="detail" required maxlength="500" rows="3" placeholder="e.g. A sticker, engraving, or mark only you would recognize"></textarea></label>
        <button class="btn primary">Request claim</button>
      </form>` : ""}
      ${canReview && ["Requested", "Pickup arranged", "Shipped"].includes(stage) ? `<section class="location-settings">
        <h2>${owned ? "Reporter actions" : "Reporter actions (demo)"}</h2>
        <p class="muted">${stage === "Requested" ? "If the ownership detail matches, choose how to return the item. Record a shipment after handing it to the carrier." : "Mark the item returned once the claimant has received it."}</p>
        ${stage === "Requested" ? `<form class="claim-form" data-step="approve">
          <label>Return method<select name="pickupType"><option value="station">Police station pickup</option><option value="other">Other meeting place</option><option value="fedex">Ship with FedEx</option><option value="ups">Ship with UPS</option></select></label>
          <label id="pickup-station-field">Police station name and city or address<input name="pickupStation" required maxlength="160" placeholder="e.g. Station name, city, state"><small>Confirm that the station has a public exchange area and check its hours.</small></label>
          <label id="pickup-detail-field">Private pickup instructions<textarea name="detail" required maxlength="500" rows="3" placeholder="Include the meeting date, time, and where to meet."></textarea></label>
          <label id="shipment-tracking-field" hidden>Tracking number<input name="trackingNumber" maxlength="60" autocomplete="off" spellcheck="false" disabled></label>
          <button class="btn primary" id="approve-claim">Confirm claim and arrange pickup</button>
        </form>` : `<form class="claim-form" data-step="return"><button class="btn primary">Mark as returned</button></form>`}
      </section>` : ""}
      ${stage === "Returned" && (sample.includes(item) || item.imageId) ? `<form class="claim-form" data-step="restore">
        <p class="muted">Undo the demo return to put this item back in search.</p>
        <button class="btn secondary">Undo return</button>
      </form>` : ""}
      <p class="error" role="alert"></p>
      <p class="message-status" role="status"></p>
      <div class="actions">${button("reports", "View My Reports", "secondary")}</div>
    </div></section>`;
  bindShipmentTracking(claim?.shipment);
  const claimForm = main.querySelector(".claim-form");
  if (claimForm?.dataset.step === "approve") {
    const pickupType = claimForm.elements.pickupType;
    const stationField = main.querySelector("#pickup-station-field");
    const detailField = main.querySelector("#pickup-detail-field");
    const trackingField = main.querySelector("#shipment-tracking-field");
    const syncMethod = () => {
      const atStation = pickupType.value === "station";
      const shipping = Object.hasOwn(shippingCarriers, pickupType.value);
      stationField.hidden = !atStation;
      claimForm.elements.pickupStation.required = atStation;
      detailField.hidden = shipping;
      claimForm.elements.detail.required = !shipping;
      claimForm.elements.detail.disabled = shipping;
      trackingField.hidden = !shipping;
      claimForm.elements.trackingNumber.disabled = !shipping;
      claimForm.elements.trackingNumber.required = shipping;
      main.querySelector("#approve-claim").textContent = shipping ? "Confirm claim and mark as shipped" : "Confirm claim and arrange pickup";
    };
    pickupType.addEventListener("change", syncMethod);
    syncMethod();
  }
  claimForm?.addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const detail = form.elements.detail?.value.trim();
    const step = form.dataset.step;
    const method = step === "approve" ? form.elements.pickupType.value : "";
    const shipping = Object.hasOwn(shippingCarriers, method);
    const trackingNumber = shipping ? form.elements.trackingNumber.value.replace(/[\s-]+/g, "").toUpperCase() : "";
    if (shipping && (!/^[A-Z0-9]{7,40}$/.test(trackingNumber) || (method === "ups" && trackingNumber.length > 34))) {
      main.querySelector(".error").textContent = "Enter the tracking number from the carrier’s receipt or label.";
      form.elements.trackingNumber.focus();
      return;
    }
    const atStation = step === "approve" && form.elements.pickupType.value === "station";
    const pickupStation = atStation ? form.elements.pickupStation.value.trim() : "";
    if (atStation && !pickupStation) {
      main.querySelector(".error").textContent = "Enter the police station name and city or address.";
      form.elements.pickupStation.focus();
      return;
    }
    if ((step === "request" || (step === "approve" && !shipping)) && !detail) {
      main.querySelector(".error").textContent = step === "request" ? "Enter an ownership detail." : "Enter a pickup plan.";
      return;
    }
    const updated = step === "request" ? { status: "Requested", proof: detail }
      : shipping ? { ...claim, status: "Shipped", shipment: { carrier: method, trackingNumber } }
      : step === "approve" ? { ...claim, status: "Pickup arranged", pickup: detail, pickupStation }
      : { ...claim, status: step === "restore" ? (claim.shipment ? "Shipped" : "Pickup arranged") : "Returned" };
    const next = { ...state, claims: { ...state.claims, [item.id]: updated } };
    const notice = save(next);
    if (state !== next) {
      main.querySelector(".error").textContent = notice;
      return;
    }
    claimPage(item);
    const status = main.querySelector(".message-status");
    status.textContent = notice || `Claim status saved: ${updated.status}.`;
    status.tabIndex = -1;
    status.focus();
  });
}

const messageDrafts = new Map();
let conversationQuery = "";

function messages() {
  const threads = all()
    .filter(item => state.threads[item.id]?.length)
    .map(item => ({ item, latest: state.threads[item.id].at(-1) }))
    .sort((a, b) => (b.latest.sentAt || "").localeCompare(a.latest.sentAt || ""));
  main.innerHTML = `<div class="reports-header">${heading("Messages", "Follow up with a reporter about a lost or found item.")}
    ${threads.length ? `<div class="actions">${button("compose", "New message", "primary")}</div>` : ""}</div>
    <section class="panel reports-panel" aria-labelledby="conversations-title">
      <h2 id="conversations-title">Conversations</h2>
      ${threads.length ? `<label>Find a conversation<input type="search" id="conversation-search" placeholder="Search by item name"></label>
        <p class="muted inbox-count" role="status"></p><div class="threads" id="conversation-list"></div>`
      : `<div class="reports-intro">${icon("✉")}<h3>No conversations yet</h3>
        <p class="muted">Choose a listing to ask about a possible match or tell the reporter where you saw their item.</p>
        <div class="actions">${button("compose", "New message", "primary")}</div></div>`}
    </section>`;
  if (!threads.length) return;
  const input = main.querySelector("#conversation-search");
  input.value = conversationQuery;
  const update = () => {
    conversationQuery = input.value;
    const query = normalizeSearch(conversationQuery);
    const matches = threads.filter(({ item }) => normalizeSearch(item.name).includes(query));
    main.querySelector(".inbox-count").textContent = `${matches.length} ${matches.length === 1 ? "conversation" : "conversations"}`;
    main.querySelector("#conversation-list").innerHTML = matches.length ? matches.map(({ item, latest }) =>
      `<a class="listing thread-preview" href="#chat/${safe(item.id)}">
        <div class="row"><h3>${safe(item.name)}</h3>${badge(item)}</div>
        <p>You · ${safe(latest.text)}</p>
        ${latest.sentAt ? `<time datetime="${safe(latest.sentAt)}">${safe(new Date(latest.sentAt).toLocaleDateString())}</time>` : ""}
      </a>`).join("") : '<p class="muted">No conversations match that item name.</p>';
  };
  input.addEventListener("input", update);
  update();
}

function compose() {
  const listings = sample.filter(item => !isClosed(item));
  main.innerHTML = `<section class="narrow"><a class="text-link" href="#messages">Back to Messages</a>
    ${heading("New message", "Choose a lost or found listing to open its conversation.")}
    ${listings.length ? `<div class="threads">${listings.map(item => `<a class="listing report-entry" href="#chat/${safe(item.id)}">
      <div class="row"><h3>${safe(item.name)}</h3>${badge(item)}</div><p>${safe(areaLabel(item))}</p>
      <span class="text-link">${state.threads[item.id]?.length ? "Open conversation" : "Message reporter"}</span>
    </a>`).join("")}</div>` : '<div class="panel empty">No open listings are available to message.</div>'}</section>`;
}

function chat(item) {
  const thread = state.threads[item.id] || [];
  const canMessage = !isClosed(item) && !state.reports.includes(item);
  main.innerHTML = `<section class="narrow"><a class="text-link" href="#messages">Back to Messages</a>
    ${heading(safe(item.name), "Demo conversation. Messages stay in this browser.")}
    <div class="panel">
    <div class="row">${badge(item)}${button(`item/${item.id}`, "View listing", "secondary")}</div>
    <div class="conversation">${thread.length ? thread.map(message => `<div class="bubble"><div class="row"><strong>You</strong>${message.sentAt ? `<time datetime="${safe(message.sentAt)}">${safe(new Date(message.sentAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}</time>` : ""}</div>
      <p>${safe(message.text)}</p></div>`).join("") : '<p class="muted">Tell the reporter where you saw the item or share a detail that could help them identify it.</p>'}</div>
    ${canMessage ? `<form class="chat-composer"><label>Message<textarea name="message" rows="3" required maxlength="500" aria-describedby="message-length" placeholder="Write a message…"></textarea></label>
    <p class="error" role="alert"></p><div class="row chat-actions"><small id="message-length"></small><button class="btn primary">Send message</button></div></form>`
    : '<p class="muted">This listing is unavailable for messaging.</p>'}
    <p class="message-status" role="status"></p>
    </div></section>`;
  const composer = main.querySelector(".chat-composer");
  if (!composer) return;
  const field = composer.elements.message;
  field.value = messageDrafts.get(item.id) || "";
  const updateLength = () => { main.querySelector("#message-length").textContent = `${field.value.length} of 500 characters`; };
  field.addEventListener("input", () => {
    messageDrafts.set(item.id, field.value);
    updateLength();
  });
  updateLength();
  composer.addEventListener("submit", event => {
    event.preventDefault();
    const message = field.value.trim();
    if (!message) { main.querySelector(".error").textContent = "Enter a message."; return; }
    const next = { ...state, threads: { ...state.threads, [item.id]: [...thread, { text: message, sentAt: new Date().toISOString() }] } };
    const notice = save(next);
    if (state === next) {
      messageDrafts.delete(item.id);
      chat(item);
      main.querySelector("textarea").focus();
      main.querySelector(".message-status").textContent = notice || "Message saved to this conversation.";
    } else {
      main.querySelector(".error").textContent = notice;
    }
  });
}

function contact() {
  const feedback = state.feedback || [];
  const topics = ["General question", "Report a problem", "Suggest an improvement"];
  main.innerHTML = `<section class="narrow">
    ${heading("Contact TrackIt", "Get help with an item or leave feedback about the app.")}
    <section class="panel contact-panel">
      <h2>Help with an item</h2>
      <p class="muted">Open a listing to message its reporter. For a report or claim you’ve already started, go to My Reports.</p>
      <div class="actions">${button("search/all", "Browse listings", "secondary")}${button("reports", "My Reports", "secondary")}</div>
    </section>
    <section class="panel contact-panel">
      <h2>Leave feedback</h2>
      <p class="muted" id="contact-note">This prototype saves feedback in this browser only. Use Messages for conversations about specific items.</p>
      <form class="contact-form" aria-describedby="contact-note">
        <label>Topic<select name="topic">${topics.map(topic => `<option>${topic}</option>`).join("")}</select></label>
        <label>Message<textarea name="message" rows="5" maxlength="1500" required placeholder="Tell us what happened or what would help."></textarea></label>
        <p class="error" role="alert"></p>
        <button type="submit" class="btn primary">Save feedback</button>
      </form>
      <p class="message-status" role="status"></p>
    </section>
    ${feedback.length ? `<details class="panel contact-panel"><summary>Saved feedback (${feedback.length})</summary>
      ${feedback.map(entry => `<article><h3>${safe(entry.topic)}</h3><p class="description">${safe(entry.message)}</p></article>`).join("")}
    </details>` : ""}
  </section>`;
  const form = main.querySelector(".contact-form");
  form.addEventListener("submit", event => {
    event.preventDefault();
    const field = form.elements.message;
    const error = form.querySelector(".error");
    const message = field.value.trim();
    if (!message) {
      error.textContent = "Enter a feedback message.";
      field.focus();
      return;
    }
    const topic = form.elements.topic.value;
    if (!topics.includes(topic)) return;
    const next = { ...state, feedback: [{ topic, message }, ...feedback] };
    const notice = save(next);
    if (state !== next) {
      error.textContent = notice;
      return;
    }
    contact();
    const status = main.querySelector(".message-status");
    status.textContent = notice || "Feedback saved in this browser.";
    status.tabIndex = -1;
    status.focus();
  });
}

function route() {
  const [page = "home", id, source] = location.hash.slice(1).split("/");
  if (page === "main") { main.focus(); return; }
  releaseReportPreview();
  const item = all().find(entry => entry.id === id);
  const active = ({ report: "home", submitted: "reports", claim: "reports", item: source !== "search" && item && state.reports.includes(item) ? "reports" : "search", compose: "messages", chat: "messages" })[page] || page || "home";
  document.querySelectorAll("[data-nav]").forEach(link => {
    if (link.dataset.nav === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  switch (page) {
    case "": case "home": home(); break;
    case "report": report(id); break;
    case "search":
      if (id === "found") Object.assign(searchFilters, defaultSearchFilters, { type: "Found" });
      if (id === "all") Object.assign(searchFilters, defaultSearchFilters);
      if (id === "found" || id === "all") history.replaceState(null, "", "#search");
      search();
      break;
    case "reports": reports(); break;
    case "profile": profile(); break;
    case "signup": signup(); break;
    case "account": account(id === "signin"); break;
    case "contact": contact(); break;
    case "messages": messages(); break;
    case "compose": compose(); break;
    case "claim":
      if (item?.type === "Found" && (claimFor(item) || (!state.reports.includes(item) && !isClosed(item)))) { claimPage(item); break; }
      renderUnavailable();
      break;
    case "submitted": case "item": case "chat":
      if (item) {
        if (page === "submitted") submitted(item);
        else if (page === "item") detail(item, source === "search");
        else chat(item);
        break;
      }
      // Missing item IDs use the same fallback as unknown routes.
    default:
      renderUnavailable();
  }
  document.title = `${main.querySelector("h1").textContent.replace(/\s+/g, " ")} | TrackIt`;
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderUnavailable() {
  main.innerHTML = `<section class="panel narrow">${heading("Page unavailable", "This listing or page could not be found.")}<div class="actions">${button("home", "Back to Home")}</div></section>`;
}

window.addEventListener("hashchange", route);
updateHeaderZip();
route();

document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  main.focus();
});

const emailSignup = document.querySelector("#email-signup-form");
const emailStatus = document.querySelector("#email-signup-status");
const removeSignup = document.querySelector("#email-unsubscribe");
const emailSignupKey = "trackit-email-signup";
const signupEmail = emailSignup.elements.email;

try {
  signupEmail.value = localStorage.getItem(emailSignupKey) || "";
  removeSignup.hidden = !signupEmail.value;
} catch {
  emailStatus.textContent = "Email signup storage is unavailable in this browser.";
}

emailSignup.addEventListener("submit", event => {
  event.preventDefault();
  if (!emailSignup.reportValidity()) return;
  try {
    localStorage.setItem(emailSignupKey, signupEmail.value.trim());
    removeSignup.hidden = false;
    emailStatus.textContent = "Signup saved on this device. Email delivery is pending setup.";
  } catch {
    emailStatus.textContent = "Your signup could not be saved in this browser.";
  }
});

removeSignup.addEventListener("click", () => {
  try {
    localStorage.removeItem(emailSignupKey);
    signupEmail.value = "";
    removeSignup.hidden = true;
    emailStatus.textContent = "Signup removed from this device.";
    signupEmail.focus();
  } catch {
    emailStatus.textContent = "Your signup could not be removed.";
  }
});

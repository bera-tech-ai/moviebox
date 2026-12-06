"use strict";
const $ = (s) => document.querySelector(s);
const T=()=>localStorage.getItem("cx_token");const H=()=>T()?{Authorization:"Bearer "+T()}:{};
let catalogue = { categories: [], endpoints: [] };
let activeCat = "movies";

function esc(s) { return String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

async function init() {
  const stats = await (await fetch("api/stats")).json().catch(() => null).catch(() => null);
  if (stats && stats.data) {
    $("#statReq").textContent = Number(stats.data.totalRequests).toLocaleString();
    $("#statApis").textContent = stats.data.endpoints;
  }
  try { catalogue = (await (await fetch("api/catalogue")).json()).data; } catch { catalogue = { categories: [], endpoints: [] }; }
  renderCategories();
  renderEndpoints();
  renderPlans().catch(() => {});
  // If logged in, prefill the tester key with the member's own key.
  const me = await (await fetch("api/auth/me", { headers: H() })).json().catch(() => null).catch(() => null);
  if (me && me.success) {
    $("#keyInput").value = me.data.apiKey || "";
    $("#keyHint").textContent = "You are logged in — the testers are using your own key.";
    $("#nav").innerHTML = '<a href="#categories">APIs</a><a href="dashboard">Dashboard</a>' +
      (me.data.user.is_admin ? '<a href="admin">Admin</a>' : "") +
      '<a href="#" onclick="logout()">Logout</a>';
  }
}
async function logout() {
  await fetch("api/auth/logout", { method: "POST", headers: H() }); localStorage.removeItem("cx_token");
  location.href = "./";
}

function renderCategories() {
  $("#catGrid").innerHTML = catalogue.categories.map(c => {
    const n = catalogue.endpoints.filter(e => e.category === c.id).length;
    return `<div class="card"><span class="count">${n} APIs</span><h3>${esc(c.name)}</h3><p>${esc(c.blurb)}</p><a href="#endpoints" onclick="pick('${c.id}')">View APIs →</a></div>`;
  }).join("");
}
function pick(id) { activeCat = id; renderEndpoints(); }

function renderEndpoints() {
  const cat = catalogue.categories.find(c => c.id === activeCat);
  $("#epTitle").textContent = `${cat.name} — ${catalogue.endpoints.filter(e => e.category === activeCat).length} APIs`;
  $("#epGrid").innerHTML = catalogue.endpoints.filter(e => e.category === activeCat).map((e, i) => `
    <div class="card">
      <div><span class="method">${e.method}</span> <span class="ep">${esc(e.path)}</span></div>
      <p>${esc(e.description)}</p>
      ${e.params.map(p => `<label>${esc(p.name)}${p.required ? " *" : ""}</label><input data-ep="${i}" data-param="${esc(p.name)}" value="${esc(p.example)}">`).join("")}
      <div class="row">
        <button class="btn" onclick="runTest(${i}, this)">▶ Test</button>
        <button class="btn ghost" onclick="copyUrl(${i}, this)">Copy</button>
        <span class="ping" id="ping-${i}"></span>
      </div>
    </div>`).join("");
}

function buildUrl(e, withKey) {
  const qs = new URLSearchParams();
  document.querySelectorAll(`input[data-ep]`).forEach(inp => {
    const card = catalogue.endpoints.filter(x => x.category === activeCat)[Number(inp.dataset.ep)];
    if (card === e && inp.value !== "") qs.set(inp.dataset.param, inp.value);
  });
  if (withKey) { const k = $("#keyInput").value.trim(); if (k) qs.set("apikey", k); }
  const s = qs.toString();
  return e.path.replace(/^\//, "") + (s ? "?" + s : "");
}

async function runTest(i, btn) {
  const e = catalogue.endpoints.filter(x => x.category === activeCat)[i];
  const url = buildUrl(e, true);
  btn.disabled = true; btn.textContent = "Testing…";
  const t0 = performance.now();
  try {
    const res = await fetch(url);
    const ms = Math.round(performance.now() - t0);
    const body = await res.json().catch(() => ({}));
    $("#ping-" + i).textContent = `${res.status} · ${ms}ms`;
    $("#modalTitle").textContent = "API Response";
    $("#modalMeta").textContent = `${e.method} ${url} — ${res.ok ? "✓" : "✗"} ${res.status} · ${ms}ms`;
    $("#modalBody").textContent = JSON.stringify(body, null, 2).slice(0, 8000);
    $("#modal").classList.add("open");
  } catch (err) {
    $("#ping-" + i).textContent = "request failed";
  }
  btn.disabled = false; btn.textContent = "▶ Test";
}
function copyUrl(i, btn) {
  const e = catalogue.endpoints.filter(x => x.category === activeCat)[i];
  const url = new URL(buildUrl(e, true), location.href).href;
  navigator.clipboard.writeText(url).then(() => { btn.textContent = "Copied!"; setTimeout(() => btn.textContent = "Copy", 1200); });
}
function closeModal() { $("#modal").classList.remove("open"); }

async function renderPlans() {
  const plans = (await (await fetch("api/plans")).json()).data;
  $("#planGrid").innerHTML = Object.values(plans).map(p => `
    <div class="plan ${p.id === "personal" ? "hot" : ""}">
      <div style="color:var(--muted);font-weight:700">${esc(p.name.toUpperCase())}</div>
      <div class="price">${p.price === 0 ? "Free" : "KES " + p.price}</div>
      <div class="per">${p.price === 0 ? p.dailyLimit.toLocaleString() + " req/day" : "/month · " + p.dailyLimit.toLocaleString() + " req/day"}</div>
      <p style="color:var(--muted);font-size:14px">${esc(p.blurb)}</p>
      <a class="btn ${p.id === "personal" ? "" : "ghost"}" href="dashboard" style="display:inline-block">${p.price === 0 ? "Start free" : "Upgrade"}</a>
    </div>`).join("");
}
init();

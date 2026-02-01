// ========= CONFIG =========
// If your backend is at http://127.0.0.1:8000
const API_BASE_URL = "http://127.0.0.1:8000";
const API_PREFIX = "/api/v1";

// ========= STATE =========
const state = {
  pokemons: [],
  teams: [],
  types: [],      // derived from pokemon_type.name
  selected: [],   // team builder selected 6 pokemons (store pokemon objects)
  editingPokemon: null,
};

// ========= DOM HELPERS =========
const $ = (id) => document.getElementById(id);

function showView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("d-none"));
  $(viewId).classList.remove("d-none");

  // refresh dropdowns etc for some views
  if (viewId === "teamsView") renderTeams();
  if (viewId === "battleView") renderBattleSetup();
  if (viewId === "teamBuilderView") renderBuilder();
}

function toast(type, title, message) {
  const container = $("toastContainer");
  const id = `t_${Math.random().toString(16).slice(2)}`;

  const icon =
    type === "success" ? "bi-check-circle" :
    type === "error" ? "bi-x-circle" :
    type === "warning" ? "bi-exclamation-triangle" :
    "bi-info-circle";

  const headerClass =
    type === "success" ? "text-bg-success" :
    type === "error" ? "text-bg-danger" :
    type === "warning" ? "text-bg-warning" :
    "text-bg-primary";

  const el = document.createElement("div");
  el.className = "toast align-items-center border-0";
  el.id = id;
  el.role = "alert";
  el.ariaLive = "assertive";
  el.ariaAtomic = "true";

  el.innerHTML = `
    <div class="toast-header ${headerClass}">
      <i class="bi ${icon} me-2"></i>
      <strong class="me-auto">${escapeHtml(title)}</strong>
      <button type="button" class="btn-close btn-close-white ms-2" data-bs-dismiss="toast"></button>
    </div>
    <div class="toast-body">${escapeHtml(message)}</div>
  `;

  container.appendChild(el);
  const t = new bootstrap.Toast(el, { delay: 2600 });
  t.show();
  el.addEventListener("hidden.bs.toast", () => el.remove());
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// unwrap ApiResponse { success, message, data } or raw responses
async function apiFetch(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });

  let json;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (!res.ok) {
    const msg = (json && (json.detail || json.message)) || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  if (json && typeof json === "object" && "success" in json && "data" in json) {
    if (!json.success) throw new Error(json.message || "Request failed");
    return json.data;
  }
  return json;
}

// ========= INIT =========
document.addEventListener("DOMContentLoaded", () => {
  // nav buttons (top)
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.getAttribute("data-view")));
  });

  $("btnRefreshAll").addEventListener("click", async () => {
    await refreshAll();
  });

  // pokemon filters
  $("pokemonSearch").addEventListener("input", renderPokemons);
  $("typeFilter").addEventListener("change", renderPokemons);
  $("btnClearFilters").addEventListener("click", () => {
    $("pokemonSearch").value = "";
    $("typeFilter").value = "";
    renderPokemons();
  });

  // team builder
  $("builderSearch").addEventListener("input", renderBuilder);
  $("btnClearSelection").addEventListener("click", () => {
    state.selected = [];
    syncSelectionUI();
    renderBuilder();
  });
  $("btnCreateTeam").addEventListener("click", createTeam);

  // battle
  $("teamASelect").addEventListener("change", syncBattleButton);
  $("teamBSelect").addEventListener("change", syncBattleButton);
  $("btnBattle").addEventListener("click", startBattle);

  // edit modal save
  $("btnSavePokemon").addEventListener("click", savePokemonEdit);

  // initial load
  refreshAll().catch((e) => {
    $("apiStatus").textContent = "Status: offline";
    toast("error", "API Error", e.message);
  });
});

async function refreshAll() {
  // check API
  await checkApi();

  // load pokemons
  await loadPokemons();

  // load teams
  await loadTeams();

  // render current view data
  renderPokemons();
  renderBuilder();
  renderTeams();
  renderBattleSetup();
  syncSelectionUI();

  toast("success", "Updated", "Data refreshed successfully");
}

async function checkApi() {
  try {
    // you have /health in backend
    await apiFetch("/health");
    $("apiStatus").textContent = "Status: ready";
  } catch {
    // fallback: try pokemons endpoint
    await apiFetch(`${API_PREFIX}/pokemons`);
    $("apiStatus").textContent = "Status: ready";
  }
}

// ========= POKEMONS =========
async function loadPokemons() {
  const data = await apiFetch(`${API_PREFIX}/pokemons`);
  state.pokemons = Array.isArray(data) ? data : [];

  // build type list from pokemon_type.name
  const types = new Set();
  for (const p of state.pokemons) {
    const t = p?.pokemon_type?.name || p?.type || "";
    if (t) types.add(t);
  }
  state.types = [...types].sort((a, b) => a.localeCompare(b));
  fillTypeFilter();
  fillEditTypeSelect();
  $("pokemonCount").textContent = String(state.pokemons.length);
}

function fillTypeFilter() {
  const sel = $("typeFilter");
  const current = sel.value;
  sel.innerHTML = `<option value="">All types</option>`;
  for (const t of state.types) {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    sel.appendChild(opt);
  }
  // restore if still exists
  if (state.types.includes(current)) sel.value = current;
}

function fillEditTypeSelect() {
  // In edit, backend expects type_id, not name.
  // We only have pokemon_type(name) from /pokemons.
  // If you want to actually change type, you need type_id list.
  // Quick approach: include type_id on each pokemon (we already return type_id in schemas earlier),
  // and use "existing types from pokemons" as options but we need mapping name->id.
  // We'll derive mapping from pokemons list.
  const map = new Map(); // name -> type_id
  for (const p of state.pokemons) {
    const name = p?.pokemon_type?.name;
    const id = p?.type_id;
    if (name && id) map.set(name, id);
  }
  const sel = $("editType");
  sel.innerHTML = "";
  [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([name, id]) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = name;
    sel.appendChild(opt);
  });
}

function getPokemonTypeName(p) {
  return p?.pokemon_type?.name || p?.type || "unknown";
}

function renderPokemons() {
  const grid = $("pokemonsGrid");
  const empty = $("pokemonsEmpty");

  const q = $("pokemonSearch").value.trim().toLowerCase();
  const t = $("typeFilter").value;

  const filtered = state.pokemons.filter((p) => {
    const name = (p.name || "").toLowerCase();
    const type = getPokemonTypeName(p);
    const okQ = !q || name.includes(q);
    const okT = !t || type === t;
    return okQ && okT;
  });

  grid.innerHTML = "";
  empty.classList.toggle("d-none", filtered.length !== 0);

  for (const p of filtered) {
    grid.appendChild(pokemonCard(p, { mode: "browse" }));
  }
}

function pokemonCard(p, { mode }) {
  const type = getPokemonTypeName(p);
  const img = p.image ? `<img src="${escapeHtml(p.image)}" alt="" />` : `<div class="text-secondary small">No image</div>`;

  const el = document.createElement("div");
  el.className = "poke-card";

  el.innerHTML = `
    <div class="poke-img">
      ${img}
    </div>
    <div class="poke-body">
      <div class="d-flex justify-content-between align-items-start gap-2">
        <div class="poke-name">${escapeHtml(p.name)}</div>
        <span class="chip"><i class="bi bi-tag me-1"></i>${escapeHtml(type)}</span>
      </div>

      <div class="stat">
        <span><i class="bi bi-lightning-charge me-1"></i>Power</span>
        <span class="fw-semibold text-white">${escapeHtml(p.power)}</span>
      </div>
      <div class="stat">
        <span><i class="bi bi-heart-pulse me-1"></i>Life</span>
        <span class="fw-semibold text-white">${escapeHtml(p.life)}</span>
      </div>

      <div class="poke-actions">
        <button class="btn btn-sm btn-outline-primary w-50" data-action="edit">
          <i class="bi bi-pencil-square me-1"></i>Edit
        </button>
        <button class="btn btn-sm btn-primary w-50" data-action="add">
          <i class="bi bi-plus-circle me-1"></i>Add to team
        </button>
      </div>
    </div>
  `;

  el.querySelector('[data-action="edit"]').addEventListener("click", () => openEditModal(p));
  el.querySelector('[data-action="add"]').addEventListener("click", () => addToSelection(p));

  // In builder view we may want different behavior, but this works for both.
  return el;
}

// ========= EDIT MODAL =========
let editModal;

function openEditModal(p) {
  state.editingPokemon = p;
  $("editError").classList.add("d-none");
  $("editError").textContent = "";

  $("editName").value = p.name ?? "";
  $("editImage").value = p.image ?? "";
  $("editPower").value = p.power ?? "";
  $("editLife").value = p.life ?? "";

  // Try set current type by matching type_id
  if (p.type_id) $("editType").value = p.type_id;

  editModal = editModal || new bootstrap.Modal($("editPokemonModal"));
  editModal.show();
}

async function savePokemonEdit() {
  const p = state.editingPokemon;
  if (!p) return;

  try {
    const patch = {
      name: $("editName").value.trim(),
      image: $("editImage").value.trim() || null,
      power: Number($("editPower").value),
      life: Number($("editLife").value),
      type_id: $("editType").value || null,
    };

    // remove empty name to avoid overwriting with blank
    if (!patch.name) delete patch.name;

    const updated = await apiFetch(`${API_PREFIX}/pokemons/${p.id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });

    // update local state
    const idx = state.pokemons.findIndex((x) => String(x.id) === String(p.id));
    if (idx >= 0) state.pokemons[idx] = updated;

    toast("success", "Saved", "Pokémon updated successfully");
    editModal.hide();

    // re-render
    renderPokemons();
    renderBuilder();
  } catch (e) {
    $("editError").textContent = e.message;
    $("editError").classList.remove("d-none");
  }
}

// ========= TEAM BUILDER =========
function addToSelection(p) {
  if (state.selected.length >= 6) {
    toast("warning", "Team full", "You already selected 6.");
    return;
  }
  state.selected.push(p);
  syncSelectionUI();
  toast("success", "Added", `${p.name} added to team`);
}

function removeFromSelection(index) {
  state.selected.splice(index, 1);
  syncSelectionUI();
}

function syncSelectionUI() {
  $("selectedCount").textContent = String(state.selected.length);

  const slots = $("selectedSlots");
  slots.innerHTML = "";

  for (let i = 0; i < 6; i++) {
    const p = state.selected[i];
    const slotEl = document.createElement("div");
    slotEl.className = "slot";

    if (!p) {
      slotEl.innerHTML = `
        <div class="slot-left">
          <div class="slot-label">Slot ${i + 1}</div>
          <div class="slot-name text-secondary">Empty</div>
          <div class="slot-type">&nbsp;</div>
        </div>
        <div class="text-secondary"><i class="bi bi-plus-circle"></i></div>
      `;
    } else {
      slotEl.innerHTML = `
        <div class="slot-left">
          <div class="slot-label">Slot ${i + 1}</div>
          <div class="slot-name">${escapeHtml(p.name)}</div>
          <div class="slot-type">${escapeHtml(getPokemonTypeName(p))}</div>
        </div>
        <button class="btn btn-sm btn-outline-danger">
          <i class="bi bi-x"></i>
        </button>
      `;
      slotEl.querySelector("button").addEventListener("click", () => removeFromSelection(i));
    }

    slots.appendChild(slotEl);
  }

  $("btnCreateTeam").disabled = state.selected.length !== 6;
}

function renderBuilder() {
  const grid = $("builderGrid");
  const empty = $("builderEmpty");

  if (!state.pokemons.length) {
    grid.innerHTML = "";
    empty.classList.remove("d-none");
    return;
  }

  empty.classList.add("d-none");

  const q = $("builderSearch").value.trim().toLowerCase();
  const list = state.pokemons.filter((p) => !q || (p.name || "").toLowerCase().includes(q));

  grid.innerHTML = "";
  for (const p of list) {
    grid.appendChild(pokemonCard(p, { mode: "builder" }));
  }
}


async function createTeam() {
  try {
    if (state.selected.length !== 6) {
      toast("error", "Select 6", "Pick exactly 6 pokémons.");
      return;
    }

    const teamNameEl = $("teamName");

    const payload = {
      name: (teamNameEl?.value || "").trim() || null,
      pokemon_ids: state.selected.map((p) => p.id),
      // user_id NOT sent (backend auto-generates or sets demo user)
    };

    const res = await apiFetch(`${API_PREFIX}/teams`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    toast("success", "Team created", `Team ID: ${res.team_id || res.teamId || res}`);

    state.selected = [];
    syncSelectionUI();
    if (teamNameEl) teamNameEl.value = "";

    await loadTeams();
    renderTeams();
    renderBattleSetup();

    showView("teamsView");
  } catch (e) {
    toast("error", "Create failed", e.message);
  }
}


// ========= TEAMS =========
async function loadTeams() {
  const data = await apiFetch(`${API_PREFIX}/teams`);
  state.teams = Array.isArray(data) ? data : [];
  $("teamsCount").textContent = String(state.teams.length);
}

function renderTeams() {
  const list = $("teamsList");
  const empty = $("teamsEmpty");

  list.innerHTML = "";
  empty.classList.toggle("d-none", state.teams.length !== 0);

  for (const t of state.teams) {
    const col = document.createElement("div");
    col.className = "col-md-6 col-xl-4";

    const power = Number(t.total_power || 0);
    const name = t.team_name || "Untitled Team";

    col.innerHTML = `
      <div class="card app-card h-100">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div class="fw-semibold">${escapeHtml(name)}</div>
              <div class="text-secondary small">
                Team ID: <span class="mono">${escapeHtml(t.team_id)}</span>
              </div>
            </div>
            <span class="badge text-bg-primary-subtle border">
              <i class="bi bi-lightning-charge me-1"></i>${escapeHtml(power)}
            </span>
          </div>

          <div class="mt-3 d-flex gap-2">
            <button class="btn btn-sm btn-outline-primary w-50" data-action="detail">
              <i class="bi bi-eye me-1"></i>Detail
            </button>
            <button class="btn btn-sm btn-primary w-50" data-action="use">
              <i class="bi bi-lightning-charge me-1"></i>Use in battle
            </button>
          </div>
        </div>
      </div>
    `;

    col.querySelector('[data-action="detail"]').addEventListener("click", () => openTeamDetail(t.team_id));
    col.querySelector('[data-action="use"]').addEventListener("click", () => {
      showView("battleView");
      // set team A if empty else team B
      const a = $("teamASelect").value;
      if (!a) $("teamASelect").value = t.team_id;
      else $("teamBSelect").value = t.team_id;
      syncBattleButton();
      toast("info", "Selected", "Team added to battle setup");
    });

    list.appendChild(col);
  }
}

let teamDetailModal;

async function openTeamDetail(teamId) {
  try {
    const data = await apiFetch(`${API_PREFIX}/teams/${teamId}`);
    const members = data.members || [];
    const totalPower = data.total_power || 0;

    $("teamDetailMeta").textContent = `Team ID: ${teamId}`;
    $("teamDetailPower").textContent = `Total Power: ${totalPower}`;

    const grid = $("teamDetailGrid");
    grid.innerHTML = "";

    for (const m of members) {
      const p = m.pokemon;
      const type = p?.pokemon_type?.name || "unknown";
      const img = p.image ? `<img src="${escapeHtml(p.image)}" alt="" />` : "";

      const card = document.createElement("div");
      card.className = "poke-card";
      card.innerHTML = `
        <div class="poke-img">${img || `<div class="text-secondary small">No image</div>`}</div>
        <div class="poke-body">
          <div class="d-flex justify-content-between align-items-start">
            <div class="poke-name">#${m.slot} ${escapeHtml(p.name)}</div>
            <span class="chip">${escapeHtml(type)}</span>
          </div>
          <div class="stat"><span>Power</span><span class="fw-semibold text-white">${escapeHtml(p.power)}</span></div>
          <div class="stat"><span>Life</span><span class="fw-semibold text-white">${escapeHtml(p.life)}</span></div>
        </div>
      `;
      grid.appendChild(card);
    }

    teamDetailModal = teamDetailModal || new bootstrap.Modal($("teamDetailModal"));
    teamDetailModal.show();
  } catch (e) {
    toast("error", "Team detail failed", e.message);
  }
}

// ========= BATTLE =========
function renderBattleSetup() {
  const selA = $("teamASelect");
  const selB = $("teamBSelect");

  // Keep current selected values if possible
  const curA = selA.value;
  const curB = selB.value;

  selA.innerHTML = `<option value="">Select Team A</option>`;
  selB.innerHTML = `<option value="">Select Team B</option>`;

  for (const t of state.teams) {
    const label = `${t.team_name || "Untitled"} • ${t.total_power} power`;

    const optA = document.createElement("option");
    optA.value = t.team_id;
    optA.textContent = label;
    selA.appendChild(optA);

    const optB = document.createElement("option");
    optB.value = t.team_id;
    optB.textContent = label;
    selB.appendChild(optB);
  }

  // restore
  if (state.teams.some((x) => x.team_id === curA)) selA.value = curA;
  if (state.teams.some((x) => x.team_id === curB)) selB.value = curB;

  syncBattleButton();
}

function syncBattleButton() {
  const a = $("teamASelect").value;
  const b = $("teamBSelect").value;
  $("btnBattle").disabled = !(a && b && a !== b);
}

async function startBattle() {
  try {
    const teamA = $("teamASelect").value;
    const teamB = $("teamBSelect").value;
    if (!teamA || !teamB || teamA === teamB) return;

    $("battleEmpty").classList.add("d-none");
    $("battleRounds").innerHTML = `<div class="text-secondary small">Simulating…</div>`;
    $("battleWinner").classList.add("d-none");

    const result = await apiFetch(`${API_PREFIX}/battle`, {
      method: "POST",
      body: JSON.stringify({ team_a_id: teamA, team_b_id: teamB }),
    });

    renderBattleResult(result);
    toast("success", "Battle done", `Winner: ${result.winner}`);
  } catch (e) {
    toast("error", "Battle failed", e.message);
  }
}

function renderBattleResult(result) {
  const rounds = result.rounds || [];
  $("roundsCount").textContent = `${rounds.length} rounds`;

  const winnerBox = $("battleWinner");
  winnerBox.textContent =
    result.winner === "A" ? "Winner: Team A 🏆" :
    result.winner === "B" ? "Winner: Team B 🏆" :
    "Result: DRAW";

  winnerBox.classList.remove("d-none");

  const container = $("battleRounds");
  container.innerHTML = "";

  for (const r of rounds) {
    const el = document.createElement("div");
    el.className = "round";

    const a = r.team_a;
    const b = r.team_b;

    el.innerHTML = `
      <div class="round-head">
        <div><i class="bi bi-clock-history me-1"></i> Round ${r.round}</div>
        <div class="text-secondary">Damage is simultaneous</div>
      </div>

      <div class="round-grid">
        ${fighterCardHTML("Team A", a)}
        ${fighterCardHTML("Team B", b)}
      </div>
    `;

    container.appendChild(el);
  }
}

function fighterCardHTML(label, f) {
  const ko = f.ko ? `<span class="ko-badge">KO</span>` : "";
  return `
    <div class="fighter">
      <div class="top">
        <div class="name">${escapeHtml(label)} • Slot ${escapeHtml(f.slot)}</div>
        ${ko}
      </div>
      <div class="meta">${escapeHtml(f.name)} (${escapeHtml(f.type)}) • Power ${escapeHtml(f.power)}</div>
      <div class="mt-2 small text-secondary">
        Life: <b class="text-white">${escapeHtml(f.life_before)}</b>
        &nbsp;→&nbsp;
        <b class="text-white">${escapeHtml(f.life_after)}</b>
        <span class="ms-2">(-${Number(f.damage_taken).toFixed(2)})</span>
      </div>
    </div>
  `;
}

(function () {
  "use strict";

  const STORAGE_WISH = "philibertdb_wishlist";
  const STORAGE_EXCL = "philibertdb_excluded";
  const STORAGE_USER = "philibertdb_user_session";
  const SUPABASE_URL = "https://phdhkfosthobjludbakb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_gkm0aAtrEAzZCjvXdkoIFA_qaIAOVEF";

  function loadUserSession() {
    try {
      const raw = localStorage.getItem(STORAGE_USER);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.username && parsed.passHash ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveUserSession(sess) {
    try {
      if (sess) localStorage.setItem(STORAGE_USER, JSON.stringify(sess));
      else localStorage.removeItem(STORAGE_USER);
    } catch (e) {}
  }

  async function hashCredentials(username, password) {
    const input = `${username.trim().toLowerCase()}:${password}`;
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function supabaseRpc(fnName, body) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Error del servidor (${res.status}): ${txt}`);
    }
    return await res.json();
  }

  function loadIdSet(key) {
    try {
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveIdSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (e) {}
  }

  const state = {
    db: null,
    activeTab: "weekly",
    viewMode: "table", // 'table' | 'grid'
    selectedWeekId: null,
    search: "",
    category: "",
    language: "",
    minDiscount: 0,
    onlyHistLow: false,
    onlyInStock: false,
    onlyWishlist: false,
    showExcluded: false,
    wishlist: loadIdSet(STORAGE_WISH),
    excluded: loadIdSet(STORAGE_EXCL),
    userSession: loadUserSession(),
    modalPid: null,
    sortKey: "discountPct",
    sortDir: "desc",
  };

  const els = {
    countdownTimer: document.getElementById("countdown-timer"),
    lastUpdated: document.getElementById("last-updated"),
    syncOpenBtn: document.getElementById("sync-open-btn"),
    syncBtnLabel: document.getElementById("sync-btn-label"),
    syncModal: document.getElementById("sync-modal"),
    syncModalClose: document.getElementById("sync-modal-close"),
    authLoggedOutBox: document.getElementById("auth-logged-out-box"),
    authLoggedInBox: document.getElementById("auth-logged-in-box"),
    authUsername: document.getElementById("auth-username"),
    authPassword: document.getElementById("auth-password"),
    authLoginBtn: document.getElementById("auth-login-btn"),
    authRegisterBtn: document.getElementById("auth-register-btn"),
    authCurrentUser: document.getElementById("auth-current-user"),
    syncNowBtn: document.getElementById("sync-now-btn"),
    syncDisconnectBtn: document.getElementById("sync-disconnect-btn"),
    syncStatusMsg: document.getElementById("sync-status-msg"),
    syncCopySnapshotBtn: document.getElementById("sync-copy-snapshot-btn"),
    syncExportJsonBtn: document.getElementById("sync-export-json-btn"),
    syncImportFile: document.getElementById("sync-import-file"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
    wishlistOpenBtn: document.getElementById("wishlist-open-btn"),
    wishlistBrowseBtn: document.getElementById("wishlist-browse-btn"),
    wishlistOpenCount: document.getElementById("wishlist-open-count"),
    kpiWeekGames: document.getElementById("kpi-week-games"),
    kpiWeekId: document.getElementById("kpi-week-id"),
    kpiMaxDiscount: document.getElementById("kpi-max-discount"),
    kpiMaxGame: document.getElementById("kpi-max-game"),
    kpiAvgDiscount: document.getElementById("kpi-avg-discount"),
    kpiTotalGames: document.getElementById("kpi-total-games"),
    kpiTotalWeeks: document.getElementById("kpi-total-weeks"),
    tabs: document.querySelectorAll(".tab"),
    panels: document.querySelectorAll(".tab-panel"),
    filtersToolbar: document.getElementById("filters-toolbar"),
    weekSelectWrap: document.getElementById("week-select-wrap"),
    weekSelect: document.getElementById("week-select"),
    categorySelect: document.getElementById("category-select"),
    languageSelect: document.getElementById("language-select"),
    minDiscountSelect: document.getElementById("min-discount-select"),
    searchInput: document.getElementById("search-input"),
    viewToggle: document.getElementById("view-toggle"),
    viewBtns: document.querySelectorAll(".view-btn"),
    chips: document.querySelectorAll(".chip"),
    tabWishlistCount: document.getElementById("tab-wishlist-count"),
    chipWishlistCount: document.getElementById("chip-wishlist-count"),
    chipExcludedCount: document.getElementById("chip-excluded-count"),
    wishlistCount: document.getElementById("wishlist-count"),
    wishlistTotalCount: document.getElementById("wishlist-total-count"),
    wishlistLiveCount: document.getElementById("wishlist-live-count"),
    wishlistEmpty: document.getElementById("wishlist-empty"),
    wishlistGrid: document.getElementById("wishlist-grid"),
    weeklyCount: document.getElementById("weekly-count"),
    weeklyTableWrap: document.getElementById("weekly-table-wrap"),
    weeklyTbody: document.getElementById("weekly-tbody"),
    weeklyCardsGrid: document.getElementById("weekly-cards-grid"),
    weeklyHeaders: document.querySelectorAll("#weekly-table th.sortable"),
    matrixCount: document.getElementById("matrix-count"),
    matrixThead: document.getElementById("matrix-thead"),
    matrixTbody: document.getElementById("matrix-tbody"),
    archiveGrid: document.getElementById("archive-grid"),
    modal: document.getElementById("game-modal"),
    modalClose: document.getElementById("modal-close"),
    modalImg: document.getElementById("modal-img"),
    modalBadges: document.getElementById("modal-badges"),
    modalTitle: document.getElementById("modal-title"),
    modalBrand: document.getElementById("modal-brand"),
    modalLink: document.getElementById("modal-link"),
    modalBggLink: document.getElementById("modal-bgg-link"),
    modalWishBtn: document.getElementById("modal-wish-btn"),
    modalExcludeBtn: document.getElementById("modal-exclude-btn"),
    modalBestPct: document.getElementById("modal-best-pct"),
    modalLowestPrice: document.getElementById("modal-lowest-price"),
    modalAppearances: document.getElementById("modal-appearances"),
    modalLastSeen: document.getElementById("modal-last-seen"),
    modalChart: document.getElementById("modal-chart"),
    modalHistoryTbody: document.getElementById("modal-history-tbody"),
  };

  function formatEur(val) {
    if (val === null || val === undefined || Number.isNaN(val)) return "--";
    return Number(val).toFixed(2).replace(".", ",") + "€";
  }

  function discountClass(pct) {
    if (pct >= 50) return "disc-high";
    if (pct >= 30) return "disc-mid";
    if (pct >= 15) return "disc-low";
    return "disc-min";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function bggSearchUrl(name) {
    const clean = String(name || "")
      .replace(/\s*-\s*(French|English|VF|VO|Edition).*$/i, "")
      .trim();
    return "https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=" + encodeURIComponent(clean || name || "");
  }

  function splitLanguages(language) {
    return String(language || "")
      .split(/[,;|]/)
      .map((item) => item.trim())
      .filter((item) => item && item !== "N/A" && !/^\.{3}$/.test(item));
  }

  function formatLanguage(lang) {
    const languages = splitLanguages(lang);
    if (languages.length === 0) return "—";
    const map = {
      "French": "🇫🇷 Francés",
      "English": "🇬🇧 Inglés",
      "Spanish": "🇪🇸 Español",
      "German": "🇩🇪 Alemán",
      "Italian": "🇮🇹 Italiano",
      "Multilingual": "🌐 Multi",
      "Language independent": "🌐 Sin idioma",
    };
    return languages.map((language) => map[language] || language).join(" / ");
  }

  function updatePrefCounters() {
    els.tabWishlistCount.textContent = state.wishlist.size;
    els.chipWishlistCount.textContent = state.wishlist.size;
    els.chipExcludedCount.textContent = state.excluded.size;
    els.wishlistOpenCount.textContent = state.wishlist.size;
  }

  function toggleWishlist(pid) {
    pid = String(pid);
    if (state.wishlist.has(pid)) {
      state.wishlist.delete(pid);
    } else {
      state.wishlist.add(pid);
      state.excluded.delete(pid);
      saveIdSet(STORAGE_EXCL, state.excluded);
    }
    saveIdSet(STORAGE_WISH, state.wishlist);
    updatePrefCounters();
    if (state.modalPid === pid) syncModalPrefButtons(pid);
    renderActiveView();
    pushCloudLists();
  }

  function toggleExcluded(pid) {
    pid = String(pid);
    if (state.excluded.has(pid)) {
      state.excluded.delete(pid);
    } else {
      state.excluded.add(pid);
      state.wishlist.delete(pid);
      saveIdSet(STORAGE_WISH, state.wishlist);
    }
    saveIdSet(STORAGE_EXCL, state.excluded);
    updatePrefCounters();
    if (state.modalPid === pid) syncModalPrefButtons(pid);
    renderActiveView();
    pushCloudLists();
  }

  // --- Optional Supabase Account & Link Sync ---
  function updateSyncUI() {
    const loggedIn = Boolean(state.userSession);
    els.syncOpenBtn.classList.toggle("sync-connected", loggedIn);
    els.syncBtnLabel.textContent = loggedIn ? `👤 ${state.userSession.username}` : "👤 Cuenta";
    els.authLoggedOutBox.hidden = loggedIn;
    els.authLoggedInBox.hidden = !loggedIn;
    if (loggedIn) {
      els.authCurrentUser.textContent = state.userSession.username;
    }
  }

  function setSyncStatus(msg, isErr) {
    els.syncStatusMsg.textContent = msg;
    els.syncStatusMsg.className = "sync-status " + (isErr ? "err" : "ok");
  }

  async function pushCloudLists() {
    if (!state.userSession) return;
    try {
      await supabaseRpc("philibert_save_lists", {
        p_username: state.userSession.username,
        p_pass_hash: state.userSession.passHash,
        p_wishlist: Array.from(state.wishlist),
        p_excluded: Array.from(state.excluded),
      });
    } catch (e) {
      console.warn("Supabase save failed:", e);
    }
  }

  function applyRemoteLists(data, mergeLocal) {
    const remoteWish = Array.isArray(data.wishlist) ? data.wishlist.map(String) : [];
    const remoteExcl = Array.isArray(data.excluded) ? data.excluded.map(String) : [];
    if (mergeLocal) {
      remoteWish.forEach((id) => state.wishlist.add(id));
      remoteExcl.forEach((id) => {
        if (!state.wishlist.has(id)) state.excluded.add(id);
      });
    } else {
      state.wishlist = new Set(remoteWish);
      state.excluded = new Set(remoteExcl);
    }
    saveIdSet(STORAGE_WISH, state.wishlist);
    saveIdSet(STORAGE_EXCL, state.excluded);
    updatePrefCounters();
    renderActiveView();
  }

  async function pullCloudLists(mergeLocal) {
    if (!state.userSession) return false;
    const res = await supabaseRpc("philibert_login", {
      p_username: state.userSession.username,
      p_pass_hash: state.userSession.passHash,
    });
    if (!res || !res.ok) {
      throw new Error((res && res.error) || "No se pudo sincronizar.");
    }
    applyRemoteLists(res, mergeLocal);
    return true;
  }

  async function handleAuth(mode) {
    const username = els.authUsername.value.trim().toLowerCase();
    const password = els.authPassword.value;
    if (username.length < 3 || /\s/.test(username)) {
      setSyncStatus("El usuario debe tener al menos 3 caracteres y sin espacios.", true);
      return;
    }
    if (password.length < 4) {
      setSyncStatus("La contraseña debe tener al menos 4 caracteres.", true);
      return;
    }
    setSyncStatus(mode === "register" ? "Creando usuario..." : "Iniciando sesión...", false);
    try {
      const passHash = await hashCredentials(username, password);
      const res =
        mode === "register"
          ? await supabaseRpc("philibert_register", {
              p_username: username,
              p_pass_hash: passHash,
              p_wishlist: Array.from(state.wishlist),
              p_excluded: Array.from(state.excluded),
            })
          : await supabaseRpc("philibert_login", {
              p_username: username,
              p_pass_hash: passHash,
            });

      if (!res || !res.ok) {
        setSyncStatus((res && res.error) || "Error al autenticar.", true);
        return;
      }

      state.userSession = { username: res.username || username, passHash };
      saveUserSession(state.userSession);
      if (mode === "login") {
        applyRemoteLists(res, false);
      }
      els.authPassword.value = "";
      updateSyncUI();
      setSyncStatus(
        mode === "register"
          ? `¡Usuario '${username}' creado! Tus listas ya están sincronizadas.`
          : `¡Bienvenido, ${username}! Listas sincronizadas.`,
        false
      );
    } catch (err) {
      setSyncStatus(err.message, true);
    }
  }

  function handleUrlSyncHash() {
    const hash = location.hash || "";
    if (hash.startsWith("#lists=")) {
      try {
        const raw = atob(decodeURIComponent(hash.slice(7)));
        const data = JSON.parse(raw);
        if (Array.isArray(data.w)) data.w.forEach((id) => state.wishlist.add(String(id)));
        if (Array.isArray(data.e)) data.e.forEach((id) => state.excluded.add(String(id)));
        saveIdSet(STORAGE_WISH, state.wishlist);
        saveIdSet(STORAGE_EXCL, state.excluded);
        history.replaceState(null, "", location.pathname + location.search);
      } catch (e) {}
    }
  }

  function syncModalPrefButtons(pid) {
    const isWished = state.wishlist.has(pid);
    const isExcl = state.excluded.has(pid);
    els.modalWishBtn.textContent = isWished ? "★ En deseados" : "☆ Deseado";
    els.modalWishBtn.classList.toggle("btn-wish-active", isWished);
    els.modalExcludeBtn.textContent = isExcl ? "↩ Restaurar juego" : "🚫 Excluir";
    els.modalExcludeBtn.classList.toggle("btn-exclude-active", isExcl);
  }

  async function loadDatabase() {
    if (location.protocol !== "file:") {
      try {
        const res = await fetch("data/flash_sales.json?t=" + Date.now());
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn("Fetch flash_sales.json failed, falling back to db.js", e);
      }
    }
    if (window.PHILIBERT_DB) return window.PHILIBERT_DB;
    throw new Error("No se pudo cargar la base de datos. Abre abrir.bat o ejecuta php scripts/scrape.php.");
  }

  function startCountdown(countdownEnd) {
    if (!countdownEnd) {
      els.countdownTimer.textContent = "Martes 12:00 CET";
      return;
    }
    const target = new Date(countdownEnd.replace(" ", "T") + "+01:00").getTime();
    function tick() {
      const diff = target - Date.now();
      if (diff <= 0) {
        els.countdownTimer.textContent = "¡Nueva rotación!";
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      els.countdownTimer.textContent = `${d}d ${h}h ${m}m`;
    }
    tick();
    setInterval(tick, 30000);
  }

  function initSelectors() {
    const weeks = state.db.weeks || [];
    state.selectedWeekId = state.db.currentWeekId || (weeks[0] && weeks[0].weekId) || "";

    els.weekSelect.innerHTML = weeks
      .map((w) => `<option value="${escapeHtml(w.weekId)}">${escapeHtml(w.weekId)} (${w.totalGames} juegos)</option>`)
      .join("");
    els.weekSelect.value = state.selectedWeekId;

    const cats = new Set();
    const langs = new Set();
    Object.values(state.db.games || {}).forEach((g) => {
      if (g.category) cats.add(g.category);
      splitLanguages(g.language).forEach((language) => langs.add(language));
    });
    const sortedCats = Array.from(cats).sort();
    els.categorySelect.innerHTML =
      '<option value="">Todas</option>' +
      sortedCats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");

    const sortedLangs = Array.from(langs).sort();
    els.languageSelect.innerHTML =
      '<option value="">Todos</option>' +
      sortedLangs.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(formatLanguage(l))}</option>`).join("");
  }

  function updateKPIs() {
    const weeks = state.db.weeks || [];
    const games = Object.values(state.db.games || {});
    const currentWeek = weeks.find((w) => w.weekId === state.selectedWeekId) || weeks[0];

    if (state.db.lastUpdated) {
      const d = new Date(state.db.lastUpdated);
      els.lastUpdated.textContent = d.toLocaleString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    if (currentWeek) {
      els.kpiWeekGames.textContent = currentWeek.totalGames;
      els.kpiWeekId.textContent = `Martes ${currentWeek.weekId}`;
      els.kpiMaxDiscount.textContent = `-${currentWeek.maxDiscountPct}%`;
      els.kpiAvgDiscount.textContent = `-${currentWeek.avgDiscountPct}%`;

      let topGame = null;
      let topPct = -1;
      for (const g of games) {
        const rec = (g.history || []).find((h) => h.weekId === currentWeek.weekId);
        if (rec && rec.discountPct > topPct) {
          topPct = rec.discountPct;
          topGame = g.name;
        }
      }
      els.kpiMaxGame.textContent = topGame || "--";
      startCountdown(currentWeek.countdownEnd);
    }

    els.kpiTotalGames.textContent = games.length;
    els.kpiTotalWeeks.textContent = `${weeks.length} ${weeks.length === 1 ? "semana registrada" : "semanas registradas"}`;
  }

  function getWeeklyRows() {
    const weekId = state.selectedWeekId;
    const q = state.search.trim().toLowerCase();
    const rows = [];

    for (const g of Object.values(state.db.games || {})) {
      const rec = (g.history || []).find((h) => h.weekId === weekId);
      if (!rec) continue;

      const isExcluded = state.excluded.has(String(g.id));
      const isWished = state.wishlist.has(String(g.id));

      if (state.showExcluded) {
        if (!isExcluded) continue;
      } else {
        if (isExcluded) continue;
      }
      if (state.onlyWishlist && !isWished) continue;

      if (state.category && g.category !== state.category) continue;
      if (state.language && !splitLanguages(g.language).includes(state.language)) continue;
      if (rec.discountPct < state.minDiscount) continue;
      if (state.onlyInStock && !rec.inStock) continue;
      const isHistLow = rec.discountPct >= g.bestDiscountPct && rec.discountPct > 0;
      if (state.onlyHistLow && !isHistLow) continue;

      if (q) {
        const hay = `${g.name} ${g.brand} ${g.id}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const savings =
        rec.discountEur !== null && rec.discountEur !== undefined
          ? rec.discountEur
          : rec.originalPrice !== null && rec.price !== null
          ? Math.max(0, Number((rec.originalPrice - rec.price).toFixed(2)))
          : 0;

      rows.push({
        id: g.id,
        name: g.name,
        brand: g.brand || "—",
        language: g.language || "",
        category: g.category || "",
        image: g.image,
        url: g.url,
        price: rec.price,
        originalPrice: rec.originalPrice,
        discountEur: savings,
        discountPct: rec.discountPct,
        inStock: rec.inStock,
        bestDiscountPct: g.bestDiscountPct,
        appearances: (g.history || []).length,
        isHistLow,
        isNew: g.firstSeenWeek === weekId,
      });
    }

    const dir = state.sortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      const va = a[state.sortKey];
      const vb = b[state.sortKey];
      if (typeof va === "string") {
        return va.localeCompare(vb, "es") * dir;
      }
      return ((va ?? 0) - (vb ?? 0)) * dir;
    });

    return rows;
  }

  function renderWeekly() {
    const rows = getWeeklyRows();
    els.weeklyCount.textContent = `Mostrando ${rows.length} juegos (semana ${state.selectedWeekId})`;

    if (state.viewMode === "grid") {
      els.weeklyTableWrap.hidden = true;
      els.weeklyCardsGrid.hidden = false;

      if (rows.length === 0) {
        els.weeklyCardsGrid.innerHTML =
          '<div class="kpi-card" style="grid-column:1/-1;text-align:center;color:var(--text-muted)">No hay juegos que coincidan con los filtros.</div>';
        return;
      }

      els.weeklyCardsGrid.innerHTML = rows
        .map((r) => {
          const isWished = state.wishlist.has(String(r.id));
          const isExcl = state.excluded.has(String(r.id));
          return `
          <article class="deal-card" data-pid="${escapeHtml(r.id)}">
            <div class="deal-card-media">
              <img src="${escapeHtml(r.image)}" alt="${escapeHtml(r.name)}" loading="lazy" />
              <div class="deal-card-actions">
                <button class="pref-btn ${isWished ? "wished" : ""}" data-action="wish" data-pid="${escapeHtml(r.id)}" title="${isWished ? "Quitar de deseados" : "Agregar a deseados"}" type="button">${isWished ? "★" : "☆"}</button>
                <button class="pref-btn ${isExcl ? "excluded" : ""}" data-action="exclude" data-pid="${escapeHtml(r.id)}" title="${isExcl ? "Restaurar juego" : "Excluir juego"}" type="button">${isExcl ? "↩" : "🚫"}</button>
              </div>
              <span class="disc-badge deal-card-disc ${discountClass(r.discountPct)}">-${r.discountPct}%</span>
            </div>
            <div class="deal-card-body">
              <div class="deal-card-title">${escapeHtml(r.name)}</div>
              <div class="deal-card-brand">${escapeHtml(r.brand)} · ${escapeHtml(formatLanguage(r.language))}</div>
              <div class="deal-card-footer">
                <div>
                  <span class="price-old">${formatEur(r.originalPrice)}</span>
                  <span class="price-now" style="margin-left:6px">${formatEur(r.price)}</span>
                </div>
                <div class="store-links">
                  <a class="ext-btn ext-btn-philibert" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">
                    Philibert ↗
                  </a>
                  <a class="ext-btn ext-btn-bgg" href="${escapeHtml(bggSearchUrl(r.name))}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">
                    BGG ↗
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
        })
        .join("");
      return;
    }

    els.weeklyTableWrap.hidden = false;
    els.weeklyCardsGrid.hidden = true;

    if (rows.length === 0) {
      els.weeklyTbody.innerHTML =
        '<tr><td colspan="12" style="text-align:center;color:var(--text-muted);padding:28px;">No hay juegos que coincidan con los filtros.</td></tr>';
      return;
    }

    els.weeklyTbody.innerHTML = rows
      .map((r) => {
        const tags = [];
        if (r.isNew) tags.push('<span class="tag tag-new">Nuevo</span>');
        if (r.isHistLow && r.appearances > 1) tags.push('<span class="tag tag-low">Mínimo hist.</span>');
        if (!r.inStock) tags.push('<span class="tag tag-oos">Agotado</span>');
        const isWished = state.wishlist.has(String(r.id));
        const isExcl = state.excluded.has(String(r.id));

        return `
          <tr data-pid="${escapeHtml(r.id)}">
            <td class="col-img">
              <img class="thumb" src="${escapeHtml(r.image)}" alt="" loading="lazy" />
            </td>
            <td>
              <div class="game-title-cell">
                <span class="game-name">${escapeHtml(r.name)}</span>
                ${tags.length ? `<div class="game-tags">${tags.join("")}</div>` : ""}
              </div>
            </td>
            <td>${escapeHtml(r.brand)}</td>
            <td><span class="lang-badge">${escapeHtml(formatLanguage(r.language))}</span></td>
            <td class="num"><span class="price-old">${formatEur(r.originalPrice)}</span></td>
            <td class="num"><span class="price-now">${formatEur(r.price)}</span></td>
            <td class="num"><span class="savings-val">-${formatEur(r.discountEur)}</span></td>
            <td class="num"><span class="disc-badge ${discountClass(r.discountPct)}">-${r.discountPct}%</span></td>
            <td class="num"><span class="disc-badge ${discountClass(r.bestDiscountPct)}">-${r.bestDiscountPct}%</span></td>
            <td class="num">${r.appearances}</td>
            <td class="col-prefs">
              <div class="pref-btns">
                <button class="pref-btn ${isWished ? "wished" : ""}" data-action="wish" data-pid="${escapeHtml(r.id)}" title="${isWished ? "Quitar de deseados" : "Agregar a deseados"}" type="button">${isWished ? "★" : "☆"}</button>
                <button class="pref-btn ${isExcl ? "excluded" : ""}" data-action="exclude" data-pid="${escapeHtml(r.id)}" title="${isExcl ? "Restaurar juego" : "Excluir juego"}" type="button">${isExcl ? "↩" : "🚫"}</button>
              </div>
            </td>
            <td class="col-link">
              <div class="store-links">
                <a class="ext-btn ext-btn-philibert" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">
                  Philibert ↗
                </a>
                <a class="ext-btn ext-btn-bgg" href="${escapeHtml(bggSearchUrl(r.name))}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">
                  BGG ↗
                </a>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderMatrix() {
    const weeks = (state.db.weeks || []).slice().sort((a, b) => a.weekId.localeCompare(b.weekId));
    const q = state.search.trim().toLowerCase();

    const games = Object.values(state.db.games || {}).filter((g) => {
      if (state.excluded.has(String(g.id))) return false;
      if (state.onlyWishlist && !state.wishlist.has(String(g.id))) return false;
      if (state.category && g.category !== state.category) return false;
      if (state.language && !splitLanguages(g.language).includes(state.language)) return false;
      if (g.bestDiscountPct < state.minDiscount) return false;
      if (q) {
        const hay = `${g.name} ${g.brand} ${g.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    games.sort((a, b) => b.bestDiscountPct - a.bestDiscountPct || a.name.localeCompare(b.name, "es"));

    els.matrixCount.textContent = `Mostrando ${games.length} juegos × ${weeks.length} semanas`;

    els.matrixThead.innerHTML = `
      <tr>
        <th>Juego</th>
        <th class="num">Mejor %</th>
        <th class="num">Apariciones</th>
        ${weeks.map((w) => `<th class="matrix-cell">${escapeHtml(w.weekId)}</th>`).join("")}
      </tr>
    `;

    if (games.length === 0) {
      els.matrixTbody.innerHTML =
        `<tr><td colspan="${3 + weeks.length}" style="text-align:center;color:var(--text-muted);padding:28px;">No hay datos para mostrar.</td></tr>`;
      return;
    }

    els.matrixTbody.innerHTML = games
      .map((g) => {
        const byWeek = new Map((g.history || []).map((h) => [h.weekId, h]));
        const cells = weeks
          .map((w) => {
            const h = byWeek.get(w.weekId);
            if (!h) return '<td class="matrix-cell"><span class="disc-none">—</span></td>';
            return `<td class="matrix-cell" title="${formatEur(h.price)} (antes ${formatEur(h.originalPrice)})">
              <span class="disc-badge ${discountClass(h.discountPct)}">-${h.discountPct}%</span>
            </td>`;
          })
          .join("");

        return `
          <tr data-pid="${escapeHtml(g.id)}">
            <td>
              <div class="game-title-cell">
                <span class="game-name">${escapeHtml(g.name)}</span>
                <span style="font-size:11px;color:var(--text-muted)">${escapeHtml(g.brand || "")}</span>
              </div>
            </td>
            <td class="num"><span class="disc-badge ${discountClass(g.bestDiscountPct)}">-${g.bestDiscountPct}%</span></td>
            <td class="num">${(g.history || []).length}</td>
            ${cells}
          </tr>
        `;
      })
      .join("");
  }

  function renderWishlistTab() {
    const currentWeekId = state.db.currentWeekId;
    const wishedGames = Array.from(state.wishlist)
      .map((pid) => (state.db.games || {})[pid])
      .filter(Boolean);

    const wishRows = wishedGames.map((game) => {
      const history = (game.history || []).slice().sort((a, b) => a.weekId.localeCompare(b.weekId));
      const latest = history[history.length - 1] || {};
      return { game, history, latest, isActiveNow: latest.weekId === currentWeekId };
    });
    const activeCount = wishRows.filter((item) => item.isActiveNow).length;

    els.wishlistCount.textContent = `${wishedGames.length} ${wishedGames.length === 1 ? "juego guardado" : "juegos guardados"}`;
    els.wishlistTotalCount.textContent = wishedGames.length;
    els.wishlistLiveCount.textContent = activeCount;
    els.wishlistEmpty.hidden = wishedGames.length > 0;
    els.wishlistGrid.hidden = wishedGames.length === 0;

    if (wishedGames.length === 0) {
      els.wishlistGrid.innerHTML = "";
      return;
    }

    wishRows.sort((a, b) => {
      return Number(b.isActiveNow) - Number(a.isActiveNow) ||
        (b.isActiveNow ? b.latest.discountPct - a.latest.discountPct : 0) ||
        a.game.name.localeCompare(b.game.name, "es");
    });

    els.wishlistGrid.innerHTML = wishRows
      .map(({ game, history, latest, isActiveNow }, index) => {
        const appearanceLabel = `${history.length} ${history.length === 1 ? "aparición" : "apariciones"}`;
        const latestWeekLabel = latest.weekId ? `Última vez · ${latest.weekId}` : "Sin historial de ofertas";
        const originalPrice = Number(latest.originalPrice);
        const hasOldPrice = Number.isFinite(originalPrice) && originalPrice > Number(latest.price);
        return `
          <article class="wishlist-card ${isActiveNow ? "is-live" : ""}" data-pid="${escapeHtml(game.id)}" style="--wish-index:${Math.min(index, 8)}">
            <div class="wishlist-card-art">
              <img src="${escapeHtml(game.image || "")}" alt="${escapeHtml(game.name)}" loading="lazy" />
              <span class="wishlist-card-status ${isActiveNow ? "status-live" : "status-waiting"}">
                <span class="wishlist-status-dot"></span>${isActiveNow ? "En oferta ahora" : "En la mira"}
              </span>
              <button class="wishlist-remove" data-action="wish" data-pid="${escapeHtml(game.id)}" title="Quitar ${escapeHtml(game.name)} de deseados" aria-label="Quitar ${escapeHtml(game.name)} de deseados" type="button">×</button>
              ${isActiveNow
                ? `<span class="disc-badge wishlist-card-discount ${discountClass(latest.discountPct || 0)}">-${latest.discountPct || 0}%</span>`
                : `<span class="wishlist-card-latest">${escapeHtml(latest.weekId || "SIN HISTORIAL")}</span>`}
            </div>
            <div class="wishlist-card-body">
              <div class="wishlist-card-maker">${escapeHtml(game.brand || "Editorial desconocida")}</div>
              <h3 class="wishlist-card-title" title="${escapeHtml(game.name)}">${escapeHtml(game.name)}</h3>
              <div class="wishlist-card-language">
                <span class="lang-badge">${escapeHtml(formatLanguage(game.language))}</span>
                <span>${escapeHtml(appearanceLabel)}</span>
              </div>
              <div class="wishlist-card-metrics">
                <div class="wishlist-price-block">
                  <span class="wishlist-metric-label">${isActiveNow ? "PRECIO ACTUAL" : "ÚLTIMO PRECIO"}</span>
                  <strong>${formatEur(latest.price)}</strong>
                  ${hasOldPrice ? `<span class="price-old">${formatEur(latest.originalPrice)}</span>` : ""}
                </div>
                <div class="wishlist-record-block">
                  <span class="wishlist-metric-label">MEJOR REBAJA</span>
                  <span class="disc-badge ${discountClass(game.bestDiscountPct || 0)}">-${game.bestDiscountPct || 0}%</span>
                </div>
              </div>
              <div class="wishlist-card-last-seen">${escapeHtml(latestWeekLabel)}</div>
              <div class="wishlist-card-actions">
                <button class="btn btn-wishlist-details" data-action="details" data-pid="${escapeHtml(game.id)}" type="button">Ver historial <span aria-hidden="true">↗</span></button>
                <a class="ext-btn ext-btn-philibert" href="${escapeHtml(game.url || "#")}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Philibert</a>
                <a class="ext-btn ext-btn-bgg" href="${escapeHtml(bggSearchUrl(game.name))}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">BGG</a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderArchive() {
    const weeks = state.db.weeks || [];
    els.archiveGrid.innerHTML = weeks
      .map((w) => `
        <article class="archive-card" data-week="${escapeHtml(w.weekId)}">
          <div class="archive-head">
            <span class="archive-date">Martes ${escapeHtml(w.weekId)}</span>
            <span class="disc-badge ${discountClass(w.maxDiscountPct)}">Hasta -${w.maxDiscountPct}%</span>
          </div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
            Fin de rotación: ${escapeHtml(w.countdownEnd || "—")}
          </div>
          <div class="archive-stats">
            <div>
              <span style="color:var(--text-muted)">Juegos</span>
              <span class="archive-stat-val">${w.totalGames}</span>
            </div>
            <div>
              <span style="color:var(--text-muted)">Promedio</span>
              <span class="archive-stat-val text-cyan">-${w.avgDiscountPct}%</span>
            </div>
            <div>
              <span style="color:var(--text-muted)">Máximo</span>
              <span class="archive-stat-val text-steam-green">-${w.maxDiscountPct}%</span>
            </div>
          </div>
        </article>
      `)
      .join("");
  }

  function renderChart(history) {
    if (!history || history.length === 0) {
      els.modalChart.innerHTML = "<p style='color:var(--text-muted)'>Sin historial suficiente.</p>";
      return;
    }

    const width = Math.max(520, history.length * 76);
    const height = 180;
    const padL = 42;
    const padR = 24;
    const padT = 20;
    const padB = 34;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const maxPct = Math.max(60, ...history.map((h) => h.discountPct));

    const pts = history.map((h, i) => {
      const x = history.length === 1 ? padL + innerW / 2 : padL + (i / (history.length - 1)) * innerW;
      const y = padT + innerH - (h.discountPct / maxPct) * innerH;
      return { x, y, h };
    });

    const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const gridLines = [0, 25, 50, maxPct]
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .map((val) => {
        const y = padT + innerH - (val / maxPct) * innerH;
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#2c3748" stroke-dasharray="3,3" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#8f9fb5" font-size="11">-${val}%</text>
        `;
      })
      .join("");

    const dots = pts
      .map(
        (p) => `
        <g>
          <circle cx="${p.x}" cy="${p.y}" r="5" fill="#beee11" stroke="#12161c" stroke-width="2">
            <title>${p.h.weekId}: -${p.h.discountPct}% (${formatEur(p.h.price)})</title>
          </circle>
          <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" fill="#beee11" font-size="11" font-weight="700">-${p.h.discountPct}%</text>
          <text x="${p.x}" y="${height - 10}" text-anchor="middle" fill="#8f9fb5" font-size="10">${escapeHtml(p.h.weekId.slice(5))}</text>
        </g>
      `
      )
      .join("");

    els.modalChart.innerHTML = `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        ${gridLines}
        ${pts.length > 1 ? `<polyline fill="none" stroke="#beee11" stroke-width="2.5" points="${polyline}" />` : ""}
        ${dots}
      </svg>
    `;
  }

  function openGameModal(pid) {
    const g = (state.db.games || {})[pid];
    if (!g) return;

    const history = (g.history || []).slice().sort((a, b) => a.weekId.localeCompare(b.weekId));

    state.modalPid = String(pid);
    syncModalPrefButtons(state.modalPid);

    els.modalImg.src = g.image || "";
    els.modalTitle.textContent = g.name;
    els.modalBrand.textContent = [g.brand, g.category, formatLanguage(g.language)].filter(Boolean).join(" • ");
    els.modalLink.href = g.url || "#";
    els.modalBggLink.href = bggSearchUrl(g.name);
    els.modalBestPct.textContent = `-${g.bestDiscountPct}%`;
    els.modalLowestPrice.textContent = formatEur(g.lowestPrice);
    els.modalAppearances.textContent = history.length;
    els.modalLastSeen.textContent = g.lastSeenWeek || "--";

    els.modalBadges.innerHTML = (g.subcategories || [])
      .slice(0, 3)
      .map((s) => `<span class="tag tag-new">${escapeHtml(s)}</span>`)
      .join("");

    renderChart(history);

    els.modalHistoryTbody.innerHTML = history
      .slice()
      .reverse()
      .map(
        (h) => `
        <tr>
          <td style="font-family:var(--mono)">${escapeHtml(h.weekId)}</td>
          <td class="num"><span class="price-old">${formatEur(h.originalPrice)}</span></td>
          <td class="num"><span class="price-now">${formatEur(h.price)}</span></td>
          <td class="num">-${formatEur(h.discountEur)}</td>
          <td class="num"><span class="disc-badge ${discountClass(h.discountPct)}">-${h.discountPct}%</span></td>
          <td>${h.inStock ? '<span class="tag tag-low">En stock</span>' : '<span class="tag tag-oos">Agotado</span>'}</td>
        </tr>
      `
      )
      .join("");

    els.modal.hidden = false;
  }

  function exportCsv() {
    const rows = [["game_id", "name", "brand", "category", "week_id", "original_eur", "price_eur", "discount_pct", "in_stock", "url"]];
    for (const g of Object.values(state.db.games || {})) {
      for (const h of g.history || []) {
        rows.push([
          g.id,
          `"${String(g.name).replace(/"/g, '""')}"`,
          `"${String(g.brand || "").replace(/"/g, '""')}"`,
          `"${String(g.category || "").replace(/"/g, '""')}"`,
          h.weekId,
          h.originalPrice ?? "",
          h.price ?? "",
          h.discountPct ?? 0,
          h.inStock ? "yes" : "no",
          g.url || "",
        ]);
      }
    }
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `philibert-flash-sales-${state.db.currentWeekId || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderActiveView() {
    const showToolbar = state.activeTab === "weekly" || state.activeTab === "matrix";
    els.filtersToolbar.style.display = showToolbar ? "flex" : "none";
    els.weekSelectWrap.style.display = state.activeTab === "weekly" ? "flex" : "none";
    els.viewToggle.style.display = state.activeTab === "weekly" ? "inline-flex" : "none";

    if (state.activeTab === "weekly") renderWeekly();
    if (state.activeTab === "wishlist") renderWishlistTab();
    if (state.activeTab === "matrix") renderMatrix();
    if (state.activeTab === "archive") renderArchive();
  }

  function activateTab(tabId) {
    state.activeTab = tabId;
    els.tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabId));
    els.tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.tab === tabId)));
    els.panels.forEach((panel) => panel.classList.toggle("active", panel.id === `panel-${tabId}`));
    renderActiveView();
  }

  function bindEvents() {
    els.tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activateTab(tab.dataset.tab);
      });
    });

    els.wishlistOpenBtn.addEventListener("click", () => activateTab("wishlist"));
    els.wishlistBrowseBtn.addEventListener("click", () => activateTab("weekly"));

    els.viewBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.view;
        els.viewBtns.forEach((b) => b.classList.toggle("active", b === btn));
        renderActiveView();
      });
    });

    els.chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        els.chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const mode = chip.dataset.chip;
        state.minDiscount = 0;
        state.onlyHistLow = false;
        state.onlyInStock = false;
        state.onlyWishlist = false;
        state.showExcluded = false;
        if (mode === "top50") state.minDiscount = 50;
        if (mode === "top30") state.minDiscount = 30;
        if (mode === "histlow") state.onlyHistLow = true;
        if (mode === "instock") state.onlyInStock = true;
        if (mode === "wishlist") state.onlyWishlist = true;
        if (mode === "excluded") state.showExcluded = true;
        els.minDiscountSelect.value = String(state.minDiscount);
        renderActiveView();
      });
    });

    els.weekSelect.addEventListener("change", (e) => {
      state.selectedWeekId = e.target.value;
      updateKPIs();
      renderActiveView();
    });

    els.categorySelect.addEventListener("change", (e) => {
      state.category = e.target.value;
      renderActiveView();
    });

    els.languageSelect.addEventListener("change", (e) => {
      state.language = e.target.value;
      renderActiveView();
    });

    els.minDiscountSelect.addEventListener("change", (e) => {
      state.minDiscount = Number(e.target.value);
      renderActiveView();
    });

    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderActiveView();
    });

    els.weeklyHeaders.forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = key === "name" || key === "brand" ? "asc" : "desc";
        }
        els.weeklyHeaders.forEach((h) => {
          h.classList.remove("active-sort", "asc", "desc");
          h.querySelector(".sort-ind").textContent = "";
        });
        th.classList.add("active-sort", state.sortDir);
        th.querySelector(".sort-ind").textContent = state.sortDir === "asc" ? "▲" : "▼";
        renderWeekly();
      });
    });

    els.weeklyTbody.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) {
        e.stopPropagation();
        if (btn.dataset.action === "wish") toggleWishlist(btn.dataset.pid);
        if (btn.dataset.action === "exclude") toggleExcluded(btn.dataset.pid);
        return;
      }
      const tr = e.target.closest("tr[data-pid]");
      if (tr) openGameModal(tr.dataset.pid);
    });

    els.weeklyCardsGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) {
        e.stopPropagation();
        if (btn.dataset.action === "wish") toggleWishlist(btn.dataset.pid);
        if (btn.dataset.action === "exclude") toggleExcluded(btn.dataset.pid);
        return;
      }
      const card = e.target.closest(".deal-card[data-pid]");
      if (card) openGameModal(card.dataset.pid);
    });

    els.wishlistGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) {
        e.stopPropagation();
        if (btn.dataset.action === "wish") toggleWishlist(btn.dataset.pid);
        if (btn.dataset.action === "details") openGameModal(btn.dataset.pid);
        return;
      }
    });

    els.modalWishBtn.addEventListener("click", () => {
      if (state.modalPid) toggleWishlist(state.modalPid);
    });
    els.modalExcludeBtn.addEventListener("click", () => {
      if (state.modalPid) toggleExcluded(state.modalPid);
    });

    els.matrixTbody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-pid]");
      if (tr) openGameModal(tr.dataset.pid);
    });

    els.archiveGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".archive-card[data-week]");
      if (!card) return;
      state.selectedWeekId = card.dataset.week;
      els.weekSelect.value = state.selectedWeekId;
      updateKPIs();
      activateTab("weekly");
    });

    els.modalClose.addEventListener("click", () => (els.modal.hidden = true));
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) els.modal.hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) els.modal.hidden = true;
      if (e.key === "Escape" && !els.syncModal.hidden) els.syncModal.hidden = true;
    });

    els.syncOpenBtn.addEventListener("click", () => {
      updateSyncUI();
      els.syncStatusMsg.textContent = "";
      els.syncModal.hidden = false;
    });
    els.syncModalClose.addEventListener("click", () => (els.syncModal.hidden = true));
    els.syncModal.addEventListener("click", (e) => {
      if (e.target === els.syncModal) els.syncModal.hidden = true;
    });

    els.authLoginBtn.addEventListener("click", () => handleAuth("login"));
    els.authRegisterBtn.addEventListener("click", () => handleAuth("register"));
    els.syncNowBtn.addEventListener("click", async () => {
      setSyncStatus("Sincronizando...", false);
      try {
        await pullCloudLists(false);
        setSyncStatus("Listas actualizadas desde la nube.", false);
      } catch (err) {
        setSyncStatus(err.message, true);
      }
    });
    els.syncDisconnectBtn.addEventListener("click", () => {
      state.userSession = null;
      saveUserSession(null);
      updateSyncUI();
      setSyncStatus("Sesión cerrada. Tus listas siguen guardadas localmente.", false);
    });

    els.syncCopySnapshotBtn.addEventListener("click", async () => {
      const data = { w: Array.from(state.wishlist), e: Array.from(state.excluded) };
      const code = encodeURIComponent(btoa(JSON.stringify(data)));
      const url = `${location.origin}${location.pathname}#lists=${code}`;
      await navigator.clipboard.writeText(url);
      setSyncStatus("Enlace con tus listas copiado al portapapeles.", false);
    });
    els.syncExportJsonBtn.addEventListener("click", () => {
      const data = { wishlist: Array.from(state.wishlist), excluded: Array.from(state.excluded) };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "philibertdb-listas.json";
      a.click();
      URL.revokeObjectURL(url);
    });
    els.syncImportFile.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (Array.isArray(data.wishlist)) data.wishlist.forEach((id) => state.wishlist.add(String(id)));
        if (Array.isArray(data.excluded)) data.excluded.forEach((id) => state.excluded.add(String(id)));
        saveIdSet(STORAGE_WISH, state.wishlist);
        saveIdSet(STORAGE_EXCL, state.excluded);
        updatePrefCounters();
        renderActiveView();
        pushCloudLists();
        setSyncStatus("Listas importadas correctamente.", false);
      } catch (err) {
        setSyncStatus("Archivo JSON inválido.", true);
      }
      e.target.value = "";
    });

    els.exportCsvBtn.addEventListener("click", exportCsv);
  }

  async function init() {
    try {
      handleUrlSyncHash();
      state.db = await loadDatabase();
      initSelectors();
      updatePrefCounters();
      updateSyncUI();
      updateKPIs();
      bindEvents();
      renderActiveView();
      if (state.userSession) {
        pullCloudLists(false).catch(() => {});
      }
    } catch (err) {
      document.querySelector(".main-content").innerHTML = `
        <div class="kpi-card" style="border-color:var(--red)">
          <h3>Error al cargar los datos</h3>
          <p>${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  init();
})();

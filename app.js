/* =========================================================
   صيدليتي v0 — نظام إدارة صيدلية يعمل بدون إنترنت
   Vanilla JS + IndexedDB (localStorage كبديل). بدون أي مكتبات خارجية.
   ========================================================= */
(function () {
  var APP_VERSION = "v0-9";
  "use strict";

  /* ------------------------------ utils ------------------------------ */
  var CURRENCY = "ج.م";
  function norm(s) {
    return (s == null ? "" : String(s)).toLowerCase()
      .replace(/[\u064B-\u0652\u0640\u0670]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\w\u0621-\u064A0-9 ]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function money(n) {
    var v = Number(n || 0);
    return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function moneyEGP(n) { return money(n) + " " + CURRENCY; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function addDays(iso, days) {
    var p = iso.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function daysLeft(iso) {
    var p = iso.split("-").map(Number), q = todayISO().split("-").map(Number);
    var a = Date.UTC(p[0], p[1] - 1, p[2]), b = Date.UTC(q[0], q[1] - 1, q[2]);
    return Math.round((a - b) / 86400000);
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    var p = iso.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }
  function fmtDateTime(ts) {
    var d = new Date(ts);
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lcg(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function uid(p) { return (p || "id") + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

  /* ------------------------------ storage ------------------------------ */
  var DB_NAME = "saydaliyati", STORE = "kv", KEY = "state";
  var storageMode = "localStorage";
  var idb = null;

  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (!("indexedDB" in window)) return reject(new Error("no indexedDB"));
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error("timeout")); } }, 2500);
      var req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { if (done) return; done = true; clearTimeout(timer); resolve(req.result); };
      req.onerror = function () { if (done) return; done = true; clearTimeout(timer); reject(req.error); };
      req.onblocked = function () { if (done) return; done = true; clearTimeout(timer); reject(new Error("blocked")); };
    });
  }

  function idbGet(db, key) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(STORE, "readonly");
      var r = tx.objectStore(STORE).get(key);
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function idbPut(db, key, val) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(val, key);
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  var saveTimer = null;
  function save(immediate) {
    if (saveTimer) clearTimeout(saveTimer);
    function doSave() {
      var json;
      try { json = JSON.stringify(state); } catch (e) { return; }
      if (storageMode === "indexedDB" && idb) {
        idbPut(idb, KEY, json).catch(function () {
          try { localStorage.setItem(DB_NAME, json); } catch (e) {}
        });
      } else {
        try { localStorage.setItem(DB_NAME, json); } catch (e) { toast("تعذّر الحفظ: مساحة التخزين ممتلئة", "err"); }
      }
    }
    if (immediate) doSave(); else saveTimer = setTimeout(doSave, 120);
  }

  async function loadState() {
    var raw = null;
    // على ملف مفتوح مباشرة (file://) IndexedDB متقفلة في كروم — نستخدم localStorage
    if (location.protocol === "file:") {
      storageMode = "localStorage";
      try { raw = localStorage.getItem(DB_NAME); } catch (e0) { raw = null; }
    } else {
      try {
        idb = await idbOpen();
        storageMode = "indexedDB";
        raw = await idbGet(idb, KEY);
      } catch (e) {
        storageMode = "localStorage";
        try { raw = localStorage.getItem(DB_NAME); } catch (e2) { raw = null; }
      }
    }
    if (!raw && storageMode === "indexedDB") {
      try { raw = localStorage.getItem(DB_NAME); } catch (e) {}
    }
    if (raw) {
      try {
        var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (parsed && parsed.items) return parsed;
      } catch (e) {}
    }
    return null;
  }

  /* ------------------------------ state ------------------------------ */
  var state = null;
  var cart = [];            // [{itemId, unit:'box'|'strip', qty}]
  var currentView = "pos";
  var posQuery = "", posCat = "";
  var invQuery = "", catQuery = "";

  function freshState() {
    return {
      version: 1,
      settings: {
        name: "صيدلية النور",
        phone: "0100 000 0000",
        address: "شارع الجمهورية، بنها",
        footer: "شكراً لتعاملكم معنا — الشفاء بإذن الله",
        pharmacist: ""
      },
      branches: [{ id: "br-main", name: "الفرع الرئيسي", address: "شارع الجمهورية، بنها", phone: "0100 000 0000", active: true, updatedAt: Date.now() }],
      orders: [],
      suppliers: [],
      purchases: [],
      activeBranch: "br-main",
      items: [],
      batches: [],
      sales: [],
      users: [],
      audit: [],
      session: null,
      customers: [],
      insurers: [],
      claims: [],
      payments: [],
      tombstones: [],
      deviceId: uid("dev"),
      deviceName: "",
      lastSyncAt: 0,
      lastSyncPeer: "",
      schema: 2,
      seq: { invoice: 1 }
    };
  }

  function seedData() {
    var s = freshState();
    var rnd = lcg(20261205);
    var t = todayISO();
    var n = 0;
    window.SEED_DRUGS.forEach(function (d, i) {
      s.items.push(JSON.parse(JSON.stringify(d)));
      var cost = Math.round((d.price * (0.62 + rnd() * 0.12)) / Math.max(1, d.unitsPerBox) * 100) / 100;
      // دفعة أساسية
      var qty1 = i % 23 === 5 ? 0 : 8 + Math.floor(rnd() * 46);
      s.batches.push({
        id: "bat-" + (++n), itemId: d.id, batchNo: "B" + (24100 + n),
        expiry: addDays(t, 260 + Math.floor(rnd() * 520)), qty: qty1, cost: cost
      });
      // دفعة ثانية لبعض الأصناف
      if (rnd() < 0.42) {
        s.batches.push({
          id: "bat-" + (++n), itemId: d.id, batchNo: "B" + (24100 + n),
          expiry: addDays(t, 90 + Math.floor(rnd() * 240)), qty: 4 + Math.floor(rnd() * 22), cost: cost
        });
      }
      // دفعات قريبة الانتهاء (لعرض تقرير 90 يوم)
      if (i % 9 === 2) {
        s.batches.push({
          id: "bat-" + (++n), itemId: d.id, batchNo: "B" + (24100 + n),
          expiry: addDays(t, 8 + Math.floor(rnd() * 70)), qty: 3 + Math.floor(rnd() * 12), cost: cost
        });
      }
      // دفعة منتهية الصلاحية (للتأكد إن البرنامج يمنع بيعها)
      if (i % 37 === 4) {
        s.batches.push({
          id: "bat-" + (++n), itemId: d.id, batchNo: "B" + (24100 + n),
          expiry: addDays(t, -(10 + Math.floor(rnd() * 60))), qty: 5 + Math.floor(rnd() * 15), cost: cost
        });
      }
    });
    // فاتورتان تجريبيتان من بداية اليوم (لعرض التقارير)
    s.sales.push({
      id: "sale-seed-1", invoice: 1001, ts: Date.now() - 3 * 3600e3,
      lines: [{ itemId: s.items[0].id, nameAr: s.items[0].nameAr, unit: "box", qty: 2, unitPrice: s.items[0].price, units: 4, cost: 2 * s.items[0].price * 0.68 }],
      total: s.items[0].price * 2, cost: s.items[0].price * 2 * 0.68, paid: 100, change: 100 - s.items[0].price * 2, payment: "cash"
    });
    s.sales.push({
      id: "sale-seed-2", invoice: 1002, ts: Date.now() - 1.2 * 3600e3,
      lines: [{ itemId: s.items[16].id, nameAr: s.items[16].nameAr, unit: "box", qty: 1, unitPrice: s.items[16].price, units: 2, cost: s.items[16].price * 0.68 }],
      total: s.items[16].price, cost: s.items[16].price * 0.68, paid: s.items[16].price, change: 0, payment: "cash"
    });
    s.seq.invoice = 1003;
    s.users = [
      { id: "usr-admin", name: "المدير", role: "admin", pin: hashPin("1234"), active: true, createdAt: Date.now() },
      { id: "usr-pharm", name: "الصيدلي", role: "pharmacist", pin: hashPin("2345"), active: true, createdAt: Date.now() },
      { id: "usr-cash", name: "الكاشير", role: "cashier", pin: hashPin("3456"), active: true, createdAt: Date.now() }
    ];
    s.customers = [
      { id: "cus-1", name: "أحمد محمود", phone: "0100 111 2233", balance: 0, notes: "" },
      { id: "cus-2", name: "فاطمة علي", phone: "0111 444 5566", balance: 0, notes: "" }
    ];
    s.insurers = [
      { id: "ins-1", name: "مصر للتأمين", coverage: 80, notes: "" },
      { id: "ins-2", name: "أليانز", coverage: 90, notes: "" },
      { id: "ins-3", name: "ميتلايف", coverage: 70, notes: "" }
    ];
    s.audit = [{ id: "aud-0", ts: Date.now(), userId: "usr-admin", userName: "المدير", action: "تهيئة", details: "إنشاء البيانات التجريبية والمستخدمين الافتراضيين" }];
    return s;
  }

  /* ------------------------------ inventory logic ------------------------------ */
  /* ------------------------------ branches + sync helpers ------------------------------ */
  function branchById(id) { for (var i = 0; i < (state.branches || []).length; i++) if (state.branches[i].id === id) return state.branches[i]; return null; }
  function curBranch() { return branchById(state.activeBranch) || (state.branches || [])[0] || null; }
  function branchLabel() { var b = curBranch(); return b ? b.name : "الفرع"; }
  function branchName(id) { var b = branchById(id); return b ? b.name : "—"; }
  function touchRec(r) { r.updatedAt = Date.now(); return r; }
  function tombstone(col, id) {
    if (!state.tombstones) state.tombstones = [];
    state.tombstones = state.tombstones.filter(function (t) { return !(t.col === col && t.id === id); });
    state.tombstones.push({ col: col, id: id, updatedAt: Date.now() });
  }

  function migrate(s) {
    if (!s) return s;
    if (!s.branches || !s.branches.length) {
      s.branches = [{ id: "br-main", name: "الفرع الرئيسي", address: (s.settings && s.settings.address) || "", phone: (s.settings && s.settings.phone) || "", active: true, updatedAt: Date.now() }];
      s.activeBranch = "br-main";
    }
    if (!s.activeBranch || !s.branches.some(function (b) { return b.id === s.activeBranch; })) s.activeBranch = s.branches[0].id;
    if (!s.tombstones) s.tombstones = [];
    if (!s.orders) s.orders = [];
    if (!s.suppliers) s.suppliers = [];
    if (!s.purchases) s.purchases = [];
    s.suppliers.concat(s.purchases).forEach(function (o) { if (!o.updatedAt) o.updatedAt = o.ts || Date.now(); });
    s.orders.forEach(function (o) { if (!o.updatedAt) o.updatedAt = o.ts || Date.now(); });
    if (!s.deviceId) s.deviceId = uid("dev");
    if (s.deviceName == null) s.deviceName = "";
    if (!s.lastSyncAt) s.lastSyncAt = 0;
    s.schema = 2;
    ["items", "batches", "sales", "customers", "insurers", "claims", "payments", "users", "branches"].forEach(function (k) {
      (s[k] || []).forEach(function (r) { if (!r.updatedAt) r.updatedAt = r.ts || r.createdAt || Date.now(); });
    });
    (s.batches || []).forEach(function (b) { if (!b.branchId) b.branchId = s.activeBranch; });
    (s.sales || []).forEach(function (sl) { if (!sl.branchId) sl.branchId = s.activeBranch; });
    (s.claims || []).forEach(function (c) {
      if (c.branchId) return;
      var sale = (s.sales || []).filter(function (x) { return x.id === c.saleId; })[0];
      c.branchId = sale ? sale.branchId : s.activeBranch;
    });
    return s;
  }

  function itemById(id) { for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i]; return null; }
  function unitPrice(item, unit) {
    if (unit === "strip") return Math.round((item.price / Math.max(1, item.unitsPerBox)) * 100) / 100;
    return item.price;
  }
  function batchList(itemId) {
    return state.batches.filter(function (b) { return b.itemId === itemId && b.branchId === state.activeBranch; });
  }
  function availableUnits(itemId) {
    var t = todayISO(), s = 0;
    batchList(itemId).forEach(function (b) { if (b.qty > 0 && b.expiry >= t) s += b.qty; });
    return s;
  }
  function expiredUnits(itemId) {
    var t = todayISO(), s = 0;
    batchList(itemId).forEach(function (b) { if (b.qty > 0 && b.expiry < t) s += b.qty; });
    return s;
  }
  function availableBoxes(item) {
    return Math.floor(availableUnits(item.id) / Math.max(1, item.unitsPerBox) * 100) / 100;
  }
  function stockBadge(item) {
    var av = availableUnits(item.id), exp = expiredUnits(item.id);
    if (av === 0 && exp > 0) return '<span class="badge exp">منتهي الصلاحية</span>';
    if (av === 0) return '<span class="badge out">نفد</span>';
    if (av <= item.minStock) return '<span class="badge low">قارب النفاد</span>';
    return '<span class="badge ok">متاح ' + money(availableBoxes(item)) + " علبة</span>";
  }
  function nearestExpiry(itemId) {
    var t = todayISO(), best = null;
    batchList(itemId).forEach(function (b) { if (b.qty > 0 && b.expiry >= t && (!best || b.expiry < best)) best = b.expiry; });
    return best;
  }
  // FEFO: أقدم انتهاءً أولاً، مع تجاهل المنتهي
  function allocateFEFO(itemId, unitsNeeded) {
    var t = todayISO();
    var pool = batchList(itemId).filter(function (b) { return b.qty > 0 && b.expiry >= t; })
      .sort(function (a, b) { return a.expiry < b.expiry ? -1 : a.expiry > b.expiry ? 1 : 0; });
    var need = unitsNeeded, plan = [];
    for (var i = 0; i < pool.length && need > 0; i++) {
      var take = Math.min(pool[i].qty, need);
      if (take > 0) { plan.push({ batch: pool[i], take: take }); need -= take; }
    }
    if (need > 0) return null;
    return plan;
  }

  /* ------------------------------ toast / modal ------------------------------ */
  var toastTimer = null;
  function toast(msg, kind) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.className = "toast" + (kind ? " " + kind : "");
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function openModal(title, bodyHtml, footHtml) {
    document.getElementById("modalTitle").textContent = title || "";
    document.getElementById("modalBody").innerHTML = bodyHtml || "";
    var foot = document.getElementById("modalFoot");
    foot.innerHTML = footHtml || "";
    document.getElementById("modalWrap").hidden = false;
  }
  function closeModal() {
    document.getElementById("modalWrap").hidden = true;
    scanTarget = "cart"; itemFormDraft = null;
    try { stopScanner(); } catch (e) {}
  }

  /* ------------------------------ users, roles, audit ------------------------------ */
  var ROLES = {
    admin: { label: "مدير", sell: 1, inventory: 1, catalogue: 1, reports: 1, accounts: 1, users: 1, settings: 1, viewCost: 1, viewProfit: 1, maxDiscount: 100 },
    pharmacist: { label: "صيدلي", sell: 1, inventory: 1, catalogue: 1, reports: 1, accounts: 1, users: 0, settings: 0, viewCost: 1, viewProfit: 1, maxDiscount: 10 },
    cashier: { label: "كاشير", sell: 1, inventory: 0, catalogue: 0, reports: 0, accounts: 0, users: 0, settings: 0, viewCost: 0, viewProfit: 0, maxDiscount: 0 }
  };

  function hashPin(pin) {
    var h = 2166136261, str = "saydaliyati|" + pin + "|v1";
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function currentUser() {
    if (!state.session) return null;
    for (var i = 0; i < state.users.length; i++) if (state.users[i].id === state.session.userId) return state.users[i];
    return null;
  }
  function perm() {
    var u = currentUser();
    var base = ROLES[(u && u.role) || "cashier"] || ROLES.cashier;
    var p = {};
    for (var k in base) p[k] = base[k];
    if (u && typeof u.maxDiscount === "number") p.maxDiscount = u.maxDiscount;
    return p;
  }
  function audit(action, details) {
    var u = currentUser();
    if (!state.audit) state.audit = [];
    state.audit.push({
      id: uid("aud"), ts: Date.now(), userId: u ? u.id : "", userName: u ? u.name : "زائر",
      action: action, details: details || ""
    });
    if (state.audit.length > 3000) state.audit = state.audit.slice(-3000);
    save();
  }

  /* ------------------------------ login ------------------------------ */
  var pinBuf = "", pinUser = null;

  function renderLogin() {
    document.getElementById("tabbar").hidden = true;
    document.getElementById("cartBar").hidden = true;
    var chip = document.getElementById("userChip");
    if (chip) chip.hidden = true;
    var users = state.users.filter(function (u) { return u.active !== false; });
    document.getElementById("view").innerHTML =
      '<div class="login">' +
      '<div class="login-brand"><div class="login-logo">+</div>' +
      "<h1>" + esc(state.settings.name) + "</h1><p>اختار المستخدم واكتب الـPIN</p></div>" +
      '<div class="login-users">' +
      users.map(function (u) {
        return '<button class="user-card" data-login="' + u.id + '">' +
          '<span class="avatar">' + esc(u.name.slice(0, 1)) + "</span>" +
          '<span class="uname">' + esc(u.name) + "</span>" +
          '<span class="urole">' + esc((ROLES[u.role] || ROLES.cashier).label) + "</span></button>";
      }).join("") +
      "</div>" +
      '<p class="hint" style="text-align:center;margin-top:18px">الـPIN الافتراضي: المدير 1234 · الصيدلي 2345 · الكاشير 3456 — غيّرها من «الإدارة».</p>' +
      "</div>";
  }

  function pinDots(n) {
    var out = "";
    for (var i = 0; i < 6; i++) out += '<i class="' + (i < n ? "on" : "") + '"></i>';
    return out;
  }

  function openPin(userId) {
    pinUser = null;
    for (var i = 0; i < state.users.length; i++) if (state.users[i].id === userId) pinUser = state.users[i];
    if (!pinUser) return;
    pinBuf = "";
    var keys = "";
    for (var d = 1; d <= 9; d++) keys += '<button data-pin="' + d + '">' + d + "</button>";
    keys += '<button data-pin="del">⌫</button><button data-pin="0">0</button><button data-pin="ok" class="keypad-ok">دخول</button>';
    openModal(pinUser.name, '<div class="pin-dots" id="pinDots">' + pinDots(0) + '</div><div class="keypad">' + keys + "</div>", "");
  }

  function pinPress(k) {
    if (!pinUser) return;
    if (k === "del") { pinBuf = pinBuf.slice(0, -1); }
    else if (k === "ok") { tryLogin(); return; }
    else if (pinBuf.length < 6) { pinBuf += k; }
    var dots = document.getElementById("pinDots");
    if (dots) dots.innerHTML = pinDots(pinBuf.length);
    if (pinBuf.length >= 4 && k !== "del") { /* المستخدم بيضغط دخول */ }
  }

  function tryLogin() {
    if (!pinUser) return;
    if (hashPin(pinBuf) === pinUser.pin) {
      state.session = { userId: pinUser.id, ts: Date.now() };
      var nm = pinUser.name;
      pinBuf = "";
      audit("دخول", "تسجيل دخول للنظام");
      save(true);
      closeModal();
      currentView = "pos";
      render();
      toast("أهلاً " + nm, "ok");
    } else {
      pinBuf = "";
      var dots = document.getElementById("pinDots");
      if (dots) dots.innerHTML = pinDots(0);
      toast("PIN غلط", "err");
    }
  }

  function logout() {
    if (!confirm("تسجيل خروج؟")) return;
    audit("خروج", "تسجيل خروج من النظام");
    state.session = null;
    save(true);
    currentView = "pos";
    render();
  }

  /* ------------------------------ render ------------------------------ */
  function render() {
    if (!currentUser()) { renderLogin(); return; }
    var pm = perm();
    if (currentView === "inventory" && !pm.inventory) currentView = "pos";
    if (currentView === "catalogue" && !pm.catalogue) currentView = "pos";
    if (currentView === "reports" && !pm.reports) currentView = "pos";
    if (currentView === "admin" && !pm.users) currentView = "pos";
    if (currentView === "accounts" && !pm.accounts) currentView = "pos";
    if (currentView === "suppliers" && !pm.inventory) currentView = "pos";
    var v = document.getElementById("view");
    if (currentView === "suppliers") v.innerHTML = viewSuppliers();
    else if (currentView === "store") v.innerHTML = viewStore();
    else if (currentView === "accounts") v.innerHTML = viewAccounts();
    else if (currentView === "admin") v.innerHTML = viewAdmin();
    else if (currentView === "pos") v.innerHTML = viewPOS();
    else if (currentView === "inventory") v.innerHTML = viewInventory();
    else if (currentView === "catalogue") v.innerHTML = viewCatalogue();
    else if (currentView === "reports") v.innerHTML = viewReports();
    else v.innerHTML = viewBackup();
    updateChrome();
    if (currentView === "pos") renderCart();
  }

  function updateChrome() {
    document.getElementById("pharmacyName").textContent = state.settings.name || "صيدليتي";
    var on = navigator.onLine !== false;
    var pill = document.getElementById("netPill");
    pill.setAttribute("data-online", on ? "true" : "false");
    document.getElementById("netText").textContent = on ? "متصل" : "بدون إنترنت";
    var pm = perm();
    var tabPerm = { pos: true, inventory: pm.inventory, catalogue: pm.catalogue, reports: pm.reports, accounts: pm.accounts, suppliers: pm.inventory, store: true, admin: pm.users, backup: true };
    var visible = 0;
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
      var vw = t.getAttribute("data-view");
      var show = !!tabPerm[vw];
      t.hidden = !show;
      if (show) visible++;
      t.classList.toggle("active", vw === currentView);
    });
    var tb = document.getElementById("tabbar");
    tb.style.gridTemplateColumns = "repeat(" + Math.max(visible, 1) + ",1fr)";
    tb.classList.toggle("many", visible > 6);
    tb.hidden = false;
    var bc = document.getElementById("branchChip");
    var canSwitch = pm.users || pm.accounts;
    if (bc) {
      bc.hidden = !canSwitch;
      if (canSwitch) bc.textContent = branchLabel();
    }
    var bs = document.getElementById("brandSub");
    if (bs) bs.textContent = branchLabel() + " · " + (on ? "متصل" : "بدون إنترنت");
    var vp = document.getElementById("verPill");
    if (vp) vp.textContent = APP_VERSION;
    var u = currentUser();
    var chip = document.getElementById("userChip");
    if (chip) {
      chip.hidden = !u;
      if (u) chip.textContent = u.name;
    }
    var bar = document.getElementById("cartBar");
    var count = cart.reduce(function (a, l) { return a + l.qty; }, 0);
    if (currentView === "pos" && count > 0) {
      bar.hidden = false;
      document.getElementById("cartBarText").textContent = count + " وحدة في السلة";
      document.getElementById("cartBarTotal").textContent = moneyEGP(cartTotal());
    } else bar.hidden = true;
  }

  /* ------------------------------ POS ------------------------------ */
  function filteredItems(q, cat) {
    var nq = norm(q);
    return state.items.filter(function (it) {
      if (cat && it.category !== cat) return false;
      if (!nq) return true;
      return norm(it.nameAr).indexOf(nq) > -1 || norm(it.nameEn).indexOf(nq) > -1 ||
        norm(it.ingredient).indexOf(nq) > -1 || norm(it.company).indexOf(nq) > -1 ||
        String(it.barcode).indexOf(nq) > -1;
    });
  }
  function categories() {
    var seen = {}, out = [];
    state.items.forEach(function (i) { if (!seen[i.category]) { seen[i.category] = 1; out.push(i.category); } });
    return out;
  }
  function posRows(list) {
    var rows = list.map(function (it) {
      var av = availableUnits(it.id);
      var out = av === 0;
      var ne = nearestExpiry(it.id);
      var sub = esc(it.ingredient) + " · " + esc(it.company);
      return '<div class="item' + (out ? " out" : "") + '" data-add="' + it.id + '">' +
        '<div class="item-main">' +
        '<div class="item-name">' + esc(it.nameAr) + (it.rx ? '<span class="badge rx">روشتة</span>' : "") + "</div>" +
        '<div class="item-sub">' + sub + "</div>" +
        "</div>" +
        '<div style="text-align:left">' +
        '<div class="item-price">' + money(it.price) + " <small>ج.م/علبة</small></div>" +
        '<div style="margin-top:4px">' + stockBadge(it) + "</div>" +
        "</div></div>";
    }).join("");
    if (!list.length) rows = '<div class="empty">مفيش صنف بالاسم ده. جرّب اسم تاني أو المادة الفعالة.</div>';
    return rows;
  }

  function updateList(which) {
    if (which === "pos") {
      var all = filteredItems(posQuery, posCat), el = document.getElementById("posList");
      if (!el) return;
      el.innerHTML = posRows(all.slice(0, 60));
      var c = document.getElementById("posCount");
      if (c) c.textContent = all.length + " صنف" + (all.length > 60 ? " · بيظهر أول 60" : "");
    } else if (which === "inv") {
      var items = invFiltered(), el2 = document.getElementById("invList");
      if (!el2) return;
      el2.innerHTML = invRows(items.slice(0, 80));
      var c2 = document.getElementById("invCount");
      if (c2) c2.textContent = items.length + " صنف";
    } else if (which === "cat") {
      var its = catFiltered(), el3 = document.getElementById("catList");
      if (!el3) return;
      el3.innerHTML = catRows(its.slice(0, 100));
    }
  }

  function viewPOS() {
    var cats = categories();
    var all = filteredItems(posQuery, posCat);
    var list = all.slice(0, 60);
    var chips = '<button class="chip' + (posCat === "" ? " on" : "") + '" data-cat="">الكل</button>' +
      cats.map(function (c) {
        return '<button class="chip' + (posCat === c ? " on" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
      }).join("");
    var rows = posRows(list);
    return '<div class="pos">' +
      '<div class="pos-main">' +
      '<div class="searchbar">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
      '<input id="posSearch" type="search" inputmode="search" autocomplete="off" placeholder="ابحث بالاسم أو المادة الفعالة أو الباركود" value="' + esc(posQuery) + '" />' +
      scanButtonHtml() +
      "</div>" +
      '<div class="chips">' + chips + "</div>" +
      '<div class="section-title"><h2>الأصناف</h2><span class="sub" id="posCount">' + all.length + " صنف" + (all.length > 60 ? " · بيظهر أول 60" : "") + "</span></div>" +
      '<div class="list" id="posList">' + rows + "</div>" +
      "</div>" +
      '<aside class="cart" id="cartPanel">' +
      '<div class="cart-head"><strong>السلة</strong><button class="icon-btn cart-close" data-cart-close="1">✕</button></div>' +
      '<div class="cart-lines" id="cartLines"></div>' +
      '<div class="cart-foot" id="cartFoot"></div>' +
      "</aside>" +
      "</div>";
  }

  function cartTotal() {
    return cart.reduce(function (a, l) {
      var it = itemById(l.itemId); if (!it) return a;
      return a + unitPrice(it, l.unit) * l.qty;
    }, 0);
  }
  function renderCart() {
    var lines = document.getElementById("cartLines");
    var foot = document.getElementById("cartFoot");
    if (!lines || !foot) return;
    if (!cart.length) {
      lines.innerHTML = '<div class="empty">السلة فاضية.<br>اضغط على أي صنف تضيفه.</div>';
      foot.innerHTML = '<div class="summary"><span class="lbl">الإجمالي</span><span class="val">0.00 ' + CURRENCY + "</span></div>" +
        '<button class="btn primary block" disabled>إتمام البيع</button>';
      return;
    }
    lines.innerHTML = cart.map(function (l, idx) {
      var it = itemById(l.itemId); if (!it) return "";
      var up = unitPrice(it, l.unit);
      var multi = it.unitsPerBox > 1;
      return '<div class="cart-line">' +
        '<div class="cl-main">' +
        '<div class="cl-name">' + esc(it.nameAr) + "</div>" +
        '<div class="cl-meta">' + money(up) + " ج.م × " + l.qty + "</div>" +
        (multi ? '<div class="unit-toggle"><button data-unit="box" data-idx="' + idx + '" class="' + (l.unit === "box" ? "on" : "") + '">علبة</button><button data-unit="strip" data-idx="' + idx + '" class="' + (l.unit === "strip" ? "on" : "") + '">شريط/وحدة</button></div>' : "") +
        "</div>" +
        '<div class="stepper"><button data-inc="' + idx + '">+</button><span>' + l.qty + '</span><button data-dec="' + idx + '">−</button></div>' +
        '<div class="cl-total">' + money(up * l.qty) + "</div>" +
        "</div>";
    }).join("");
    foot.innerHTML = '<div class="summary"><span class="lbl">الإجمالي</span><span class="val">' + money(cartTotal()) + " " + CURRENCY + "</span></div>" +
      '<div class="btn-row"><button class="btn ghost" data-cart-clear="1">تفريغ</button>' +
      '<button class="btn primary" data-checkout="1">إتمام البيع</button></div>';
  }

  function addToCart(itemId, unit) {
    var it = itemById(itemId); if (!it) return;
    var av = availableUnits(itemId);
    if (av <= 0) {
      if (expiredUnits(itemId) > 0) toast("الصنف ده كله منتهي الصلاحية — ممنوع بيعه", "err");
      else toast("الصنف ده نفد من المخزن", "err");
      return;
    }
    var found = cart.filter(function (l) { return l.itemId === itemId; })[0];
    var u = unit || (found ? found.unit : "box");
    var need = (found ? found.qty + 1 : 1) * (u === "box" ? it.unitsPerBox : 1);
    if (need > av) { toast("المتاح " + money(av / it.unitsPerBox) + " علبة فقط", "err"); return; }
    if (found) { found.qty += 1; found.unit = u; }
    else cart.push({ itemId: itemId, unit: u, qty: 1 });
    renderCart(); updateChrome();
    document.getElementById("cartPanel").classList.add("open");
  }

  /* ------------------------------ barcode scanner ------------------------------ */
  var scanStream = null, scanToken = 0;
  var scanTarget = "cart";     // cart | item (المسح جاي من فورم الصنف)
  var itemFormDraft = null;
  var scanDiag = { startedAt: 0, gum: "لم يُحاول بعد", gumErr: "", track: null, frames: 0, attempts: 0, lastCode: "", lastAt: 0, note: "", zxErr: "", detErr: "", lastGrab: "", stalls: 0 };

  function scanButtonHtml() {
    return '<button class="scan-btn" data-scan="1" aria-label="مسح باركود">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M7 8v8M10 8v8M13 8v8M16 8v8"/></svg></button>';
  }

  function openScanner() {
    openModal("مسح الباركود",
      '<div class="scan-wrap"><video id="scanVideo" playsinline muted autoplay></video><div class="scan-frame"></div></div>' +
      '<div class="scan-status" id="scanStatus">بفتح الكاميرا…</div>' +
      '<div class="field" style="margin-top:6px"><label>أو اكتب/امسح الباركود بقارئ USB</label>' +
      '<input id="scanManual" inputmode="numeric" autocomplete="off" placeholder="2000000000015" /></div>' +
      '<p class="hint">لو الكاميرا مش متاحة، اكتب رقم الباركود أو استخدم قارئ USB — البرنامج بيقرا القارئ لوحده في أي شاشة.</p>' +
      '<input type="file" id="scanPhoto" accept="image/*" capture="environment" hidden />' +
      '<div class="btn-row" style="margin-top:6px"><button class="btn ghost" data-scan-photo="1">صورة من الكاميرا</button>' +
      '<button class="btn ghost" data-scan-diag="1">تشخيص</button></div>',
      '<button class="btn primary" data-scan-add="1">إضافة للسلة</button><button class="btn ghost" data-close="1">إغلاق</button>');
    var man = document.getElementById("scanManual");
    if (man) man.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); handleBarcode(man.value.trim()); } });
    startScanner();
  }

  async function startScanner() {
    var st = document.getElementById("scanStatus");
    var video = document.getElementById("scanVideo");
    if (!video || !st) return;
    function hideVideo() { var w = document.querySelector(".scan-wrap"); if (w) w.style.display = "none"; }
    if (location.protocol === "file:" || !window.isSecureContext) {
      hideVideo();
      st.innerHTML = "<b>الكاميرا مش هتشتغل من ملف مفتوح على الموبايل.</b><br>" +
        "المتصفح بيسمح بالكاميرا بس للروابط اللي بتبدأ بـ https (أو localhost).<br>" +
        "اكتب الباركود تحت أو استخدم قارئ USB، ولو عايز الكاميرا شغالة ارفع البرنامج على استضافة https — الطريقة في الـREADME.";
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      hideVideo();
      st.textContent = "المتصفح ده مش بيدعم الكاميرا. اكتب الباركود تحت أو استخدم قارئ USB.";
      return;
    }
    scanDiag.startedAt = Date.now(); scanDiag.frames = 0; scanDiag.attempts = 0; scanDiag.lastCode = ""; scanDiag.track = null;
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false
      });
      video.srcObject = scanStream;
      await video.play();
      try {
        var trk = scanStream.getVideoTracks()[0];
        var caps = trk.getCapabilities ? trk.getCapabilities() : {};
        var adv = {};
        if (caps.focusMode && caps.focusMode.indexOf("continuous") > -1) adv.focusMode = "continuous";
        if (Object.keys(adv).length) await trk.applyConstraints({ advanced: [adv] });
      } catch (fe) { /* التركيز التلقائي مش مدعوم على الجهاز ده */ }
      scanDiag.gum = "نجح";
      try {
        var tk = scanStream.getVideoTracks()[0];
        scanDiag.track = {
          label: tk.label || "", readyState: tk.readyState || "",
          settings: tk.getSettings ? tk.getSettings() : {},
          caps: tk.getCapabilities ? tk.getCapabilities() : {}
        };
      } catch (te) {}
    } catch (e) {
      scanDiag.gum = "فشل";
      scanDiag.gumErr = ((e && e.name) || "خطأ") + " — " + ((e && e.message) || "");
      var nm = (e && e.name) || "خطأ";
      hideVideo();
      if (nm === "NotAllowedError" || nm === "SecurityError") {
        st.innerHTML = "<b>المتصفح رافض يفتح الكاميرا.</b><br>افتح أيقونة القفل جنب العنوان واسمح بالكاميرا، أو اكتب الباركود تحت.";
      } else if (nm === "NotFoundError" || nm === "OverconstrainedError") {
        st.textContent = "مفيش كاميرا متاحة على الجهاز. اكتب الباركود تحت أو استخدم قارئ USB.";
      } else {
        st.innerHTML = "مش قادر أفتح الكاميرا (" + nm + ").<br>جرّب رابط https، أو اكتب الباركود تحت.";
      }
      return;
    }
    st.textContent = "وجّه الكاميرا ناحية الباركود…";
    var token = ++scanToken;
    var startedAt = Date.now(), lastCode = "", lastCodeAt = 0, warned = false;
    var canvas = document.createElement("canvas");
    var work = document.createElement("canvas");
    var reader = null, hints = null, nativeDet = null;
    if (window.ZXing) {
      try {
        var BF = ZXing.BarcodeFormat;
        hints = new Map();
        hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
          BF.EAN_13, BF.EAN_8, BF.UPC_A, BF.UPC_E, BF.CODE_128, BF.CODE_39, BF.CODE_93,
          BF.ITF, BF.CODABAR, BF.RSS_14, BF.DATA_MATRIX, BF.QR_CODE, BF.PDF_417, BF.AZTEC
        ]);
        hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
        reader = new ZXing.MultiFormatReader();
        reader.setHints(hints);
      } catch (e) { reader = null; }
    }
    if ("BarcodeDetector" in window) {
      try {
        nativeDet = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93", "itf", "codabar", "data_matrix", "qr_code", "pdf417", "aztec"] });
      } catch (e) { try { nativeDet = new window.BarcodeDetector(); } catch (e2) { nativeDet = null; } }
    }
    if (!reader && !nativeDet) {
      st.textContent = "المتصفح ده مش بيدعم قراءة الباركود من الكاميرا. اكتب الرقم تحت أو استخدم قارئ USB.";
      return;
    }

    // محاولات فك متعددة على نفس الفريم: كامل، قص المنتصف مكبّر بتباين أعلى، معكوس، ومُحَدَّد (للصور الضبابية)
    function lumaOf(srcCanvas, w, h) {
      var ctx = srcCanvas.getContext("2d", { willReadFrequently: true });
      var d = ctx.getImageData(0, 0, w, h).data;
      var lum = new Uint8ClampedArray(w * h);
      for (var i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000 | 0;
      return lum;
    }
    function stretch(lum) {
      var lo = 255, hi = 0, i;
      for (i = 0; i < lum.length; i += 7) { if (lum[i] < lo) lo = lum[i]; if (lum[i] > hi) hi = lum[i]; }
      if (hi - lo < 20) return lum;
      var out = new Uint8ClampedArray(lum.length), k = 255 / (hi - lo);
      for (i = 0; i < lum.length; i++) out[i] = (lum[i] - lo) * k;
      return out;
    }
    function sharpen(lum, w, h) {
      var out = new Uint8ClampedArray(lum.length), x, y, c;
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
        c = y * w + x;
        var v = 5 * lum[c] - lum[c - 1] - lum[c + 1] - lum[c - w] - lum[c + w];
        out[c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      return out;
    }
    function tryDecode(lum, w, h, binarizerCls, invert) {
      try {
        var src = new ZXing.RGBLuminanceSource(lum, w, h);
        if (invert) src = new ZXing.InvertedLuminanceSource(src);
        var bmp = new ZXing.BinaryBitmap(new binarizerCls(src));
        var res = reader.decode(bmp, hints);
        return res && res.getText ? res.getText() : null;
      } catch (e) {
        var msg = (e && (e.message || e.name)) || String(e);
        if (!/not ?found|No MultiFormat|FormatException|NotFoundException/i.test(msg)) scanDiag.zxErr = msg.slice(0, 160);
        return null;
      }
    }
    function zxingDecode(v) {
      var w = v.videoWidth, h = v.videoHeight;
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d", { willReadFrequently: true }).drawImage(v, 0, 0, w, h);
      var lum = lumaOf(canvas, w, h);
      var r = tryDecode(lum, w, h, ZXing.HybridBinarizer, false) || tryDecode(lum, w, h, ZXing.GlobalHistogramBinarizer, false);
      if (r) return r;
      // قص المنتصف (60%) وتكبيره 1.6x مع رفع التباين
      var cw = Math.floor(w * 0.6), ch = Math.floor(h * 0.6), sc = 1.6;
      work.width = Math.floor(cw * sc); work.height = Math.floor(ch * sc);
      var wctx = work.getContext("2d", { willReadFrequently: true });
      wctx.imageSmoothingEnabled = true;
      wctx.drawImage(v, Math.floor((w - cw) / 2), Math.floor((h - ch) / 2), cw, ch, 0, 0, work.width, work.height);
      var l2 = stretch(lumaOf(work, work.width, work.height));
      r = tryDecode(l2, work.width, work.height, ZXing.HybridBinarizer, false) ||
          tryDecode(l2, work.width, work.height, ZXing.GlobalHistogramBinarizer, false);
      if (r) return r;
      var l3 = sharpen(l2, work.width, work.height);
      r = tryDecode(l3, work.width, work.height, ZXing.HybridBinarizer, false) ||
          tryDecode(l3, work.width, work.height, ZXing.GlobalHistogramBinarizer, false);
      if (r) return r;
      // باركود أبيض على أسود
      return tryDecode(lum, w, h, ZXing.HybridBinarizer, true);
    }

    var busy = false;
    var tick = function () {
      if (token !== scanToken) return;
      var v = document.getElementById("scanVideo");
      if (!v || !v.videoWidth) { setTimeout(tick, 250); return; }
      if (busy) return;
      busy = true;
      scanDiag.frames++;
      var done = function (found) {
        busy = false;
        try { clearTimeout(watchdog); } catch (e0) {}
        if (token !== scanToken) return;
        if (found) {
          scanDiag.lastCode = found; scanDiag.lastAt = Date.now();
          var now = Date.now();
          // نفس الكود في أقل من 3 ثواني = تجاهل (من غير ما نوقف المسح)
          if (found === lastCode && now - lastCodeAt < 3000) { setTimeout(tick, 250); return; }
          lastCode = found; lastCodeAt = now;
          if (handleBarcode(found, true)) return;     // اتضاف للسلة وقفل
          startedAt = Date.now(); warned = false;     // باركود مش مسجل: كمّل مسح
          setTimeout(tick, 400); return;
        }
        if (!warned && Date.now() - startedAt > 6000) {
          warned = true;
          var s2 = document.getElementById("scanStatus");
          if (s2) s2.innerHTML = "<b>مش قادر أقرا الباركود.</b><br>قرّب أو بعّد الموبايل شوية، ثبّته، وزوّد الإضاءة. الباركود لازم يبان كله في الكادر. أو اكتب الرقم تحت.";
        }
        setTimeout(tick, 200);
      };
      scanDiag.lastGrab = v.videoWidth + "x" + v.videoHeight;
      // لو الجولة علّقت (قارئ المتصفح ساعات مبيرجعش رد) نفكّها ونكمّل
      var watchdog = setTimeout(function () { if (busy) { busy = false; scanDiag.stalls++; setTimeout(tick, 150); } }, 2500);
      var viaZx = function () { var f = null; try { if (reader) f = zxingDecode(v); } catch (e) { scanDiag.zxErr = "zxing: " + ((e && e.message) || e); f = null; } scanDiag.attempts++; return f; };
      if (nativeDet) {
        // القارئ الأصلي للمتصفح (أسرع وأدق على أندرويد) الأول، وبعده ZXing كاحتياطي
        nativeDet.detect(v).then(function (codes) {
          done(codes && codes.length ? codes[0].rawValue : viaZx());
        }, function (err) { scanDiag.detErr = ((err && (err.message || err.name)) || String(err)).slice(0, 160); done(viaZx()); });
      } else done(viaZx());
    };
    tick();
  }

  function stopScanner() {
    scanToken++;
    if (scanStream) { try { scanStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} scanStream = null; }
    var v = document.getElementById("scanVideo");
    if (v) { try { v.srcObject = null; } catch (e) {} }
  }

  // يطلّع أرقام صالحة للمقارنة من نص الباركود (EAN/UPC عادي أو GS1 DataMatrix اللي عليه (01) GTIN)
  function barcodeCandidates(raw) {
    var t = String(raw || "").replace(/[\s\u001d]+/g, "");
    var out = [];
    function add(x) { if (x && out.indexOf(x) < 0) out.push(x); }
    add(t);
    var m = t.match(/^\]?[A-Za-z0-9]{0,2}?\(?01\)?(\d{14})/);
    if (m) { add(m[1]); add(m[1].replace(/^0+/, "")); }
    if (/^\d{8,14}$/.test(t)) { add(t.replace(/^0+/, "")); }
    return out;
  }
  function findItemByBarcode(raw) {
    var cands = barcodeCandidates(raw), i, j;
    var stripped = cands.map(function (c) { return String(c).replace(/^0+/, ""); });
    for (i = 0; i < state.items.length; i++) {
      var b = String(state.items[i].barcode || "");
      if (!b) continue;
      var bs = b.replace(/^0+/, "");
      for (j = 0; j < cands.length; j++) if (b === cands[j] || bs === stripped[j]) return state.items[i];
    }
    return null;
  }

  // يرجّع true لو الصنف اتضاف للسلة (والماسح اتقفل)
  function handleBarcode(code, fromScan) {
    var clean = String(code || "").replace(/[\s\u001d]+/g, "");
    if (!clean) return false;
    if (scanTarget === "item") {
      stopScanner();
      document.getElementById("modalWrap").hidden = true;
      returnToItemForm(clean);
      return true;
    }
    var it = findItemByBarcode(clean);
    if (!it) {
      var st = document.getElementById("scanStatus");
      if (st) {
        st.innerHTML = "<b>قرأت الباركود <span class=\"ltr\">" + esc(clean) + "</span> بس مش مسجل عندك.</b><br>اربطه بصنف موجود أو ضيفه كصنف جديد، والمسح مكمّل.";
        var row = document.getElementById("scanUnknown");
        if (!row) {
          row = document.createElement("div"); row.id = "scanUnknown"; row.className = "btn-row"; row.style.marginTop = "8px";
          st.parentNode.insertBefore(row, st.nextSibling);
        }
        row.innerHTML = '<button class="btn primary" data-link-barcode="' + esc(clean) + '">ربطه بصنف موجود</button>' +
          '<button class="btn" data-new-item-barcode="' + esc(clean) + '">صنف جديد</button>';
      }
      toast("باركود مش مسجل: " + clean, "err");
      return false;
    }
    var nm = it.nameAr, id = it.id;
    stopScanner();
    document.getElementById("modalWrap").hidden = true;
    currentView = "pos"; render();
    addToCart(id);
    toast("تمت إضافة " + nm, "ok");
    return true;
  }

  var wedgeBuf = "", wedgeTs = 0;
  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    var wrap = document.getElementById("modalWrap");
    if (wrap && !wrap.hidden) return;
    var now = Date.now();
    if (now - wedgeTs > 140) wedgeBuf = "";
    wedgeTs = now;
    if (e.key === "Enter") {
      if (wedgeBuf.length >= 6) { handleBarcode(wedgeBuf); wedgeBuf = ""; }
      return;
    }
    if (/^[0-9]$/.test(e.key)) { wedgeBuf += e.key; if (wedgeBuf.length > 24) wedgeBuf = wedgeBuf.slice(-24); }
  });

  /* ------------------------------ checkout ------------------------------ */
  var ckPay = { method: "cash", customerId: "", insurerId: "", wallet: "فودافون كاش", ref: "" };

  /* ------------------------------ scanner diagnostics + still photo ------------------------------ */
  function zxingReaderFor() {
    if (!window.ZXing) return null;
    try {
      var BF = ZXing.BarcodeFormat, hints = new Map();
      hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [BF.EAN_13, BF.EAN_8, BF.UPC_A, BF.UPC_E, BF.CODE_128, BF.CODE_39, BF.CODE_93, BF.ITF, BF.CODABAR, BF.RSS_14, BF.DATA_MATRIX, BF.QR_CODE, BF.PDF_417, BF.AZTEC]);
      hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
      var r = new ZXing.MultiFormatReader(); r.setHints(hints);
      return { reader: r, hints: hints };
    } catch (e) { return null; }
  }
  function decodeAnyCanvas(cv) {
    var z = zxingReaderFor(), w = cv.width, h = cv.height;
    if (!z || !w || !h) return null;
    var ctx = cv.getContext("2d", { willReadFrequently: true });
    function lumOf(c, cw, ch) {
      var d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, cw, ch).data;
      var l = new Uint8ClampedArray(cw * ch);
      for (var i = 0, j = 0; i < l.length; i++, j += 4) l[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000 | 0;
      return l;
    }
    function tryOne(l, lw, lh, cls, inv) {
      try {
        var src = new ZXing.RGBLuminanceSource(l, lw, lh);
        if (inv) src = new ZXing.InvertedLuminanceSource(src);
        var res = z.reader.decode(new ZXing.BinaryBitmap(new cls(src)), z.hints);
        return res && res.getText ? res.getText() : null;
      } catch (e) { return null; }
    }
    var l1 = lumOf(cv, w, h);
    var r = tryOne(l1, w, h, ZXing.HybridBinarizer, false) || tryOne(l1, w, h, ZXing.GlobalHistogramBinarizer, false) || tryOne(l1, w, h, ZXing.HybridBinarizer, true);
    if (r) return r;
    var work = document.createElement("canvas");
    var cw = Math.floor(w * 0.7), ch = Math.floor(h * 0.7), sc = Math.min(3, Math.max(1, 1400 / cw));
    work.width = Math.floor(cw * sc); work.height = Math.floor(ch * sc);
    var wc = work.getContext("2d", { willReadFrequently: true });
    wc.imageSmoothingEnabled = true;
    wc.drawImage(cv, Math.floor((w - cw) / 2), Math.floor((h - ch) / 2), cw, ch, 0, 0, work.width, work.height);
    var l2 = lumOf(work, work.width, work.height);
    return tryOne(l2, work.width, work.height, ZXing.HybridBinarizer, false) || tryOne(l2, work.width, work.height, ZXing.GlobalHistogramBinarizer, false);
  }

  function decodeStill(file) {
    var st = document.getElementById("scanStatus");
    if (st) st.textContent = "بقرا الصورة…";
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = async function () {
      var code = null;
      try {
        if ("BarcodeDetector" in window) {
          try {
            var det = new window.BarcodeDetector();
            var codes = await det.detect(img);
            if (codes && codes.length) code = codes[0].rawValue;
          } catch (e) {}
        }
        if (!code) {
          var cv = document.createElement("canvas");
          var sc = img.naturalWidth < 1000 ? Math.min(3, 1200 / img.naturalWidth) : 1;
          cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          code = decodeAnyCanvas(cv);
        }
      } catch (e) { code = null; }
      URL.revokeObjectURL(url);
      if (code) {
        var st2 = document.getElementById("scanStatus");
        if (st2) st2.textContent = "اتقرا من الصورة: " + code;
        handleBarcode(code, true);
        return;
      }
      var st3 = document.getElementById("scanStatus");
      if (st3) st3.innerHTML = "<b>مفيش باركود واضح في الصورة.</b><br>صوّر الباركود قريب وواضح، وخلي الإضاءة كويسة والباركود كله داخل الصورة.";
      toast("مفيش باركود في الصورة", "err");
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast("الصورة مش مقروءة", "err"); };
    img.src = url;
  }

  async function scanDiagText() {
    var L = [];
    function add(k, v) { L.push(k + ": " + (v === undefined || v === null || v === "" ? "—" : v)); }
    add("نسخة التطبيق", APP_VERSION);
    add("الوقت", fmtDateTime(Date.now()));
    add("الرابط", location.href);
    add("آمن (isSecureContext)", String(window.isSecureContext));
    add("البروتوكول", location.protocol);
    add("المتصفح", navigator.userAgent);
    add("getUserMedia موجود", String(!!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)));
    add("نتيجة getUserMedia", scanDiag.gum);
    if (scanDiag.gumErr) add("خطأ الكاميرا", scanDiag.gumErr);
    var v = document.getElementById("scanVideo");
    if (v) { add("الفيديو", "readyState=" + v.readyState + " · " + v.videoWidth + "x" + v.videoHeight + " · paused=" + v.paused); }
    if (scanDiag.track) {
      var st = scanDiag.track.settings || {};
      add("المسار", (scanDiag.track.label || "بدون اسم") + " · readyState=" + scanDiag.track.readyState);
      add("إعدادات المسار", "w=" + st.width + " h=" + st.height + " fps=" + st.frameRate + " facing=" + st.facingMode);
      var cp = scanDiag.track.caps || {};
      add("إمكانيات", "focusMode=" + (cp.focusMode || "-") + " zoom=" + (cp.zoom ? "متاح" : "-") + " torch=" + (cp.torch ? "متاح" : "-"));
    }
    add("فريمات اتعالجت", scanDiag.frames);
    add("محاولات فك", scanDiag.attempts);
    add("آخر كود اتقرا", scanDiag.lastCode ? scanDiag.lastCode + " (" + fmtDateTime(scanDiag.lastAt) + ")" : "مفيش");
    add("مقاس الفريم المستخدم", scanDiag.lastGrab || "لسه");
    add("جولات اتعلقت", scanDiag.stalls);
    if (scanDiag.zxErr) add("خطأ ZXing", scanDiag.zxErr);
    if (scanDiag.detErr) add("خطأ BarcodeDetector", scanDiag.detErr);
    add("BarcodeDetector", ("BarcodeDetector" in window) ? "موجود" : "مش موجود");
    add("ZXing", window.ZXing ? ("محمل · " + (ZXing.VERSION || ZXing.version || "بدون رقم إصدار") + " · " + Object.keys(ZXing).length + " عنصر") : "مش محمل");
    add("عدد الأصناف", state.items.length);
    try {
      var regs = ("serviceWorker" in navigator) ? await navigator.serviceWorker.getRegistrations() : [];
      add("service worker", navigator.serviceWorker && navigator.serviceWorker.controller ? "بيتحكم في الصفحة" : (regs.length ? "مسجل بس مش متحكم" : "مش مسجل"));
      add("ملف الـSW", regs.length && regs[0].active ? regs[0].active.scriptURL : "—");
      if (regs.length && regs[0].active) add("حالة الـSW", regs[0].active.state);
    } catch (e) { add("service worker", "خطأ: " + e.message); }
    try {
      var keys = await caches.keys();
      add("كاشات", keys.join(", ") || "مفيش");
    } catch (e) { add("كاشات", "خطأ: " + e.message); }
    return L.join("\n");
  }

  async function openScanDiag() {
    var txt = "بجمع البيانات…";
    try { txt = await scanDiagText(); } catch (e) { txt = "خطأ في جمع البيانات: " + e.message; }
    openModal("تشخيص الماسح",
      '<p class="hint" style="margin:0 0 8px">انسخ النص ده وابعته للمبرمج. فيه كل حاجة محتاجها عشان يعرف المشكلة من غير تخمين.</p>' +
      '<div class="field"><textarea id="diagText" rows="16" readonly style="font-size:11.5px;direction:rtl;text-align:right;line-height:1.7">' + esc(txt) + "</textarea></div>",
      '<button class="btn primary" data-copy-diag="1">نسخ التشخيص</button><button class="btn ghost" data-close="1">إغلاق</button>');
    var ta = document.getElementById("diagText");
    if (ta) { ta.focus(); ta.select(); }
  }
  function copyDiag() {
    var ta = document.getElementById("diagText");
    if (!ta) return;
    ta.select();
    var done = function () { toast("اتنسخ — ابعته في رسالة", "ok"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(done, function () { try { document.execCommand("copy"); done(); } catch (e) { toast("اتعلم على النص وانسخه يدوي", "err"); } });
    } else {
      try { document.execCommand("copy"); done(); } catch (e) { toast("اتعلم على النص وانسخه يدوي", "err"); }
    }
  }

  function openLinkBarcode(code) {
    stopScanner();
    var list = state.items.slice(0, 60).map(function (it) {
      return '<div class="row" data-link-pick="' + it.id + '" data-code="' + esc(code) + '" style="cursor:pointer"><div class="grow"><b>' + esc(it.nameAr) + '</b><div class="muted">' + esc(it.nameEn || "") + " · " + esc(it.company || "") + "</div></div></div>";
    }).join("");
    openModal("ربط الباركود بصنف",
      '<p class="hint" style="margin:0 0 8px">الباركود <span class="ltr"><b>' + esc(code) + '</b></span> هيتربط بالصنف اللي تختاره، وبعدها أي مسح ليه يضيفه للسلة.</p>' +
      '<div class="field"><input id="linkSearch" placeholder="ابحث بالاسم أو المادة الفعالة" data-code="' + esc(code) + '" /></div>' +
      '<div id="linkList">' + list + "</div>",
      '<button class="btn ghost" data-close="1">إغلاق</button>');
  }
  function refreshLinkList(code, q) {
    q = norm(q);
    var items = state.items.filter(function (it) {
      return !q || norm(it.nameAr).indexOf(q) > -1 || norm(it.nameEn).indexOf(q) > -1 || norm(it.ingredient).indexOf(q) > -1;
    }).slice(0, 60);
    document.getElementById("linkList").innerHTML = items.map(function (it) {
      return '<div class="row" data-link-pick="' + it.id + '" data-code="' + esc(code) + '" style="cursor:pointer"><div class="grow"><b>' + esc(it.nameAr) + '</b><div class="muted">' + esc(it.nameEn || "") + " · " + esc(it.company || "") + "</div></div></div>";
    }).join("") || '<div class="empty">مفيش نتيجة.</div>';
  }
  function linkBarcodeTo(itemId, code) {
    var it = itemById(itemId); if (!it) return;
    state.items.forEach(function (x) { if (x !== it && String(x.barcode) === code) { x.barcode = ""; touchRec(x); } });
    it.barcode = code; touchRec(it);
    audit("ربط باركود", it.nameAr + " ← " + code);
    save(true);
    document.getElementById("modalWrap").hidden = true;
    currentView = "pos"; render();
    addToCart(it.id);
    toast("اتربط الباركود واتضاف " + it.nameAr, "ok");
  }

  function ckCompute() {
    var sub = cartTotal();
    var discEl = document.getElementById("discInput");
    var md = perm().maxDiscount || 0;
    var pct = discEl ? Math.max(0, Math.min(md, Number(discEl.value || 0))) : 0;
    var dAmt = Math.round(sub * pct) / 100;
    var total = Math.round((sub - dAmt) * 100) / 100;
    var companyDue = 0;
    if (ckPay.method === "insurance") {
      var ins = insurerById(ckPay.insurerId);
      if (ins) companyDue = Math.round(total * ins.coverage) / 100;
    }
    var patientDue = Math.round((total - companyDue) * 100) / 100;
    return { subtotal: sub, discount: dAmt, total: total, companyDue: companyDue, patientDue: patientDue };
  }

  function renderPayArea() {
    var area = document.getElementById("payArea");
    if (!area) return;
    var html = "";
    if (ckPay.method === "credit") {
      if (!ckPay.customerId && state.customers.length) ckPay.customerId = state.customers[0].id;
      html = '<div class="field"><label>العميل</label><select id="ckCustomer">' +
        state.customers.map(function (c) {
          return '<option value="' + c.id + '"' + (ckPay.customerId === c.id ? " selected" : "") + ">" + esc(c.name) + " — مستحق " + money(c.balance) + " ج.م</option>";
        }).join("") + "</select></div>" +
        '<button class="btn ghost block" data-new-customer="1" style="margin-bottom:10px">+ عميل جديد</button>';
    } else if (ckPay.method === "insurance") {
      if (!ckPay.insurerId && state.insurers.length) ckPay.insurerId = state.insurers[0].id;
      html = '<div class="field"><label>شركة التأمين</label><select id="ckInsurer">' +
        state.insurers.map(function (i) {
          return '<option value="' + i.id + '"' + (ckPay.insurerId === i.id ? " selected" : "") + ">" + esc(i.name) + " — تغطية " + i.coverage + "%</option>";
        }).join("") + "</select></div>";
    } else if (ckPay.method === "wallet") {
      html = '<div class="field"><label>المحفظة</label><select id="ckWallet">' +
        ["فودافون كاش", "إنستاباي", "أورنج كاش", "إتصالات كاش", "أخرى"].map(function (w) {
          return "<option" + (ckPay.wallet === w ? " selected" : "") + ">" + w + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label>رقم العملية (اختياري)</label><input id="ckRef" value="' + esc(ckPay.ref) + '" inputmode="numeric" /></div>';
    }
    area.innerHTML = html;
  }

  function openCheckout() {
    if (!cart.length) return;
    var md = perm().maxDiscount || 0;
    var sub = cartTotal();
    ckPay = { method: "cash", customerId: "", insurerId: (state.insurers[0] || {}).id || "", wallet: "فودافون كاش", ref: "" };
    var methods = [["cash", "كاش"], ["card", "كارت"], ["wallet", "محفظة"], ["credit", "آجل"], ["insurance", "تأمين"]];
    var body =
      '<div class="kv"><span>عدد الأصناف</span><b>' + cart.length + "</b></div>" +
      '<div class="kv"><span>الإجمالي قبل الخصم</span><b id="ckSub">' + moneyEGP(sub) + "</b></div>" +
      (md > 0 ? '<div class="field" style="margin-top:10px"><label>خصم % (أقصى ' + md + '%)</label><input id="discInput" type="number" min="0" max="' + md + '" step="1" value="0" /></div>' : "") +
      '<div class="kv"><span>الخصم</span><b id="ckDisc">0.00 ' + CURRENCY + "</b></div>" +
      '<div class="kv"><span>الإجمالي</span><b id="ckTotal" style="font-size:17px;color:#0d6e63">' + moneyEGP(sub) + "</b></div>" +
      '<div style="margin-top:14px"><label style="font-size:12.5px;font-weight:700;color:#3d514c">طريقة الدفع</label>' +
      '<div class="pay-chips" id="payChips">' + methods.map(function (m) {
        return '<button data-pay="' + m[0] + '" class="' + (ckPay.method === m[0] ? "on" : "") + '">' + m[1] + "</button>";
      }).join("") + "</div></div>" +
      '<div id="payArea"></div>' +
      '<div id="ckSplit"></div>' +
      '<div class="field" style="margin-top:10px"><label>المبلغ المدفوع</label>' +
      '<input id="paidInput" type="number" inputmode="decimal" step="0.5" value="' + sub.toFixed(2) + '" /></div>' +
      '<div class="kv"><span>الباقي للعميل</span><b id="changeOut">0.00 ' + CURRENCY + "</b></div>" +
      '<p class="hint" style="margin-top:12px">البيع بيخصم من أقدم دفعة صلاحية الأول (FEFO)، وأي دفعة منتهية الصلاحية مش بتتحسب.' +
      (md === 0 ? " حسابك مش مسموح له بخصم." : "") + "</p>";
    openModal("إتمام البيع", body,
      '<button class="btn primary" data-confirm-sale="1">تأكيد وطباعة</button><button class="btn ghost" data-close="1">إلغاء</button>');
    var inp = document.getElementById("paidInput");
    var discEl = document.getElementById("discInput");
    if (inp) inp.addEventListener("input", function () { inp.dataset.touched = "1"; recalcCheckout(); });
    if (discEl) discEl.addEventListener("input", recalcCheckout);
    renderPayArea();
    recalcCheckout();
  }

  function recalcCheckout() {
    var calc = ckCompute();
    var md = perm().maxDiscount || 0;
    var discEl = document.getElementById("discInput");
    if (discEl && Number(discEl.value || 0) > md) discEl.value = md;
    if (discEl) calc = ckCompute();
    var sub = document.getElementById("ckSub");
    var dsc = document.getElementById("ckDisc");
    var tot = document.getElementById("ckTotal");
    var split = document.getElementById("ckSplit");
    var inp = document.getElementById("paidInput");
    var chg = document.getElementById("changeOut");
    if (sub) sub.textContent = moneyEGP(calc.subtotal);
    if (dsc) dsc.textContent = money(calc.discount) + " " + CURRENCY;
    if (tot) tot.textContent = moneyEGP(calc.total);
    if (split) {
      split.innerHTML = calc.companyDue > 0
        ? '<div class="kv"><span>تتحمله شركة التأمين</span><b style="color:#1c5fa8">' + money(calc.companyDue) + " ج.م</b></div>" +
          '<div class="kv"><span>المطلوب من العميل</span><b>' + moneyEGP(calc.patientDue) + "</b></div>"
        : (ckPay.method === "credit" ? '<div class="kv"><span>هيتسجل على الحساب</span><b class="bal due">' + moneyEGP(calc.patientDue) + "</b></div>" : "");
    }
    if (inp && !inp.dataset.touched) inp.value = (ckPay.method === "credit" ? 0 : calc.patientDue).toFixed(2);
    if (chg) {
      var paid = Number((inp && inp.value) || 0);
      var ch = paid - calc.patientDue;
      chg.textContent = money(ch > 0 ? ch : 0) + " " + CURRENCY;
    }
    window.__ck = calc;
  }

  function confirmSale() {
    var calc = ckCompute();
    var method = ckPay.method;
    var paidEl = document.getElementById("paidInput");
    var paid = Number((paidEl && paidEl.value) || 0);
    var due = calc.patientDue;
    if (method === "credit" && !ckPay.customerId) { toast("اختار العميل للبيع الآجل", "err"); return; }
    if (method === "insurance" && !ckPay.insurerId) { toast("اختار شركة التأمين", "err"); return; }
    if (method !== "credit" && paid + 0.001 < due) { toast("المبلغ المدفوع أقل من المطلوب", "err"); return; }
    var plans = [], cost = 0, err = null;
    cart.forEach(function (l) {
      var it = itemById(l.itemId); if (!it) return;
      var units = l.qty * (l.unit === "box" ? it.unitsPerBox : 1);
      var plan = allocateFEFO(it.id, units);
      if (!plan) { err = it.nameAr; return; }
      plan.forEach(function (p) { cost += p.take * p.batch.cost; });
      plans.push({ line: l, item: it, plan: plan, units: units });
    });
    if (err) { toast("الكمية غير كافية في: " + err, "err"); return; }
    var lines = plans.map(function (p) {
      p.plan.forEach(function (x) { x.batch.qty -= x.take; });
      return {
        itemId: p.item.id, nameAr: p.item.nameAr, unit: p.line.unit, qty: p.line.qty,
        unitPrice: unitPrice(p.item, p.line.unit), units: p.units,
        cost: p.plan.reduce(function (a, x) { return a + x.take * x.batch.cost; }, 0)
      };
    });
    var sale = {
      id: uid("sale"), invoice: state.seq.invoice++, ts: Date.now(),
      lines: lines, subtotal: calc.subtotal, discount: calc.discount, total: calc.total,
      companyDue: calc.companyDue, patientDue: calc.patientDue,
      payment: method, wallet: ckPay.wallet || "", ref: (document.getElementById("ckRef") || {}).value || "",
      customerId: ckPay.customerId || "", insurerId: ckPay.insurerId || "",
      cost: cost, paid: paid,
      change: method === "credit" ? 0 : Math.max(0, Math.round((paid - due) * 100) / 100),
      userId: (currentUser() || {}).id || "", userName: (currentUser() || {}).name || "",
      branchId: state.activeBranch, updatedAt: Date.now()
    };
    state.sales.push(sale);
    if (method === "credit") {
      var cu = customerById(ckPay.customerId);
      var rem = Math.round((due - paid) * 100) / 100;
      if (cu && rem > 0) cu.balance = Math.round(((cu.balance || 0) + rem) * 100) / 100;
    }
    if (method === "insurance") {
      state.claims.push({
        id: uid("clm"), saleId: sale.id, invoice: sale.invoice, insurerId: ckPay.insurerId,
        companyShare: calc.companyDue, patientShare: calc.patientDue, status: "pending", ts: Date.now(),
        branchId: state.activeBranch, updatedAt: Date.now()
      });
    }
    var payLabel = { cash: "كاش", card: "كارت", wallet: "محفظة " + (ckPay.wallet || ""), credit: "آجل", insurance: "تأمين" }[method] || method;
    audit("بيع", "فاتورة #" + sale.invoice + " بمبلغ " + money(sale.total) + " · " + payLabel + (sale.discount ? " · خصم " + money(sale.discount) : ""));
    cart = [];
    if (pendingOrderId) {
      var po = state.orders.filter(function (x) { return x.id === pendingOrderId; })[0];
      if (po) { po.status = "done"; po.updatedAt = Date.now(); po.saleId = sale.id; po.invoice = sale.invoice; }
      pendingOrderId = null;
    }
    save(true);
    closeModal();
    showReceipt(sale);
    render();
    if (state.settings.autoPrint) setTimeout(function () { try { window.print(); } catch (e) {} }, 350);
  }

  function receiptHtml(sale) {
    var s = state.settings;
    var rows = sale.lines.map(function (l) {
      var unitTxt = l.unit === "box" ? "علبة" : "وحدة";
      return "<tr><td>" + esc(l.nameAr) + "<br><span style='font-size:10px;color:#555'>" + l.qty + " " + unitTxt + " × " + money(l.unitPrice) + "</span></td>" +
        '<td class="num">' + money(l.qty * l.unitPrice) + "</td></tr>";
    }).join("");
    return '<div class="receipt" id="receiptPrint" data-paper="' + (state.settings.paper || "80") + '">' +
      "<h3>" + esc(s.name) + "</h3>" +
      '<div class="r-sub">' + esc(s.address || "") + (s.phone ? ' · ت: <span class="ltr">' + esc(s.phone) + "</span>" : "") + "</div>" +
      '<div class="r-sep"></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px"><span>فاتورة رقم: ' + sale.invoice + "</span><span>" + fmtDateTime(sale.ts) + "</span></div>" +
      '<div class="r-sep"></div>' +
      "<table><thead><tr><th>الصنف</th><th class='num'>القيمة</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      '<div class="r-sep"></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px"><span>طريقة الدفع</span><span>' +
      ({ cash: "كاش", card: "كارت", wallet: "محفظة " + (sale.wallet || ""), credit: "آجل", insurance: "تأمين" }[sale.payment] || "كاش") + "</span></div>" +
      (sale.companyDue > 0 ? '<div style="display:flex;justify-content:space-between;font-size:11px"><span>تتحملها شركة التأمين</span><span>' + money(sale.companyDue) + "</span></div>" +
        '<div style="display:flex;justify-content:space-between;font-size:11px"><span>دفعه العميل</span><span>' + money(sale.patientDue) + "</span></div>" : "") +
      (sale.discount ? '<div style="display:flex;justify-content:space-between;font-size:11.5px"><span>خصم</span><span>-' + money(sale.discount) + "</span></div>" : "") +
      '<div class="r-total"><span>الإجمالي</span><span>' + money(sale.total) + " " + CURRENCY + "</span></div>" +
      '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin-top:3px"><span>المدفوع</span><span>' + money(sale.paid) + "</span></div>" +
      '<div style="display:flex;justify-content:space-between;font-size:11.5px"><span>الباقي</span><span>' + money(sale.change) + "</span></div>" +
      '<div class="r-sep"></div>' +
      '<div class="r-foot">' + esc(s.footer || "") + "<br>الأسعار تشمل ض.ق.م حيث ينطبق</div>" +
      "</div>";
  }
  function showReceipt(sale) {
    openModal("تم البيع — فاتورة " + sale.invoice, receiptHtml(sale),
      '<button class="btn primary" data-print="1">طباعة</button><button class="btn ghost" data-close="1">إغلاق</button>');
  }

  /* ------------------------------ inventory ------------------------------ */
  function invFiltered() {
    var q = norm(invQuery);
    return state.items.filter(function (it) {
      if (!q) return true;
      return norm(it.nameAr).indexOf(q) > -1 || norm(it.nameEn).indexOf(q) > -1 ||
        norm(it.ingredient).indexOf(q) > -1 || String(it.barcode).indexOf(q) > -1;
    });
  }
  function invRows(items) {
    var rows = items.map(function (it) {
      var av = availableUnits(it.id), ex = expiredUnits(it.id);
      var ne = nearestExpiry(it.id);
      var val = 0;
      batchList(it.id).forEach(function (b) { if (b.qty > 0 && b.expiry >= todayISO()) val += b.qty * b.cost; });
      return '<div class="item" data-batches="' + it.id + '">' +
        '<div class="item-main">' +
        '<div class="item-name">' + esc(it.nameAr) + "</div>" +
        '<div class="item-sub">' + money(av / it.unitsPerBox) + " علبة" + (ne ? " · تنتهي " + fmtDate(ne) : "") +
        (ex ? " · " + ex + " منتهية" : "") + "</div>" +
        "</div>" +
        '<div style="text-align:left">' +
        '<div class="item-price">' + (perm().viewCost ? money(val) + " <small>ج.م تكلفة</small>" : money(av / it.unitsPerBox) + " <small>علبة</small>") + "</div>" +
        '<div style="margin-top:4px">' + stockBadge(it) + "</div></div></div>";
    }).join("");
    if (!items.length) rows = '<div class="empty">مفيش نتائج.</div>';
    return rows;
  }

  function viewInventory() {
    var items = invFiltered();
    var rows = invRows(items.slice(0, 80));
    return '<div class="section-title"><h2>المخزون بالدفعات</h2><span class="sub" id="invCount">' + items.length + " صنف</span></div>" +
      '<div class="searchbar" style="top:66px">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
      '<input id="invSearch" type="search" placeholder="ابحث عن صنف في المخزن" value="' + esc(invQuery) + '" /></div>' +
      '<div class="list" id="invList">' + rows + "</div>" +
      '<p class="tagline">اضغط على أي صنف تشوف دفعاته (رقم الدفعة، الصلاحية، الكمية، التكلفة) وتضيف دفعة جديدة.</p>';
  }

  function openBatches(itemId) {
    var it = itemById(itemId); if (!it) return;
    var bs = batchList(itemId).slice().sort(function (a, b) { return a.expiry < b.expiry ? -1 : 1; });
    var t = todayISO();
    var rows = bs.map(function (b) {
      var d = daysLeft(b.expiry);
      var st = b.expiry < t ? '<span class="badge exp">منتهية</span>' :
        (d <= 90 ? '<span class="badge low">' + d + " يوم</span>" : '<span class="badge ok">سارية</span>');
      return "<tr>" +
        "<td><b>" + esc(b.batchNo) + "</b></td>" +
        "<td>" + fmtDate(b.expiry) + "</td>" +
        '<td class="num">' + b.qty + "</td>" +
        (perm().viewCost ? '<td class="num">' + money(b.cost) + "</td>" : "") +
        "<td>" + st + "</td>" +
        '<td class="num"><button class="icon-btn" data-del-batch="' + b.id + '">✕</button></td>' +
        "</tr>";
    }).join("");
    if (!bs.length) rows = '<tr><td colspan="6" class="empty">مفيش دفعات مسجلة.</td></tr>';
    var body =
      '<div class="kv"><span>المادة الفعالة</span><b>' + esc(it.ingredient) + "</b></div>" +
      '<div class="kv"><span>الشركة</span><b>' + esc(it.company) + "</b></div>" +
      '<div class="kv"><span>سعر العلبة</span><b>' + moneyEGP(it.price) + "</b></div>" +
      '<div class="kv"><span>وحدات البيع في العلبة</span><b>' + it.unitsPerBox + "</b></div>" +
      '<div class="kv"><span>المتاح</span><b>' + money(availableUnits(it.id) / it.unitsPerBox) + " علبة (" + availableUnits(it.id) + " وحدة)</b></div>" +
      '<div class="card" style="margin-top:12px"><div class="card-head"><strong>الدفعات</strong></div>' +
      '<div style="overflow:auto"><table class="tbl" style="width:100%;border-collapse:collapse;font-size:12px">' +
      '<thead><tr style="color:#6b7d79;font-size:11px"><th style="text-align:right;padding:8px 10px">الدفعة</th><th style="text-align:right">الصلاحية</th><th>الكمية</th>' + (perm().viewCost ? "<th>التكلفة</th>" : "") + "<th>الحالة</th><th></th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table></div></div>" +
      '<div style="margin-top:14px"><strong style="font-size:13px">إضافة دفعة</strong></div>' +
      '<div class="field-row" style="margin-top:8px">' +
      '<div class="field"><label>رقم الدفعة</label><input id="nbNo" placeholder="B-2451" /></div>' +
      '<div class="field"><label>تاريخ الصلاحية</label><input id="nbExp" type="date" value="' + addDays(t, 365) + '" /></div>' +
      "</div>" +
      '<div class="field-row">' +
      '<div class="field"><label>الكمية (وحدات)</label><input id="nbQty" type="number" min="1" value="10" /></div>' +
      '<div class="field"><label>تكلفة الوحدة</label><input id="nbCost" type="number" step="0.01" value="' + (Math.round(it.price * 0.68 / Math.max(1, it.unitsPerBox) * 100) / 100) + '" /></div>' +
      "</div>";
    openModal(it.nameAr, body,
      '<button class="btn primary" data-add-batch="' + it.id + '">إضافة الدفعة</button><button class="btn ghost" data-close="1">إغلاق</button>');
  }

  function addBatch(itemId) {
    var no = document.getElementById("nbNo").value.trim();
    var exp = document.getElementById("nbExp").value;
    var qty = Number(document.getElementById("nbQty").value);
    var cost = Number(document.getElementById("nbCost").value);
    if (!exp) { toast("حدد تاريخ الصلاحية", "err"); return; }
    if (!qty || qty <= 0) { toast("الكمية لازم تكون أكبر من صفر", "err"); return; }
    if (daysLeft(exp) < 0) { toast("تاريخ الصلاحية قديم — مش هينفع تسجله", "err"); return; }
    state.batches.push({
      id: uid("bat"), itemId: itemId, batchNo: no || ("B" + Math.floor(10000 + Math.random() * 89999)),
      expiry: exp, qty: qty, cost: cost || 0, branchId: state.activeBranch, updatedAt: Date.now()
    });
    audit("إضافة دفعة", (itemById(itemId) || {}).nameAr + " · دفعة " + (no || "جديدة") + " · " + qty + " وحدة · تنتهي " + exp);
    save(true); closeModal(); render();
    toast("تمت إضافة الدفعة", "ok");
  }

  /* ------------------------------ catalogue ------------------------------ */
  function catFiltered() {
    var q = norm(catQuery);
    return state.items.filter(function (it) {
      if (!q) return true;
      return norm(it.nameAr).indexOf(q) > -1 || norm(it.nameEn).indexOf(q) > -1 || norm(it.ingredient).indexOf(q) > -1 || norm(it.company).indexOf(q) > -1;
    });
  }
  function catRows(items) {
    var rows = items.map(function (it) {
      return '<div class="item" data-edit-item="' + it.id + '">' +
        '<div class="item-main">' +
        '<div class="item-name">' + esc(it.nameAr) + (it.rx ? '<span class="badge rx">روشتة</span>' : "") + "</div>" +
        '<div class="item-sub">' + esc(it.nameEn) + " · " + esc(it.company) + " · " + esc(it.form) + "</div>" +
        "</div>" +
        '<div style="text-align:left"><div class="item-price">' + money(it.price) + ' <small>ج.م/علبة</small></div>' +
        '<div class="item-sub mono ltr" style="margin-top:4px">' + it.barcode + "</div></div></div>";
    }).join("");
    if (!items.length) rows = '<div class="empty">مفيش نتائج.</div>';
    return rows;
  }

  function viewCatalogue() {
    var items = catFiltered();
    var rows = catRows(items.slice(0, 100));
    return '<div class="section-title"><h2>الأصناف</h2><span class="sub">' + state.items.length + " صنف في القائمة</span></div>" +
      '<div class="btn-row" style="margin-bottom:10px">' +
      '<button class="btn primary" data-new-item="1">+ صنف جديد</button>' +
      '<button class="btn ghost" data-import-csv="1">استيراد من ملف</button></div>' +
      '<input type="file" id="csvFile" accept=".csv,.json,text/csv,application/json" hidden />' +
      '<div class="searchbar" style="position:static">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
      '<input id="catSearch" type="search" placeholder="ابحث في الأصناف" value="' + esc(catQuery) + '" /></div>' +
      '<div class="list" id="catList">' + rows + "</div>";
  }

  function openItemForm(itemId, prefill) {
    var it = itemId ? itemById(itemId) : null;
    var d = it ? JSON.parse(JSON.stringify(it)) : { nameAr: "", nameEn: "", ingredient: "", company: "", form: "أقراص", unitsPerBox: 1, price: 0, rx: false, category: "مسكنات وخوافض حرارة", barcode: "", minStock: 5 };
    if (prefill) Object.keys(prefill).forEach(function (k) { d[k] = prefill[k]; });
    var cats = categories();
    var body =
      '<div class="field"><label>الاسم العربي *</label><input id="fAr" value="' + esc(d.nameAr) + '" placeholder="بنادول 500 مجم أقراص" /></div>' +
      '<div class="field"><label>الاسم الإنجليزي</label><input id="fEn" value="' + esc(d.nameEn) + '" placeholder="Panadol 500mg Tablets" /></div>' +
      '<div class="field"><label>المادة الفعالة</label><input id="fIng" value="' + esc(d.ingredient) + '" placeholder="Paracetamol 500mg" /></div>' +
      '<div class="field-row"><div class="field"><label>الشركة</label><input id="fCo" value="' + esc(d.company) + '" /></div>' +
      '<div class="field"><label>الشكل الدوائي</label><input id="fForm" value="' + esc(d.form) + '" /></div></div>' +
      '<div class="field-row"><div class="field"><label>سعر العلبة (ج.م)</label><input id="fPrice" type="number" step="0.25" value="' + d.price + '" /></div>' +
      '<div class="field"><label>وحدات البيع في العلبة</label><input id="fUpb" type="number" min="1" value="' + d.unitsPerBox + '" /></div></div>' +
      '<div class="field-row"><div class="field"><label>التصنيف</label><select id="fCat">' +
      cats.map(function (c) { return '<option' + (c === d.category ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label>حد إعادة الطلب (وحدات)</label><input id="fMin" type="number" min="0" value="' + (d.minStock || 0) + '" /></div></div>' +
      '<div class="field"><label>الباركود</label>' +
      '<div style="display:flex;gap:8px;align-items:stretch">' +
      '<input id="fBar" value="' + esc(d.barcode) + '" placeholder="امسح أو اكتب الباركود" style="flex:1" />' +
      '<button class="btn ghost" data-scan-item="1" style="white-space:nowrap;padding:0 12px" aria-label="امسح الباركود بالكاميرا">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-3px"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M7 8v8M10 8v8M13 8v8M16 8v8"/></svg> امسح</button>' +
      "</div>" +
      '<div id="barDup"></div>' +
      "</div>" +
      '<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700"><input id="fRx" type="checkbox" ' + (d.rx ? "checked" : "") + ' style="width:18px;height:18px" /> يستلزم روشتة طبيب</label>';
    openModal(it ? "تعديل صنف" : "صنف جديد", body,
      '<button class="btn primary" data-save-item="' + (itemId || "") + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function captureItemForm() {
    function v(id) { var el = document.getElementById(id); return el ? el.value : ""; }
    var rxEl = document.getElementById("fRx");
    return {
      nameAr: v("fAr"), nameEn: v("fEn"), ingredient: v("fIng"), company: v("fCo"), form: v("fForm"),
      price: Number(v("fPrice")) || 0, unitsPerBox: Math.max(1, Number(v("fUpb")) || 1),
      category: v("fCat"), minStock: Number(v("fMin")) || 0, barcode: v("fBar"), rx: !!(rxEl && rxEl.checked)
    };
  }

  function scanFromItemForm() {
    itemFormDraft = { itemId: (document.querySelector("[data-save-item]") || {}).getAttribute ? document.querySelector("[data-save-item]").getAttribute("data-save-item") : "", values: captureItemForm() };
    if (itemFormDraft.itemId === "") itemFormDraft.itemId = null;
    scanTarget = "item";
    openScanner();
    var st = document.getElementById("scanStatus");
    if (st) st.setAttribute("data-from-item", "1");
  }

  // بيرجّع الصنف التاني اللي شايل نفس الباركود (لو موجود)
  function otherItemWithBarcode(code, selfId) {
    var found = findItemByBarcode(code);
    if (found && found.id !== selfId) return found;
    var cands = barcodeCandidates(code);
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (!it.barcode || it.id === selfId) continue;
      for (var j = 0; j < cands.length; j++) {
        if (String(it.barcode).replace(/^0+/, "") === String(cands[j]).replace(/^0+/, "")) return it;
      }
    }
    return null;
  }

  function returnToItemForm(code) {
    var draft = itemFormDraft || { itemId: null, values: {} };
    scanTarget = "cart";
    itemFormDraft = null;
    var vals = draft.values || {};
    if (code) vals.barcode = code;
    openItemForm(draft.itemId, vals);
    if (!code) return;
    var dup = otherItemWithBarcode(code, draft.itemId);
    var box = document.getElementById("barDup");
    if (dup && box) {
      box.innerHTML = '<div class="notice" style="margin-top:8px;background:#fff3e0;border-color:#f0c48a">' +
        "<b>الباركود ده مستخدم بالفعل في صنف تاني:</b> " + esc(dup.nameAr) +
        ' <button class="mini" data-open-dup="' + dup.id + '">افتح الصنف ده</button>' +
        '<div class="hint" style="margin-top:6px">لو كملت حفظ، الباركود هيتشال من الصنف القديم ويتحط هنا.</div></div>';
    } else if (box) {
      box.innerHTML = '<div class="hint" style="margin-top:6px;color:#0d6e63">اتقرا الباركود: <span class="ltr">' + esc(code) + "</span></div>";
    }
  }

  function saveItem(itemId) {
    var nameAr = document.getElementById("fAr").value.trim();
    if (!nameAr) { toast("اكتب الاسم العربي", "err"); return; }
    var data = {
      nameAr: nameAr,
      nameEn: document.getElementById("fEn").value.trim(),
      ingredient: document.getElementById("fIng").value.trim(),
      company: document.getElementById("fCo").value.trim(),
      form: document.getElementById("fForm").value.trim(),
      price: Number(document.getElementById("fPrice").value) || 0,
      unitsPerBox: Math.max(1, Number(document.getElementById("fUpb").value) || 1),
      category: document.getElementById("fCat").value,
      minStock: Number(document.getElementById("fMin").value) || 0,
      barcode: document.getElementById("fBar").value.trim(),
      rx: document.getElementById("fRx").checked
    };
    if (data.barcode) {
      var clash = otherItemWithBarcode(data.barcode, itemId || null);
      if (clash) { clash.barcode = ""; touchRec(clash); audit("نقل باركود", data.barcode + " من " + clash.nameAr + " إلى " + nameAr); }
    }
    if (itemId) {
      var it = itemById(itemId);
      Object.assign(it, data);
      touchRec(it);
    } else {
      data.id = uid("itm");
      if (!data.barcode) data.barcode = "2" + String(Date.now()).slice(-12);
      state.items.push(data);
    }
    audit(itemId ? "تعديل صنف" : "إضافة صنف", nameAr + " · " + money(data.price) + " ج.م");
    save(true); closeModal(); render();
    toast("تم الحفظ", "ok");
  }

  /* ------------------------------ accounts: customers, insurers, claims ------------------------------ */
  function customerById(id) { for (var i = 0; i < state.customers.length; i++) if (state.customers[i].id === id) return state.customers[i]; return null; }
  function insurerById(id) { for (var i = 0; i < state.insurers.length; i++) if (state.insurers[i].id === id) return state.insurers[i]; return null; }
  function claimStatusLabel(st) { return st === "paid" ? "محصلة" : st === "submitted" ? "مقدمة للشركة" : "لسه متقدمة"; }

  function viewAccounts() {
    var due = state.customers.reduce(function (a, c) { return a + (c.balance || 0); }, 0);
    var openClaims = state.claims.filter(function (c) { return c.status !== "paid"; });
    var claimDue = openClaims.reduce(function (a, c) { return a + c.companyShare; }, 0);
    var paidClaims = state.claims.filter(function (c) { return c.status === "paid"; });
    var custRows = state.customers.map(function (c) {
      return '<div class="row"><div class="grow"><b>' + esc(c.name) + '</b><div class="muted ltr">' + esc(c.phone || "—") + "</div></div>" +
        '<div class="bal' + (c.balance > 0 ? " due" : "") + '">' + money(c.balance) + " ج.م</div>" +
        '<button class="mini" data-collect="' + c.id + '">تحصيل</button>' +
        '<button class="mini" data-statement="' + c.id + '">كشف</button></div>';
    }).join("") || '<div class="empty">مفيش عملاء لسه.</div>';
    var insRows = state.insurers.map(function (i) {
      return '<div class="row"><div class="grow"><b>' + esc(i.name) + '</b><div class="muted">تغطية ' + i.coverage + "% · العميل بيدفع " + (100 - i.coverage) + "%</div></div>" +
        '<button class="mini" data-edit-insurer="' + i.id + '">تعديل</button></div>';
    }).join("") || '<div class="empty">مفيش شركات تأمين.</div>';
    var claimRows = state.claims.slice().reverse().slice(0, 30).map(function (c) {
      var ins = insurerById(c.insurerId);
      var next = c.status === "pending" ? '<button class="mini" data-claim="' + c.id + '" data-to="submitted">تقديم</button>' :
        c.status === "submitted" ? '<button class="mini" data-claim="' + c.id + '" data-to="paid">تحصيل</button>' : "";
      return '<div class="row" style="flex-wrap:wrap">' +
        '<div class="grow" style="min-width:130px"><b>فاتورة #' + c.invoice + "</b>" +
        '<div class="muted">' + esc(ins ? ins.name : "—") + " · " + fmtDateTime(c.ts) + "</div></div>" +
        '<div style="text-align:left"><div class="bal">' + money(c.companyShare) + " ج.م</div>" +
        '<div class="muted">العميل دفع ' + money(c.patientShare) + "</div></div>" +
        '<div style="display:flex;gap:6px;align-items:center;width:100%;margin-top:6px">' +
        '<span class="claim-chip ' + c.status + '">' + claimStatusLabel(c.status) + "</span>" + next + "</div></div>";
    }).join("") || '<div class="empty">مفيش مطالبات لسه.</div>';

    return '<div class="section-title"><h2>الحسابات</h2><span class="sub">' + fmtDate(todayISO()) + "</span></div>" +
      '<div class="grid-cards">' +
      '<div class="stat' + (due > 0 ? " red" : "") + '"><div class="k">مديونية العملاء</div><div class="v">' + money(due) + " <small>ج.م</small></div></div>" +
      '<div class="stat amber"><div class="k">مستحقات التأمين</div><div class="v">' + money(claimDue) + " <small>ج.م</small></div></div>" +
      '<div class="stat"><div class="k">مطالبات مفتوحة</div><div class="v">' + openClaims.length + "</div></div>" +
      '<div class="stat green"><div class="k">مطالبات محصلة</div><div class="v">' + paidClaims.length + "</div></div>" +
      "</div>" +
      '<div class="btn-row" style="margin-top:12px"><button class="btn" data-new-customer="1">+ عميل</button>' +
      '<button class="btn ghost" data-new-insurer="1">+ شركة تأمين</button></div>' +
      '<div class="card"><div class="card-head"><strong>العملاء (الآجل)</strong></div><div class="card-body">' + custRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>شركات التأمين</strong></div><div class="card-body">' + insRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>المطالبات</strong><span class="sub" style="font-size:11px;color:#6b7d79">قدّمها للشركة وبعدها سجّل التحصيل</span></div><div class="card-body">' + claimRows + "</div></div>";
  }

  function openCollect(customerId) {
    var c = customerById(customerId); if (!c) return;
    openModal("تحصيل من " + c.name,
      '<div class="kv"><span>المديونية الحالية</span><b class="bal due">' + money(c.balance) + " ج.م</b></div>" +
      '<div class="field" style="margin-top:12px"><label>المبلغ المحصل</label><input id="colAmt" type="number" step="0.5" value="' + (c.balance || 0) + '" /></div>' +
      '<div class="field"><label>طريقة الدفع</label><select id="colMethod"><option>كاش</option><option>كارت</option><option>محفظة</option><option>تحويل بنكي</option></select></div>',
      '<button class="btn primary" data-save-collect="' + c.id + '">تسجيل التحصيل</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function saveCollect(customerId) {
    var c = customerById(customerId); if (!c) return;
    var amt = Number(document.getElementById("colAmt").value || 0);
    if (amt <= 0) { toast("المبلغ لازم يكون أكبر من صفر", "err"); return; }
    c.balance = Math.round(((c.balance || 0) - amt) * 100) / 100;
    state.payments.push({ id: uid("pay"), ts: Date.now(), customerId: c.id, amount: amt, method: document.getElementById("colMethod").value, userId: (currentUser() || {}).id || "" });
    audit("تحصيل", c.name + " دفع " + money(amt) + " ج.م");
    save(true); closeModal(); render();
    toast("تم تسجيل التحصيل", "ok");
  }

  function openStatement(customerId) {
    var c = customerById(customerId); if (!c) return;
    var sales = state.sales.filter(function (sl) { return sl.customerId === customerId; }).slice().reverse();
    var pays = state.payments.filter(function (p) { return p.customerId === customerId; }).slice().reverse();
    var rows = sales.map(function (sl) {
      return '<div class="row"><div class="grow"><b>فاتورة #' + sl.invoice + '</b><div class="muted">' + fmtDateTime(sl.ts) + " · " + (sl.payment === "credit" ? "آجل" : sl.payment) + "</div></div>" +
        '<div class="bal due">+' + money(sl.total - (sl.paid || 0)) + "</div></div>";
    }).join("") + pays.map(function (p) {
      return '<div class="row"><div class="grow"><b>تحصيل</b><div class="muted">' + fmtDateTime(p.ts) + " · " + esc(p.method) + "</div></div>" +
        '<div class="bal" style="color:#0d6e63">-' + money(p.amount) + "</div></div>";
    }).join("");
    openModal("كشف حساب " + c.name,
      '<div class="kv"><span>الرصيد المستحق</span><b class="bal due">' + money(c.balance) + " ج.م</b></div>" +
      '<div class="card" style="margin-top:12px"><div class="card-body">' + (rows || '<div class="empty">مفيش حركات.</div>') + "</div></div>",
      '<button class="btn primary" data-close="1">إغلاق</button>');
  }

  function openCustomerForm(customerId) {
    var c = customerId ? customerById(customerId) : null;
    var d = c || { name: "", phone: "", notes: "" };
    openModal(c ? "تعديل عميل" : "عميل جديد",
      '<div class="field"><label>الاسم</label><input id="cName" value="' + esc(d.name) + '" /></div>' +
      '<div class="field"><label>التليفون</label><input id="cPhone" value="' + esc(d.phone) + '" inputmode="tel" /></div>' +
      '<div class="field"><label>ملاحظات</label><input id="cNotes" value="' + esc(d.notes) + '" /></div>',
      '<button class="btn primary" data-save-customer="' + (customerId || "") + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function saveCustomer(customerId) {
    var name = document.getElementById("cName").value.trim();
    if (!name) { toast("اكتب اسم العميل", "err"); return; }
    var phone = document.getElementById("cPhone").value.trim();
    var notes = document.getElementById("cNotes").value.trim();
    var c = customerId ? customerById(customerId) : null;
    if (c) { c.name = name; c.phone = phone; c.notes = notes; }
    else { state.customers.push({ id: uid("cus"), name: name, phone: phone, notes: notes, balance: 0 }); }
    audit(customerId ? "تعديل عميل" : "إضافة عميل", name);
    save(true); closeModal();
    if (cart.length) { openCheckout(); } else { render(); }
    toast("تم الحفظ", "ok");
  }

  function openInsurerForm(insurerId) {
    var i = insurerId ? insurerById(insurerId) : null;
    var d = i || { name: "", coverage: 80, notes: "" };
    openModal(i ? "تعديل شركة تأمين" : "شركة تأمين جديدة",
      '<div class="field"><label>اسم الشركة</label><input id="iName" value="' + esc(d.name) + '" /></div>' +
      '<div class="field"><label>نسبة التغطية %</label><input id="iCov" type="number" min="0" max="100" value="' + d.coverage + '" /></div>' +
      '<p class="hint">مثال: تغطية 80% معناها الشركة بتتحمل 80% من الفاتورة والعميل بيدفع 20%.</p>',
      '<button class="btn primary" data-save-insurer="' + (insurerId || "") + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function saveInsurer(insurerId) {
    var name = document.getElementById("iName").value.trim();
    var cov = Math.max(0, Math.min(100, Number(document.getElementById("iCov").value || 0)));
    if (!name) { toast("اكتب اسم الشركة", "err"); return; }
    var i = insurerId ? insurerById(insurerId) : null;
    if (i) { i.name = name; i.coverage = cov; }
    else { state.insurers.push({ id: uid("ins"), name: name, coverage: cov, notes: "" }); }
    audit(insurerId ? "تعديل شركة تأمين" : "إضافة شركة تأمين", name + " · تغطية " + cov + "%");
    save(true); closeModal(); render(); toast("تم الحفظ", "ok");
  }

  /* ------------------------------ admin ------------------------------ */
  function viewAdmin() {
    var users = state.users.map(function (x) {
      var r = ROLES[x.role] || ROLES.cashier;
      var md = (typeof x.maxDiscount === "number") ? x.maxDiscount : r.maxDiscount;
      return '<div class="row"><div class="grow"><b>' + esc(x.name) + "</b> " +
        '<span class="badge ok" style="margin-inline-start:6px">' + esc(r.label) + "</span>" +
        (x.active === false ? ' <span class="badge out">موقوف</span>' : "") +
        '<div class="muted">أقصى خصم ' + md + "% · " + (r.viewCost ? "يشوف التكلفة" : "مش بيشوف التكلفة") + " · " + (r.viewProfit ? "يشوف الربح" : "مش بيشوف الربح") + "</div></div>" +
        '<button class="mini" data-edit-user="' + x.id + '">تعديل</button></div>';
    }).join("");
    var auditRows = (state.audit || []).slice(-80).reverse().map(function (a) {
      return '<div class="audit-row"><span class="when">' + fmtDateTime(a.ts) + '</span><span class="who">' + esc(a.userName) + '</span><span class="what">' + esc(a.action) + (a.details ? " — " + esc(a.details) : "") + "</span></div>";
    }).join("") || '<div class="empty">مفيش عمليات مسجلة.</div>';
    var roleRows = ["admin", "pharmacist", "cashier"].map(function (k) {
      var r = ROLES[k];
      return '<div class="perm-line"><span>' + esc(r.label) + "</span><span class=\"muted\">خصم حتى " + r.maxDiscount + "% · " +
        (r.viewCost ? "تكلفة ✓" : "تكلفة ✕") + " · " + (r.viewProfit ? "ربح ✓" : "ربح ✕") + " · " +
        (r.inventory ? "مخزون ✓" : "مخزون ✕") + " · " + (r.reports ? "تقارير ✓" : "تقارير ✕") + "</span></div>";
    }).join("");
    return '<div class="section-title"><h2>الإدارة</h2><span class="sub">' + state.users.length + " مستخدم</span></div>" +
      '<div class="btn-row" style="margin-bottom:10px"><button class="btn primary" data-new-user="1">+ مستخدم جديد</button>' +
      '<button class="btn ghost" data-logout="1">تسجيل خروج</button></div>' +
      '<div class="card"><div class="card-head"><strong>المستخدمون</strong></div><div class="card-body">' + users + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>الصلاحيات حسب الدور</strong></div><div class="card-body" style="padding:10px 14px">' + roleRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>سجل العمليات</strong><span class="sub" style="font-size:11px;color:#6b7d79">آخر 80 عملية</span></div>' +
      '<div class="card-body" style="max-height:420px;overflow:auto">' + auditRows + "</div></div>";
  }

  function openUserForm(userId) {
    var u = null, i;
    for (i = 0; i < state.users.length; i++) if (state.users[i].id === userId) u = state.users[i];
    var d = u || { name: "", role: "cashier", active: true, maxDiscount: "" };
    var body =
      '<div class="field"><label>الاسم</label><input id="uName" value="' + esc(d.name) + '" placeholder="اسم الموظف" /></div>' +
      '<div class="field"><label>الدور</label><select id="uRole">' +
      ["admin", "pharmacist", "cashier"].map(function (k) {
        return '<option value="' + k + '"' + (d.role === k ? " selected" : "") + ">" + ROLES[k].label + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>أقصى خصم % (سيبه فاضي = حسب الدور)</label><input id="uDisc" type="number" min="0" max="100" value="' + (typeof d.maxDiscount === "number" ? d.maxDiscount : "") + '" /></div>' +
      '<div class="field"><label>PIN' + (u ? " (سيبه فاضي لو مش عايز تغيّره)" : " (4 أرقام)") + '</label><input id="uPin" inputmode="numeric" maxlength="6" placeholder="••••" /></div>' +
      '<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700"><input id="uActive" type="checkbox" ' + (d.active !== false ? "checked" : "") + ' style="width:18px;height:18px" /> الحساب نشط</label>';
    openModal(u ? "تعديل مستخدم" : "مستخدم جديد", body,
      '<button class="btn primary" data-save-user="' + (userId || "") + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function saveUser(userId) {
    var name = document.getElementById("uName").value.trim();
    var role = document.getElementById("uRole").value;
    var pin = document.getElementById("uPin").value.trim();
    var discRaw = document.getElementById("uDisc").value.trim();
    var active = document.getElementById("uActive").checked;
    if (!name) { toast("اكتب الاسم", "err"); return; }
    if (!userId && pin.length < 4) { toast("PIN لازم 4 أرقام على الأقل", "err"); return; }
    if (pin && pin.length < 4) { toast("PIN لازم 4 أرقام على الأقل", "err"); return; }
    var u = null, i;
    for (i = 0; i < state.users.length; i++) if (state.users[i].id === userId) u = state.users[i];
    if (u) {
      u.name = name; u.role = role; u.active = active;
      u.maxDiscount = discRaw === "" ? undefined : Math.max(0, Math.min(100, Number(discRaw)));
      if (pin) u.pin = hashPin(pin);
      audit("تعديل مستخدم", name + " (" + ROLES[role].label + ")");
    } else {
      state.users.push({
        id: uid("usr"), name: name, role: role, pin: hashPin(pin), active: active,
        maxDiscount: discRaw === "" ? undefined : Math.max(0, Math.min(100, Number(discRaw))),
        createdAt: Date.now()
      });
      audit("إضافة مستخدم", name + " (" + ROLES[role].label + ")");
    }
    save(true); closeModal(); render();
    toast("تم الحفظ", "ok");
  }

  /* ------------------------------ branches ------------------------------ */
  function openBranchSheet() {
    var pm = perm();
    var canEdit = !!pm.users;
    var rows = (state.branches || []).map(function (b) {
      var active = b.id === state.activeBranch;
      return '<div class="row"><div class="grow"><b>' + esc(b.name) + '</b>' +
        '<div class="muted">' + esc(b.address || "بدون عنوان") + (b.phone ? ' · <span class="ltr">' + esc(b.phone) + "</span>" : "") + "</div></div>" +
        (active ? '<span class="claim-chip paid">الحالي</span>' : '<button class="mini" data-switch-branch="' + b.id + '">تحويل</button>') +
        (canEdit ? '<button class="mini" data-edit-branch="' + b.id + '">تعديل</button>' : "") + "</div>";
    }).join("");
    var body = '<p class="hint" style="margin:0 0 12px">المخزون والدفعات والفواتير بتتسجل باسم الفرع المختار. العملاء وشركات التأمين مشتركة بين كل الفروع.</p>' + rows +
      (canEdit ? '<div class="field" style="margin-top:14px"><label>فرع جديد</label><input id="brName" placeholder="فرع وسط البلد" /></div>' +
        '<div class="field-row"><div class="field"><input id="brAddr" placeholder="العنوان" /></div>' +
        '<div class="field"><input id="brPhone" placeholder="التليفون" /></div></div>' : "");
    openModal("الفروع", body, (canEdit ? '<button class="btn primary" data-add-branch="1">إضافة الفرع</button>' : "") + '<button class="btn ghost" data-close="1">إغلاق</button>');
  }

  function saveBranch(id) {
    var name = (document.getElementById("brName") || {}).value || "";
    var addr = (document.getElementById("brAddr") || {}).value || "";
    var phone = (document.getElementById("brPhone") || {}).value || "";
    name = name.trim(); addr = addr.trim(); phone = phone.trim();
    if (!name) { toast("اكتب اسم الفرع", "err"); return; }
    var existing = id ? branchById(id) : null;
    if (existing) {
      existing.name = name; existing.address = addr; existing.phone = phone; touchRec(existing);
      audit("تعديل فرع", name);
    } else {
      state.branches.push({ id: uid("br"), name: name, address: addr, phone: phone, active: true, createdAt: Date.now(), updatedAt: Date.now() });
      audit("إضافة فرع", name);
    }
    save(true); closeModal(); render();
    toast("تم حفظ الفرع", "ok");
  }

  function openBranchEdit(id) {
    var b = branchById(id); if (!b) return;
    openModal("تعديل الفرع", '<div class="field"><label>اسم الفرع</label><input id="brName" value="' + esc(b.name) + '" /></div>' +
      '<div class="field-row"><div class="field"><label>العنوان</label><input id="brAddr" value="' + esc(b.address || "") + '" /></div>' +
      '<div class="field"><label>التليفون</label><input id="brPhone" value="' + esc(b.phone || "") + '" /></div></div>',
      '<button class="btn primary" data-save-branch="' + b.id + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }

  function switchBranch(id) {
    var pm = perm();
    if (!(pm.users || pm.accounts)) { toast("مش مسموح تغيير الفرع", "err"); return; }
    if (!branchById(id)) return;
    state.activeBranch = id;
    save(true); closeModal(); render();
    toast("الفرع الحالي: " + branchName(id), "ok");
  }

  /* ------------------------------ sync between devices ------------------------------ */
  var SYNC_COLS = ["branches", "items", "batches", "sales", "customers", "insurers", "claims", "payments", "users", "orders", "suppliers", "purchases"];

  function syncPayload() {
    var p = {
      app: "saydaliyati", schema: 2, deviceId: state.deviceId, deviceName: state.deviceName || "",
      createdAt: Date.now(), seq: state.seq, tombstones: state.tombstones || []
    };
    SYNC_COLS.forEach(function (k) { p[k] = JSON.parse(JSON.stringify(state[k] || [])); });
    p.seq = { invoice: (state.seq && state.seq.invoice) || 1 };
    p.tombstones = JSON.parse(JSON.stringify(state.tombstones || []));
    return p;
  }
  function syncToCode(p) {
    try { return "SYNC1:" + btoa(unescape(encodeURIComponent(JSON.stringify(p)))); } catch (e) { return ""; }
  }
  function syncFromCode(txt) {
    var t = String(txt || "").trim();
    if (t.indexOf("SYNC1:") === 0) t = t.slice(6);
    var json = decodeURIComponent(escape(atob(t.replace(/\s+/g, ""))));
    return JSON.parse(json);
  }
  function download(name, text) {
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function exportSync() {
    var p = syncPayload();
    var nm = "saydaliyati-sync-" + (state.deviceName ? state.deviceName.replace(/[^\w\u0600-\u06FF-]+/g, "-") + "-" : "") + todayISO() + ".json";
    download(nm, JSON.stringify(p, null, 1));
    audit("مزامنة", "تصدير حزمة للجهاز " + (state.deviceName || state.deviceId));
    toast("تم تصدير حزمة المزامنة", "ok");
  }
  function copySync() {
    var code = syncToCode(syncPayload());
    if (!code) { toast("تعذّر تجهيز الكود", "err"); return; }
    function fallback() {
      openModal("كود المزامنة", '<p class="hint" style="margin:0 0 8px">انسخ الكود ده وابعته للجهاز التاني (واتساب أو أي حاجة)، وهناك اضغط «لصق كود».</p>' +
        '<div class="field"><textarea id="syncCodeOut" rows="6" readonly>' + esc(code) + "</textarea></div>",
        '<button class="btn ghost" data-close="1">إغلاق</button>');
      var ta = document.getElementById("syncCodeOut"); if (ta) { ta.focus(); ta.select(); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () { toast("اتنسخ الكود (" + Math.round(code.length / 1024) + " كيلو حرف)", "ok"); }, fallback);
    } else fallback();
  }
  function openPasteSync() {
    openModal("لصق كود مزامنة", '<p class="hint" style="margin:0 0 8px">الصق الكود اللي جالك من الجهاز التاني، وبعدها هتشوف اللي هيتضاف قبل ما تأكد.</p>' +
      '<div class="field"><textarea id="syncCodeIn" rows="6" placeholder="SYNC1:..."></textarea></div>',
      '<button class="btn primary" data-apply-code="1">مراجعة الدمج</button><button class="btn ghost" data-close="1">إغلاق</button>');
  }
  function planMerge(remote) {
    var next = JSON.parse(JSON.stringify(state));
    if (!next.tombstones) next.tombstones = [];
    var counts = { added: 0, updated: 0, deleted: 0 };
    SYNC_COLS.forEach(function (k) {
      if (!remote[k]) return;
      if (!next[k]) next[k] = [];
      var byId = {};
      next[k].forEach(function (r) { byId[r.id] = r; });
      remote[k].forEach(function (r) {
        if (!r || !r.id) return;
        var cur = byId[r.id];
        if (!cur) { next[k].push(r); byId[r.id] = r; counts.added++; }
        else if ((r.updatedAt || 0) > (cur.updatedAt || 0)) {
          var i = next[k].indexOf(cur);
          if (i > -1) { next[k][i] = r; counts.updated++; }
        }
      });
    });
    (remote.tombstones || []).forEach(function (tb) {
      var arr = next[tb.col]; if (!arr) return;
      var i = -1;
      for (var j = 0; j < arr.length; j++) if (arr[j].id === tb.id) { i = j; break; }
      if (i > -1 && (arr[i].updatedAt || 0) < (tb.updatedAt || 0)) { arr.splice(i, 1); counts.deleted++; }
      var known = next.tombstones.some(function (x) { return x.col === tb.col && x.id === tb.id; });
      if (!known) next.tombstones.push(tb);
    });
    if (remote.seq && next.seq) next.seq.invoice = Math.max(next.seq.invoice || 1, remote.seq.invoice || 1);
    return { state: next, counts: counts };
  }
  var pendingMerge = null;
  function reviewMerge(remote, label) {
    if (!remote || remote.app !== "saydaliyati") { toast("الكود/الملف مش حزمة مزامنة", "err"); return; }
    var plan = planMerge(remote);
    var c = plan.counts;
    pendingMerge = plan;
    pendingMerge.label = label || (remote.deviceName || remote.deviceId || "جهاز");
    if (!c.added && !c.updated && !c.deleted) {
      state.lastSyncAt = Date.now(); state.lastSyncPeer = pendingMerge.label; save(true); render();
      toast("مفيش جديد — الجهازين متزامنين", "ok");
      return;
    }
    openModal("مراجعة الدمج", '<div class="kv"><span>جهاز</span><b>' + esc(pendingMerge.label) + "</b></div>" +
      '<div class="kv"><span>سجلات جديدة هتتضاف</span><b>' + c.added + "</b></div>" +
      '<div class="kv"><span>سجلات هتتحدّث</span><b>' + c.updated + "</b></div>" +
      '<div class="kv"><span>سجلات هتتحذف</span><b>' + c.deleted + "</b></div>" +
      '<p class="hint" style="margin-top:10px">الدمج بياخد الأحدث في كل سجل، ومش بيمسح حاجة محلية أحدث. خد نسخة احتياطية الأول لو مش متأكد.</p>',
      '<button class="btn primary" data-confirm-merge="1">تأكيد الدمج</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }
  function confirmMerge() {
    if (!pendingMerge) return;
    var label = pendingMerge.label;
    state = migrate(pendingMerge.state);
    state.lastSyncAt = Date.now();
    state.lastSyncPeer = label;
    pendingMerge = null;
    audit("مزامنة", "دمج حزمة من " + label);
    save(true); closeModal(); render();
    toast("تمت المزامنة مع " + label, "ok");
  }
  function readSyncFile(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var txt = String(r.result || "");
        var remote = txt.indexOf("SYNC1:") === 0 ? syncFromCode(txt) : JSON.parse(txt);
        reviewMerge(remote, remote.deviceName || file.name);
      } catch (e) { toast("الملف مش حزمة مزامنة صحيحة", "err"); }
    };
    r.readAsText(file);
  }

  /* ------------------------------ reports ------------------------------ */
  var reportBranch = "all";
  function viewReports() {
    var t = todayISO();
    var scoped = function (r) { return reportBranch === "all" || r.branchId === reportBranch; };
    var todaySales = state.sales.filter(function (s) { return fmtDateISO(s.ts) === t && scoped(s); });
    var revenue = todaySales.reduce(function (a, s) { return a + s.total; }, 0);
    var cost = todaySales.reduce(function (a, s) { return a + s.cost; }, 0);
    var profit = revenue - cost;
    var stockCost = 0, stockRetail = 0, exp90 = [], expired = [];
    state.batches.forEach(function (b) {
      if (b.qty <= 0) return;
      if (!scoped(b)) return;
      var it = itemById(b.itemId); if (!it) return;
      var d = daysLeft(b.expiry);
      if (d < 0) { expired.push({ b: b, it: it, d: d }); return; }
      stockCost += b.qty * b.cost;
      stockRetail += b.qty * (it.price / Math.max(1, it.unitsPerBox));
      if (d <= 90) exp90.push({ b: b, it: it, d: d });
    });
    exp90.sort(function (a, b) { return a.d - b.d; });
    var stockUnits = function (itemId) {
      var tot = 0;
      state.batches.forEach(function (b) {
        if (b.itemId !== itemId || b.qty <= 0) return;
        if (!scoped(b)) return;
        if (b.expiry < t) return;
        tot += b.qty;
      });
      return tot;
    };
    var lowStock = state.items.filter(function (it) { return stockUnits(it.id) <= it.minStock; });
    var topMap = {};
    todaySales.forEach(function (s) {
      s.lines.forEach(function (l) {
        if (!topMap[l.itemId]) topMap[l.itemId] = { name: l.nameAr, qty: 0, total: 0 };
        topMap[l.itemId].qty += l.qty; topMap[l.itemId].total += l.qty * l.unitPrice;
      });
    });
    var top = Object.keys(topMap).map(function (k) { return topMap[k]; })
      .sort(function (a, b) { return b.total - a.total; }).slice(0, 5);

    var expRows = exp90.slice(0, 12).map(function (x) {
      return '<div class="row"><div class="grow"><b>' + esc(x.it.nameAr) + '</b><div class="muted">دفعة ' + esc(x.b.batchNo) + " · " + x.b.qty + " وحدة</div></div>" +
        '<div style="text-align:left"><div style="color:#b26a00;font-weight:700;font-size:12.5px">' + x.d + " يوم</div>" +
        '<div class="muted">' + fmtDate(x.b.expiry) + "</div></div></div>";
    }).join("") || '<div class="empty">مفيش دفعات تنتهي خلال 90 يوم.</div>';

    var lowRows = lowStock.slice(0, 8).map(function (it) {
      return '<div class="row"><div class="grow"><b>' + esc(it.nameAr) + "</b>" + (it.rx ? ' <span class="badge rx">روشتة</span>' : "") + "</div>" +
        '<div class="muted mono">' + money(stockUnits(it.id) / it.unitsPerBox) + " علبة</div></div>";
    }).join("") || '<div class="empty">كل الأصناف فوق حد الطلب.</div>';

    var invRows = state.sales.filter(scoped).slice(-8).reverse().map(function (sl) {
      return '<div class="invoice-row"><span class="inv-no">#' + sl.invoice + "</span>" +
        '<div class="grow"><div>' + fmtDateTime(sl.ts) + '</div><div class="muted" style="font-size:11px;color:#6b7d79">' + sl.lines.length + " صنف · " + (sl.payment === "cash" ? "كاش" : sl.payment) + "</div></div>" +
        "<b>" + money(sl.total) + '</b><button class="mini" data-reprint="' + sl.id + '">طباعة</button></div>';
    }).join("") || '<div class="empty">مفيش فواتير لسه.</div>';

    var topRows = top.map(function (x, i) {
      return '<div class="row"><div class="grow"><b>' + (i + 1) + ". " + esc(x.name) + "</b></div>" +
        '<div class="muted mono">' + x.qty + " وحدة · " + moneyEGP(x.total) + "</div></div>";
    }).join("") || '<div class="empty">مفيش مبيعات النهاردة.</div>';

    var pm = perm();
    var s1 = '<div class="stat green"><div class="k">مبيعات اليوم</div><div class="v">' + money(revenue) + " <small>ج.م</small></div></div>" +
      '<div class="stat"><div class="k">عدد الفواتير</div><div class="v">' + todaySales.length + "</div></div>";
    if (pm.viewProfit) s1 += '<div class="stat green"><div class="k">الربح التقديري</div><div class="v">' + money(profit) + " <small>ج.م</small></div></div>";
    s1 += '<div class="stat amber"><div class="k">ينتهي في 90 يوم</div><div class="v">' + exp90.length + " <small>دفعة</small></div></div>";
    var s2 = "";
    if (pm.viewCost) s2 += '<div class="stat"><div class="k">قيمة المخزون (تكلفة)</div><div class="v">' + money(stockCost) + " <small>ج.م</small></div></div>";
    s2 += '<div class="stat"><div class="k">قيمة المخزون (بيع)</div><div class="v">' + money(stockRetail) + " <small>ج.م</small></div></div>" +
      '<div class="stat' + (lowStock.length ? " red" : "") + '"><div class="k">أصناف قاربت النفاد</div><div class="v">' + lowStock.length + "</div></div>" +
      '<div class="stat' + (expired.length ? " red" : "") + '"><div class="k">دفعات منتهية</div><div class="v">' + expired.length + "</div></div>";
    var branchChips = '<div class="chips">' +
      '<button class="chip' + (reportBranch === "all" ? " on" : "") + '" data-rbranch="all">كل الفروع</button>' +
      (state.branches || []).map(function (b) {
        return '<button class="chip' + (reportBranch === b.id ? " on" : "") + '" data-rbranch="' + b.id + '">' + esc(b.name) + "</button>";
      }).join("") + "</div>";
    return '<div class="section-title"><h2>تقارير اليوم</h2><span class="sub">' + fmtDate(t) + " · " + (reportBranch === "all" ? "كل الفروع" : branchName(reportBranch)) + "</span></div>" +
      branchChips +
      '<div class="grid-cards">' + s1 + "</div>" +
      '<div class="grid-cards" style="margin-top:10px">' + s2 + "</div>" +
      '<div class="card"><div class="card-head"><strong>آخر الفواتير</strong><span class="sub" style="font-size:11px;color:#6b7d79">اضغط «طباعة» لإعادة طبع أي فاتورة</span></div><div class="card-body">' + invRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>أعلى مبيعات اليوم</strong></div><div class="card-body">' + topRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>دفعات تنتهي خلال 90 يوم</strong><span class="sub" style="font-size:11px;color:#6b7d79">راجعها قبل ما تنتهي</span></div><div class="card-body">' + expRows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>أصناف محتاجة طلب</strong></div><div class="card-body">' + lowRows + "</div></div>";
  }
  function fmtDateISO(ts) {
    var d = new Date(ts);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /* ------------------------------ CSV import ------------------------------ */
  function parseCSV(text) {
    var rows = [], row = [], cur = "", q = false;
    text = text.replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (c !== "\r") cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.join("").trim() !== ""; });
  }

  function importCsv(file) {
    var r = new FileReader();
    r.onload = function () {
      var added = 0, skipped = 0;
      try {
        var txt = String(r.result);
        var list = [];
        if (/\.json$/i.test(file.name)) {
          var parsed = JSON.parse(txt);
          list = Array.isArray(parsed) ? parsed : (parsed.items || []);
        } else {
          var rows = parseCSV(txt);
          if (rows.length && /الاسم|name/i.test(rows[0].join(" "))) rows.shift();
          list = rows.map(function (c) {
            return {
              nameAr: c[0], nameEn: c[1], ingredient: c[2], company: c[3], form: c[4],
              unitsPerBox: Number(c[5]) || 1, price: Number(c[6]) || 0,
              rx: /^(1|نعم|true|yes)$/i.test((c[7] || "").trim()), category: (c[8] || "عام").trim()
            };
          });
        }
        list.forEach(function (d) {
          if (!d || !d.nameAr) { skipped++; return; }
          state.items.push({
            id: uid("itm"), nameAr: d.nameAr, nameEn: d.nameEn || "", ingredient: d.ingredient || "",
            company: d.company || "", form: d.form || "", unitsPerBox: Math.max(1, Number(d.unitsPerBox) || 1),
            price: Number(d.price) || 0, rx: !!d.rx, category: d.category || "عام",
            barcode: d.barcode || ("2" + String(Date.now()).slice(-9) + added), minStock: Number(d.minStock) || 5
          });
          added++;
        });
        save(true); render();
        toast("تم استيراد " + added + " صنف" + (skipped ? " (اتجاهل " + skipped + ")" : ""), "ok");
      } catch (e) { toast("الملف مش مقروء — لازم CSV أو JSON", "err"); }
    };
    r.readAsText(file);
  }

  /* ------------------------------ customer store + orders ------------------------------ */
  var ORDER_PREFIX = "ORDER1:";
  function orderToCode(o) { try { return ORDER_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); } catch (e) { return ""; } }
  function codeToOrder(txt) {
    var t = String(txt || "").trim();
    if (t.indexOf(ORDER_PREFIX) !== 0) throw new Error("bad");
    return JSON.parse(decodeURIComponent(escape(atob(t.slice(ORDER_PREFIX.length).replace(/\s+/g, "")))));
  }

  function storeCatalog() {
    var t = todayISO();
    return state.items.map(function (it) {
      var units = 0;
      state.batches.forEach(function (b) {
        if (b.itemId !== it.id || b.qty <= 0) return;
        if (b.branchId !== state.activeBranch) return;
        if (b.expiry < t) return;
        units += b.qty;
      });
      return {
        id: it.id, n: it.nameAr, e: it.nameEn || "", c: it.company || "", f: it.form || "",
        p: it.price, rx: !!it.rx, u: Math.floor(units / Math.max(1, it.unitsPerBox))
      };
    }).filter(function (x) { return x.u > 0; });
  }

  function buildStorePage() {
    var br = curBranch() || {};
    var data = {
      app: "saydaliyati-store", pharmacy: state.settings.name || "صيدليتي",
      branch: br.name || "", address: br.address || state.settings.address || "",
      phone: (br.phone || state.settings.phone || "").replace(/[^\d+]/g, ""),
      items: storeCatalog()
    };
    var json = JSON.stringify(data).replace(/</g, "\\u003c");
    var tpl = "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"/>" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"/>" +
      "<title>__NAME__ — طلب دواء</title><style>" +
      "*{box-sizing:border-box}html{overflow-x:hidden}body{font-family:system-ui,'Segoe UI',Tahoma,sans-serif;background:#f3f7f6;color:#12302b;margin:0;padding-bottom:96px}" +
      "header{background:#0d6e63;color:#fff;padding:16px 16px 12px}header h1{margin:0;font-size:18px}" +
      "header p{margin:4px 0 0;font-size:12px;opacity:.85}" +
      ".wrap{padding:12px;max-width:760px;margin:0 auto}" +
      ".search{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #cfe0dc;font-size:15px;background:#fff}" +
      ".it{background:#fff;border:1px solid #e3eeeb;border-radius:14px;padding:12px;margin-top:10px;display:flex;gap:10px;align-items:center}" +
      ".it .m{flex:1;min-width:0}.it b{display:block;font-size:14px}.it small{color:#6b7d79;font-size:11.5px}" +
      ".it .pr{font-weight:700;color:#0d6e63;font-size:14px;white-space:nowrap}" +
      ".it button{border:0;background:#0d6e63;color:#fff;border-radius:10px;width:34px;height:34px;font-size:19px;line-height:1}" +
      ".rx{background:#fdeee2;color:#a4551b;border-radius:6px;font-size:10px;padding:1px 5px;margin-inline-start:6px}" +
      ".bar{position:fixed;inset-inline:0;bottom:0;background:#fff;border-top:1px solid #e3eeeb;padding:10px 12px;display:flex;gap:10px;align-items:center}" +
      ".bar .t{flex:1;font-size:13px}.bar .t b{display:block;font-size:16px}" +
      ".bar button{background:#0d6e63;color:#fff;border:0;border-radius:12px;padding:12px 18px;font-size:15px;font-weight:600}" +
      ".sheet{position:fixed;inset:0;background:rgba(6,32,28,.45);display:none;align-items:flex-end;z-index:9}" +
      ".sheet.on{display:flex}.sheet .in{background:#fff;width:100%;border-radius:18px 18px 0 0;padding:16px;max-height:86vh;overflow:auto}" +
      ".field{margin-bottom:10px}.field label{display:block;font-size:12px;color:#6b7d79;margin-bottom:4px}" +
      ".field input,.field textarea{width:100%;padding:11px 12px;border:1px solid #cfe0dc;border-radius:10px;font-size:14px;box-sizing:border-box}" +
      ".btn{background:#0d6e63;color:#fff;border:0;border-radius:12px;padding:12px;width:100%;font-size:15px;font-weight:600;margin-top:6px}" +
      ".btn.g{background:#eef5f3;color:#0d6e63}" +
      ".hint{font-size:11.5px;color:#6b7d79;line-height:1.6}" +
      ".code{width:100%;height:90px;font-size:11px;direction:ltr;font-family:monospace}" +
      "</style></head><body>" +
      "<header><h1 id=\"ph\"></h1><p id=\"sub\"></p></header>" +
      "<div class=\"wrap\"><input class=\"search\" id=\"q\" placeholder=\"ابحث باسم الدواء أو الشركة\" />" +
      "<div id=\"list\"></div><p class=\"hint\" style=\"margin-top:14px\">الأسعار للاسترشاد. الأدوية اللي عليها «روشتة» بتتصرف بعد مراجعة الصيدلي. الطلب ده طلب حجز — الصيدلية بتأكدلك التوفر والسعر قبل الاستلام.</p></div>" +
      "<div class=\"bar\"><div class=\"t\">سلة الطلب<b id=\"tot\">0.00 ج.م</b></div><button id=\"send\">إرسال الطلب</button></div>" +
      "<div class=\"sheet\" id=\"sheet\"><div class=\"in\" id=\"sheetIn\"></div></div>" +
      "<scr"+"ipt>var DATA=__DATA__;var cart={};" +
      "function money(n){return Number(n||0).toFixed(2);}" +
      "function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c];});}" +
      "document.getElementById('ph').textContent=DATA.pharmacy;" +
      "document.getElementById('sub').textContent=[DATA.branch,DATA.address,DATA.phone?'ت: '+DATA.phone:''].filter(Boolean).join(' · ');" +
      "function render(q){q=(q||'').trim();var out=[];DATA.items.forEach(function(it){" +
      "if(q&&it.n.indexOf(q)<0&&it.e.toLowerCase().indexOf(q.toLowerCase())<0&&it.c.indexOf(q)<0)return;" +
      "out.push('<div class=\"it\"><div class=\"m\"><b>'+esc(it.n)+(it.rx?'<span class=\"rx\">روشتة</span>':'')+'</b><small>'+esc(it.e)+' · '+esc(it.c)+' · متاح '+it.u+' علبة</small></div><div class=\"pr\">'+money(it.p)+'</div><button data-add=\"'+it.id+'\">+</button></div>');});" +
      "document.getElementById('list').innerHTML=out.slice(0,120).join('')||'<p class=\"hint\">مفيش نتيجة.</p>';}" +
      "function total(){var t=0;Object.keys(cart).forEach(function(id){var it=DATA.items.filter(function(x){return x.id===id;})[0];if(it)t+=it.p*cart[id];});return t;}" +
      "function upd(){document.getElementById('tot').textContent=money(total())+' ج.م';}" +
      "document.addEventListener('click',function(e){var a=e.target.closest('[data-add]');if(a){var id=a.getAttribute('data-add');cart[id]=(cart[id]||0)+1;upd();return;}" +
      "if(e.target.id==='send'){if(!total()){alert('السلة فاضية');return;}openSheet();return;}" +
      "if(e.target.id==='closeSheet'){document.getElementById('sheet').classList.remove('on');return;}" +
      "if(e.target.id==='mk'){var nm=document.getElementById('cn').value.trim(),ph=document.getElementById('cp').value.trim(),nt=document.getElementById('cn2').value.trim();" +
      "if(!nm||!ph){alert('اكتب اسمك ورقم تليفونك');return;}" +
      "var lines=Object.keys(cart).map(function(id){var it=DATA.items.filter(function(x){return x.id===id;})[0];return {itemId:id,nameAr:it.n,qty:cart[id],price:it.p,rx:it.rx};});" +
      "var o={app:'saydaliyati-order',id:'ord-'+Date.now().toString(36),ts:Date.now(),customer:nm,phone:ph,note:nt,branch:DATA.branch,lines:lines,total:Math.round(total()*100)/100};" +
      "var code='ORDER1:'+btoa(unescape(encodeURIComponent(JSON.stringify(o))));" +
      "var wa=DATA.phone?'https://wa.me/'+DATA.phone.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(code):'';" +
      "document.getElementById('sheetIn').innerHTML='<h3 style=\"margin:0 0 8px\">طلبك جاهز</h3><p class=\"hint\">ابعت الكود ده للصيدلية على واتساب (أو أي رسالة)، والصيدلية هتحمّله عندها وتجهّز طلبك.</p><textarea class=\"code\" id=\"oc\" readonly>'+esc(code)+'</textarea>'+(wa?'<a class=\"btn\" style=\"display:block;text-align:center;text-decoration:none;margin-top:8px\" href=\"'+wa+'\" target=\"_blank\" rel=\"noopener\">إرسال على واتساب</a>':'')+'<button class=\"btn g\" id=\"cp2\">نسخ الكود</button><button class=\"btn g\" id=\"closeSheet\">إغلاق</button>';" +
      "var oc=document.getElementById('oc');oc.focus();oc.select();var c2=document.getElementById('cp2');if(c2)c2.onclick=function(){oc.select();try{document.execCommand('copy');}catch(x){}};return;}" +
      "});" +
      "function openSheet(){document.getElementById('sheetIn').innerHTML='<h3 style=\"margin:0 0 10px\">بيانات الطلب</h3><div class=\"field\"><label>الاسم</label><input id=\"cn\" /></div><div class=\"field\"><label>التليفون</label><input id=\"cp\" inputmode=\"tel\" /></div><div class=\"field\"><label>ملاحظات (اختياري)</label><textarea id=\"cn2\" rows=\"2\"></textarea></div><button class=\"btn\" id=\"mk\">تجهيز الطلب</button><button class=\"btn g\" id=\"closeSheet\">إلغاء</button>';document.getElementById('sheet').classList.add('on');}" +
      "document.getElementById('q').addEventListener('input',function(e){render(e.target.value);});render('');upd();" +
      "<\/script></body></html>";
    return tpl.replace("__DATA__", json).replace(/__NAME__/g, (state.settings.name || "صيدليتي").replace(/[<>&"]/g, ""));
  }

  function exportStore() {
    var html = buildStorePage();
    download("متجر-" + (state.settings.name || "صيدليتي").replace(/\s+/g, "-") + ".html", html);
    audit("متجر", "تحميل نسخة صفحة الطلب للعملاء");
    toast("تم تحميل صفحة المتجر", "ok");
  }

  function importOrderCode(txt) {
    var o = codeToOrder(txt);
    if (!o || o.app !== "saydaliyati-order" || !o.lines || !o.lines.length) { toast("الكود مش طلب صحيح", "err"); return; }
    if (state.orders.some(function (x) { return x.id === o.id; })) { toast("الطلب ده متسجل قبل كده", "err"); return; }
    o.status = "new"; o.updatedAt = Date.now(); o.branchId = state.activeBranch;
    state.orders.push(o);
    audit("طلب متجر", "طلب من " + o.customer + " · " + o.lines.length + " صنف · " + money(o.total));
    save(true); closeModal(); render();
    toast("تم تسجيل الطلب من " + o.customer, "ok");
  }

  var pendingOrderId = null;
  function orderToCart(id) {
    var o = state.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    var c = [];
    o.lines.forEach(function (l) { if (itemById(l.itemId)) c.push({ itemId: l.itemId, unit: "box", qty: l.qty }); });
    if (!c.length) { toast("أصناف الطلب مش موجودة في الكتالوج", "err"); return; }
    cart = c;
    pendingOrderId = o.id;
    o.status = "preparing"; o.updatedAt = Date.now();
    save(true); closeModal();
    currentView = "pos"; render();
    openCheckout();
    toast("الطلب اتحمّل في السلة", "ok");
  }

  function setOrderStatus(id, st) {
    var o = state.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    o.status = st; o.updatedAt = Date.now();
    audit("طلب متجر", "تغيير حالة طلب " + o.customer + " إلى " + ({ new: "جديد", preparing: "قيد التجهيز", done: "تم التسليم", canceled: "ملغي" }[st] || st));
    save(true); render();
    toast("تم تحديث الطلب", "ok");
  }

  function viewStore() {
    var pm = perm();
    var stLabel = { new: "جديد", preparing: "قيد التجهيز", done: "تم التسليم", canceled: "ملغي" };
    var stCls = { new: "pending", preparing: "pending", done: "paid", canceled: "void" };
    var list = state.orders.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 40);
    var rows = list.map(function (o) {
      var items = (o.lines || []).map(function (l) { return esc(l.nameAr) + " ×" + l.qty; }).join(" · ");
      return '<div class="row" style="flex-wrap:wrap"><div class="grow" style="min-width:140px"><b>' + esc(o.customer) + "</b>" +
        '<div class="muted"><span class="ltr">' + esc(o.phone || "") + "</span> · " + fmtDateTime(o.ts) + "</div>" +
        '<div class="muted" style="font-size:11.5px">' + items + "</div></div>" +
        '<div style="text-align:left"><div class="bal">' + money(o.total) + " ج.م</div>" +
        '<span class="claim-chip ' + (stCls[o.status] || "pending") + '">' + (stLabel[o.status] || o.status) + "</span></div>" +
        '<div style="display:flex;gap:6px;width:100%;margin-top:8px;flex-wrap:wrap">' +
        (o.status !== "done" && o.status !== "canceled" ? '<button class="mini" data-order-cart="' + o.id + '">بدء البيع</button>' : "") +
        (o.status === "preparing" ? '<button class="mini" data-order-done="' + o.id + '">تم التسليم</button>' : "") +
        (o.status !== "done" && o.status !== "canceled" ? '<button class="mini" data-order-cancel="' + o.id + '">إلغاء</button>' : "") +
        "</div></div>";
    }).join("") || '<div class="empty">مفيش طلبات لسه. اضغط «لصق طلب» لما يوصلك كود من عميل.</div>';
    var open = state.orders.filter(function (o) { return o.status === "new" || o.status === "preparing"; }).length;
    return '<div class="section-title"><h2>المتجر وطلبات العملاء</h2><span class="sub">' + open + " طلب مفتوح</span></div>" +
      '<div class="card"><div class="card-head"><strong>الطلبات</strong><span class="sub" style="font-size:11px;color:#6b7d79">الطلب بيدخل بالكود اللي العميل بعته</span></div>' +
      '<div class="card-body">' + rows + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>استلام طلب</strong></div><div class="card-body" style="padding:14px">' +
      '<p class="hint" style="margin:0 0 10px">العميل بيفتح صفحة المتجر، يختار ويبعت الكود على واتساب. الصق الكود هنا والطلب بيتسجل، وبعدها «بدء البيع» بيحمّله في الكاشير.</p>' +
      '<div class="btn-row"><button class="btn primary" data-order-paste="1">لصق طلب</button>' +
      (pm.users ? '<button class="btn" data-store-export="1">تحميل صفحة المتجر</button>' : "") + "</div>" +
      "</div></div>" +
      '<div class="notice"><strong>قانونياً:</strong> بيع الأدوية أونلاين في مصر محتاج ترخيص من هيئة الدواء. الصفحة دي بتعمل <b>طلب حجز</b> بس — العميل بيطلب، والصيدلي هو اللي بيصرف ويستلم الفلوس في الصيدلية. متحوّلهاش لدفع أونلاين قبل استشارة قانونية.</div>';
  }

  /* ------------------------------ suppliers + rep portal ------------------------------ */
  function supplierById(id) { for (var i = 0; i < state.suppliers.length; i++) if (state.suppliers[i].id === id) return state.suppliers[i]; return null; }
  function poById(id) { for (var i = 0; i < state.purchases.length; i++) if (state.purchases[i].id === id) return state.purchases[i]; return null; }
  var PO_LABEL = { draft: "مسودة", sent: "اتبعت للمندوب", quoted: "وصل عرض سعر", received: "اتستلم", canceled: "ملغي" };
  var PO_CLS = { draft: "pending", sent: "pending", quoted: "submitted", received: "paid", canceled: "void" };

  function branchUnits(itemId) {
    var t = todayISO(), u = 0;
    state.batches.forEach(function (b) { if (b.itemId === itemId && b.branchId === state.activeBranch && b.qty > 0 && b.expiry >= t) u += b.qty; });
    return u;
  }

  function viewSuppliers() {
    var sups = state.suppliers.map(function (sp) {
      return '<div class="row"><div class="grow"><b>' + esc(sp.name) + '</b><div class="muted">المندوب: ' + esc(sp.rep || "—") + ' · <span class="ltr">' + esc(sp.phone || "—") + "</span></div></div>" +
        '<button class="mini" data-po-new="' + sp.id + '">طلب شراء</button><button class="mini" data-sup-edit="' + sp.id + '">تعديل</button></div>';
    }).join("") || '<div class="empty">مفيش موردين لسه. ضيف أول مورد.</div>';
    var pos = state.purchases.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 30).map(function (po) {
      var sp = supplierById(po.supplierId);
      var acts = "";
      if (po.status === "draft" || po.status === "sent" || po.status === "quoted") {
        acts += '<button class="mini" data-po-portal="' + po.id + '">بوابة المندوب</button>';
        acts += '<button class="mini" data-po-quote="' + po.id + '">لصق عرض</button>';
        acts += '<button class="mini" data-po-receive="' + po.id + '">استلام</button>';
        acts += '<button class="mini" data-po-cancel="' + po.id + '">إلغاء</button>';
      }
      var tot = poTotal(po);
      return '<div class="row" style="flex-wrap:wrap"><div class="grow" style="min-width:130px"><b>' + esc(sp ? sp.name : "—") + "</b>" +
        '<div class="muted">' + fmtDateTime(po.ts) + " · " + po.lines.length + " صنف</div></div>" +
        '<div style="text-align:left">' + (tot ? '<div class="bal">' + money(tot) + " ج.م</div>" : "") +
        '<span class="claim-chip ' + (PO_CLS[po.status] || "pending") + '">' + (PO_LABEL[po.status] || po.status) + "</span></div>" +
        (acts ? '<div style="display:flex;gap:6px;width:100%;margin-top:8px;flex-wrap:wrap">' + acts + "</div>" : "") + "</div>";
    }).join("") || '<div class="empty">مفيش طلبات شراء.</div>';
    return '<div class="section-title"><h2>الموردين والمناديب</h2><span class="sub">' + state.suppliers.length + " مورد</span></div>" +
      '<div class="btn-row" style="margin-bottom:10px"><button class="btn primary" data-sup-new="1">+ مورد</button></div>' +
      '<div class="card"><div class="card-head"><strong>الموردين</strong></div><div class="card-body">' + sups + "</div></div>" +
      '<div class="card"><div class="card-head"><strong>طلبات الشراء</strong><span class="sub" style="font-size:11px;color:#6b7d79">الفرع: ' + esc(branchLabel()) + "</span></div><div class=\"card-body\">" + pos + "</div></div>" +
      '<div class="notice"><strong>إزاي بتشتغل:</strong> «طلب شراء» بيجمع الأصناف الناقصة في الفرع الحالي. «بوابة المندوب» بتطلّعلك صفحة تبعتها للمندوب، يكتب فيها الأسعار والكميات المتاحة ويرجّعلك كود. «لصق عرض» بيسجل أسعاره، و«استلام» بيدخّل البضاعة المخزن بدفعة وتاريخ صلاحية.</div>';
  }
  function poTotal(po) {
    var t = 0;
    po.lines.forEach(function (l) { var q = l.availQty != null ? l.availQty : l.qty; if (l.quotePrice != null) t += q * l.quotePrice; });
    return Math.round(t * 100) / 100;
  }

  function openSupplierForm(id) {
    var sp = id ? supplierById(id) : { name: "", rep: "", phone: "" };
    if (!sp) return;
    openModal(id ? "تعديل مورد" : "مورد جديد",
      '<div class="field"><label>اسم الشركة / المورد *</label><input id="spName" value="' + esc(sp.name) + '" /></div>' +
      '<div class="field-row"><div class="field"><label>اسم المندوب</label><input id="spRep" value="' + esc(sp.rep || "") + '" /></div>' +
      '<div class="field"><label>تليفون المندوب</label><input id="spPhone" inputmode="tel" value="' + esc(sp.phone || "") + '" /></div></div>',
      '<button class="btn primary" data-sup-save="' + (id || "") + '">حفظ</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }
  function saveSupplier(id) {
    var name = document.getElementById("spName").value.trim();
    if (!name) { toast("اكتب اسم المورد", "err"); return; }
    var rep = document.getElementById("spRep").value.trim(), ph = document.getElementById("spPhone").value.trim();
    var sp = id ? supplierById(id) : null;
    if (sp) { sp.name = name; sp.rep = rep; sp.phone = ph; touchRec(sp); audit("تعديل مورد", name); }
    else { state.suppliers.push({ id: uid("sup"), name: name, rep: rep, phone: ph, updatedAt: Date.now() }); audit("إضافة مورد", name); }
    save(true); closeModal(); render(); toast("تم الحفظ", "ok");
  }

  function newPO(supplierId) {
    var lines = [];
    state.items.forEach(function (it) {
      var u = branchUnits(it.id), upb = Math.max(1, it.unitsPerBox);
      if (u <= (it.minStock || 0)) {
        var target = Math.max((it.minStock || 0) * 3, upb * 2);
        lines.push({ itemId: it.id, nameAr: it.nameAr, qty: Math.max(1, Math.ceil((target - u) / upb)) });
      }
    });
    if (!lines.length) { toast("مفيش أصناف ناقصة في الفرع ده", "err"); return; }
    var po = { id: uid("po"), supplierId: supplierId, ts: Date.now(), status: "draft", lines: lines.slice(0, 60), note: "", branchId: state.activeBranch, updatedAt: Date.now() };
    state.purchases.push(po);
    audit("طلب شراء", "إنشاء طلب شراء من " + (supplierById(supplierId) || {}).name + " · " + po.lines.length + " صنف");
    save(true); render(); toast("تم تجهيز طلب شراء بـ " + po.lines.length + " صنف", "ok");
  }

  function buildRepPortal(po) {
    var sp = supplierById(po.supplierId) || {};
    var br = branchById(po.branchId) || curBranch() || {};
    var data = { app: "saydaliyati-rep", poId: po.id, pharmacy: state.settings.name || "", branch: br.name || "", supplier: sp.name || "", rep: sp.rep || "",
      phone: (br.phone || state.settings.phone || "").replace(/[^\d+]/g, ""),
      lines: po.lines.map(function (l) { return { id: l.itemId, n: l.nameAr, q: l.qty }; }) };
    var json = JSON.stringify(data).replace(/</g, "\\u003c");
    var tpl = "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"/><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"/><title>طلب شراء</title><style>" +
      "*{box-sizing:border-box}body{font-family:system-ui,'Segoe UI',Tahoma,sans-serif;background:#f3f7f6;color:#12302b;margin:0;padding-bottom:30px}" +
      "header{background:#0d6e63;color:#fff;padding:16px}header h1{margin:0;font-size:18px}header p{margin:4px 0 0;font-size:12px;opacity:.9}" +
      ".w{padding:12px;max-width:760px;margin:0 auto}.l{background:#fff;border:1px solid #e3eeeb;border-radius:14px;padding:12px;margin-top:10px}" +
      ".l b{display:block;font-size:14px}.l small{color:#6b7d79}.r{display:flex;gap:8px;margin-top:8px}.r div{flex:1}.r label{display:block;font-size:11px;color:#6b7d79;margin-bottom:3px}" +
      ".r input{width:100%;padding:10px;border:1px solid #cfe0dc;border-radius:10px;font-size:14px}" +
      ".btn{background:#0d6e63;color:#fff;border:0;border-radius:12px;padding:13px;width:100%;font-size:15px;font-weight:600;margin-top:14px}" +
      "textarea{width:100%;padding:10px;border:1px solid #cfe0dc;border-radius:10px;font-size:11px;direction:ltr;font-family:monospace;height:90px;margin-top:10px}" +
      ".hint{font-size:11.5px;color:#6b7d79;line-height:1.6}</style></head><body>" +
      "<header><h1 id=\"t\"></h1><p id=\"s\"></p></header><div class=\"w\"><p class=\"hint\">اكتب سعر العلبة والكمية اللي تقدر توفرها لكل صنف (سيب السعر فاضي لو مش متاح). بعدها اضغط «تجهيز العرض» وابعت الكود للصيدلية.</p><div id=\"ls\"></div>" +
      "<div class=\"l\"><label class=\"hint\">ملاحظات (اختياري)</label><input id=\"nt\" style=\"width:100%;padding:10px;border:1px solid #cfe0dc;border-radius:10px\"/></div>" +
      "<button class=\"btn\" id=\"mk\">تجهيز العرض</button><div id=\"out\"></div></div>" +
      "<scr" + "ipt>var D=__DATA__;function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c];});}" +
      "document.getElementById('t').textContent='طلب شراء من '+D.pharmacy;document.getElementById('s').textContent=[D.branch,D.supplier,D.rep?'المندوب: '+D.rep:''].filter(Boolean).join(' · ');" +
      "document.getElementById('ls').innerHTML=D.lines.map(function(l,i){return '<div class=\"l\"><b>'+esc(l.n)+'</b><small>المطلوب: '+l.q+' علبة</small><div class=\"r\"><div><label>سعر العلبة (ج.م)</label><input type=\"number\" step=\"0.25\" min=\"0\" id=\"p'+i+'\"/></div><div><label>الكمية المتاحة</label><input type=\"number\" min=\"0\" id=\"a'+i+'\" value=\"'+l.q+'\"/></div></div></div>';}).join('');" +
      "document.getElementById('mk').onclick=function(){var ls=D.lines.map(function(l,i){var pv=document.getElementById('p'+i).value;var av=Number(document.getElementById('a'+i).value||0);return {itemId:l.id,price:pv===''?null:Number(pv),avail:pv===''?0:av};});" +
      "var q={app:'saydaliyati-quote',poId:D.poId,ts:Date.now(),rep:D.rep,supplier:D.supplier,note:document.getElementById('nt').value.trim(),lines:ls};" +
      "var code='QUOTE1:'+btoa(unescape(encodeURIComponent(JSON.stringify(q))));var wa=D.phone?'https://wa.me/'+D.phone.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(code):'';" +
      "document.getElementById('out').innerHTML='<p class=\"hint\">ابعت الكود ده للصيدلية:</p><textarea id=\"oc\" readonly>'+esc(code)+'</textarea>'+(wa?'<a class=\"btn\" style=\"display:block;text-align:center;text-decoration:none\" href=\"'+wa+'\" target=\"_blank\" rel=\"noopener\">إرسال على واتساب</a>':'');document.getElementById('oc').select();};" +
      "<\/script></body></html>";
    return tpl.replace("__DATA__", json);
  }
  function exportPortal(id) {
    var po = poById(id); if (!po) return;
    download("طلب-شراء-" + ((supplierById(po.supplierId) || {}).name || "مورد").replace(/\s+/g, "-") + ".html", buildRepPortal(po));
    if (po.status === "draft") { po.status = "sent"; touchRec(po); }
    audit("طلب شراء", "تحميل بوابة المندوب");
    save(true); render(); toast("تم تحميل صفحة المندوب", "ok");
  }
  function openQuotePaste(id) {
    openModal("لصق عرض المندوب", '<p class="hint" style="margin:0 0 8px">الصق الكود اللي المندوب بعته (بيبدأ بـ QUOTE1:).</p><div class="field"><textarea id="quoteCode" rows="6" placeholder="QUOTE1:..."></textarea></div>',
      '<button class="btn primary" data-quote-apply="' + id + '">تسجيل العرض</button><button class="btn ghost" data-close="1">إغلاق</button>');
  }
  function applyQuote(id) {
    var po = poById(id); if (!po) return;
    var q;
    try {
      var t = String(document.getElementById("quoteCode").value || "").trim();
      if (t.indexOf("QUOTE1:") !== 0) throw new Error("bad");
      q = JSON.parse(decodeURIComponent(escape(atob(t.slice(7).replace(/\s+/g, "")))));
    } catch (e) { toast("الكود مش عرض صحيح — اتأكد إنه اتنسخ كامل", "err"); return; }
    if (!q || q.app !== "saydaliyati-quote" || q.poId !== po.id) { toast("العرض ده مش لطلب الشراء ده", "err"); return; }
    var n = 0;
    q.lines.forEach(function (ql) {
      po.lines.forEach(function (l) {
        if (l.itemId === ql.itemId) {
          l.quotePrice = ql.price == null ? null : Number(ql.price);
          l.availQty = Math.max(0, Number(ql.avail) || 0);
          n++;
        }
      });
    });
    po.status = "quoted"; po.repNote = String(q.note || "").slice(0, 300); touchRec(po);
    audit("عرض مورد", "عرض من " + (q.supplier || "مورد") + " لـ " + n + " صنف");
    save(true); closeModal(); render(); toast("تم تسجيل عرض المندوب", "ok");
  }

  function openReceive(id) {
    var po = poById(id); if (!po) return;
    var rows = po.lines.map(function (l, i) {
      var q = l.availQty != null ? l.availQty : l.qty;
      return '<div class="row" style="flex-wrap:wrap"><div class="grow" style="min-width:150px"><b>' + esc(l.nameAr) + '</b><div class="muted">سعر العلبة ' + (l.quotePrice != null ? money(l.quotePrice) : "—") + "</div></div>" +
        '<div style="display:flex;gap:6px;width:100%;margin-top:6px"><input id="rq' + i + '" type="number" min="0" value="' + q + '" style="flex:1;padding:8px;border:1px solid #cfe0dc;border-radius:10px" aria-label="علب" />' +
        '<input id="rb' + i + '" placeholder="رقم الدفعة" style="flex:1;padding:8px;border:1px solid #cfe0dc;border-radius:10px" />' +
        '<input id="re' + i + '" type="date" style="flex:1.2;padding:8px;border:1px solid #cfe0dc;border-radius:10px" /></div></div>';
    }).join("");
    openModal("استلام بضاعة", '<p class="hint" style="margin:0 0 8px">لكل صنف: عدد العلب المستلمة، رقم الدفعة، وتاريخ الصلاحية (إجباري). الصنف اللي كميته 0 بيتخطّى.</p>' + rows,
      '<button class="btn primary" data-receive-confirm="' + id + '">تأكيد الاستلام</button><button class="btn ghost" data-close="1">إلغاء</button>');
  }
  function confirmReceive(id) {
    var po = poById(id); if (!po) return;
    var adds = [], t = todayISO();
    for (var i = 0; i < po.lines.length; i++) {
      var l = po.lines[i], it = itemById(l.itemId);
      var boxes = Number(document.getElementById("rq" + i).value || 0);
      if (!it || boxes <= 0) continue;
      var exp = document.getElementById("re" + i).value;
      if (!exp) { toast("حدد تاريخ الصلاحية لـ " + l.nameAr, "err"); return; }
      if (exp < t) { toast("تاريخ الصلاحية قديم لـ " + l.nameAr, "err"); return; }
      var upb = Math.max(1, it.unitsPerBox);
      var boxCost = l.quotePrice != null ? l.quotePrice : it.price * 0.68;
      adds.push({ id: uid("bat"), itemId: it.id, batchNo: document.getElementById("rb" + i).value.trim() || ("PO-" + String(po.id).slice(-5) + "-" + (i + 1)),
        expiry: exp, qty: boxes * upb, cost: Math.round(boxCost / upb * 100) / 100, branchId: po.branchId || state.activeBranch, updatedAt: Date.now() });
    }
    if (!adds.length) { toast("مفيش كميات مستلمة", "err"); return; }
    adds.forEach(function (b) { state.batches.push(b); });
    po.status = "received"; po.receivedAt = Date.now(); touchRec(po);
    audit("استلام بضاعة", adds.length + " صنف من " + (supplierById(po.supplierId) || {}).name);
    save(true); closeModal(); render(); toast("تم استلام " + adds.length + " صنف في المخزن", "ok");
  }

  /* ------------------------------ backup ------------------------------ */
  function viewBackup() {
    var jsonSize = 0;
    try { jsonSize = JSON.stringify(state).length; } catch (e) {}
    var kb = (jsonSize / 1024).toFixed(0);
    return '<div class="section-title"><h2>النسخ الاحتياطي والإعدادات</h2><span class="sub">' + kb + " كيلوبايت</span></div>" +
      '<div class="card"><div class="card-head"><strong>نسخة احتياطية</strong></div><div class="card-body" style="padding:14px">' +
      '<p class="hint" style="margin:0 0 12px">البيانات كلها متخزنة على الجهاز نفسه (' + (storageMode === "indexedDB" ? "IndexedDB" : "localStorage") + '). خد نسخة كل يوم بعد الإغلاق، واحفظها على واتساب أو جوجل درايف.</p>' +
      '<div class="btn-row"><button class="btn primary" data-export="1">تصدير نسخة</button>' +
      (perm().settings ? '<button class="btn" data-import="1">استرجاع نسخة</button>' : "") + "</div>" +
      '<input type="file" id="importFile" accept="application/json,.json" hidden />' +
      "</div></div>" +
      '<div class="card"><div class="card-head"><strong>المزامنة بين الأجهزة</strong><span class="sub" style="font-size:11px;color:#6b7d79">من غير إنترنت ولا سيرفر</span></div>' +
      '<div class="card-body" style="padding:14px">' +
      '<p class="hint" style="margin:0 0 10px">جهاز يصدّر حزمة (ملف أو كود)، والجهاز التاني يستوردها: الجديد بيتضاف، والمعدّل بيتحدّث بالأحدث، ومفيش حاجة محلية أحدث بتتمسح. كل جهاز بيفضل شغال لوحده أوفلاين.</p>' +
      '<div class="kv"><span>الجهاز ده</span><b>' + esc(state.deviceName || ("جهاز " + String(state.deviceId).slice(-4))) + "</b></div>" +
      '<div class="kv"><span>آخر مزامنة</span><b>' + (state.lastSyncAt ? fmtDateTime(state.lastSyncAt) + (state.lastSyncPeer ? " · " + esc(state.lastSyncPeer) : "") : "لسه") + "</b></div>" +
      '<div class="field" style="margin-top:10px"><label>اسم الجهاز ده</label><input id="devName" value="' + esc(state.deviceName || "") + '" placeholder="كاشير الفرع الرئيسي / موبايل المدير" /></div>' +
      '<button class="btn ghost block" data-save-device="1">حفظ اسم الجهاز</button>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn primary" data-sync-export="1">تصدير حزمة</button>' +
      '<button class="btn" data-sync-copy="1">نسخ كود</button></div>' +
      '<div class="btn-row" style="margin-top:8px"><button class="btn" data-sync-import="1">استيراد حزمة</button>' +
      '<button class="btn" data-sync-paste="1">لصق كود</button></div>' +
      '<input type="file" id="syncFile" accept="application/json,.json,text/plain" hidden />' +
      "</div></div>" +
      (perm().settings ? '<div class="card"><div class="card-head"><strong>بيانات الصيدلية</strong></div><div class="card-body" style="padding:14px">' +
      '<div class="field"><label>اسم الصيدلية</label><input id="sName" value="' + esc(state.settings.name) + '" /></div>' +
      '<div class="field-row"><div class="field"><label>التليفون</label><input id="sPhone" value="' + esc(state.settings.phone) + '" /></div>' +
      '<div class="field"><label>العنوان</label><input id="sAddr" value="' + esc(state.settings.address) + '" /></div></div>' +
      '<div class="field"><label>عبارة أسفل الفاتورة</label><input id="sFooter" value="' + esc(state.settings.footer) + '" /></div>' +
      '<div class="field-row"><div class="field"><label>مقاس ورق الطباعة</label><select id="sPaper">' +
      '<option value="80"' + ((state.settings.paper || "80") === "80" ? " selected" : "") + '>80 مم (حرارية)</option>' +
      '<option value="58"' + (state.settings.paper === "58" ? " selected" : "") + '>58 مم (حرارية صغيرة)</option>' +
      '</select></div>' +
      '<div class="field"><label>طباعة تلقائية بعد البيع</label><select id="sAuto">' +
      '<option value="0"' + (state.settings.autoPrint ? "" : " selected") + '>لا</option>' +
      '<option value="1"' + (state.settings.autoPrint ? " selected" : "") + '>نعم</option>' +
      '</select></div></div>' +
      '<button class="btn primary block" data-save-settings="1">حفظ البيانات</button>' +
      "</div></div>" : "") +
      '<div class="card"><div class="card-head"><strong>عن البرنامج</strong></div><div class="card-body" style="padding:14px">' +
      '<div class="kv"><span>الإصدار</span><b>v0 — نسخة أولية</b></div>' +
      '<div class="kv"><span>يعمل بدون إنترنت</span><b>نعم</b></div>' +
      '<div class="kv"><span>عدد الأصناف</span><b>' + state.items.length + "</b></div>" +
      '<div class="kv"><span>عدد الدفعات</span><b>' + state.batches.length + "</b></div>" +
      '<div class="kv"><span>عدد الفواتير</span><b>' + state.sales.length + "</b></div>" +
      (perm().settings ? '<button class="btn danger block" style="margin-top:12px" data-reset="1">إرجاع البيانات التجريبية</button>' : "") +
      "</div></div>" +
      '<div class="notice"><strong>مهم:</strong> دي نسخة تجريبية للعرض. الأسعار والأصناف اللي جواها أمثلة، لازم تعدّلها على أسعارك الحقيقية قبل أي استخدام فعلي. وبيع الأدوية أونلاين في مصر ممنوع من غير ترخيص — البرنامج ده للاستخدام داخل الصيدلية.</div>' +
      '<p class="tagline">صيدليتي v0 · يعمل على الموبايل والكمبيوتر · بياناتك على جهازك</p>';
  }

  function exportBackup() {
    var data = JSON.stringify(state, null, 1);
    var blob = new Blob([data], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "saydaliyati-backup-" + todayISO() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    audit("نسخة احتياطية", "تصدير نسخة JSON");
    toast("تم تصدير النسخة", "ok");
  }

  function importBackup(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var parsed = JSON.parse(r.result);
        if (!parsed || !parsed.items || !parsed.batches) throw new Error("bad");
        state = migrate(parsed);
        if (!state.settings) state.settings = freshState().settings;
        if (!state.seq) state.seq = { invoice: (state.sales.length || 0) + 1001 };
        audit("استرجاع نسخة", state.items.length + " صنف · " + state.sales.length + " فاتورة");
        save(true); render();
        toast("تم استرجاع النسخة: " + state.items.length + " صنف", "ok");
      } catch (e) { toast("الملف مش نسخة صحيحة", "err"); }
    };
    r.readAsText(file);
  }

  /* ------------------------------ events ------------------------------ */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-close]");
    if (t) {
      if (scanTarget === "item") { stopScanner(); document.getElementById("modalWrap").hidden = true; returnToItemForm(null); return; }
      closeModal(); return;
    }
    t = e.target.closest("[data-login]");
    if (t) { openPin(t.getAttribute("data-login")); return; }
    t = e.target.closest("[data-pin]");
    if (t) { pinPress(t.getAttribute("data-pin")); return; }
    t = e.target.closest("[data-logout]");
    if (t) { logout(); return; }
    t = e.target.closest("#userChip");
    if (t) { logout(); return; }
    t = e.target.closest("[data-new-user]");
    if (t) { openUserForm(null); return; }
    t = e.target.closest("[data-edit-user]");
    if (t) { openUserForm(t.getAttribute("data-edit-user")); return; }
    t = e.target.closest("[data-save-user]");
    if (t) { saveUser(t.getAttribute("data-save-user") || null); return; }
    t = e.target.closest("[data-view]");
    if (t) { currentView = t.getAttribute("data-view"); render(); window.scrollTo(0, 0); return; }
    t = e.target.closest("[data-cat]");
    if (t) { posCat = t.getAttribute("data-cat"); render(); return; }
    t = e.target.closest("[data-add]");
    if (t) { addToCart(t.getAttribute("data-add")); return; }
    t = e.target.closest("[data-inc]");
    if (t) {
      var i = +t.getAttribute("data-inc"), l = cart[i];
      if (l) { var it = itemById(l.itemId); var need = (l.qty + 1) * (l.unit === "box" ? it.unitsPerBox : 1);
        if (need > availableUnits(l.itemId)) toast("الكمية المتاحة في المخزن أقل", "err"); else { l.qty++; renderCart(); updateChrome(); } }
      return;
    }
    t = e.target.closest("[data-dec]");
    if (t) { var j = +t.getAttribute("data-dec"); if (cart[j]) { cart[j].qty--; if (cart[j].qty <= 0) cart.splice(j, 1); renderCart(); updateChrome(); } return; }
    t = e.target.closest("[data-unit]");
    if (t) {
      var k = +t.getAttribute("data-idx"), u = t.getAttribute("data-unit"), ln = cart[k];
      if (ln) {
        var item = itemById(ln.itemId);
        var need2 = ln.qty * (u === "box" ? item.unitsPerBox : 1);
        if (need2 > availableUnits(ln.itemId)) { toast("المتاح أقل من الكمية دي", "err"); return; }
        ln.unit = u; renderCart();
      }
      return;
    }
    t = e.target.closest("[data-cart-clear]");
    if (t) { cart = []; renderCart(); updateChrome(); return; }
    t = e.target.closest("[data-checkout]");
    if (t) { openCheckout(); return; }
    t = e.target.closest("[data-confirm-sale]");
    if (t) { confirmSale(); return; }
    t = e.target.closest("[data-pay]");
    if (t) {
      ckPay.method = t.getAttribute("data-pay");
      Array.prototype.forEach.call(document.querySelectorAll("[data-pay]"), function (b) {
        b.classList.toggle("on", b.getAttribute("data-pay") === ckPay.method);
      });
      renderPayArea(); recalcCheckout();
      return;
    }
    t = e.target.closest("[data-collect]");
    if (t) { openCollect(t.getAttribute("data-collect")); return; }
    t = e.target.closest("[data-save-collect]");
    if (t) { saveCollect(t.getAttribute("data-save-collect")); return; }
    t = e.target.closest("[data-statement]");
    if (t) { openStatement(t.getAttribute("data-statement")); return; }
    t = e.target.closest("[data-new-customer]");
    if (t) { openCustomerForm(null); return; }
    t = e.target.closest("[data-save-customer]");
    if (t) { saveCustomer(t.getAttribute("data-save-customer") || null); return; }
    t = e.target.closest("[data-new-insurer]");
    if (t) { openInsurerForm(null); return; }
    t = e.target.closest("[data-edit-insurer]");
    if (t) { openInsurerForm(t.getAttribute("data-edit-insurer")); return; }
    t = e.target.closest("[data-save-insurer]");
    if (t) { saveInsurer(t.getAttribute("data-save-insurer") || null); return; }
    t = e.target.closest("[data-claim]");
    if (t) {
      var cid = t.getAttribute("data-claim"), to = t.getAttribute("data-to");
      var cl = null, ci;
      for (ci = 0; ci < state.claims.length; ci++) if (state.claims[ci].id === cid) cl = state.claims[ci];
      if (cl) {
        cl.status = to;
        if (to === "submitted") cl.submittedAt = Date.now();
        if (to === "paid") cl.paidAt = Date.now();
        audit("مطالبة تأمين", "فاتورة #" + cl.invoice + " → " + claimStatusLabel(to) + " · " + money(cl.companyShare) + " ج.م");
        save(true); render(); toast("تم تحديث المطالبة", "ok");
      }
      return;
    }
    t = e.target.closest("[data-scan]");
    if (t) { openScanner(); return; }
    t = e.target.closest("[data-scan-item]");
    if (t) { scanFromItemForm(); return; }
    t = e.target.closest("[data-open-dup]");
    if (t) {
      var dupId = t.getAttribute("data-open-dup");
      scanTarget = "cart"; itemFormDraft = null;
      openItemForm(dupId);
      toast("الصنف الموجود بالباركود ده", "ok");
      return;
    }
    t = e.target.closest("[data-scan-photo]");
    if (t) { var sp = document.getElementById("scanPhoto"); if (sp) sp.click(); return; }
    t = e.target.closest("[data-scan-diag]");
    if (t) { openScanDiag(); return; }
    t = e.target.closest("[data-copy-diag]");
    if (t) { copyDiag(); return; }
    t = e.target.closest("[data-link-barcode]");
    if (t) { openLinkBarcode(t.getAttribute("data-link-barcode")); return; }
    t = e.target.closest("[data-link-pick]");
    if (t) { linkBarcodeTo(t.getAttribute("data-link-pick"), t.getAttribute("data-code")); return; }
    t = e.target.closest("[data-new-item-barcode]");
    if (t) {
      var nbc = t.getAttribute("data-new-item-barcode");
      stopScanner(); openItemForm(null);
      var fb = document.getElementById("fBar"); if (fb) fb.value = nbc;
      return;
    }
    t = e.target.closest("[data-scan-add]");
    if (t) { var sm = document.getElementById("scanManual"); handleBarcode(sm ? sm.value.trim() : ""); return; }
    t = e.target.closest("[data-reprint]");
    if (t) {
      var rid = t.getAttribute("data-reprint");
      var sale = state.sales.filter(function (x) { return x.id === rid; })[0];
      if (sale) showReceipt(sale);
      return;
    }
    t = e.target.closest("[data-print]");
    if (t) { window.print(); return; }
    t = e.target.closest("[data-cart-close]");
    if (t) { document.getElementById("cartPanel").classList.remove("open"); return; }
    t = e.target.closest("#cartBar");
    if (t) { document.getElementById("cartPanel").classList.add("open"); return; }
    t = e.target.closest("[data-batches]");
    if (t) { openBatches(t.getAttribute("data-batches")); return; }
    t = e.target.closest("[data-add-batch]");
    if (t) { addBatch(t.getAttribute("data-add-batch")); return; }
    t = e.target.closest("[data-del-batch]");
    if (t) {
      var bid = t.getAttribute("data-del-batch");
      state.batches = state.batches.filter(function (b) { return b.id !== bid; });
      tombstone("batches", bid);
      save(true);
      var openItem = document.querySelector("[data-add-batch]");
      var iid = openItem ? openItem.getAttribute("data-add-batch") : null;
      if (iid) openBatches(iid);
      toast("تم حذف الدفعة", "ok");
      return;
    }
    t = e.target.closest("[data-edit-item]");
    if (t) { openItemForm(t.getAttribute("data-edit-item")); return; }
    t = e.target.closest("[data-new-item]");
    if (t) { openItemForm(null); return; }
    t = e.target.closest("[data-save-item]");
    if (t) { saveItem(t.getAttribute("data-save-item") || null); return; }
    t = e.target.closest("[data-import-csv]");
    if (t) { var cf = document.getElementById("csvFile"); if (cf) cf.click(); return; }
    t = e.target.closest("#branchChip");
    if (t) { openBranchSheet(); return; }
    t = e.target.closest("[data-switch-branch]");
    if (t) { switchBranch(t.getAttribute("data-switch-branch")); return; }
    t = e.target.closest("[data-add-branch]");
    if (t) { saveBranch(null); return; }
    t = e.target.closest("[data-edit-branch]");
    if (t) { openBranchEdit(t.getAttribute("data-edit-branch")); return; }
    t = e.target.closest("[data-save-branch]");
    if (t) { saveBranch(t.getAttribute("data-save-branch")); return; }
    t = e.target.closest("[data-sup-new]");
    if (t) { openSupplierForm(null); return; }
    t = e.target.closest("[data-sup-edit]");
    if (t) { openSupplierForm(t.getAttribute("data-sup-edit")); return; }
    t = e.target.closest("[data-sup-save]");
    if (t) { saveSupplier(t.getAttribute("data-sup-save") || null); return; }
    t = e.target.closest("[data-po-new]");
    if (t) { newPO(t.getAttribute("data-po-new")); return; }
    t = e.target.closest("[data-po-portal]");
    if (t) { exportPortal(t.getAttribute("data-po-portal")); return; }
    t = e.target.closest("[data-po-quote]");
    if (t) { openQuotePaste(t.getAttribute("data-po-quote")); return; }
    t = e.target.closest("[data-quote-apply]");
    if (t) { applyQuote(t.getAttribute("data-quote-apply")); return; }
    t = e.target.closest("[data-po-receive]");
    if (t) { openReceive(t.getAttribute("data-po-receive")); return; }
    t = e.target.closest("[data-receive-confirm]");
    if (t) { confirmReceive(t.getAttribute("data-receive-confirm")); return; }
    t = e.target.closest("[data-po-cancel]");
    if (t) { var pc = poById(t.getAttribute("data-po-cancel")); if (pc) { pc.status = "canceled"; touchRec(pc); audit("طلب شراء", "إلغاء"); save(true); render(); } return; }
    t = e.target.closest("[data-order-paste]");
    if (t) {
      openModal("لصق طلب عميل", '<p class="hint" style="margin:0 0 8px">الصق الكود اللي العميل بعته (بيبدأ بـ ORDER1:).</p>' +
        '<div class="field"><textarea id="orderCode" rows="6" placeholder="ORDER1:..."></textarea></div>',
        '<button class="btn primary" data-apply-order="1">تسجيل الطلب</button><button class="btn ghost" data-close="1">إغلاق</button>');
      return;
    }
    t = e.target.closest("[data-apply-order]");
    if (t) {
      var ocEl = document.getElementById("orderCode");
      try { importOrderCode(ocEl ? ocEl.value : ""); }
      catch (err) { toast("الكود مش طلب صحيح — اتأكد إنه اتنسخ كامل", "err"); }
      return;
    }
    t = e.target.closest("[data-store-export]");
    if (t) { exportStore(); return; }
    t = e.target.closest("[data-order-cart]");
    if (t) { orderToCart(t.getAttribute("data-order-cart")); return; }
    t = e.target.closest("[data-order-done]");
    if (t) { setOrderStatus(t.getAttribute("data-order-done"), "done"); return; }
    t = e.target.closest("[data-order-cancel]");
    if (t) { setOrderStatus(t.getAttribute("data-order-cancel"), "canceled"); return; }
    t = e.target.closest("[data-rbranch]");
    if (t) { reportBranch = t.getAttribute("data-rbranch"); render(); return; }
    t = e.target.closest("[data-save-device]");
    if (t) {
      var dn = document.getElementById("devName");
      state.deviceName = dn ? dn.value.trim() : state.deviceName;
      save(true); render(); toast("تم حفظ اسم الجهاز", "ok"); return;
    }
    t = e.target.closest("[data-sync-export]");
    if (t) { exportSync(); return; }
    t = e.target.closest("[data-sync-copy]");
    if (t) { copySync(); return; }
    t = e.target.closest("[data-sync-import]");
    if (t) { document.getElementById("syncFile").click(); return; }
    t = e.target.closest("[data-sync-paste]");
    if (t) { openPasteSync(); return; }
    t = e.target.closest("[data-apply-code]");
    if (t) {
      var codeEl = document.getElementById("syncCodeIn");
      try { reviewMerge(syncFromCode(codeEl ? codeEl.value : ""), "كود ملصوق"); }
      catch (err) { toast("الكود مش مفهوم — اتأكد إنك نسخته كامل", "err"); }
      return;
    }
    t = e.target.closest("[data-confirm-merge]");
    if (t) { confirmMerge(); return; }
    t = e.target.closest("[data-export]");
    if (t) { exportBackup(); return; }
    t = e.target.closest("[data-import]");
    if (t) { document.getElementById("importFile").click(); return; }
    t = e.target.closest("[data-save-settings]");
    if (t) {
      state.settings.name = document.getElementById("sName").value.trim() || "صيدليتي";
      state.settings.phone = document.getElementById("sPhone").value.trim();
      state.settings.address = document.getElementById("sAddr").value.trim();
      state.settings.footer = document.getElementById("sFooter").value.trim();
      var sp = document.getElementById("sPaper"), sa = document.getElementById("sAuto");
      if (sp) state.settings.paper = sp.value;
      if (sa) state.settings.autoPrint = sa.value === "1";
      audit("تعديل إعدادات", "بيانات الصيدلية ومقاس الطباعة");
      save(true); updateChrome(); toast("تم حفظ بيانات الصيدلية", "ok");
      return;
    }
    t = e.target.closest("[data-reset]");
    if (t) {
      if (confirm("هيتم مسح كل البيانات وإرجاع الأصناف التجريبية. متأكد؟")) {
        state = seedData(); save(true); render(); toast("تم إرجاع البيانات التجريبية", "ok");
      }
      return;
    }
  });

  document.addEventListener("input", function (e) {
    var id = e.target.id;
    if (id === "ckRef") { ckPay.ref = e.target.value; }
    if (id === "linkSearch") { refreshLinkList(e.target.getAttribute("data-code"), e.target.value); }
    if (id === "fBar") {
      var bcode = e.target.value.trim(), bbox = document.getElementById("barDup");
      if (!bbox) return;
      var sbtn = document.querySelector("[data-save-item]");
      var self = sbtn ? (sbtn.getAttribute("data-save-item") || null) : null;
      var dup = bcode.length >= 6 ? otherItemWithBarcode(bcode, self) : null;
      bbox.innerHTML = dup
        ? '<div class="notice" style="margin-top:8px;background:#fff3e0;border-color:#f0c48a"><b>الباركود ده مستخدم بالفعل في صنف تاني:</b> ' + esc(dup.nameAr) + ' <button class="mini" data-open-dup="' + dup.id + '">افتح الصنف ده</button></div>'
        : "";
    }
    // البحث بيعيد رسم القائمة بس، مش خانة الكتابة — عشان النص ميتلخبطش وهو بيتكتب
    if (id === "posSearch") { posQuery = e.target.value; updateList("pos"); }
    else if (id === "invSearch") { invQuery = e.target.value; updateList("inv"); }
    else if (id === "catSearch") { catQuery = e.target.value; updateList("cat"); }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "ckCustomer") { ckPay.customerId = e.target.value; recalcCheckout(); }
    if (e.target.id === "ckInsurer") { ckPay.insurerId = e.target.value; recalcCheckout(); }
    if (e.target.id === "ckWallet") { ckPay.wallet = e.target.value; }
    if (e.target.id === "importFile" && e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
    if (e.target.id === "csvFile" && e.target.files && e.target.files[0]) importCsv(e.target.files[0]);
    if (e.target.id === "scanPhoto" && e.target.files && e.target.files[0]) { decodeStill(e.target.files[0]); e.target.value = ""; }
    if (e.target.id === "syncFile" && e.target.files && e.target.files[0]) { readSyncFile(e.target.files[0]); e.target.value = ""; }
  });

  window.addEventListener("online", updateChrome);
  window.addEventListener("offline", updateChrome);

  /* ------------------------------ PWA ------------------------------ */
  var deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var b = document.getElementById("installBtn");
    if (b) b.hidden = false;
  });
  document.getElementById("installBtn").addEventListener("click", function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () { deferredPrompt = null; document.getElementById("installBtn").hidden = true; });
  });
  if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* ------------------------------ boot ------------------------------ */
  (async function boot() {
    state = await loadState();
    if (!state) { state = seedData(); save(true); }
    migrate(state);
    save(true);
    if (!state.settings) state.settings = freshState().settings;
    if (!state.users || !state.users.length) {
      state.users = [{ id: "usr-admin", name: "المدير", role: "admin", pin: hashPin("1234"), active: true, createdAt: Date.now() }];
      save(true);
    }
    if (!state.audit) state.audit = [];
    if (!state.session) { render(); document.body.setAttribute("data-ready", "1"); return; }
    if (!state.seq) state.seq = { invoice: (state.sales.length || 0) + 1001 };
    render();
    document.body.setAttribute("data-ready", "1");
  })();

  // exposed for testing only
  window.__app = { get state() { return state; }, set state(v) { state = v; }, render: render, seed: seedData, buildStorePage: buildStorePage, buildRepPortal: buildRepPortal, syncPayload: syncPayload, syncToCode: syncToCode, syncFromCode: syncFromCode, planMerge: planMerge, reviewMerge: reviewMerge, migrate: migrate };
})();

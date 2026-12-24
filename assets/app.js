(function () {
  var isPhasePreview = document.body.getAttribute("data-phase-preview") === "1";

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  var UI_ICON_PATHS = {
    file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5",
    own: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M14 3v5h5M15 15h6M18 12v6",
    split: "M12 3v18M8 8 5 12l3 4M16 8l3 4-3 4",
    merge: "M8 7v5a4 4 0 0 0 8 0V7M8 7 5 10M8 7l3 3M16 7l-3 3M16 7l3 3",
    trash: "M4 7h16M9 7V5h6v2M8 7l1 12h6l1-12",
    reorder: "M8 7 5 10l3 3M5 10h6M16 17l3-3-3-3M19 14h-6",
    rename: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  };

  function uiIcon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ui-icon");
    svg.setAttribute("width", "12");
    svg.setAttribute("height", "12");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", UI_ICON_PATHS[name] || "");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function setActionLabel(button, label) {
    if (!button) return;
    var text = qs(".ui-icon-label", button);
    if (text) text.textContent = label;
    else button.textContent = label;
  }

  var PACIFIC_ZONE = "America/Los_Angeles";
  var TIME_ZONE_KEY = "scattered-notes:time-zone";
  var UNDO_DATE_KEY = "scattered-notes:undo-show-date";
  var REVIEW_ACTIVITY_KEY = "scattered-notes:review-activity-at";
  var reviewActivityAt = 0;
  var reviewActivityStoredAt = 0;

  function isValidTimeZone(zone) {
    if (!zone || typeof zone !== "string") return false;
    try {
      Intl.DateTimeFormat("en-US", { timeZone: zone }).format(0);
      return true;
    } catch (err) {
      return false;
    }
  }

  function deviceTimeZone() {
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (isValidTimeZone(zone)) return zone;
    } catch (err) {}
    return "";
  }

  function savedTimeZone() {
    try {
      var zone = localStorage.getItem(TIME_ZONE_KEY) || "";
      if (isValidTimeZone(zone)) return zone;
    } catch (err) {}
    return "";
  }

  function activeTimeZone() {
    return savedTimeZone() || deviceTimeZone() || PACIFIC_ZONE;
  }

  function undoShowsDate() {
    try {
      return localStorage.getItem(UNDO_DATE_KEY) === "1";
    } catch (err) {
      return false;
    }
  }

  function setUndoShowsDate(on) {
    try {
      localStorage.setItem(UNDO_DATE_KEY, on ? "1" : "0");
    } catch (err) {}
  }

  function setSavedTimeZone(zone) {
    try {
      if (zone && isValidTimeZone(zone)) localStorage.setItem(TIME_ZONE_KEY, zone);
      else localStorage.removeItem(TIME_ZONE_KEY);
    } catch (err) {}
    document.dispatchEvent(new CustomEvent("scattered-notes-time"));
  }

  function pad2(value) {
    var text = String(value == null ? "" : value);
    if (text === "24") text = "00";
    return text.length >= 2 ? text : ("0" + text).slice(-2);
  }

  function wallParts(at) {
    var when = new Date(at);
    if (!at || isNaN(when.getTime())) return null;
    var parts = {};
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: activeTimeZone(),
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).formatToParts(when).forEach(function (part) {
        if (part.type !== "literal") parts[part.type] = part.value;
      });
    } catch (err) {
      return null;
    }
    if (!parts.hour || !parts.minute) return null;
    return parts;
  }

  function formatWallTime(at, withDate, withSeconds) {
    var parts = wallParts(at);
    if (!parts) return "";
    var clock = pad2(parts.hour) + ":" + pad2(parts.minute);
    if (withSeconds) clock += ":" + pad2(parts.second || "0");
    if (!withDate) return clock;
    return parts.year + "-" + pad2(parts.month) + "-" + pad2(parts.day) + " " + clock;
  }

  function formatElapsed(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var seconds = total % 60;
    var minutes = Math.floor(total / 60) % 60;
    var hours = Math.floor(total / 3600);
    if (hours > 0) return hours + ":" + pad2(minutes) + ":" + pad2(seconds);
    return minutes + ":" + pad2(seconds);
  }

  function readReviewActivityAt() {
    try {
      var n = parseInt(localStorage.getItem(REVIEW_ACTIVITY_KEY) || "", 10);
      if (isFinite(n) && n > 0) return Math.min(n, Date.now());
    } catch (err) {}
    return 0;
  }

  function writeReviewActivityAt(force) {
    if (!reviewActivityAt) return;
    if (!force && reviewActivityAt - reviewActivityStoredAt < 400) return;
    reviewActivityStoredAt = reviewActivityAt;
    try {
      localStorage.setItem(REVIEW_ACTIVITY_KEY, String(reviewActivityAt));
    } catch (err) {}
  }

  function paintReviewTimer() {
    var clock = qs("[data-review-timer-clock]");
    var timerRoot = qs("[data-review-timer]");
    if (!clock || !timerRoot) return;
    var elapsed = Math.max(0, Date.now() - reviewActivityAt);
    clock.textContent = formatElapsed(elapsed);
    clock.dateTime = "PT" + Math.floor(elapsed / 1000) + "S";
    timerRoot.classList.toggle("is-waiting", elapsed >= 180000);
  }

  function markReviewActivity() {
    reviewActivityAt = Date.now();
    paintReviewTimer();
    writeReviewActivityAt(false);
  }

  function initReviewTimer() {
    if (!qs("[data-review-timer]")) return;
    reviewActivityAt = readReviewActivityAt() || Date.now();
    writeReviewActivityAt(true);
    paintReviewTimer();
    setInterval(paintReviewTimer, 1000);
    window.addEventListener("pagehide", function () {
      writeReviewActivityAt(true);
    });
  }

  function zoneCity(zone) {
    var parts = String(zone || "").split("/");
    return (parts[parts.length - 1] || "Time").replace(/_/g, " ");
  }

  function knownTimeZones() {
    var zones = [];
    try {
      if (typeof Intl.supportedValuesOf === "function") {
        zones = Intl.supportedValuesOf("timeZone").slice();
      }
    } catch (err) {}
    if (!zones.length) {
      zones = [
        "America/Los_Angeles",
        "America/Denver",
        "America/Chicago",
        "America/New_York",
        "America/Phoenix",
        "America/Anchorage",
        "Pacific/Honolulu",
        "UTC",
        "Europe/London",
        "Europe/Paris",
        "Asia/Tokyo",
        "Australia/Sydney",
      ];
    }
    var device = deviceTimeZone();
    if (device && zones.indexOf(device) < 0) zones.push(device);
    if (zones.indexOf(PACIFIC_ZONE) < 0) zones.push(PACIFIC_ZONE);
    zones.sort();
    return zones;
  }

  function initTimeSettings() {
    var menu = qs("[data-time-menu]");
    var toggle = qs("[data-time-toggle]");
    var panel = qs("[data-time-panel]");
    var select = qs("[data-time-zone]");
    var nowEl = qs("[data-time-now]");
    var label = qs("[data-time-toggle-label]");
    if (!menu || !toggle || !panel || !select) return;

    function setTimeOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function paintTimeClock() {
      var saved = savedTimeZone();
      if (label) label.textContent = saved ? zoneCity(saved) : "Time";
      toggle.title = "Time zone: " + activeTimeZone().replace(/_/g, " ");
      if (nowEl) nowEl.textContent = formatWallTime(Date.now(), true, true);
    }

    function ensureZoneOption(zone) {
      if (!zone) return;
      for (var i = 0; i < select.options.length; i++) {
        if (select.options[i].value === zone) return;
      }
      var option = document.createElement("option");
      option.value = zone;
      option.textContent = zone.replace(/_/g, " ");
      select.appendChild(option);
    }

    var device = deviceTimeZone();
    var deviceOption = document.createElement("option");
    deviceOption.value = "";
    deviceOption.textContent = device
      ? "This device (" + device.replace(/_/g, " ") + ")"
      : "This device (Pacific Time)";
    select.appendChild(deviceOption);

    var pacific = document.createElement("option");
    pacific.value = PACIFIC_ZONE;
    pacific.textContent = "Pacific Time";
    select.appendChild(pacific);

    knownTimeZones().forEach(function (zone) {
      if (zone === PACIFIC_ZONE) return;
      var option = document.createElement("option");
      option.value = zone;
      option.textContent = zone.replace(/_/g, " ");
      select.appendChild(option);
    });
    ensureZoneOption(savedTimeZone());
    select.value = savedTimeZone() || "";
    paintTimeClock();
    setInterval(paintTimeClock, 1000);

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var willOpen = panel.hidden;
      if (willOpen) closeHeaderDisclosures(panel);
      setTimeOpen(willOpen);
      if (willOpen) paintTimeClock();
    });

    select.addEventListener("change", function () {
      setSavedTimeZone(select.value || "");
      paintTimeClock();
    });

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-time-menu]")) return;
      setTimeOpen(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setTimeOpen(false);
    });

    document.addEventListener("scattered-notes-time", paintTimeClock);
  }

  initReviewTimer();
  initTimeSettings();

  var PHASE_GUIDE_KEY = "scattered-notes:phase-guide";

  function bindPhaseGuide() {
    var guide = qs("[data-phase-guide]");
    if (!guide) return;
    function syncPhaseGuideAction() {
      var action = qs("[data-phase-guide-action]", guide);
      if (!action) return;
      action.textContent = guide.open ? "Collapse" : "Expand";
    }
    syncPhaseGuideAction();
    guide.addEventListener("toggle", function () {
      syncPhaseGuideAction();
      try {
        localStorage.setItem(PHASE_GUIDE_KEY, guide.open ? "open" : "collapsed");
      } catch (err) {}
    });
  }

  bindPhaseGuide();

  var FILE_STATUS_ORDER = ["original", "addressed", "later"];
  var FILE_STATUS_LABELS = {
    original: "Original",
    addressed: "Addressed",
    later: "Review Later",
  };

  function fileStatusStorageKey() {
    return "scattered-notes:file-status:" + (document.body.getAttribute("data-input-folder") || "");
  }

  function readFileStatusMap() {
    try {
      var parsed = JSON.parse(localStorage.getItem(fileStatusStorageKey()) || "{}");
      if (!parsed || typeof parsed !== "object") return {};
      return parsed;
    } catch (err) {
      return {};
    }
  }

  function writeFileStatusMap(map) {
    try {
      if (!map || !Object.keys(map).length) {
        localStorage.removeItem(fileStatusStorageKey());
        return;
      }
      localStorage.setItem(fileStatusStorageKey(), JSON.stringify(map));
    } catch (err) {}
  }

  function fileStatusNext(status) {
    var index = FILE_STATUS_ORDER.indexOf(status);
    if (index < 0) index = 0;
    return FILE_STATUS_ORDER[(index + 1) % FILE_STATUS_ORDER.length];
  }

  function applyFileStatus(button, status) {
    if (FILE_STATUS_ORDER.indexOf(status) < 0) status = "original";
    var next = fileStatusNext(status);
    button.setAttribute("data-status", status);
    var label = qs("[data-file-status-label]", button);
    if (label) label.textContent = FILE_STATUS_LABELS[status];
    button.setAttribute(
      "aria-label",
      FILE_STATUS_LABELS[status] + ". Click to set " + FILE_STATUS_LABELS[next] + "."
    );
  }

  function bindFileStatuses() {
    var buttons = qsa("[data-file-status]");
    if (!buttons.length) return;
    var saved = readFileStatusMap();
    buttons.forEach(function (button) {
      var row = button.closest("[data-file-nav]");
      var file = row ? row.getAttribute("data-file-nav") || "" : "";
      var status = saved[file];
      if (FILE_STATUS_ORDER.indexOf(status) < 0) status = "original";
      applyFileStatus(button, status);
      button.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        var current = button.getAttribute("data-status") || "original";
        var nextStatus = fileStatusNext(current);
        applyFileStatus(button, nextStatus);
        var map = readFileStatusMap();
        if (nextStatus === "original") delete map[file];
        else map[file] = nextStatus;
        writeFileStatusMap(map);
        markReviewActivity();
      });
    });
  }

  bindFileStatuses();

  function fileNavScrollKey() {
    return "scattered-notes:file-nav-scroll:" + (document.body.getAttribute("data-input-folder") || "");
  }

  function readFileNavScroll() {
    try {
      var n = parseInt(localStorage.getItem(fileNavScrollKey()) || "0", 10);
      return isFinite(n) && n > 0 ? n : 0;
    } catch (err) {
      return 0;
    }
  }

  function bindFileNavScroll() {
    var list = qs("[data-file-nav-scroll]");
    if (!list) return;
    var restoring = true;
    var userScrolled = false;
    var timer = null;

    function persistFileNavScroll() {
      try {
        if (list.scrollTop <= 0) localStorage.removeItem(fileNavScrollKey());
        else localStorage.setItem(fileNavScrollKey(), String(Math.round(list.scrollTop)));
      } catch (err) {}
    }

    function restoreFileNavScroll() {
      var saved = readFileNavScroll();
      if (!saved) return;
      var max = Math.max(0, list.scrollHeight - list.clientHeight);
      var next = saved > max ? max : saved;
      if (Math.abs(list.scrollTop - next) > 1) list.scrollTop = next;
    }

    restoreFileNavScroll();
    requestAnimationFrame(function () {
      restoreFileNavScroll();
      restoring = false;
    });

    list.addEventListener("scroll", function () {
      if (restoring) return;
      userScrolled = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(persistFileNavScroll, 60);
    }, { passive: true });

    window.addEventListener("pagehide", persistFileNavScroll);
    window.addEventListener("load", function () {
      if (!userScrolled) restoreFileNavScroll();
    });
  }

  bindFileNavScroll();
  initNoteSearch();

  function initNoteSearch() {
    var form = qs("[data-note-search-form]");
    var input = qs("[data-note-search]");
    var clearBtn = qs("[data-note-search-clear]");
    var status = qs("[data-note-search-status]");
    var empty = qs("[data-note-search-empty]");
    var list = qs("[data-file-nav-scroll]");
    if (!form || !input || !list) return;
    var hitIndex = -1;
    var fileText = {};
    var dataEl = qs("#phase1-links-data");
    if (dataEl) {
      try {
        var payload = JSON.parse(dataEl.textContent || "{}");
        (payload.notes || []).forEach(function (note) {
          var file = note && note.file ? String(note.file) : "";
          if (!file) return;
          if (!fileText[file]) fileText[file] = "";
          fileText[file] += "\n" + (note.text || "") + "\n" + (note.preview || "");
        });
      } catch (err) {}
    }

    function searchWords(query) {
      return String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
    }

    function hasAll(hay, words) {
      hay = String(hay || "").toLowerCase();
      for (var i = 0; i < words.length; i++) {
        if (hay.indexOf(words[i]) === -1) return false;
      }
      return true;
    }

    function hasAny(hay, words) {
      hay = String(hay || "").toLowerCase();
      for (var i = 0; i < words.length; i++) {
        if (hay.indexOf(words[i]) !== -1) return true;
      }
      return false;
    }

    function openFileText() {
      var doc = qs("[data-phase1-lines]");
      if (!doc) return "";
      return qsa(".line__text", doc).map(function (el) {
        return el.textContent || "";
      }).join("\n");
    }

    function fileHaystack(name, activeName) {
      var body = name === activeName ? openFileText() : (fileText[name] || "");
      return name + "\n" + body;
    }

    function lineHits(words) {
      var hits = [];
      var doc = qs("[data-phase1-lines]");
      if (!doc) return hits;
      qsa(".line", doc).forEach(function (line) {
        line.classList.remove("is-search-hit", "is-search-current");
        if (!words.length) return;
        var bits = qsa(".line__text", line).map(function (el) { return el.textContent || ""; }).join("\n");
        if (!hasAny(bits, words)) return;
        line.classList.add("is-search-hit");
        hits.push(line);
      });
      return hits;
    }

    function jumpHit(step) {
      var hits = qsa(".line.is-search-hit");
      if (!hits.length) return;
      hitIndex = (hitIndex + step + hits.length) % hits.length;
      hits.forEach(function (line, i) {
        line.classList.toggle("is-search-current", i === hitIndex);
      });
      hits[hitIndex].scrollIntoView({ block: "center" });
    }

    function writeQuery(query) {
      var url = new URL(window.location.href);
      var current = url.searchParams.get("q") || "";
      if (current !== query) {
        if (query) url.searchParams.set("q", query);
        else url.searchParams.delete("q");
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
      qsa(".file-nav__open", list).forEach(function (link) {
        var next = new URL(link.getAttribute("href"), window.location.href);
        if (query) next.searchParams.set("q", query);
        else next.searchParams.delete("q");
        link.setAttribute("href", next.pathname + next.search);
      });
    }

    function applySearch(query, jump) {
      var words = searchWords(query);
      var active = qs(".file-nav__row.is-active");
      var activeName = active ? active.getAttribute("data-file-nav") || "" : "";
      var matched = 0;
      var activeMatches = true;
      qsa(":scope > li", list).forEach(function (li) {
        var row = qs("[data-file-nav]", li);
        if (!row) return;
        var name = row.getAttribute("data-file-nav") || "";
        var ok = !words.length || hasAll(fileHaystack(name, activeName), words);
        if (name === activeName) activeMatches = ok;
        var show = ok || (!!words.length && name === activeName);
        li.classList.toggle("is-search-hidden", !show);
        if (ok) matched += 1;
      });
      var hits = lineHits(words);
      hitIndex = -1;
      if (clearBtn) clearBtn.hidden = words.length === 0;
      if (empty) empty.hidden = words.length === 0 || matched > 0;
      if (status) {
        if (!words.length) {
          status.hidden = true;
          status.textContent = "";
        } else {
          status.hidden = false;
          var fileLabel = matched === 1 ? "1 file" : matched + " files";
          var lineLabel = hits.length === 1 ? "1 line in this file" : hits.length + " lines in this file";
          if (!activeMatches && matched > 0) {
            status.textContent = matched === 1
              ? "This file has no match. 1 other file does."
              : "This file has no match. " + matched + " other files do.";
          } else if (!activeMatches) {
            status.textContent = "No files match these words.";
          } else {
            status.textContent = fileLabel + " · " + lineLabel;
          }
        }
      }
      writeQuery(words.join(" "));
      if (jump && hits.length) jumpHit(1);
    }

    var initial = "";
    try {
      initial = new URL(window.location.href).searchParams.get("q") || "";
    } catch (err) {}
    if (initial) input.value = initial;
    applySearch(input.value, true);

    input.addEventListener("input", function () {
      applySearch(input.value, false);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
    });
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      jumpHit(e.shiftKey ? -1 : 1);
    });
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        applySearch("", false);
        input.focus();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      var target = e.target;
      if (target && target.closest && target.closest("input, textarea, [contenteditable='true']")) return;
      e.preventDefault();
      input.focus();
      input.select();
    });
  }

  var ideaConfirmOpen = false;

  function askUserConfirm(opts) {
    opts = opts || {};
    var dialog = qs("[data-idea-confirm]");
    if (!dialog || ideaConfirmOpen) return Promise.resolve(false);
    return new Promise(function (resolve) {
      ideaConfirmOpen = true;
      var titleEl = qs("[data-idea-confirm-title]", dialog);
      var previewEl = qs("[data-idea-confirm-preview]", dialog);
      var messageEl = qs("[data-idea-confirm-message]", dialog);
      var okBtn = qs("[data-idea-confirm-ok]", dialog);
      var cancelBtn = qs("button[data-idea-confirm-cancel]", dialog);
      if (titleEl) titleEl.textContent = opts.title || "Delete this idea?";
      if (messageEl) messageEl.textContent = opts.message || "";
      if (previewEl) {
        var preview = String(opts.preview || "").trim();
        previewEl.textContent = preview;
        previewEl.hidden = preview === "";
      }
      if (okBtn) {
        okBtn.textContent = opts.confirmLabel || "Delete";
        okBtn.classList.toggle("app-header__btn--danger", opts.danger !== false);
      }
      function finish(ok) {
        if (!ideaConfirmOpen) return;
        ideaConfirmOpen = false;
        dialog.hidden = true;
        document.removeEventListener("keydown", onKey, true);
        resolve(!!ok);
      }
      function onKey(e) {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
      qsa("[data-idea-confirm-cancel]", dialog).forEach(function (el) {
        el.onclick = function (e) {
          e.preventDefault();
          finish(false);
        };
      });
      dialog.onclick = function (e) {
        if (e.target.closest(".snapshot-dialog__card")) return;
        e.preventDefault();
        finish(false);
      };
      if (okBtn) {
        okBtn.onclick = function (e) {
          e.preventDefault();
          finish(true);
        };
      }
      dialog.hidden = false;
      document.addEventListener("keydown", onKey, true);
      if (cancelBtn) cancelBtn.focus();
    });
  }

  function closeHeaderDisclosures(except) {
    [
      ["[data-undo-menu]", "[data-undo-menu-toggle]"],
      ["[data-projects-panel]", "[data-projects-toggle]"],
      ["[data-snapshots-panel]", "[data-snapshots-toggle]"],
      ["[data-time-panel]", "[data-time-toggle]"],
    ].forEach(function (pair) {
      var panel = qs(pair[0]);
      var toggle = qs(pair[1]);
      if (!panel || panel === except) return;
      panel.hidden = true;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (pair[0] !== "[data-snapshots-panel]") return;
      panel.classList.remove("is-managing");
      var manageBtn = qs("[data-snapshots-manage]");
      var manageLabel = qs("[data-snapshots-manage-label]");
      if (manageBtn) manageBtn.setAttribute("aria-pressed", "false");
      if (manageLabel) manageLabel.textContent = "Manage";
      var aboutText = qs("[data-snapshots-about-text]", panel);
      var aboutBtn = qs("[data-snapshots-about]", panel);
      if (aboutText) aboutText.hidden = true;
      if (aboutBtn) aboutBtn.setAttribute("aria-expanded", "false");
    });
  }

  var openBtn = qs("[data-drawer-open]");
  var closeBtn = qs("[data-drawer-close]");
  var backdrop = qs("[data-drawer-backdrop]");
  var drawer = qs("[data-drawer]");
  var highlightTimer = null;
  var popoverTimer = null;
  var lastBlameClick = null;
  var prevBlameClick = null;

  function setDrawer(open) {
    if (!drawer || !backdrop) return;
    drawer.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    if (open || isNoteModalOpen()) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
  }

  function isEditableTarget(el) {
    if (!el || el === document.body || el === document.documentElement) {
      return false;
    }
    var tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea";
  }

  function setShortcutHints(on) {
    if (!openBtn) return;
    if (on && isEditableTarget(document.activeElement)) {
      on = false;
    }
    document.body.classList.toggle("is-showing-shortcuts", on);
  }

  function isModifierKey(key) {
    return key === "Alt" || key === "Control" || key === "Meta" || key === "Shift";
  }

  if (openBtn) {
    openBtn.addEventListener("click", function () {
      setDrawer(true);
    });
  }
  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      setDrawer(false);
    });
  }
  if (backdrop) {
    backdrop.addEventListener("click", function () {
      setDrawer(false);
    });
  }

  var noteModal = qs("[data-note-modal]");
  var noteModalTitle = qs("[data-note-modal-title]", noteModal);
  var noteModalBody = qs("[data-note-modal-body]", noteModal);
  var noteModalLastFocus = null;

  function setNoteModal(open, title, body) {
    if (!noteModal) return;
    if (open) {
      noteModalLastFocus = document.activeElement;
      if (noteModalTitle) noteModalTitle.innerHTML = linkifyNote(title || "");
      if (noteModalBody) noteModalBody.innerHTML = noteBodyHtml(body || "");
      noteModal.setAttribute("data-full-text", body || "");
      noteModal.hidden = false;
      document.body.style.overflow = "hidden";
      var closeBtn = qs("[data-note-modal-close].note-modal__close", noteModal);
      if (closeBtn) closeBtn.focus();
    } else {
      noteModal.hidden = true;
      if (noteModalTitle) noteModalTitle.textContent = "";
      if (noteModalBody) noteModalBody.textContent = "";
      noteModal.removeAttribute("data-full-text");
      if (!drawer || !drawer.classList.contains("is-open")) {
        document.body.style.overflow = "";
      }
      if (noteModalLastFocus && typeof noteModalLastFocus.focus === "function") {
        noteModalLastFocus.focus();
      }
      noteModalLastFocus = null;
    }
  }

  function isNoteModalOpen() {
    return !!(noteModal && !noteModal.hidden);
  }

  if (noteModal) {
    noteModal.addEventListener("click", function (e) {
      if (e.target === noteModal || e.target.closest("[data-note-modal-close]")) {
        setNoteModal(false);
        return;
      }
      var modalCopyBtn = e.target.closest("[data-note-modal-copy]");
      if (modalCopyBtn) {
        var modalTitle = noteModalTitle ? noteModalTitle.textContent : "";
        var modalBody = noteModal.getAttribute("data-full-text") || "";
        copyNote(modalTitle, modalBody).then(function () {
          flashCopyButton(modalCopyBtn);
        }).catch(function () {
          // clipboard unavailable
        });
      }
    });
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function linkifyNoteLabel(label) {
    label = String(label || "").trim();
    var previous = null;
    while (previous !== label) {
      previous = label;
      label = label.replace(/^(\*\*|__|\*|_)(.+)\1$/, "$2").trim();
    }
    return label;
  }

  function linkifyNoteTrimUrl(url) {
    var tail = "";
    while (url && /[.,;:!?'"\]}>]$/.test(url)) {
      tail = url.slice(-1) + tail;
      url = url.slice(0, -1);
    }
    while (url.slice(-1) === ")" && (url.split(")").length - 1) > (url.split("(").length - 1)) {
      tail = ")" + tail;
      url = url.slice(0, -1);
    }
    return { url: url, tail: tail };
  }

  function linkifyNoteUrl(url) {
    url = String(url || "").trim();
    var match = url.match(/^(https?):\/\/([^/?#\s]+)/i);
    if (!match || !match[2]) return "";
    return url;
  }

  function noteImageRoot() {
    var folder = document.body.getAttribute("data-input-folder") || "";
    if (!folder || /[\\/]/.test(folder) || folder === "." || folder === "..") return "";
    return "inputs/" + folder;
  }

  function noteImageCaption(alt) {
    alt = String(alt || "").trim();
    if (!alt || /^\d+(?:x\d+)?$/i.test(alt)) return "";
    return linkifyNoteLabel(alt);
  }

  function noteImagePathSegments(path) {
    if (!path) return [];
    var segments = [];
    var parts = String(path).split("/");
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i] || parts[i] === "." || parts[i] === "..") return [];
      segments.push(encodeURIComponent(parts[i]));
    }
    return segments;
  }

  function noteImageSrc(raw) {
    raw = String(raw || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "<" && raw.charAt(raw.length - 1) === ">") {
      raw = raw.slice(1, -1).trim();
    }
    var titled = raw.match(/^(.*?)\s+(["']).*?\2\s*$/);
    if (titled) raw = titled[1].trim();
    if (/^https?:\/\//i.test(raw)) return linkifyNoteUrl(raw);
    raw = raw.replace(/\\/g, "/");
    if (raw.indexOf("\0") !== -1 || /(^|\/)\.\.(\/|$)/.test(raw)) return "";
    if (raw.charAt(0) === "/" || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return "";
    raw = raw.replace(/^\.\/+/, "");
    if (!/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(raw)) return "";
    var segments = noteImagePathSegments(raw);
    var root = noteImagePathSegments(noteImageRoot());
    if (!segments.length || !root.length) return "";
    return root.concat(segments).join("/");
  }

  function noteImageHtml(src, alt) {
    var label = alt || "photo";
    var html = '<span class="note-figure">';
    html +=
      '<button type="button" class="note-image-btn" data-note-image data-full-src="' +
      escapeHtml(src) +
      '" aria-label="' +
      escapeHtml("View larger: " + label) +
      '">';
    html += '<img class="note-image" src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt || "Photo") + '">';
    html += "</button>";
    if (alt) html += '<span class="note-image-caption">' + escapeHtml(alt) + "</span>";
    html += "</span>";
    return html;
  }

  function linkifyNote(text) {
    text = String(text || "");
    var pattern = /!\[\[([^\]\n|#]+)(?:#[^\]\n|]+)?(?:\|([^\]\n]*))?\]\]|!\[([^\]\n]*)\]\(([^)\n]+)\)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g;
    var out = "";
    var last = 0;
    var match;
    while ((match = pattern.exec(text))) {
      var start = match.index;
      if (start < last) continue;
      var end = start + match[0].length;
      var tail = "";
      if (match[1] || match[4]) {
        var src = noteImageSrc(match[1] || match[4]);
        var alt = noteImageCaption(match[1] ? match[2] : match[3]);
        out += escapeHtml(text.slice(last, start));
        out += src ? noteImageHtml(src, alt) : escapeHtml(match[0]);
        last = end;
        continue;
      }
      if (!match[6] && start > 0 && /[\w/]/.test(text.charAt(start - 1))) {
        continue;
      }
      var url = "";
      var label = "";
      if (match[6]) {
        url = match[6];
        label = linkifyNoteLabel(match[5]);
        var before = text.slice(Math.max(0, start - 2), start);
        var after = text.slice(end, end + 2);
        if ((before === "**" && after === "**") || (before === "__" && after === "__")) {
          start -= 2;
          end += 2;
        }
      } else {
        var trimmed = linkifyNoteTrimUrl(match[7]);
        url = trimmed.url;
        tail = trimmed.tail;
        end = start + url.length;
        label = url;
      }
      var safe = linkifyNoteUrl(url);
      out += escapeHtml(text.slice(last, start));
      if (!safe) {
        out += escapeHtml(text.slice(start, end + tail.length));
        last = end + tail.length;
        continue;
      }
      out +=
        '<a class="note-link" href="' +
        escapeHtml(safe) +
        '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(label || safe) +
        "</a>" +
        escapeHtml(tail);
      last = end + tail.length;
    }
    out += escapeHtml(text.slice(last));
    return out;
  }

  function noteBodyHtml(text) {
    text = String(text || "");
    var match = text.match(/^([\s\S]*?)\n[ \t]*\n([\s\S]+)$/);
    var lead = "";
    var rest = text.trim();
    if (match && match[1].trim() && match[2].trim()) {
      lead = match[1].trim();
      rest = match[2].trim();
    }
    var html = "";
    if (lead) html += '<p class="note-lead">' + linkifyNote(lead) + "</p>";
    if (rest) html += '<div class="note-rest">' + linkifyNote(rest) + "</div>";
    return html;
  }

  function initImageLightbox() {
    var lightbox = qs("[data-image-lightbox]");
    var img = lightbox ? qs("[data-image-lightbox-img]", lightbox) : null;
    var frame = lightbox ? qs(".image-lightbox__frame", lightbox) : null;
    if (!lightbox || !img) return;
    var zoom = 1;
    var baseWidth = 0;
    var lastFocus = null;

    function fitWidth() {
      var nw = img.naturalWidth || 1;
      var nh = img.naturalHeight || 1;
      var maxW = Math.min(window.innerWidth * 0.9, 1100);
      var maxH = Math.min(window.innerHeight * 0.78, 820);
      var scale = Math.min(maxW / nw, maxH / nh, 1);
      return Math.max(1, Math.round(nw * scale));
    }

    function applyZoom() {
      if (!baseWidth) return;
      img.style.width = Math.round(baseWidth * zoom) + "px";
      img.style.height = "auto";
      img.style.maxWidth = "none";
      img.style.maxHeight = "none";
    }

    function openLightbox(src, alt) {
      if (!src) return;
      lastFocus = document.activeElement;
      zoom = 1;
      baseWidth = 0;
      img.alt = alt || "Photo";
      img.style.width = "";
      lightbox.hidden = false;
      document.body.style.overflow = "hidden";
      function fitted() {
        baseWidth = fitWidth();
        applyZoom();
      }
      img.onload = fitted;
      if (img.getAttribute("src") === src && img.complete && img.naturalWidth) {
        fitted();
      } else {
        img.src = src;
      }
      if (frame) frame.focus();
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      img.onload = null;
      img.removeAttribute("src");
      if (!isNoteModalOpen() && !(drawer && drawer.classList.contains("is-open"))) {
        document.body.style.overflow = "";
      }
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
      lastFocus = null;
    }

    document.addEventListener(
      "click",
      function (e) {
        var photo = e.target.closest("[data-note-image]");
        if (photo) {
          e.preventDefault();
          e.stopPropagation();
          var picture = photo.querySelector("img");
          openLightbox(
            photo.getAttribute("data-full-src") || (picture ? picture.getAttribute("src") : ""),
            picture ? picture.getAttribute("alt") || "" : ""
          );
          return;
        }
        if (lightbox.hidden || !lightbox.contains(e.target)) return;
        if (e.target.closest("[data-image-lightbox-close]")) {
          e.preventDefault();
          closeLightbox();
          return;
        }
        var zoomBtn = e.target.closest("[data-image-zoom]");
        if (zoomBtn && lightbox.contains(zoomBtn)) {
          e.preventDefault();
          var dir = zoomBtn.getAttribute("data-image-zoom");
          if (dir === "in") zoom = Math.min(4, Math.round(zoom * 1.25 * 100) / 100);
          else if (dir === "out") zoom = Math.max(1, Math.round((zoom / 1.25) * 100) / 100);
          else zoom = 1;
          if (!baseWidth) baseWidth = fitWidth();
          applyZoom();
          return;
        }
        if (e.target.closest("[data-image-lightbox-img], .image-lightbox__toolbar")) return;
        var stage = e.target.closest("[data-image-lightbox-stage]");
        if (stage && e.target === stage) {
          var barX = stage.offsetWidth - stage.clientWidth;
          var barY = stage.offsetHeight - stage.clientHeight;
          if ((barX > 1 && e.offsetX >= stage.clientWidth) || (barY > 1 && e.offsetY >= stage.clientHeight)) return;
        }
        e.preventDefault();
        closeLightbox();
        return;
      },
      true
    );

    document.addEventListener(
      "keydown",
      function (e) {
        if (lightbox.hidden) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeLightbox();
          return;
        }
        if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          zoom = Math.min(4, Math.round(zoom * 1.25 * 100) / 100);
          applyZoom();
        } else if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          zoom = Math.max(1, Math.round((zoom / 1.25) * 100) / 100);
          applyZoom();
        } else if (e.key === "0") {
          e.preventDefault();
          zoom = 1;
          applyZoom();
        }
      },
      true
    );

    lightbox.addEventListener(
      "wheel",
      function (e) {
        if (lightbox.hidden) return;
        if (!e.target.closest("[data-image-lightbox-stage], [data-image-lightbox-img]")) return;
        e.preventDefault();
        var next = e.deltaY < 0 ? zoom * 1.1 : zoom / 1.1;
        zoom = Math.max(1, Math.min(4, next));
        if (!baseWidth) baseWidth = fitWidth();
        applyZoom();
      },
      { passive: false }
    );
  }

  initImageLightbox();

  function noteCopyPayload(title, body) {
    var titleText = (title || "").trim();
    var bodyText = body || "";
    var plain = titleText
      ? (bodyText ? titleText + "\n\n" + bodyText : titleText)
      : bodyText;
    var htmlParts = [];
    if (titleText) {
      htmlParts.push("<h3>" + escapeHtml(titleText) + "</h3>");
    }
    if (bodyText) {
      var paragraphs = bodyText.split(/\n{2,}/);
      paragraphs.forEach(function (para) {
        htmlParts.push(
          "<p>" + escapeHtml(para).replace(/\n/g, "<br>") + "</p>"
        );
      });
    }
    return { plain: plain, html: htmlParts.join("") };
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        if (!document.execCommand("copy")) {
          reject(new Error("copy failed"));
        } else {
          resolve();
        }
      } catch (err) {
        reject(err);
      } finally {
        document.body.removeChild(ta);
      }
    });
  }

  function copyRich(plain, html) {
    if (
      navigator.clipboard &&
      typeof ClipboardItem !== "undefined" &&
      navigator.clipboard.write
    ) {
      try {
        var item = new ClipboardItem({
          "text/plain": Promise.resolve(
            new Blob([plain], { type: "text/plain" })
          ),
          "text/html": Promise.resolve(new Blob([html], { type: "text/html" })),
        });
        return navigator.clipboard.write([item]).catch(function () {
          return copyRichViaSelection(plain, html);
        });
      } catch (err) {
        // fall through
      }
    }
    return copyRichViaSelection(plain, html);
  }

  function copyRichViaSelection(plain, html) {
    return new Promise(function (resolve, reject) {
      var holder = document.createElement("div");
      holder.contentEditable = "true";
      holder.style.position = "fixed";
      holder.style.left = "-9999px";
      holder.style.whiteSpace = "pre-wrap";
      holder.innerHTML = html || escapeHtml(plain);
      document.body.appendChild(holder);
      var selection = window.getSelection();
      var range = document.createRange();
      range.selectNodeContents(holder);
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        if (document.execCommand("copy")) {
          resolve();
        } else {
          copyText(plain).then(resolve, reject);
        }
      } catch (err) {
        copyText(plain).then(resolve, reject);
      } finally {
        selection.removeAllRanges();
        document.body.removeChild(holder);
      }
    });
  }

  function copyNote(title, body) {
    var payload = noteCopyPayload(title, body);
    return copyRich(payload.plain, payload.html);
  }

  function flashCopyButton(btn) {
    if (!btn) return;
    var label = qs("span", btn);
    var prev = label ? label.textContent : null;
    var prevTitle = btn.getAttribute("title");
    if (label) label.textContent = "Copied";
    if (!label && prevTitle) btn.setAttribute("title", "Copied");
    btn.classList.add("is-copied");
    setTimeout(function () {
      if (label) label.textContent = prev;
      if (!label && prevTitle) btn.setAttribute("title", prevTitle);
      btn.classList.remove("is-copied");
    }, 1200);
  }

  function copySectionVisibleNotes(section) {
    if (!section) return Promise.resolve(false);
    var list = qs("[data-bucket-list]", section);
    if (!list) return Promise.resolve(false);
    var cards = qsa(".item-card[data-org-id]:not([hidden])", list);
    if (!cards.length) return Promise.resolve(false);
    var plainParts = [];
    var htmlParts = [];
    cards.forEach(function (card) {
      var titleEl = qs("h3", card);
      var title = titleEl ? titleEl.textContent : "";
      var body = card.getAttribute("data-full-text") || "";
      var payload = noteCopyPayload(title, body);
      if (payload.plain) plainParts.push(payload.plain);
      if (payload.html) htmlParts.push(payload.html);
    });
    if (!plainParts.length) return Promise.resolve(false);
    return copyRich(plainParts.join("\n\n\n"), htmlParts.join("<p><br></p><p><br></p>")).then(function () {
      return true;
    });
  }

  function closeSectionInfoTips(except) {
    qsa("[data-section-info]").forEach(function (wrap) {
      if (except && wrap === except) return;
      var toggle = qs("[data-section-info-toggle]", wrap);
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      wrap.classList.remove("is-open");
    });
  }

  var fileCopyBusy = false;

  function closeFileCopyMenu() {
    var menu = qs("[data-file-copy-menu]:not([hidden])");
    if (!menu) return false;
    menu.hidden = true;
    var toggle = qs("[data-file-copy-toggle]");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    return true;
  }

  function fileCopySections() {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return [];
    return qsa("section.thought", doc).filter(function (section) {
      return qsa(".thought-row", section).length > 0;
    });
  }

  function thoughtPlainText(section) {
    var parts = [];
    qsa(".thought-row", section).forEach(function (row) {
      var line = qs(".line[data-line-suggest]", row);
      if (!line) return;
      var raw = line.getAttribute("data-raw");
      if (raw == null) {
        var textEl = qs(".line__text", line);
        raw = textEl ? textEl.textContent || "" : "";
      }
      parts.push(raw);
    });
    return parts.join("\n").replace(/^\n+|\n+$/g, "");
  }

  function appendRenderedLine(parent, textEl, images) {
    function walk(node) {
      if (node.nodeType === 3) {
        if (node.nodeValue) parent.appendChild(document.createTextNode(node.nodeValue));
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.classList && node.classList.contains("note-figure")) {
        var img = qs("img.note-image", node);
        var src = img ? img.getAttribute("src") || "" : "";
        if (!src) return;
        var copy = document.createElement("img");
        var alt = img.getAttribute("alt") || "";
        if (alt && alt !== "Photo") copy.setAttribute("alt", alt);
        copy.setAttribute("data-copy-src", src);
        parent.appendChild(copy);
        images.push(copy);
        return;
      }
      if (node.tagName === "A") {
        var href = node.getAttribute("href") || "";
        var anchor = document.createElement("a");
        if (href) anchor.setAttribute("href", href);
        anchor.textContent = node.textContent || href;
        parent.appendChild(anchor);
        return;
      }
      if (node.tagName === "BR") {
        parent.appendChild(document.createElement("br"));
        return;
      }
      Array.prototype.forEach.call(node.childNodes, walk);
    }
    Array.prototype.forEach.call(textEl.childNodes, walk);
  }

  function thoughtHtmlBlock(section, images) {
    var block = document.createElement("div");
    var wrote = false;
    qsa(".thought-row", section).forEach(function (row) {
      var textEl = qs(".line[data-line-suggest] .line__text", row);
      if (!textEl) return;
      var mark = block.childNodes.length;
      if (wrote) block.appendChild(document.createElement("br"));
      appendRenderedLine(block, textEl, images);
      if (block.childNodes.length === mark || (wrote && block.childNodes.length === mark + 1)) {
        while (block.childNodes.length > mark) block.removeChild(block.lastChild);
        return;
      }
      wrote = true;
    });
    return wrote ? block : null;
  }

  function imageDataUrl(src) {
    return fetch(src, { credentials: "same-origin" }).then(function (res) {
      if (!res.ok) throw new Error("image");
      return res.blob();
    }).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = function () { reject(reader.error || new Error("image")); };
        reader.readAsDataURL(blob);
      });
    });
  }

  function embedCopyImages(images) {
    var pending = {};
    images.forEach(function (img) {
      var src = img.getAttribute("data-copy-src") || "";
      if (!src || pending[src]) return;
      pending[src] = imageDataUrl(src).catch(function () {
        try {
          return new URL(src, window.location.href).href;
        } catch (err) {
          return src;
        }
      });
    });
    return Promise.all(Object.keys(pending).map(function (src) {
      return pending[src].then(function (url) { return [src, url]; });
    })).then(function (pairs) {
      var map = {};
      pairs.forEach(function (pair) { map[pair[0]] = pair[1]; });
      images.forEach(function (img) {
        var src = img.getAttribute("data-copy-src") || "";
        if (map[src]) img.setAttribute("src", map[src]);
        img.removeAttribute("data-copy-src");
      });
    });
  }

  function fileRegionsPayload(sections) {
    var plainParts = [];
    var htmlRoot = document.createElement("div");
    var images = [];
    sections.forEach(function (section) {
      var plain = thoughtPlainText(section);
      var block = thoughtHtmlBlock(section, images);
      if (!block && plain) {
        block = document.createElement("div");
        block.textContent = plain;
      }
      if (!plain && !block) return;
      if (plainParts.length || htmlRoot.childNodes.length) {
        var sep = document.createElement("p");
        sep.textContent = "--";
        htmlRoot.appendChild(sep);
      }
      if (block) htmlRoot.appendChild(block);
      plainParts.push(plain);
    });
    return embedCopyImages(images).then(function () {
      return {
        plain: plainParts.join("\n\n--\n\n"),
        html: htmlRoot.innerHTML,
      };
    });
  }

  function copyFileRegions(sections, button) {
    if (fileCopyBusy || !sections.length) return;
    fileCopyBusy = true;
    if (button) button.setAttribute("aria-busy", "true");
    function finish() {
      fileCopyBusy = false;
      if (button) button.removeAttribute("aria-busy");
    }
    var payloadPromise = fileRegionsPayload(sections).then(function (payload) {
      if (!payload.plain && !payload.html) throw new Error("empty");
      return payload;
    });
    var canWriteItem = navigator.clipboard &&
      typeof ClipboardItem !== "undefined" &&
      navigator.clipboard.write;
    if (canWriteItem) {
      try {
        var item = new ClipboardItem({
          "text/plain": payloadPromise.then(function (payload) {
            return new Blob([payload.plain], { type: "text/plain" });
          }),
          "text/html": payloadPromise.then(function (payload) {
            return new Blob([payload.html], { type: "text/html" });
          }),
        });
        navigator.clipboard.write([item]).then(function () {
          flashCopyButton(button);
        }).catch(function () {
          return payloadPromise.then(function (payload) {
            return copyRichViaSelection(payload.plain, payload.html).then(function () {
              flashCopyButton(button);
            });
          });
        }).catch(function () {
          // clipboard unavailable
        }).then(finish);
        return;
      } catch (err) {
        // fall through
      }
    }
    payloadPromise.then(function (payload) {
      return copyRich(payload.plain, payload.html).then(function () {
        flashCopyButton(button);
      });
    }).catch(function () {
      // clipboard unavailable
    }).then(finish);
  }

  function renderFileCopyMenu(menu) {
    menu.innerHTML = "";
    var title = document.createElement("p");
    title.className = "file-copy__menu-title";
    title.id = "file-copy-menu-title";
    title.textContent = "Select note regions";
    menu.setAttribute("aria-labelledby", "file-copy-menu-title");
    menu.appendChild(title);
    var sections = fileCopySections();
    if (!sections.length) {
      var empty = document.createElement("p");
      empty.className = "file-copy__empty";
      empty.textContent = "No note regions in this file.";
      menu.appendChild(empty);
      return;
    }
    sections.forEach(function (section) {
      var id = section.getAttribute("data-thought") || "";
      var label = document.createElement("label");
      label.className = "file-copy__option";
      var hue = section.style.getPropertyValue("--thought-hue");
      if (hue) label.style.setProperty("--thought-hue", hue.trim());
      var input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("data-file-copy-region", id);
      var note = document.createElement("span");
      note.className = "file-copy__note";
      var indexEl = qs(".thought__index", section);
      note.textContent = indexEl ? indexEl.textContent.trim() : ("Note " + id);
      var preview = document.createElement("span");
      preview.className = "file-copy__preview";
      var previewEl = qs(".thought__preview", section);
      var previewText = previewEl ? previewEl.textContent.trim() : "";
      preview.textContent = previewText || "Empty note";
      label.appendChild(input);
      label.appendChild(note);
      label.appendChild(preview);
      menu.appendChild(label);
    });
    var go = document.createElement("button");
    go.type = "button";
    go.className = "file-copy__go";
    go.setAttribute("data-file-copy-selected", "");
    go.disabled = true;
    var goLabel = document.createElement("span");
    goLabel.textContent = "Copy selected";
    go.appendChild(goLabel);
    menu.appendChild(go);
  }

  function initFileCopy() {
    if (!qs("[data-file-copy]")) return;
    document.addEventListener("click", function (e) {
      var toggle = e.target.closest("[data-file-copy-toggle]");
      if (toggle) {
        e.preventDefault();
        var wrap = toggle.closest("[data-file-copy]");
        var menu = wrap ? qs("[data-file-copy-menu]", wrap) : null;
        if (!menu) return;
        var willOpen = menu.hidden;
        if (!willOpen) {
          closeFileCopyMenu();
          return;
        }
        renderFileCopyMenu(menu);
        menu.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        var first = qs("[data-file-copy-region]", menu);
        if (first) first.focus();
        return;
      }
      var copyAll = e.target.closest("[data-file-copy-all]");
      if (copyAll) {
        e.preventDefault();
        closeFileCopyMenu();
        copyFileRegions(fileCopySections(), copyAll);
        return;
      }
      var copySelected = e.target.closest("[data-file-copy-selected]");
      if (copySelected && !copySelected.disabled) {
        e.preventDefault();
        var selectedMenu = copySelected.closest("[data-file-copy-menu]");
        var ids = {};
        qsa("[data-file-copy-region]:checked", selectedMenu).forEach(function (input) {
          ids[input.getAttribute("data-file-copy-region") || ""] = true;
        });
        var chosen = fileCopySections().filter(function (section) {
          return !!ids[section.getAttribute("data-thought") || ""];
        });
        copyFileRegions(chosen, copySelected);
        return;
      }
      if (!e.target.closest("[data-file-copy]")) closeFileCopyMenu();
    });
    document.addEventListener("change", function (e) {
      var input = e.target.closest("[data-file-copy-region]");
      if (!input) return;
      var menu = input.closest("[data-file-copy-menu]");
      var go = menu ? qs("[data-file-copy-selected]", menu) : null;
      if (!go) return;
      go.disabled = !qs("[data-file-copy-region]:checked", menu);
    });
  }

  initFileCopy();

  function initSectionInfoTips() {
    document.addEventListener("click", function (e) {
      var toggle = e.target.closest("[data-section-info-toggle]");
      if (toggle) {
        e.preventDefault();
        var wrap = toggle.closest("[data-section-info]");
        if (!wrap) return;
        var willOpen = !wrap.classList.contains("is-open");
        closeSectionInfoTips(willOpen ? wrap : null);
        toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
        wrap.classList.toggle("is-open", willOpen);
        return;
      }
      if (!e.target.closest("[data-section-info]")) {
        closeSectionInfoTips();
      }
    });
  }

  initSectionInfoTips();

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (isNoteModalOpen()) {
        setNoteModal(false);
        return;
      }
      if (closeFileCopyMenu()) {
        e.preventDefault();
        return;
      }
      if (qs("[data-section-info].is-open")) {
        closeSectionInfoTips();
        e.preventDefault();
        return;
      }
      setDrawer(false);
      return;
    }

    if (isModifierKey(e.key)) {
      setShortcutHints(true);
      return;
    }

    if (
      openBtn &&
      drawer &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      e.code === "KeyB" &&
      !isEditableTarget(document.activeElement) &&
      !isEditableTarget(e.target)
    ) {
      e.preventDefault();
      setDrawer(!drawer.classList.contains("is-open"));
    }
  });

  document.addEventListener("keyup", function (e) {
    if (isModifierKey(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      setShortcutHints(false);
    }
  });

  window.addEventListener("blur", function () {
    setShortcutHints(false);
  });

  var fileButtons = qsa("[data-blame-file]");
  var panels = qsa("[data-blame-panel]");

  fileButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var name = btn.getAttribute("data-blame-file");
      fileButtons.forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      panels.forEach(function (panel) {
        var match = panel.getAttribute("data-blame-panel") === name;
        panel.hidden = !match;
      });
      if (drawer && drawer.classList.contains("is-showing-dropped")) {
        scrollFirstDroppedIntoView();
      }
    });
  });

  var highlightDroppedBtn = qs("[data-highlight-dropped]");

  function scrollFirstDroppedIntoView() {
    var panel = qs("[data-blame-panel]:not([hidden])");
    if (!panel) return;
    var first = qs("[data-blame-line][data-dropped='1']", panel);
    if (first) {
      first.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function setDroppedHighlight(on) {
    if (!drawer) return;
    drawer.classList.toggle("is-showing-dropped", on);
    if (highlightDroppedBtn) {
      highlightDroppedBtn.classList.toggle("is-active", on);
      highlightDroppedBtn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (on) scrollFirstDroppedIntoView();
  }

  if (highlightDroppedBtn) {
    highlightDroppedBtn.addEventListener("click", function () {
      setDroppedHighlight(!drawer.classList.contains("is-showing-dropped"));
    });
  }

  function clearOrgHighlight() {
    qsa(".item-card.is-flash").forEach(function (el) {
      el.classList.remove("is-flash");
    });
    if (highlightTimer) {
      clearTimeout(highlightTimer);
      highlightTimer = null;
    }
  }

  function highlightOrgIds(ids) {
    clearOrgHighlight();
    var targets = [];
    ids.forEach(function (id) {
      var el = qs('[data-org-id="' + id.replace(/"/g, "") + '"]');
      if (el) targets.push(el);
    });
    if (!targets.length) return false;

    var expandedAny = false;
    targets.forEach(function (el) {
      var section = el.closest("[data-section-bucket]");
      if (section && section.classList.contains("is-collapsed")) {
        setCollapsed(section, false);
        expandedAny = true;
      }
    });

    function flashAndScroll() {
      targets.forEach(function (el) {
        el.classList.add("is-flash");
      });
      targets[0].scrollIntoView({ behavior: "smooth", block: "center" });
      highlightTimer = setTimeout(clearOrgHighlight, 2200);
    }

    if (expandedAny) {
      // Wait for section expand animation before scrolling into view
      setTimeout(flashAndScroll, 300);
    } else {
      flashAndScroll();
    }
    return true;
  }

  function clearAllDroppedFeedback() {
    qsa("[data-blame-line].has-tip, [data-blame-line].is-shaking").forEach(function (el) {
      var tip = qs(".blame-line__tip", el);
      if (tip) tip.remove();
      el.classList.remove("is-shaking", "has-tip");
    });
    if (popoverTimer) {
      clearTimeout(popoverTimer);
      popoverTimer = null;
    }
  }

  function showDroppedFeedback(line) {
    clearAllDroppedFeedback();
    line.classList.add("is-shaking", "has-tip");

    var tip = document.createElement("div");
    tip.className = "blame-line__tip";
    tip.setAttribute("role", "status");
    tip.textContent = "Line dropped";
    line.appendChild(tip);

    requestAnimationFrame(function () {
      tip.classList.add("is-visible");
    });

    popoverTimer = setTimeout(function () {
      clearAllDroppedFeedback();
    }, 1600);

    line.addEventListener(
      "animationend",
      function () {
        line.classList.remove("is-shaking");
      },
      { once: true }
    );
  }

  function markBlameClick(line) {
    if (lastBlameClick === line) {
      return;
    }

    if (prevBlameClick) {
      prevBlameClick.classList.remove("is-click-prev");
    }
    if (lastBlameClick) {
      lastBlameClick.classList.remove("is-click-last");
      lastBlameClick.classList.add("is-click-prev");
      prevBlameClick = lastBlameClick;
    }

    line.classList.remove("is-click-prev");
    line.classList.add("is-click-last");
    lastBlameClick = line;
  }

  function onBlameLineActivate(line) {
    var dropped = line.getAttribute("data-dropped") === "1";
    if (dropped) {
      showDroppedFeedback(line);
      return;
    }

    markBlameClick(line);

    var raw = line.getAttribute("data-to") || "";
    var ids = raw.split(",").map(function (s) {
      return s.trim();
    }).filter(Boolean);
    var hasTarget = ids.some(function (id) {
      return !!qs('[data-org-id="' + id.replace(/"/g, "") + '"]');
    });
    if (!hasTarget) {
      showDroppedFeedback(line);
      return;
    }

    setDrawer(false);
    // Wait for drawer close so scroll targets aren't under the panel
    setTimeout(function () {
      highlightOrgIds(ids);
    }, 240);
  }

  qsa("[data-blame-line]").forEach(function (line) {
    line.addEventListener("click", function (e) {
      if (e.target.closest("a[href]")) return;
      onBlameLineActivate(line);
    });
    line.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onBlameLineActivate(line);
      }
    });
  });

  // --- Phase 2: move buckets, tags, filter ---
  var phase2Root = qs("[data-phase2-root]");
  var organizedDataEl = qs("#phase2-organized-data");
  var reviewLocked = phase2Root
    ? String(phase2Root.getAttribute("data-phase") || "") === "3"
    : false;
  var snapshotReadonly = phase2Root
    ? phase2Root.getAttribute("data-snapshot-readonly") === "1"
    : false;
  var snapshotId = phase2Root
    ? String(phase2Root.getAttribute("data-snapshot-id") || "").trim()
    : "";
  var isSnapshotView = snapshotId !== "";
  var BUCKET_LABELS = {
    tasks: "Scattered",
    reference: "Reference",
    articleCandidates: "Articles",
  };
  var BUCKET_KEYS = ["tasks", "reference", "articleCandidates"];
  var activeFilterTag = "";
  var activeKindFilter = ""; // "" | "task" | "not-task"
  var saveTimer = null;
  var suggestionsSaveTimer = null;
  var organizedState = null;
  var phase1DeleteIndex = {};

  function parseSourceRef(src) {
    var match = String(src || "").trim().match(/^(.+):(\d+)(?:-(\d+))?$/);
    if (!match) return { file: "", lines: [] };
    var file = match[1].split(/[/\\]/).pop();
    var start = parseInt(match[2], 10);
    var end = match[3] ? parseInt(match[3], 10) : start;
    if (!file || !(start > 0)) return { file: "", lines: [] };
    if (end < start) {
      var swap = start;
      start = end;
      end = swap;
    }
    if (end - start > 5000) end = start + 5000;
    var lines = [];
    for (var n = start; n <= end; n++) lines.push(n);
    return { file: file, lines: lines };
  }

  function itemSourcesFullyDeleted(item) {
    var sources = item && Array.isArray(item.sources) ? item.sources : [];
    if (!sources.length) return false;
    for (var i = 0; i < sources.length; i++) {
      var parsed = parseSourceRef(sources[i]);
      if (!parsed.file || !parsed.lines.length) return false;
      var set = phase1DeleteIndex[parsed.file];
      if (!set) return false;
      for (var j = 0; j < parsed.lines.length; j++) {
        if (!set[parsed.lines[j]]) return false;
      }
    }
    return true;
  }

  function loadPhase1DeleteIndex() {
    phase1DeleteIndex = {};
    var el = qs("#phase1-deletes-data");
    if (!el) return;
    var data = null;
    try {
      data = JSON.parse(el.textContent || "{}");
    } catch (err) {
      data = null;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return;
    Object.keys(data).forEach(function (file) {
      var set = {};
      var lines = Array.isArray(data[file]) ? data[file] : [];
      lines.forEach(function (n) {
        n = parseInt(n, 10);
        if (n > 0) set[n] = true;
      });
      if (Object.keys(set).length) phase1DeleteIndex[file] = set;
    });
  }
  var filterLayoutState = [];
  var notebookOrderState = {};
  var PANEL_SUGGEST_KEYS = ["tasks", "reference", "articleCandidates"];
  var suggestionsState = {
    panel: { tasks: "", reference: "", articleCandidates: "" },
    items: {},
  };
  var filterDrag = {
    index: -1,
    didDrag: false,
  };

  function cloneOrganized(data) {
    return {
      tasks: (data.tasks || []).slice(),
      reference: (data.reference || []).slice(),
      articleCandidates: (data.articleCandidates || []).slice(),
    };
  }

  function normalizeTagList(tags) {
    var out = [];
    var seen = {};
    (tags || []).forEach(function (tag) {
      var name = String(tag || "").trim();
      if (!name) return;
      var key = name.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push(name);
    });
    return out;
  }

  function findItemLocation(id) {
    for (var i = 0; i < BUCKET_KEYS.length; i++) {
      var bucket = BUCKET_KEYS[i];
      var list = organizedState[bucket] || [];
      for (var j = 0; j < list.length; j++) {
        if (list[j] && list[j].id === id) {
          return { bucket: bucket, index: j, item: list[j] };
        }
      }
    }
    return null;
  }

  function adaptItemForBucket(item, bucket) {
    var next = {
      id: item.id,
      title: item.title || item.id || "Untitled",
      sources: Array.isArray(item.sources) ? item.sources.slice() : [],
      tags: normalizeTagList(item.tags),
      checked: !!item.checked,
    };
    var body = item.body != null ? String(item.body) : "";
    var why = item.why != null ? String(item.why) : "";
    if (bucket === "articleCandidates") {
      next.why = why || body;
    } else {
      next.body = body || why;
    }
    if (itemIsBoardTask(next, bucket) || taskWhen(item) || (item && item.status)) {
      next.when = taskWhen(item);
      next.status = taskStatus(item);
    }
    return next;
  }

  function setItemChecked(id, checked) {
    if (reviewLocked) return;
    var loc = findItemLocation(id);
    if (!loc) return;
    loc.item.checked = !!checked;
    organizedState[loc.bucket][loc.index] = loc.item;

    var card = qs('[data-org-id="' + id.replace(/"/g, "") + '"]', phase2Root);
    if (card) {
      card.classList.toggle("is-checked", !!checked);
      card.setAttribute("data-checked", checked ? "1" : "0");
      var btn = qs("[data-check-item]", card);
      if (btn) {
        btn.setAttribute("aria-pressed", checked ? "true" : "false");
        var label = checked ? "Unmark as reviewed" : "Mark as reviewed";
        btn.setAttribute("title", label);
        btn.setAttribute("aria-label", label);
      }
    }
    scheduleSave();
    markReviewActivity();
  }

  function saveOrganized(allowPreview) {
    if (isPhasePreview && !allowPreview) return;
    if (!organizedState) return;
    syncFilterLayout();
    var body = JSON.stringify({
      organized: organizedState,
      filterLayout: filterLayoutState,
      notebookOrder: notebookOrderState,
      id: isSnapshotView ? snapshotId : undefined,
    });
    var url = isSnapshotView
      ? "index.php?action=update-snapshot"
      : "index.php?action=save-phase2";
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body,
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok || !result.data || !result.data.ok) {
          throw new Error(
            (result.data && result.data.error) || "Save failed"
          );
        }
        showAppToast(isSnapshotView ? "Saved to snapshot" : "Saved", {
          saved: true,
        });
      })
      .catch(function (err) {
        showAppToast(err && err.message ? err.message : "Save failed");
      });
  }

  function scheduleSave() {
    if (isPhasePreview) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveOrganized, 200);
  }

  function normalizeSuggestionsState(data) {
    var next = {
      panel: { tasks: "", reference: "", articleCandidates: "" },
      items: {},
    };
    if (!data || typeof data !== "object") return next;
    if (data.panel && typeof data.panel === "object") {
      PANEL_SUGGEST_KEYS.forEach(function (key) {
        next.panel[key] = String(data.panel[key] || "").trim();
      });
    }
    if (data.items && typeof data.items === "object") {
      Object.keys(data.items).forEach(function (id) {
        var text = String(data.items[id] || "").trim();
        if (!id || !text) return;
        next.items[id] = text;
      });
    }
    return next;
  }

  function saveSuggestions() {
    if (isPhasePreview || reviewLocked) return;
    fetch("index.php?action=save-suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(suggestionsState),
    }).catch(function () {
      // local save failure — UI state still updated
    });
  }

  function scheduleSuggestionsSave() {
    if (isPhasePreview || reviewLocked) return;
    if (suggestionsSaveTimer) clearTimeout(suggestionsSaveTimer);
    suggestionsSaveTimer = setTimeout(saveSuggestions, 300);
  }

  function syncItemSuggestionUi(card, text) {
    if (!card) return;
    var has = !!(text && String(text).trim());
    card.classList.toggle("has-suggestion", has);
  }

  function syncPanelSuggestionUi(section, text) {
    if (!section) return;
    var has = !!(text && String(text).trim());
    section.classList.toggle("has-panel-suggestion", has);
  }

  function setItemSuggestion(id, text) {
    if (!id) return;
    var trimmed = String(text || "").trim();
    if (trimmed) {
      suggestionsState.items[id] = trimmed;
    } else {
      delete suggestionsState.items[id];
    }
    var card = qs('[data-org-id="' + id.replace(/"/g, "") + '"]', phase2Root);
    syncItemSuggestionUi(card, trimmed);
    scheduleSuggestionsSave();
    markReviewActivity();
  }

  function setPanelSuggestion(panel, text) {
    if (PANEL_SUGGEST_KEYS.indexOf(panel) === -1) return;
    var trimmed = String(text || "").trim();
    suggestionsState.panel[panel] = trimmed;
    var section = qs(
      '[data-section-bucket="' + String(panel).replace(/"/g, "") + '"]',
      phase2Root
    );
    syncPanelSuggestionUi(section, trimmed);
    scheduleSuggestionsSave();
    markReviewActivity();
  }

  function closeAllSuggestPanels(except) {
    qsa("[data-suggest-panel]", phase2Root).forEach(function (panel) {
      if (except && panel === except) return;
      panel.hidden = true;
      var wrap = panel.closest("[data-item-suggest]");
      var toggle = wrap ? qs("[data-suggest-toggle]", wrap) : null;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
    qsa("[data-panel-suggest-panel]", phase2Root).forEach(function (panel) {
      if (except && panel === except) return;
      panel.hidden = true;
      var section = panel.closest("[data-section-bucket]");
      var toggle = section ? qs("[data-panel-suggest-toggle]", section) : null;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function collectAllTags() {
    var seen = {};
    var tags = [];
    BUCKET_KEYS.forEach(function (bucket) {
      (organizedState[bucket] || []).forEach(function (item) {
        if (itemSourcesFullyDeleted(item)) return;
        normalizeTagList(item.tags).forEach(function (tag) {
          var key = tag.toLowerCase();
          if (seen[key]) return;
          seen[key] = true;
          tags.push(tag);
        });
      });
    });
    return tags;
  }

  // --- Phase 3 Notebook mode ---
  var notebookView = qs("[data-notebook-view]", phase2Root);
  var panelsView = qs("[data-panels-view]", phase2Root);
  var kanbanView = qs("[data-kanban-view]", phase2Root);
  var notebookFoldersEl = qs("[data-notebook-folders]", phase2Root);
  var notebookEmptyEl = qs("[data-notebook-empty]", phase2Root);
  var notebookWorkspaceEl = qs("[data-notebook-workspace]", phase2Root);
  var notebookNotesEl = qs("[data-notebook-notes]", phase2Root);
  var notebookTitleEl = qs("[data-notebook-title]", phase2Root);
  var notebookCrumbEl = qs("[data-notebook-crumb]", phase2Root);
  var notebookRearrangeBtn = qs("[data-notebook-rearrange]", phase2Root);
  var notebookCopyBtn = qs("[data-notebook-copy]", phase2Root);
  var notebookToolbarActions = qs("[data-notebook-toolbar-actions]", phase2Root);

  function setNotebookActionExpanded(activeBtn) {
    [notebookRearrangeBtn, notebookCopyBtn].forEach(function (btn) {
      if (!btn) return;
      btn.classList.toggle("is-expanded", btn === activeBtn);
    });
  }

  function clearNotebookActionExpandedIfIdle() {
    if (!notebookToolbarActions) {
      setNotebookActionExpanded(null);
      return;
    }
    if (notebookToolbarActions.contains(document.activeElement)) {
      setNotebookActionExpanded(document.activeElement.closest(
        "[data-notebook-rearrange], [data-notebook-copy]"
      ));
      return;
    }
    setNotebookActionExpanded(null);
  }

  if (notebookToolbarActions) {
    [notebookRearrangeBtn, notebookCopyBtn].forEach(function (btn) {
      if (!btn) return;
      btn.addEventListener("pointerenter", function () {
        setNotebookActionExpanded(btn);
      });
      btn.addEventListener("focusin", function () {
        setNotebookActionExpanded(btn);
      });
    });
    notebookToolbarActions.addEventListener("pointerleave", function () {
      clearNotebookActionExpandedIfIdle();
    });
    notebookToolbarActions.addEventListener("focusout", function () {
      setTimeout(clearNotebookActionExpandedIfIdle, 0);
    });
  }
  var viewMode = "panels";
  var activeNotebookTag = "";
  var activeNotebookFolderLabel = "";
  var notebookCollapsedIds = {};
  var notebookDrag = {
    note: null,
    didReorder: false,
  };
  var notebookTagDrag = {
    tag: "",
    fromGroup: -1,
    didDrag: false,
  };

  function notebookFolderLabel(heading, untitledIndex) {
    var name = String(heading || "").trim();
    if (name) return { text: name, untitled: false };
    return { text: "Untitled #" + untitledIndex, untitled: true };
  }

  function isTaskTitle(title) {
    return String(title || "").trim().indexOf("Task: ") === 0;
  }

  function itemMatchesKind(item) {
    if (!activeKindFilter) return true;
    var isTask = isTaskTitle(item && item.title);
    if (activeKindFilter === "task") return isTask;
    if (activeKindFilter === "not-task") return !isTask;
    return true;
  }

  function cardMatchesKind(card) {
    if (!activeKindFilter) return true;
    var titleEl = qs("h3", card);
    return itemMatchesKind({ title: titleEl ? titleEl.textContent : "" });
  }

  function syncKindFilterUi() {
    qsa("[data-kind-filter-btn]", phase2Root).forEach(function (btn) {
      var value = btn.getAttribute("data-kind-filter-btn") || "";
      var on = value === activeKindFilter;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setKindFilter(value) {
    var next = value === "task" || value === "not-task" ? value : "";
    if (activeKindFilter === next) return;
    activeKindFilter = next;
    syncKindFilterUi();
    applyFilter();
    if (viewMode === "notebook") {
      syncNotebookNavAvailability();
      if (activeNotebookTag) {
        if (
          activeKindFilter &&
          itemsForNotebookTag(activeNotebookTag).length === 0
        ) {
          clearNotebookSelection();
        } else {
          openNotebook(activeNotebookTag, activeNotebookFolderLabel);
        }
      }
    }
  }

  function clearNotebookSelection() {
    activeNotebookTag = "";
    activeNotebookFolderLabel = "";
    setNotebookRearrangeMode(false);
    if (notebookFoldersEl) {
      qsa(".notebook-nav", notebookFoldersEl).forEach(function (btn) {
        btn.classList.remove("is-active");
      });
    }
    if (notebookEmptyEl) notebookEmptyEl.hidden = false;
    if (notebookWorkspaceEl) notebookWorkspaceEl.hidden = true;
    if (notebookNotesEl) notebookNotesEl.innerHTML = "";
  }

  function notebookEmptyUnderKindFilter(tagName) {
    return !!activeKindFilter && itemsForNotebookTag(tagName).length === 0;
  }

  function syncNotebookNavAvailability() {
    if (!notebookFoldersEl) return;
    qsa(".notebook-nav[data-notebook-tag]", notebookFoldersEl).forEach(function (btn) {
      var tag = btn.getAttribute("data-notebook-tag") || "";
      var disabled = notebookEmptyUnderKindFilter(tag);
      btn.classList.toggle("is-disabled", disabled);
      btn.setAttribute("aria-disabled", disabled ? "true" : "false");
      if (disabled) {
        btn.setAttribute(
          "title",
          activeKindFilter === "task"
            ? "No task notes in this notebook"
            : "No non-task notes in this notebook"
        );
      } else if (btn.draggable) {
        btn.setAttribute("title", "Drag to another folder to regroup");
      } else {
        btn.removeAttribute("title");
      }
    });
  }

  var appToastTimer = null;

  function showAppToast(message, opts) {
    var toast = qs("[data-app-toast]");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "app-toast";
      toast.setAttribute("data-app-toast", "");
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    var isSaved = !!(opts && opts.saved);
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.toggle("is-saved", isSaved);
    toast.classList.add("is-visible");
    if (appToastTimer) clearTimeout(appToastTimer);
    appToastTimer = setTimeout(function () {
      toast.classList.remove("is-visible");
      appToastTimer = setTimeout(function () {
        toast.hidden = true;
        toast.classList.remove("is-saved");
      }, 220);
    }, isSaved ? 1600 : 2800);
  }

  function showNotebookKindEmptyToast(tagName) {
    var label = tagName ? '"' + tagName + '"' : "this notebook";
    if (activeKindFilter === "task") {
      showAppToast("There's no task notes in " + label + ".");
      return;
    }
    if (activeKindFilter === "not-task") {
      showAppToast("There's no non-task notes in " + label + ".");
      return;
    }
    showAppToast("There's no notes in " + label + ".");
  }

  function countItemsForTag(tagName) {
    var key = String(tagName || "").toLowerCase();
    if (!key || !organizedState) return 0;
    var n = 0;
    BUCKET_KEYS.forEach(function (bucket) {
      (organizedState[bucket] || []).forEach(function (item) {
        if (itemSourcesFullyDeleted(item)) return;
        var match = normalizeTagList(item.tags).some(function (tag) {
          return tag.toLowerCase() === key;
        });
        if (match) n += 1;
      });
    });
    return n;
  }

  function itemsForNotebookTag(tagName) {
    var key = String(tagName || "").toLowerCase();
    var rows = [];
    if (!key || !organizedState) return rows;
    BUCKET_KEYS.forEach(function (bucket) {
      (organizedState[bucket] || []).forEach(function (item) {
        if (itemSourcesFullyDeleted(item)) return;
        var match = normalizeTagList(item.tags).some(function (tag) {
          return tag.toLowerCase() === key;
        });
        if (!match) return;
        if (!itemMatchesKind(item)) return;
        rows.push({
          bucket: bucket,
          item: item,
        });
      });
    });

    var order = notebookOrderState[tagName] || [];
    if (!order.length) {
      var foldKey = Object.keys(notebookOrderState).find(function (k) {
        return String(k).toLowerCase() === key;
      });
      if (foldKey) order = notebookOrderState[foldKey] || [];
    }
    if (!order.length) return rows;

    var byId = {};
    rows.forEach(function (row) {
      byId[row.item.id] = row;
    });
    var sorted = [];
    var used = {};
    order.forEach(function (id) {
      if (!byId[id] || used[id]) return;
      used[id] = true;
      sorted.push(byId[id]);
    });
    rows.forEach(function (row) {
      if (used[row.item.id]) return;
      sorted.push(row);
    });
    return sorted;
  }

  function itemBodyText(item) {
    if (!item) return "";
    if (item.body != null && String(item.body) !== "") return String(item.body);
    if (item.why != null) return String(item.why);
    return "";
  }

  function setNotebookRearrangeMode(on) {
    if (!notebookView || !notebookNotesEl) return;
    notebookView.classList.toggle("is-rearranging", !!on);
    if (notebookRearrangeBtn) {
      notebookRearrangeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    qsa(".notebook-note[data-org-id]", notebookNotesEl).forEach(function (note) {
      note.draggable = !!on;
      note.classList.toggle("is-draggable", !!on);
      if (!on) {
        note.classList.remove("is-dragging", "is-drop-target");
      }
    });
    if (!on) {
      notebookDrag.note = null;
      notebookDrag.didReorder = false;
    }
  }

  function finishNotebookRearrange(settleNote) {
    if (!notebookView || !notebookView.classList.contains("is-rearranging")) {
      setNotebookRearrangeMode(false);
      return;
    }
    if (activeNotebookTag && notebookNotesEl) {
      var ids = [];
      qsa(".notebook-note[data-org-id]", notebookNotesEl).forEach(function (note) {
        var id = note.getAttribute("data-org-id");
        if (id) ids.push(id);
      });
      notebookOrderState[activeNotebookTag] = ids;
      scheduleSave();
    }
    setNotebookRearrangeMode(false);
    if (settleNote) {
      settleNote.classList.remove("is-dragging", "is-drop-target");
      settleNote.classList.add("is-settling");
      settleNote.addEventListener(
        "animationend",
        function () {
          settleNote.classList.remove("is-settling");
        },
        { once: true }
      );
    }
  }

  function getNotebookDragAfterElement(y) {
    var notes = qsa(
      ".notebook-note[data-org-id]:not(.is-dragging)",
      notebookNotesEl
    );
    var closest = { offset: Number.NEGATIVE_INFINITY, element: null };
    notes.forEach(function (child) {
      var box = child.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        closest = { offset: offset, element: child };
      }
    });
    return closest.element;
  }

  function clearNotebookDropTargets() {
    if (!notebookNotesEl) return;
    qsa(".notebook-note", notebookNotesEl).forEach(function (note) {
      note.classList.remove("is-drop-target");
    });
  }

  function setNotebookNoteCollapsed(note, collapsed) {
    if (!note) return;
    var id = note.getAttribute("data-org-id") || "";
    note.classList.toggle("is-collapsed", collapsed);
    var toggle = qs("[data-notebook-note-collapse]", note);
    if (toggle) {
      toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    }
    if (id) {
      if (collapsed) notebookCollapsedIds[id] = true;
      else delete notebookCollapsedIds[id];
    }
  }

  function renderNotebookNote(row) {
    var item = row.item;
    var bucket = row.bucket;
    var id = item.id || "";
    var title = item.title || id || "Untitled";
    var body = itemBodyText(item);
    var sources = Array.isArray(item.sources) ? item.sources : [];
    var collapsed = !!(id && notebookCollapsedIds[id]);

    var note = document.createElement("article");
    note.className = "notebook-note" + (collapsed ? " is-collapsed" : "");
    note.setAttribute("data-org-id", id);
    note.setAttribute("data-bucket", bucket);
    note.setAttribute("data-full-text", body);

    var header = document.createElement("div");
    header.className = "notebook-note__header";

    var collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.className = "notebook-note__collapse";
    collapseBtn.setAttribute("data-notebook-note-collapse", "");
    collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    collapseBtn.setAttribute("title", collapsed ? "Expand note" : "Collapse note");
    collapseBtn.setAttribute("aria-label", collapsed ? "Expand note" : "Collapse note");
    collapseBtn.innerHTML = '<span class="notebook-note__chevron" aria-hidden="true"></span>';

    var heading = document.createElement("h3");
    heading.className = "notebook-note__title";
    heading.innerHTML = linkifyNote(title);

    var copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "notebook-note__copy";
    copyBtn.setAttribute("data-notebook-note-copy", "");
    copyBtn.setAttribute("title", "Copy note");
    copyBtn.setAttribute("aria-label", "Copy note");
    copyBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy</span>';

    var deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "notebook-note__delete";
    deleteBtn.setAttribute("data-delete-item", "");
    deleteBtn.setAttribute("title", "Delete this idea");
    deleteBtn.setAttribute("aria-label", "Delete this idea");
    deleteBtn.textContent = "Delete";

    header.appendChild(collapseBtn);
    header.appendChild(heading);
    header.appendChild(copyBtn);
    header.appendChild(deleteBtn);

    var bodyEl = document.createElement("div");
    bodyEl.className = "notebook-note__body";
    bodyEl.innerHTML = noteBodyHtml(body || "");

    var meta = document.createElement("div");
    meta.className = "notebook-note__meta";
    var bits = [BUCKET_LABELS[bucket] || bucket];
    if (sources.length) bits.push(sources.join(", "));
    meta.textContent = bits.join(" · ");

    note.appendChild(header);
    note.appendChild(bodyEl);
    note.appendChild(meta);
    return note;
  }

  function openNotebook(tagName, folderLabel) {
    if (!notebookView || !notebookNotesEl) return;
    activeNotebookTag = tagName;
    activeNotebookFolderLabel = folderLabel || "";
    setNotebookRearrangeMode(false);

    if (notebookEmptyEl) notebookEmptyEl.hidden = true;
    if (notebookWorkspaceEl) notebookWorkspaceEl.hidden = false;
    if (notebookTitleEl) notebookTitleEl.textContent = tagName;
    if (notebookCrumbEl) {
      notebookCrumbEl.textContent = activeNotebookFolderLabel
        ? activeNotebookFolderLabel + " /"
        : "";
    }

    qsa(".notebook-nav", notebookFoldersEl).forEach(function (btn) {
      var active =
        String(btn.getAttribute("data-notebook-tag") || "").toLowerCase() ===
        String(tagName).toLowerCase();
      btn.classList.toggle("is-active", active);
    });

    notebookNotesEl.innerHTML = "";
    var rows = itemsForNotebookTag(tagName);
    if (!rows.length) {
      var empty = document.createElement("p");
      empty.className = "notebook__notes-empty";
      if (activeKindFilter === "task") {
        empty.textContent = "No task notes in this notebook.";
      } else if (activeKindFilter === "not-task") {
        empty.textContent = "No non-task notes in this notebook.";
      } else {
        empty.textContent = "No notes tagged with this notebook yet.";
      }
      notebookNotesEl.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      notebookNotesEl.appendChild(renderNotebookNote(row));
    });
  }

  function rebuildNotebookSidebar() {
    if (!notebookFoldersEl || !reviewLocked) return;
    syncFilterLayout();
    var available = collectAllTags();
    var availableMap = {};
    available.forEach(function (tag) {
      availableMap[tag.toLowerCase()] = tag;
    });
    var parsed = parseFilterGroups(filterLayoutState, availableMap);
    var groups = parsed.groups.slice();
    var used = parsed.used;
    var missing = [];
    available.forEach(function (tag) {
      if (!used[tag.toLowerCase()]) missing.push(tag);
    });
    if (missing.length) {
      if (!groups.length) {
        groups.push({ heading: "", tags: missing.slice() });
      } else {
        groups[groups.length - 1].tags = groups[groups.length - 1].tags.concat(missing);
      }
    }

    var prevActive = activeNotebookTag;
    var openFolders = {};
    qsa(".notebook-folder", notebookFoldersEl).forEach(function (folder, idx) {
      if (!folder.classList.contains("is-collapsed")) {
        openFolders[idx] = true;
      }
    });
    var hadFolders = qsa(".notebook-folder", notebookFoldersEl).length > 0;

    notebookFoldersEl.innerHTML = "";
    var untitledN = 0;
    groups.forEach(function (group, gIndex) {
      if (!group.tags || !group.tags.length) return;
      var named = String(group.heading || "").trim();
      if (!named) untitledN += 1;
      var labelInfo = notebookFolderLabel(named, untitledN);

      var folder = document.createElement("div");
      folder.className = "notebook-folder";
      folder.setAttribute("data-notebook-folder", String(gIndex));
      folder.setAttribute("data-notebook-folder-heading", named);
      if (hadFolders && !openFolders[gIndex]) {
        folder.classList.add("is-collapsed");
      }

      var head = document.createElement("div");
      head.className = "notebook-folder__head";
      head.setAttribute("data-notebook-folder-toggle", "");
      head.setAttribute(
        "title",
        folder.classList.contains("is-collapsed") ? "Expand folder" : "Collapse folder"
      );

      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "notebook-folder__toggle";
      toggle.setAttribute("data-notebook-folder-toggle", "");
      toggle.setAttribute("tabindex", "-1");
      toggle.setAttribute(
        "aria-expanded",
        folder.classList.contains("is-collapsed") ? "false" : "true"
      );
      toggle.setAttribute(
        "aria-label",
        (folder.classList.contains("is-collapsed") ? "Expand " : "Collapse ") + labelInfo.text
      );
      toggle.innerHTML =
        '<span class="notebook-folder__chevron" aria-hidden="true">▾</span>';

      var nameEl = document.createElement("span");
      nameEl.className = "notebook-folder__name";
      nameEl.setAttribute("data-notebook-folder-rename", "");
      nameEl.setAttribute("role", "button");
      nameEl.setAttribute("tabindex", "0");
      nameEl.setAttribute(
        "title",
        named ? "Click to rename" : "Click to name this folder"
      );
      nameEl.setAttribute(
        "aria-label",
        named ? "Rename folder " + named : "Name folder " + labelInfo.text
      );
      nameEl.textContent = labelInfo.text;

      head.appendChild(toggle);
      head.appendChild(nameEl);

      var list = document.createElement("ul");
      list.className = "notebook-folder__list";

      group.tags.forEach(function (tag) {
        var li = document.createElement("li");
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "notebook-nav";
        btn.setAttribute("data-notebook-tag", tag);
        btn.setAttribute("data-notebook-folder-label", labelInfo.text);
        btn.setAttribute("data-notebook-group", String(gIndex));
        btn.draggable = true;
        btn.setAttribute("title", "Drag to another folder to regroup");
        btn.innerHTML =
          '<svg class="notebook-nav__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' +
          '<span class="notebook-nav__label"></span>' +
          '<span class="notebook-nav__count"></span>';
        qs(".notebook-nav__label", btn).textContent = tag;
        qs(".notebook-nav__count", btn).textContent = String(countItemsForTag(tag));
        if (notebookEmptyUnderKindFilter(tag)) {
          btn.classList.add("is-disabled");
          btn.setAttribute("aria-disabled", "true");
          btn.setAttribute(
            "title",
            activeKindFilter === "task"
              ? "No task notes in this notebook"
              : "No non-task notes in this notebook"
          );
        } else {
          btn.setAttribute("aria-disabled", "false");
        }
        if (
          prevActive &&
          String(prevActive).toLowerCase() === String(tag).toLowerCase()
        ) {
          btn.classList.add("is-active");
        }
        li.appendChild(btn);
        list.appendChild(li);
      });

      folder.appendChild(head);
      folder.appendChild(list);
      notebookFoldersEl.appendChild(folder);
    });

    if (!groups.length) {
      var empty = document.createElement("p");
      empty.className = "muted";
      empty.style.padding = "0.5rem 0.65rem";
      empty.textContent = "No tags yet — add tags in Panels view.";
      notebookFoldersEl.appendChild(empty);
    }

    if (prevActive && viewMode === "notebook") {
      var stillExists = false;
      var activeBtn = null;
      qsa(".notebook-nav", notebookFoldersEl).forEach(function (btn) {
        if (
          String(btn.getAttribute("data-notebook-tag") || "").toLowerCase() ===
          String(prevActive).toLowerCase()
        ) {
          stillExists = true;
          activeBtn = btn;
        }
      });
      if (
        stillExists &&
        !(activeBtn && activeBtn.classList.contains("is-disabled"))
      ) {
        openNotebook(
          prevActive,
          activeBtn
            ? activeBtn.getAttribute("data-notebook-folder-label") || ""
            : activeNotebookFolderLabel
        );
      } else {
        clearNotebookSelection();
      }
    }
  }

  var kanbanStatusFilter = "";
  var kanbanWhenFilter = "";
  var kanbanDragId = "";
  var KANBAN_STATUSES = [
    { id: "todo", label: "Todo" },
    { id: "wip", label: "WIP" },
    { id: "done", label: "Done" },
    { id: "archived", label: "Done Archived" },
  ];
  var KANBAN_WHENS = [
    { id: "now", label: "Do now" },
    { id: "later", label: "Do later" },
    { id: "revisit", label: "Revisit task" },
  ];

  function taskWhen(item) {
    var when = String((item && item.when) || "").toLowerCase();
    if (when === "now" || when === "later" || when === "revisit") return when;
    return "";
  }

  function taskStatus(item) {
    var status = String((item && item.status) || "").toLowerCase();
    if (status === "wip" || status === "done" || status === "archived") return status;
    return "todo";
  }

  function itemIsBoardTask(item, bucket) {
    if (bucket === "tasks") return true;
    return isTaskTitle(item && item.title);
  }

  function collectBoardTasks() {
    var rows = [];
    if (!organizedState) return rows;
    BUCKET_KEYS.forEach(function (bucket) {
      (organizedState[bucket] || []).forEach(function (item) {
        if (!item || itemSourcesFullyDeleted(item)) return;
        if (!itemIsBoardTask(item, bucket)) return;
        rows.push({ bucket: bucket, item: item });
      });
    });
    return rows;
  }

  function taskLead(item) {
    var body = String((item && (item.body || item.why)) || "");
    var para = body.split(/\n{2,}/)[0] || "";
    para = para.replace(/\s+/g, " ").trim();
    if (para.length > 160) para = para.slice(0, 159).replace(/\s+$/, "") + "…";
    return para;
  }

  function setTaskBoardFields(id, patch) {
    var loc = findItemLocation(id);
    if (!loc) return;
    if (Object.prototype.hasOwnProperty.call(patch, "when")) {
      loc.item.when = taskWhen({ when: patch.when });
    }
    if (Object.prototype.hasOwnProperty.call(patch, "status")) {
      loc.item.status = taskStatus({ status: patch.status });
    }
    organizedState[loc.bucket][loc.index] = loc.item;
    scheduleSave();
    markReviewActivity();
    renderKanban(patch && patch.focus ? id : "");
  }

  function syncKanbanFilterUi(rows) {
    if (!kanbanView) return;
    var byStatus = { todo: 0, wip: 0, done: 0, archived: 0 };
    rows.forEach(function (row) {
      if (kanbanWhenFilter && taskWhen(row.item) !== kanbanWhenFilter) return;
      byStatus[taskStatus(row.item)] += 1;
    });
    qsa("[data-kanban-status]", kanbanView).forEach(function (btn) {
      var value = btn.getAttribute("data-kanban-status") || "";
      var on = value === kanbanStatusFilter;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      var label = btn.getAttribute("data-kanban-label") || "All";
      var count = value === ""
        ? byStatus.todo + byStatus.wip + byStatus.done + byStatus.archived
        : byStatus[value] || 0;
      btn.textContent = label + " " + count;
    });
    qsa("[data-kanban-when]", kanbanView).forEach(function (btn) {
      var value = btn.getAttribute("data-kanban-when") || "";
      var on = value === kanbanWhenFilter;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function renderKanban(focusId) {
    if (!kanbanView || viewMode !== "kanban") return;
    var board = qs("[data-kanban-board]", kanbanView);
    if (!board) return;
    var scroll = board.scrollLeft;
    var rows = collectBoardTasks();
    syncKanbanFilterUi(rows);
    var visible = kanbanStatusFilter
      ? KANBAN_STATUSES.filter(function (col) { return col.id === kanbanStatusFilter; })
      : KANBAN_STATUSES.slice();
    board.innerHTML = "";
    board.classList.toggle("is-single", visible.length === 1);
    var shown = 0;
    visible.forEach(function (col) {
      var cards = rows.filter(function (row) {
        if (taskStatus(row.item) !== col.id) return false;
        if (kanbanWhenFilter && taskWhen(row.item) !== kanbanWhenFilter) return false;
        return true;
      });
      shown += cards.length;
      board.appendChild(renderKanbanColumn(col, cards));
    });
    if (shown === 0) {
      board.innerHTML = "";
      board.classList.remove("is-single");
      var empty = document.createElement("p");
      empty.className = "kanban__empty";
      empty.textContent = rows.length === 0
        ? "No tasks yet. Tasks are the notes in Scattered."
        : "No tasks match this filter.";
      board.appendChild(empty);
    }
    board.scrollLeft = scroll;
    if (focusId) {
      var card = qs(
        '[data-kanban-card][data-org-id="' + String(focusId).replace(/"/g, "") + '"]',
        kanbanView
      );
      var select = card ? qs("[data-kanban-status-set]", card) : null;
      if (select) select.focus();
    }
  }

  function renderKanbanColumn(col, cards) {
    var section = document.createElement("section");
    section.className = "kanban__col kanban__col--" + col.id;
    section.setAttribute("data-kanban-column", col.id);
    var head = document.createElement("header");
    head.className = "kanban__col-head";
    var title = document.createElement("h2");
    title.textContent = col.label;
    var count = document.createElement("span");
    count.className = "kanban__col-count";
    count.textContent = String(cards.length);
    head.appendChild(title);
    head.appendChild(count);
    section.appendChild(head);
    var list = document.createElement("div");
    list.className = "kanban__cards";
    list.setAttribute("data-kanban-cards", col.id);
    if (!cards.length) {
      var none = document.createElement("p");
      none.className = "kanban__none";
      none.textContent = "Nothing here";
      list.appendChild(none);
    }
    cards.forEach(function (row) {
      list.appendChild(renderKanbanCard(row.item));
    });
    section.appendChild(list);
    return section;
  }

  function renderKanbanCard(item) {
    var id = String(item.id || "");
    var card = document.createElement("article");
    card.className = "kanban-card";
    card.draggable = true;
    card.setAttribute("data-kanban-card", "");
    card.setAttribute("data-org-id", id);
    var when = taskWhen(item);
    var status = taskStatus(item);
    if (when) card.setAttribute("data-when", when);
    card.setAttribute("data-status", status);

    var top = document.createElement("div");
    top.className = "kanban-card__top";
    var heading = document.createElement("h3");
    heading.textContent = String(item.title || id || "Untitled");
    top.appendChild(heading);
    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "kanban-card__icon";
    copy.setAttribute("data-kanban-copy", "");
    copy.title = "Copy full note text";
    copy.setAttribute("aria-label", "Copy full note text");
    var copyLabel = document.createElement("span");
    copyLabel.textContent = "Copy";
    copy.appendChild(copyLabel);
    top.appendChild(copy);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "kanban-card__icon kanban-card__icon--delete";
    del.setAttribute("data-delete-item", "");
    del.title = "Delete this idea";
    del.setAttribute("aria-label", "Delete this idea");
    del.textContent = "Delete";
    top.appendChild(del);
    card.appendChild(top);

    var lead = taskLead(item);
    if (lead) {
      var leadEl = document.createElement("p");
      leadEl.className = "kanban-card__lead";
      leadEl.textContent = lead;
      card.appendChild(leadEl);
    }

    var tags = normalizeTagList(item.tags);
    if (tags.length) {
      var tagRow = document.createElement("div");
      tagRow.className = "kanban-card__tags";
      tags.forEach(function (tag) {
        var chip = document.createElement("span");
        chip.className = "kanban-card__tag";
        chip.textContent = tag;
        tagRow.appendChild(chip);
      });
      card.appendChild(tagRow);
    }

    var whenRow = document.createElement("div");
    whenRow.className = "kanban-card__when";
    whenRow.setAttribute("role", "group");
    whenRow.setAttribute("aria-label", "When to do this task");
    KANBAN_WHENS.forEach(function (choice) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kanban-card__when-btn";
      btn.setAttribute("data-kanban-when-set", choice.id);
      var on = when === choice.id;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.textContent = choice.label;
      whenRow.appendChild(btn);
    });
    card.appendChild(whenRow);

    var statusLabel = document.createElement("label");
    statusLabel.className = "kanban-card__status";
    var statusName = document.createElement("span");
    statusName.textContent = "Status";
    var select = document.createElement("select");
    select.setAttribute("data-kanban-status-set", "");
    select.setAttribute("aria-label", "Task status");
    KANBAN_STATUSES.forEach(function (col) {
      var option = document.createElement("option");
      option.value = col.id;
      option.textContent = col.label;
      if (col.id === status) option.selected = true;
      select.appendChild(option);
    });
    statusLabel.appendChild(statusName);
    statusLabel.appendChild(select);
    card.appendChild(statusLabel);
    return card;
  }

  function refreshKanban() {
    if (viewMode === "kanban") renderKanban();
  }

  function setViewMode(mode) {
    if (!reviewLocked || !notebookView || !panelsView || !kanbanView) return;
    viewMode = mode === "notebook" || mode === "kanban" ? mode : "panels";
    var isNotebook = viewMode === "notebook";
    var isKanban = viewMode === "kanban";
    phase2Root.classList.toggle("is-notebook-mode", isNotebook);
    phase2Root.classList.toggle("is-kanban-mode", isKanban);
    panelsView.hidden = isNotebook || isKanban;
    notebookView.hidden = !isNotebook;
    kanbanView.hidden = !isKanban;

    qsa("[data-view-mode-btn]", phase2Root).forEach(function (btn) {
      var on = btn.getAttribute("data-view-mode-btn") === viewMode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });

    if (isNotebook) {
      qsa("[data-section-bucket].is-rearranging", phase2Root).forEach(function (section) {
        finishRearrange(section, null);
      });
      rebuildNotebookSidebar();
      if (activeNotebookTag) {
        openNotebook(activeNotebookTag, activeNotebookFolderLabel);
      }
    } else if (isKanban) {
      qsa("[data-section-bucket].is-rearranging", phase2Root).forEach(function (section) {
        finishRearrange(section, null);
      });
      setNotebookRearrangeMode(false);
      renderKanban();
    } else {
      setNotebookRearrangeMode(false);
      applyFilter();
    }
  }

  function copyNotebookAll() {
    if (!notebookNotesEl || !activeNotebookTag) return Promise.resolve();
    var partsPlain = [];
    var partsHtml = [];
    qsa(".notebook-note[data-org-id]", notebookNotesEl).forEach(function (note) {
      var titleEl = qs(".notebook-note__title", note);
      var title = titleEl ? titleEl.textContent : "";
      var body = note.getAttribute("data-full-text") || "";
      var payload = noteCopyPayload(title, body);
      if (payload.plain) partsPlain.push(payload.plain);
      if (payload.html) partsHtml.push(payload.html);
    });
    if (!partsPlain.length) return Promise.resolve();
    return copyRich(partsPlain.join("\n\n---\n\n"), partsHtml.join("<hr>"));
  }

  function mergeFilterGroupHeadings(left, right) {
    var a = String(left || "").trim();
    var b = String(right || "").trim();
    if (!a) return b;
    if (!b) return a;
    if (a.toLowerCase() === b.toLowerCase()) return a;
    return a + " + " + b;
  }

  function parseFilterGroups(layout, availableMap) {
    var groups = [];
    var heading = "";
    var tags = [];
    var used = {};

    function flush() {
      if (!tags.length) {
        heading = "";
        return;
      }
      groups.push({ heading: heading, tags: tags.slice() });
      heading = "";
      tags = [];
    }

    (layout || []).forEach(function (item) {
      if (!item || typeof item !== "object") return;
      if (item.type === "heading") {
        var headingName = String(item.name || "").trim();
        if (!headingName) return;
        if (!tags.length) {
          heading = headingName;
        } else if (!heading) {
          heading = headingName;
        }
        return;
      }
      if (item.type === "divider") {
        if (tags.length) flush();
        var after = String(item.heading || "").trim();
        if (after) heading = after;
        return;
      }
      if (item.type !== "tag") return;
      var name = String(item.name || "").trim();
      if (!name) return;
      var key = name.toLowerCase();
      if (availableMap) {
        if (!availableMap[key] || used[key]) return;
        used[key] = true;
        tags.push(availableMap[key]);
        return;
      }
      if (used[key]) return;
      used[key] = true;
      tags.push(name);
    });
    flush();

    return { groups: groups, used: used };
  }

  function layoutFromFilterGroups(groups) {
    var next = [];
    (groups || []).forEach(function (group) {
      if (!group || !group.tags || !group.tags.length) return;
      if (next.length) next.push({ type: "divider" });
      var heading = String(group.heading || "").trim();
      if (heading) next.push({ type: "heading", name: heading });
      group.tags.forEach(function (tag) {
        next.push({ type: "tag", name: tag });
      });
    });
    return next;
  }

  function syncFilterLayout() {
    var available = collectAllTags();
    var availableMap = {};
    available.forEach(function (tag) {
      availableMap[tag.toLowerCase()] = tag;
    });

    var parsed = parseFilterGroups(filterLayoutState, availableMap);
    var groups = parsed.groups;
    var used = parsed.used;

    var missing = [];
    available.forEach(function (tag) {
      if (!used[tag.toLowerCase()]) missing.push(tag);
    });
    missing.sort(function (a, b) {
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
    if (missing.length) {
      if (!groups.length) {
        groups.push({ heading: "", tags: missing.slice() });
      } else {
        groups[groups.length - 1].tags = groups[groups.length - 1].tags.concat(missing);
      }
    }

    filterLayoutState = layoutFromFilterGroups(groups);
  }

  function insertFilterDividerAt(index) {
    syncFilterLayout();
    var at = Math.max(0, Math.min(index, filterLayoutState.length));
    if (filterLayoutState[at] && filterLayoutState[at].type === "divider") return;
    if (at > 0 && filterLayoutState[at - 1] && filterLayoutState[at - 1].type === "divider") return;

    var leftTags = 0;
    for (var i = at - 1; i >= 0; i--) {
      if (filterLayoutState[i].type === "divider") break;
      if (filterLayoutState[i].type === "tag") leftTags += 1;
    }
    var rightTags = 0;
    for (var j = at; j < filterLayoutState.length; j++) {
      if (filterLayoutState[j].type === "divider") break;
      if (filterLayoutState[j].type === "tag") rightTags += 1;
    }
    if (!leftTags || !rightTags) return;

    filterLayoutState.splice(at, 0, { type: "divider" });
    rebuildFilterBar();
    scheduleSave();
  }

  function removeFilterDividerAt(index) {
    syncFilterLayout();
    if (!filterLayoutState[index] || filterLayoutState[index].type !== "divider") return;

    var parsed = parseFilterGroups(filterLayoutState, null);
    var groups = parsed.groups;
    var boundary = -1;
    var cursor = 0;
    for (var g = 0; g < groups.length - 1; g++) {
      var group = groups[g];
      if (group.heading) cursor += 1;
      cursor += group.tags.length;
      if (cursor === index) {
        boundary = g;
        break;
      }
      cursor += 1; // divider
    }
    if (boundary < 0) {
      filterLayoutState.splice(index, 1);
      rebuildFilterBar();
      scheduleSave();
      return;
    }

    var left = groups[boundary];
    var right = groups[boundary + 1];
    groups.splice(boundary, 2, {
      heading: mergeFilterGroupHeadings(left.heading, right.heading),
      tags: left.tags.concat(right.tags),
    });
    filterLayoutState = layoutFromFilterGroups(groups);
    rebuildFilterBar();
    scheduleSave();
  }

  function setFilterGroupHeadingAt(groupIndex, nextHeading) {
    syncFilterLayout();
    var parsed = parseFilterGroups(filterLayoutState, null);
    var groups = parsed.groups;
    if (groupIndex < 0 || groupIndex >= groups.length) return;
    groups[groupIndex].heading = String(nextHeading || "").trim();
    filterLayoutState = layoutFromFilterGroups(groups);
    rebuildFilterBar();
    scheduleSave();
  }

  function editFilterGroupHeading(groupIndex, currentHeading) {
    var current = String(currentHeading || "").trim();
    var message = current
      ? "Rename group heading (leave empty to remove):"
      : "Name this filter group:";
    var next = window.prompt(message, current);
    if (next === null) return;
    setFilterGroupHeadingAt(groupIndex, next);
  }

  var notebookFolderRename = {
    folder: null,
    input: null,
    committed: false,
  };

  function notebookFolderDisplayLabel(folderEl) {
    var named = String(folderEl.getAttribute("data-notebook-folder-heading") || "").trim();
    if (named) return { text: named, untitled: false };
    var untitledIndex = 0;
    var found = { text: "Untitled #1", untitled: true };
    qsa(".notebook-folder", notebookFoldersEl).forEach(function (el) {
      if (String(el.getAttribute("data-notebook-folder-heading") || "").trim()) return;
      untitledIndex += 1;
      if (el === folderEl) found = notebookFolderLabel("", untitledIndex);
    });
    return found;
  }

  function restoreNotebookFolderNameEl(folderEl, replaceEl) {
    if (!folderEl || !replaceEl) return;
    var labelInfo = notebookFolderDisplayLabel(folderEl);
    var named = !labelInfo.untitled;
    var nameEl = document.createElement("span");
    nameEl.className = "notebook-folder__name";
    nameEl.setAttribute("data-notebook-folder-rename", "");
    nameEl.setAttribute("role", "button");
    nameEl.setAttribute("tabindex", "0");
    nameEl.setAttribute(
      "title",
      named ? "Click to rename" : "Click to name this folder"
    );
    nameEl.setAttribute(
      "aria-label",
      named ? "Rename folder " + labelInfo.text : "Name folder " + labelInfo.text
    );
    nameEl.textContent = labelInfo.text;
    replaceEl.replaceWith(nameEl);
    folderEl.classList.remove("is-renaming");
  }

  function commitNotebookFolderRename() {
    if (notebookFolderRename.committed) return;
    var folder = notebookFolderRename.folder;
    var input = notebookFolderRename.input;
    if (!folder || !input) return;
    notebookFolderRename.committed = true;
    var groupIndex = parseInt(folder.getAttribute("data-notebook-folder") || "-1", 10);
    var next = String(input.value || "").trim();
    var prev = String(folder.getAttribute("data-notebook-folder-heading") || "").trim();
    notebookFolderRename.folder = null;
    notebookFolderRename.input = null;
    if (isNaN(groupIndex) || groupIndex < 0 || next === prev) {
      restoreNotebookFolderNameEl(folder, input);
      notebookFolderRename.committed = false;
      return;
    }
    setFilterGroupHeadingAt(groupIndex, next);
    notebookFolderRename.committed = false;
  }

  function abortNotebookFolderRename() {
    var folder = notebookFolderRename.folder;
    var input = notebookFolderRename.input;
    if (!folder || !input) return;
    notebookFolderRename.committed = true;
    notebookFolderRename.folder = null;
    notebookFolderRename.input = null;
    restoreNotebookFolderNameEl(folder, input);
    notebookFolderRename.committed = false;
  }

  function beginNotebookFolderRename(folderEl) {
    if (!folderEl || folderEl.classList.contains("is-renaming")) return;
    if (notebookFolderRename.folder && notebookFolderRename.folder !== folderEl) {
      commitNotebookFolderRename();
    }
    var nameEl = qs("[data-notebook-folder-rename]", folderEl);
    if (!nameEl) return;
    var current = String(folderEl.getAttribute("data-notebook-folder-heading") || "").trim();
    var input = document.createElement("input");
    input.type = "text";
    input.className = "notebook-folder__input";
    input.setAttribute("data-notebook-folder-input", "");
    input.value = current;
    input.setAttribute("aria-label", "Folder name");
    input.maxLength = 80;
    input.placeholder = "Folder name";
    folderEl.classList.add("is-renaming");
    nameEl.replaceWith(input);
    notebookFolderRename.folder = folderEl;
    notebookFolderRename.input = input;
    notebookFolderRename.committed = false;
    input.focus();
    input.select();

    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        ev.stopPropagation();
        commitNotebookFolderRename();
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        abortNotebookFolderRename();
      }
    });

    input.addEventListener("blur", function () {
      if (notebookFolderRename.input === input) {
        commitNotebookFolderRename();
      }
    });

    input.addEventListener("click", function (ev) {
      ev.stopPropagation();
    });
    input.addEventListener("mousedown", function (ev) {
      ev.stopPropagation();
    });
  }

  function toggleNotebookFolder(folder) {
    if (!folder || folder.classList.contains("is-renaming")) return;
    var willCollapse = !folder.classList.contains("is-collapsed");
    folder.classList.toggle("is-collapsed", willCollapse);
    var head = qs(".notebook-folder__head", folder);
    var toggleBtn = qs(".notebook-folder__toggle", folder);
    if (head) {
      head.setAttribute(
        "title",
        willCollapse ? "Expand folder" : "Collapse folder"
      );
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", willCollapse ? "false" : "true");
    }
  }

  function clearNotebookTagDropIndicators() {
    if (!notebookFoldersEl) return;
    qsa(".notebook-folder.is-drop-target, .notebook-nav.is-drop-before, .notebook-nav.is-drop-after", notebookFoldersEl).forEach(function (el) {
      el.classList.remove("is-drop-target", "is-drop-before", "is-drop-after");
    });
  }

  function getNotebookTagInsertIndex(folderEl, clientY) {
    var list = qs(".notebook-folder__list", folderEl);
    if (!list) return 0;
    var items = qsa(".notebook-nav[data-notebook-tag]:not(.is-dragging)", list);
    for (var i = 0; i < items.length; i++) {
      var box = items[i].getBoundingClientRect();
      if (clientY < box.top + box.height / 2) return i;
    }
    return items.length;
  }

  function resolveNotebookTagDrop(clientY, targetEl) {
    if (!targetEl || !notebookFoldersEl) return null;
    var folder = targetEl.closest(".notebook-folder");
    if (!folder || !notebookFoldersEl.contains(folder)) return null;
    var groupIndex = parseInt(folder.getAttribute("data-notebook-folder") || "-1", 10);
    if (isNaN(groupIndex) || groupIndex < 0) return null;

    var onHead = !!targetEl.closest(".notebook-folder__head");
    var insertAt;
    if (onHead || folder.classList.contains("is-collapsed")) {
      var list = qs(".notebook-folder__list", folder);
      insertAt = list
        ? qsa(".notebook-nav[data-notebook-tag]:not(.is-dragging)", list).length
        : 0;
    } else {
      insertAt = getNotebookTagInsertIndex(folder, clientY);
    }
    return { groupIndex: groupIndex, insertAt: insertAt, folder: folder };
  }

  function moveNotebookTag(tagName, toGroupIndex, insertAt) {
    var tagKey = String(tagName || "").trim().toLowerCase();
    if (!tagKey) return false;

    syncFilterLayout();
    var parsed = parseFilterGroups(filterLayoutState, null);
    var groups = parsed.groups.map(function (group) {
      return {
        heading: group.heading,
        tags: group.tags.slice(),
      };
    });

    var fromGroup = -1;
    var fromIndex = -1;
    var tagCanonical = tagName;
    for (var g = 0; g < groups.length; g++) {
      for (var t = 0; t < groups[g].tags.length; t++) {
        if (String(groups[g].tags[t]).toLowerCase() === tagKey) {
          fromGroup = g;
          fromIndex = t;
          tagCanonical = groups[g].tags[t];
          break;
        }
      }
      if (fromGroup >= 0) break;
    }
    if (fromGroup < 0) return false;
    if (toGroupIndex < 0 || toGroupIndex >= groups.length) return false;

    var insert = Math.max(0, Math.min(insertAt, groups[toGroupIndex].tags.length));
    if (fromGroup === toGroupIndex) {
      if (insert === fromIndex || insert === fromIndex + 1) {
        return false;
      }
      groups[fromGroup].tags.splice(fromIndex, 1);
      if (insert > fromIndex) insert -= 1;
      groups[toGroupIndex].tags.splice(insert, 0, tagCanonical);
    } else {
      groups[fromGroup].tags.splice(fromIndex, 1);
      insert = Math.max(0, Math.min(insert, groups[toGroupIndex].tags.length));
      groups[toGroupIndex].tags.splice(insert, 0, tagCanonical);
      if (!groups[fromGroup].tags.length) {
        groups.splice(fromGroup, 1);
      }
    }

    filterLayoutState = layoutFromFilterGroups(groups);
    rebuildFilterBar();
    scheduleSave();
    return true;
  }

  function moveFilterItem(fromIndex, toIndex) {
    if (fromIndex < 0 || fromIndex >= filterLayoutState.length) return;
    var item = filterLayoutState[fromIndex];
    if (!item || (item.type !== "tag" && item.type !== "divider")) return;

    var next = filterLayoutState.slice();
    next.splice(fromIndex, 1);
    var insertAt = toIndex;
    if (fromIndex < toIndex) insertAt -= 1;
    insertAt = Math.max(0, Math.min(insertAt, next.length));

    // Keep headings anchored to the start of their tag group.
    if (item.type === "tag" && next[insertAt] && next[insertAt].type === "heading") {
      insertAt += 1;
    }
    if (item.type === "divider") {
      if (next[insertAt] && next[insertAt].type === "divider") {
        rebuildFilterBar();
        return;
      }
      if (insertAt > 0 && next[insertAt - 1] && next[insertAt - 1].type === "divider") {
        rebuildFilterBar();
        return;
      }
      if (next[insertAt] && next[insertAt].type === "heading") {
        rebuildFilterBar();
        return;
      }
    }

    next.splice(insertAt, 0, item);
    filterLayoutState = next;
    rebuildFilterBar();
    scheduleSave();
  }

  function getFilterDropIndex(bar, x, y) {
    var items = qsa("[data-filter-index]:not(.is-dragging)", bar);
    if (!items.length) return 0;
    for (var i = 0; i < items.length; i++) {
      var box = items[i].getBoundingClientRect();
      var index = parseInt(items[i].getAttribute("data-filter-index") || "0", 10);
      if (y < box.top) {
        return index;
      }
      if (y <= box.bottom) {
        if (x < box.left + box.width / 2) {
          return index;
        }
      }
    }
    return filterLayoutState.length;
  }

  function closeAllFilterMenus(exceptWrap) {
    qsa("[data-filter-menu-wrap]", phase2Root).forEach(function (wrap) {
      if (exceptWrap && wrap === exceptWrap) return;
      var toggle = qs("[data-filter-menu-toggle]", wrap);
      var menu = qs("[data-filter-menu]", wrap);
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (menu) menu.hidden = true;
      wrap.classList.remove("is-open");
    });
  }

  function rebuildFilterBar() {
    var bar = qs("[data-tag-filter]", phase2Root);
    if (!bar) return;
    syncFilterLayout();
    bar.innerHTML = "";

    var tags = collectAllTags();
    if (!tags.length) {
      bar.hidden = true;
      activeFilterTag = "";
      filterLayoutState = [];
      return;
    }
    bar.hidden = false;

    if (activeFilterTag && tags.every(function (t) {
      return t.toLowerCase() !== activeFilterTag.toLowerCase();
    })) {
      activeFilterTag = "";
    }

    var label = document.createElement("span");
    label.className = "tag-filter__label";
    label.textContent = "Filter";
    bar.appendChild(label);

    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "tag-filter__chip";
    allBtn.setAttribute("data-filter-tag", "");
    allBtn.textContent = "All";
    allBtn.classList.toggle("is-active", !activeFilterTag);
    allBtn.setAttribute("aria-pressed", !activeFilterTag ? "true" : "false");
    allBtn.addEventListener("click", function () {
      activeFilterTag = "";
      rebuildFilterBar();
      applyFilter();
    });
    bar.appendChild(allBtn);

    var cluster = null;
    var clusterBody = null;
    var groupIndex = -1;
    var currentClusterHeading = "";

    function startCluster(headingName, gIndex) {
      groupIndex = gIndex;
      currentClusterHeading = String(headingName || "").trim();
      cluster = document.createElement("div");
      cluster.className = "tag-filter__cluster";
      cluster.setAttribute("data-filter-group", String(gIndex));

      var headingRow = document.createElement("div");
      headingRow.className = "tag-filter__heading-row";

      var headingBtn = document.createElement("button");
      headingBtn.type = "button";
      headingBtn.className = "tag-filter__heading";
      headingBtn.setAttribute("data-filter-heading", "");
      headingBtn.setAttribute("data-filter-group", String(gIndex));
      if (currentClusterHeading) {
        headingBtn.textContent = currentClusterHeading;
        headingBtn.classList.add("is-named");
        headingBtn.setAttribute("title", "Rename or clear group heading");
        headingBtn.setAttribute(
          "aria-label",
          "Group heading: " + currentClusterHeading + ". Click to rename or remove."
        );
      } else {
        headingBtn.classList.add("is-placeholder");
        headingBtn.setAttribute("title", "Name this filter group");
        headingBtn.setAttribute("aria-label", "Name this filter group");
        headingBtn.innerHTML =
          '<svg class="tag-filter__heading-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>' +
          '<span class="tag-filter__heading-label">Name group</span>';
        headingBtn.addEventListener("focus", function () {
          headingBtn.classList.add("is-active");
        });
        headingBtn.addEventListener("blur", function () {
          headingBtn.classList.remove("is-active");
        });
      }
      var headingValue = currentClusterHeading;
      headingBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        editFilterGroupHeading(gIndex, headingValue);
      });
      if (!currentClusterHeading) {
        headingRow.addEventListener("click", function (e) {
          if (e.target.closest(".tag-filter__heading")) return;
          e.preventDefault();
          e.stopPropagation();
          headingBtn.click();
        });
      }
      headingRow.appendChild(headingBtn);

      if (currentClusterHeading) {
        var clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "tag-filter__heading-clear";
        clearBtn.setAttribute("title", "Remove group heading");
        clearBtn.setAttribute("aria-label", "Remove group heading");
        clearBtn.textContent = "×";
        clearBtn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          setFilterGroupHeadingAt(gIndex, "");
        });
        headingRow.appendChild(clearBtn);
      }

      cluster.appendChild(headingRow);

      clusterBody = document.createElement("div");
      clusterBody.className = "tag-filter__cluster-tags";
      cluster.appendChild(clusterBody);
      bar.appendChild(cluster);
    }

    filterLayoutState.forEach(function (item, index) {
      if (item.type === "heading") {
        startCluster(item.name, groupIndex + 1);
        return;
      }

      if (item.type === "divider") {
        cluster = null;
        clusterBody = null;
        currentClusterHeading = "";
        var divider = document.createElement("button");
        divider.type = "button";
        divider.className = "tag-filter__divider";
        divider.setAttribute("data-filter-divider", "");
        divider.setAttribute("data-filter-index", String(index));
        divider.setAttribute("title", "Drag to reorder · click to remove");
        divider.setAttribute("aria-label", "Divider: drag to reorder, click to remove");
        divider.draggable = true;
        divider.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (filterDrag.didDrag) {
            filterDrag.didDrag = false;
            return;
          }
          removeFilterDividerAt(index);
        });
        bar.appendChild(divider);
        return;
      }

      if (item.type !== "tag") return;

      if (!clusterBody) {
        startCluster("", groupIndex + 1);
      }

      var group = document.createElement("div");
      group.className = "tag-filter__group";
      group.setAttribute("data-filter-index", String(index));
      group.setAttribute("data-filter-tag", item.name);
      group.setAttribute("role", "button");
      group.setAttribute("tabindex", "0");
      group.draggable = true;

      var btn = document.createElement("span");
      btn.className = "tag-filter__chip";
      btn.textContent = item.name;
      var active = activeFilterTag.toLowerCase() === String(item.name).toLowerCase();
      group.classList.toggle("is-active", active);
      group.setAttribute("aria-pressed", active ? "true" : "false");
      group.setAttribute("aria-label", "Filter by " + item.name);

      function activateTagFilter() {
        if (filterDrag.didDrag) {
          filterDrag.didDrag = false;
          return;
        }
        activeFilterTag = item.name;
        rebuildFilterBar();
        applyFilter();
      }

      group.addEventListener("click", function (e) {
        if (e.target.closest("[data-filter-menu-wrap]")) return;
        activateTagFilter();
      });
      group.addEventListener("keydown", function (e) {
        if (e.target.closest("[data-filter-menu-wrap]")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activateTagFilter();
        }
      });

      group.appendChild(btn);
      var menuWrap = document.createElement("div");
      menuWrap.className = "tag-filter__menu-wrap";
      menuWrap.setAttribute("data-filter-menu-wrap", "");

      var menuToggle = document.createElement("button");
      menuToggle.type = "button";
      menuToggle.className = "tag-filter__menu-toggle";
      menuToggle.setAttribute("data-filter-menu-toggle", "");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-haspopup", "menu");
      menuToggle.setAttribute("title", "Tag options");
      menuToggle.setAttribute("aria-label", "Options for " + item.name);
      menuToggle.innerHTML =
        '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

      var menu = document.createElement("div");
      menu.className = "tag-filter__menu";
      menu.setAttribute("data-filter-menu", "");
      menu.setAttribute("role", "menu");
      menu.hidden = true;

      function addDividerArrowOption(side, label, svgPath) {
        var option = document.createElement("button");
        option.type = "button";
        option.className = "tag-filter__menu-option tag-filter__menu-option--arrow";
        option.setAttribute("data-filter-divider-side", side);
        option.setAttribute("role", "menuitem");
        option.setAttribute("aria-label", label);
        option.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="' +
          svgPath +
          '"/></svg><span>' +
          label +
          "</span>";
        option.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          closeAllFilterMenus();
          insertFilterDividerAt(side === "left" ? index : index + 1);
        });
        menu.appendChild(option);
      }

      addDividerArrowOption("left", "Add divider left", "M19 12H5M11 6l-6 6 6 6");
      addDividerArrowOption("right", "Add divider right", "M5 12h14M13 6l6 6-6 6");

      var separator = document.createElement("div");
      separator.className = "tag-filter__menu-separator";
      separator.setAttribute("role", "separator");
      menu.appendChild(separator);

      var headingOption = document.createElement("button");
      headingOption.type = "button";
      headingOption.className = "tag-filter__menu-option";
      headingOption.setAttribute("role", "menuitem");
      var menuHeading = currentClusterHeading;
      var thisGroupIndex = groupIndex;
      headingOption.textContent = menuHeading ? "Rename group heading" : "Name group";
      headingOption.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        closeAllFilterMenus();
        editFilterGroupHeading(thisGroupIndex, menuHeading);
      });
      menu.appendChild(headingOption);

      if (menuHeading) {
        var removeHeadingOption = document.createElement("button");
        removeHeadingOption.type = "button";
        removeHeadingOption.className = "tag-filter__menu-option";
        removeHeadingOption.setAttribute("role", "menuitem");
        removeHeadingOption.textContent = "Remove group heading";
        removeHeadingOption.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          closeAllFilterMenus();
          setFilterGroupHeadingAt(thisGroupIndex, "");
        });
        menu.appendChild(removeHeadingOption);
      }

      var separator2 = document.createElement("div");
      separator2.className = "tag-filter__menu-separator";
      separator2.setAttribute("role", "separator");
      menu.appendChild(separator2);

      var deleteOption = document.createElement("button");
      deleteOption.type = "button";
      deleteOption.className = "tag-filter__menu-option tag-filter__menu-option--danger";
      deleteOption.setAttribute("role", "menuitem");
      deleteOption.textContent = "Delete tag";
      deleteOption.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        closeAllFilterMenus();
        var tagLabel = item.name;
        if (!window.confirm('Delete tag "' + tagLabel + '" from all cards?')) {
          return;
        }
        deleteTagFromAllCards(tagLabel);
      });
      menu.appendChild(deleteOption);

      menuToggle.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var willOpen = menu.hidden;
        closeAllFilterMenus(willOpen ? menuWrap : null);
        menu.hidden = !willOpen;
        menuToggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
        menuWrap.classList.toggle("is-open", willOpen);
      });

      menuWrap.appendChild(menuToggle);
      menuWrap.appendChild(menu);
      group.appendChild(menuWrap);
      clusterBody.appendChild(group);
    });

    if (viewMode === "notebook") {
      rebuildNotebookSidebar();
    }
  }

  function applyFilter() {
    qsa(".item-card[data-org-id]", phase2Root).forEach(function (card) {
      var tagOk = true;
      if (activeFilterTag) {
        var tags = [];
        try {
          tags = JSON.parse(card.getAttribute("data-tags") || "[]");
        } catch (err) {
          tags = [];
        }
        tagOk = normalizeTagList(tags).some(function (tag) {
          return tag.toLowerCase() === activeFilterTag.toLowerCase();
        });
      }
      card.hidden = !(tagOk && cardMatchesKind(card));
    });
    refreshKanban();
  }

  function syncBucketCounts() {
    if (!organizedState) return;
    BUCKET_KEYS.forEach(function (bucket) {
      var el = qs('[data-bucket-count="' + bucket + '"]');
      if (!el) return;
      var count = (organizedState[bucket] || []).filter(function (item) {
        return !itemSourcesFullyDeleted(item);
      }).length;
      el.textContent = String(count);
    });
  }

  function deleteOrganizedItem(id) {
    if (!id || !organizedState) return;
    var loc = findItemLocation(id);
    if (!loc) return;
    var title = String(loc.item.title || id).replace(/\s+/g, " ").trim();
    if (title.length > 80) title = title.slice(0, 79).replace(/\s+$/, "") + "…";
    var message = isSnapshotView
      ? "This removes the idea from this snapshot only."
      : "It stays out of every phase. The original note file is kept.";
    askUserConfirm({
      title: isSnapshotView ? "Delete this idea from this snapshot?" : "Delete this idea?",
      preview: title,
      message: message,
      confirmLabel: "Delete",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      var current = findItemLocation(id);
      if (!current || !organizedState) return;
      organizedState[current.bucket].splice(current.index, 1);
      qsa('[data-org-id="' + id.replace(/"/g, "") + '"]').forEach(function (el) {
        el.remove();
      });
      if (suggestionsState && suggestionsState.items && suggestionsState.items[id]) {
        delete suggestionsState.items[id];
        scheduleSuggestionsSave();
      }
      syncEmptyState(current.bucket);
      rebuildFilterBar();
      applyFilter();
      if (reviewLocked && notebookNotesEl) {
        rebuildNotebookSidebar();
        if (activeNotebookTag && !qsa(".notebook-note", notebookNotesEl).length) {
          openNotebook(activeNotebookTag, activeNotebookFolderLabel);
        }
      }
      if (saveTimer) clearTimeout(saveTimer);
      saveOrganized(true);
    });
  }

  function syncEmptyState(bucket) {
    var section = qs('[data-section-bucket="' + bucket + '"]', phase2Root);
    if (!section) return;
    var empty = qs('[data-empty-bucket="' + bucket + '"]', section);
    var list = qs('[data-bucket-list="' + bucket + '"]', section);
    var count = list ? qsa(".item-card", list).length : 0;
    if (empty) {
      empty.hidden = count > 0;
    }
    syncBucketCounts();
  }

  function renderTagChips(card, tags) {
    var list = qs("[data-tag-list]", card);
    if (!list) return;
    list.innerHTML = "";
    normalizeTagList(tags).forEach(function (tag) {
      var chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.setAttribute("data-tag", tag);

      var label = document.createElement("span");
      label.className = "tag-chip__label";
      label.textContent = tag;

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "tag-chip__remove";
      remove.setAttribute("data-remove-tag", tag);
      remove.setAttribute("aria-label", "Remove tag " + tag);
      remove.textContent = "×";

      chip.appendChild(label);
      chip.appendChild(remove);
      list.appendChild(chip);
    });
  }

  function closeAllMoveMenus(exceptWrap) {
    qsa("[data-move-wrap]", phase2Root).forEach(function (wrap) {
      if (exceptWrap && wrap === exceptWrap) return;
      var toggle = qs("[data-move-toggle]", wrap);
      var menu = qs("[data-move-menu]", wrap);
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (menu) menu.hidden = true;
    });
  }

  function renderMoveMenu(card, bucket) {
    var wrap = qs("[data-move-wrap]", card);
    if (!wrap) return;
    wrap.innerHTML = "";

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "item-card__more-toggle";
    toggle.setAttribute("data-move-toggle", "");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.setAttribute("title", "More actions");
    toggle.setAttribute("aria-label", "More actions");
    toggle.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="12" cy="19" r="1.75"/></svg>';

    var menu = document.createElement("div");
    menu.className = "item-card__more-menu";
    menu.setAttribute("data-move-menu", "");
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    var label = document.createElement("div");
    label.className = "item-card__more-label";
    label.setAttribute("role", "presentation");
    label.textContent = "Move to";
    menu.appendChild(label);

    BUCKET_KEYS.forEach(function (key) {
      if (key === bucket) return;
      var option = document.createElement("button");
      option.type = "button";
      option.className = "item-card__more-option";
      option.setAttribute("data-move-to", key);
      option.setAttribute("role", "menuitem");
      option.textContent = BUCKET_LABELS[key] || key;
      menu.appendChild(option);
    });

    wrap.appendChild(toggle);
    wrap.appendChild(menu);
  }

  function moveCardDom(card, toBucket) {
    var list = qs('[data-bucket-list="' + toBucket + '"]', phase2Root);
    if (!list) return;
    var fromBucket = card.getAttribute("data-bucket") || "";
    list.appendChild(card);
    card.setAttribute("data-bucket", toBucket);
    renderMoveMenu(card, toBucket);
    syncEmptyState(fromBucket);
    syncEmptyState(toBucket);
  }

  function moveItem(id, toBucket) {
    var loc = findItemLocation(id);
    if (!loc || loc.bucket === toBucket) return;
    var item = adaptItemForBucket(loc.item, toBucket);
    organizedState[loc.bucket].splice(loc.index, 1);
    organizedState[toBucket].push(item);

    var card = qs('[data-org-id="' + id.replace(/"/g, "") + '"]', phase2Root);
    if (card) {
      moveCardDom(card, toBucket);
    }
    scheduleSave();
    markReviewActivity();
    refreshKanban();
  }

  function setItemTags(id, tags) {
    var loc = findItemLocation(id);
    if (!loc) return;
    var nextTags = normalizeTagList(tags);
    loc.item.tags = nextTags;
    organizedState[loc.bucket][loc.index] = loc.item;

    var card = qs('[data-org-id="' + id.replace(/"/g, "") + '"]', phase2Root);
    if (card) {
      card.setAttribute("data-tags", JSON.stringify(nextTags));
      renderTagChips(card, nextTags);
    }
    rebuildFilterBar();
    applyFilter();
    scheduleSave();
  }

  function addTagToItem(id, tagName) {
    var loc = findItemLocation(id);
    if (!loc) return;
    var tags = normalizeTagList(loc.item.tags);
    var name = String(tagName || "").trim();
    if (!name) return;
    if (tags.some(function (t) { return t.toLowerCase() === name.toLowerCase(); })) {
      return;
    }
    tags.push(name);
    setItemTags(id, tags);
  }

  function removeTagFromItem(id, tagName) {
    var loc = findItemLocation(id);
    if (!loc) return;
    var next = normalizeTagList(loc.item.tags).filter(function (t) {
      return t.toLowerCase() !== String(tagName || "").toLowerCase();
    });
    setItemTags(id, next);
  }

  function deleteTagFromAllCards(tagName) {
    var name = String(tagName || "").trim();
    if (!name || !organizedState) return;
    var key = name.toLowerCase();
    var changed = false;

    BUCKET_KEYS.forEach(function (bucket) {
      (organizedState[bucket] || []).forEach(function (item, index) {
        var tags = normalizeTagList(item.tags);
        var next = tags.filter(function (t) {
          return t.toLowerCase() !== key;
        });
        if (next.length === tags.length) return;
        item.tags = next;
        organizedState[bucket][index] = item;
        changed = true;

        var card = qs('[data-org-id="' + String(item.id).replace(/"/g, "") + '"]', phase2Root);
        if (card) {
          card.setAttribute("data-tags", JSON.stringify(next));
          renderTagChips(card, next);
        }
      });
    });

    if (!changed) return;

    if (activeFilterTag && activeFilterTag.toLowerCase() === key) {
      activeFilterTag = "";
    }
    rebuildFilterBar();
    applyFilter();
    scheduleSave();
  }

  var dragState = {
    section: null,
    card: null,
    didReorder: false,
  };

  function sectionCards(section) {
    return qsa(".item-card[data-org-id]", section);
  }

  function setCollapsed(section, collapsed) {
    section.classList.toggle("is-collapsed", collapsed);
    var toggle = qs("[data-collapse-toggle]", section);
    if (toggle) {
      toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    }
  }

  function syncBucketOrderFromDom(bucket) {
    var list = qs('[data-bucket-list="' + bucket + '"]', phase2Root);
    if (!list || !organizedState) return;
    var byId = {};
    (organizedState[bucket] || []).forEach(function (item) {
      byId[item.id] = item;
    });
    var next = [];
    qsa(".item-card[data-org-id]", list).forEach(function (card) {
      var id = card.getAttribute("data-org-id");
      if (id && byId[id]) {
        next.push(byId[id]);
      }
    });
    organizedState[bucket] = next;
  }

  function clearDropTargets(section) {
    sectionCards(section).forEach(function (card) {
      card.classList.remove("is-drop-target");
    });
  }

  function finishRearrange(section, settleCard) {
    if (!section) return;
    var bucket = section.getAttribute("data-section-bucket") || "";
    var wasActive = section.classList.contains("is-rearranging");
    setRearrangeMode(section, false);
    if (!wasActive) return;

    if (bucket) {
      syncBucketOrderFromDom(bucket);
      scheduleSave();
    }

    if (settleCard) {
      settleCard.classList.remove("is-dragging", "is-drop-target");
      settleCard.classList.add("is-settling");
      settleCard.addEventListener(
        "animationend",
        function () {
          settleCard.classList.remove("is-settling");
        },
        { once: true }
      );
    }
  }

  function setRearrangeMode(section, on) {
    if (!section) return;
    if (!on && section.classList.contains("is-rearranging") === false) {
      return;
    }

    section.classList.toggle("is-rearranging", on);
    var toggle = qs("[data-rearrange-toggle]", section);
    if (toggle) {
      toggle.setAttribute("aria-pressed", on ? "true" : "false");
    }

    sectionCards(section).forEach(function (card) {
      card.draggable = !!on;
      card.classList.toggle("is-draggable", !!on);
      if (!on) {
        card.classList.remove("is-dragging", "is-drop-target");
      }
    });

    if (!on && dragState.section === section) {
      dragState.section = null;
      dragState.card = null;
      dragState.didReorder = false;
    }
  }

  function getDragAfterElement(list, y) {
    var cards = qsa(".item-card[data-org-id]:not(.is-dragging):not([hidden])", list);
    var closest = { offset: Number.NEGATIVE_INFINITY, element: null };
    cards.forEach(function (child) {
      var box = child.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        closest = { offset: offset, element: child };
      }
    });
    return closest.element;
  }

  if (phase2Root && organizedDataEl) {
    loadPhase1DeleteIndex();
    try {
      organizedState = cloneOrganized(JSON.parse(organizedDataEl.textContent || "{}"));
    } catch (err) {
      organizedState = { tasks: [], reference: [], articleCandidates: [] };
    }

    var filterLayoutDataEl = qs("#phase2-filter-layout-data");
    try {
      filterLayoutState = filterLayoutDataEl
        ? JSON.parse(filterLayoutDataEl.textContent || "[]")
        : [];
      if (!Array.isArray(filterLayoutState)) filterLayoutState = [];
    } catch (err) {
      filterLayoutState = [];
    }

    var notebookOrderDataEl = qs("#phase2-notebook-order-data");
    try {
      notebookOrderState = notebookOrderDataEl
        ? JSON.parse(notebookOrderDataEl.textContent || "{}")
        : {};
      if (!notebookOrderState || typeof notebookOrderState !== "object" || Array.isArray(notebookOrderState)) {
        notebookOrderState = {};
      }
    } catch (err) {
      notebookOrderState = {};
    }

    var suggestionsDataEl = qs("#phase2-suggestions-data");
    try {
      suggestionsState = normalizeSuggestionsState(
        suggestionsDataEl ? JSON.parse(suggestionsDataEl.textContent || "{}") : null
      );
    } catch (err) {
      suggestionsState = normalizeSuggestionsState(null);
    }

    BUCKET_KEYS.forEach(function (bucket) {
      organizedState[bucket] = (organizedState[bucket] || []).map(function (item) {
        return adaptItemForBucket(item, bucket);
      });
      syncEmptyState(bucket);
    });

    rebuildFilterBar();
    applyFilter();

    if (reviewLocked && notebookView) {
      setViewMode("panels");
    }

    phase2Root.addEventListener("click", function (e) {
      var deleteItemBtn = e.target.closest("[data-delete-item]");
      if (deleteItemBtn && phase2Root.contains(deleteItemBtn)) {
        if (deleteItemBtn.closest(".is-rearranging")) return;
        e.preventDefault();
        var deleteHost = deleteItemBtn.closest("[data-org-id]");
        if (!deleteHost) return;
        deleteOrganizedItem(deleteHost.getAttribute("data-org-id") || "");
        return;
      }

      var viewModeBtn = e.target.closest("[data-view-mode-btn]");
      if (viewModeBtn) {
        setViewMode(viewModeBtn.getAttribute("data-view-mode-btn") || "panels");
        return;
      }

      var kindFilterBtn = e.target.closest("[data-kind-filter-btn]");
      if (kindFilterBtn) {
        setKindFilter(kindFilterBtn.getAttribute("data-kind-filter-btn") || "");
        return;
      }

      var folderRename = e.target.closest("[data-notebook-folder-rename]");
      if (folderRename) {
        e.preventDefault();
        beginNotebookFolderRename(folderRename.closest(".notebook-folder"));
        return;
      }

      if (e.target.closest("[data-notebook-folder-input]")) {
        return;
      }

      var folderToggleHit = e.target.closest("[data-notebook-folder-toggle]");
      if (folderToggleHit) {
        toggleNotebookFolder(folderToggleHit.closest(".notebook-folder"));
        return;
      }

      var notebookNav = e.target.closest(".notebook-nav[data-notebook-tag]");
      if (notebookNav) {
        if (notebookTagDrag.didDrag) {
          notebookTagDrag.didDrag = false;
          return;
        }
        var navTag = notebookNav.getAttribute("data-notebook-tag") || "";
        if (
          notebookNav.classList.contains("is-disabled") ||
          notebookNav.getAttribute("aria-disabled") === "true"
        ) {
          showNotebookKindEmptyToast(navTag);
          return;
        }
        openNotebook(
          navTag,
          notebookNav.getAttribute("data-notebook-folder-label") || ""
        );
        return;
      }

      var noteCollapse = e.target.closest("[data-notebook-note-collapse]");
      if (noteCollapse) {
        var noteEl = noteCollapse.closest(".notebook-note");
        if (!noteEl) return;
        if (notebookView && notebookView.classList.contains("is-rearranging")) {
          finishNotebookRearrange(null);
        }
        setNotebookNoteCollapsed(noteEl, !noteEl.classList.contains("is-collapsed"));
        var expanded = !noteEl.classList.contains("is-collapsed");
        noteCollapse.setAttribute("title", expanded ? "Collapse note" : "Expand note");
        noteCollapse.setAttribute("aria-label", expanded ? "Collapse note" : "Expand note");
        return;
      }

      var noteCopy = e.target.closest("[data-notebook-note-copy]");
      if (noteCopy) {
        var copyNoteEl = noteCopy.closest(".notebook-note");
        if (!copyNoteEl) return;
        var noteTitleEl = qs(".notebook-note__title", copyNoteEl);
        copyNote(
          noteTitleEl ? noteTitleEl.textContent : "",
          copyNoteEl.getAttribute("data-full-text") || ""
        ).then(function () {
          flashCopyButton(noteCopy);
        }).catch(function () {});
        return;
      }

      if (e.target.closest("[data-notebook-rearrange]")) {
        if (!activeNotebookTag) return;
        var turningOn = !(notebookView && notebookView.classList.contains("is-rearranging"));
        if (turningOn) {
          setNotebookRearrangeMode(true);
        } else {
          finishNotebookRearrange(null);
        }
        return;
      }

      if (e.target.closest("[data-notebook-copy]")) {
        copyNotebookAll().then(function () {
          flashCopyButton(notebookCopyBtn);
        }).catch(function () {});
        return;
      }

      var itemSuggestToggle = e.target.closest("[data-suggest-toggle]");
      if (itemSuggestToggle) {
        if (reviewLocked) return;
        if (itemSuggestToggle.closest(".is-rearranging")) return;
        var itemSuggestWrap = itemSuggestToggle.closest("[data-item-suggest]");
        var itemSuggestPanel = itemSuggestWrap
          ? qs("[data-suggest-panel]", itemSuggestWrap)
          : null;
        if (!itemSuggestPanel) return;
        var itemWillOpen = itemSuggestPanel.hidden;
        closeAllSuggestPanels(itemWillOpen ? itemSuggestPanel : null);
        itemSuggestPanel.hidden = !itemWillOpen;
        itemSuggestToggle.setAttribute("aria-expanded", itemWillOpen ? "true" : "false");
        if (itemWillOpen) {
          var itemInput = qs("[data-suggest-input]", itemSuggestPanel);
          if (itemInput) itemInput.focus();
        }
        return;
      }

      var panelSuggestToggle = e.target.closest("[data-panel-suggest-toggle]");
      if (panelSuggestToggle) {
        if (reviewLocked) return;
        var panelSection = panelSuggestToggle.closest("[data-section-bucket]");
        var panelSuggestPanel = panelSection
          ? qs("[data-panel-suggest-panel]", panelSection)
          : null;
        if (!panelSuggestPanel) return;
        var panelWillOpen = panelSuggestPanel.hidden;
        closeAllSuggestPanels(panelWillOpen ? panelSuggestPanel : null);
        panelSuggestPanel.hidden = !panelWillOpen;
        panelSuggestToggle.setAttribute("aria-expanded", panelWillOpen ? "true" : "false");
        if (panelWillOpen) {
          if (panelSection.classList.contains("is-collapsed")) {
            setCollapsed(panelSection, false);
          }
          var panelInput = qs("[data-panel-suggest-input]", panelSuggestPanel);
          if (panelInput) panelInput.focus();
        }
        return;
      }

      var collapseBtn = e.target.closest("[data-collapse-toggle]");
      if (collapseBtn) {
        var collapseSection = collapseBtn.closest("[data-section-bucket]");
        if (!collapseSection) return;
        if (collapseSection.classList.contains("is-rearranging")) {
          finishRearrange(collapseSection, null);
        }
        setCollapsed(collapseSection, !collapseSection.classList.contains("is-collapsed"));
        return;
      }

      var rearrangeBtn = e.target.closest("[data-rearrange-toggle]");
      if (rearrangeBtn) {
        var rearrangeSection = rearrangeBtn.closest("[data-section-bucket]");
        if (!rearrangeSection) return;
        if (rearrangeSection.classList.contains("is-collapsed")) {
          setCollapsed(rearrangeSection, false);
        }
        var turningOn = !rearrangeSection.classList.contains("is-rearranging");
        qsa("[data-section-bucket].is-rearranging", phase2Root).forEach(function (other) {
          if (other !== rearrangeSection) {
            finishRearrange(other, null);
          }
        });
        if (turningOn) {
          setRearrangeMode(rearrangeSection, true);
        } else {
          finishRearrange(rearrangeSection, null);
        }
        return;
      }

      var copySectionBtn = e.target.closest("[data-copy-section]");
      if (copySectionBtn) {
        var copySection = copySectionBtn.closest("[data-section-bucket]");
        if (!copySection) return;
        copySectionVisibleNotes(copySection).then(function (didCopy) {
          if (didCopy) flashCopyButton(copySectionBtn);
        }).catch(function () {
          // clipboard unavailable
        });
        return;
      }

      var toggle = e.target.closest("[data-move-toggle]");
      if (toggle) {
        if (toggle.closest(".is-rearranging")) return;
        var wrap = toggle.closest("[data-move-wrap]");
        var menu = wrap ? qs("[data-move-menu]", wrap) : null;
        if (!wrap || !menu) return;
        var willOpen = menu.hidden;
        closeAllMoveMenus(willOpen ? wrap : null);
        menu.hidden = !willOpen;
        toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
        return;
      }

      var moveBtn = e.target.closest("[data-move-to]");
      if (moveBtn) {
        if (moveBtn.closest(".is-rearranging")) return;
        var card = moveBtn.closest(".item-card[data-org-id]");
        if (!card) return;
        closeAllMoveMenus();
        moveItem(card.getAttribute("data-org-id"), moveBtn.getAttribute("data-move-to"));
        return;
      }

      var removeBtn = e.target.closest("[data-remove-tag]");
      if (removeBtn) {
        if (removeBtn.closest(".is-rearranging")) return;
        var tagCard = removeBtn.closest(".item-card[data-org-id]");
        if (!tagCard) return;
        removeTagFromItem(tagCard.getAttribute("data-org-id"), removeBtn.getAttribute("data-remove-tag"));
        return;
      }

      var readMoreBtn = e.target.closest("[data-read-more]");
      if (readMoreBtn) {
        if (readMoreBtn.closest(".is-rearranging")) return;
        var readCard = readMoreBtn.closest(".item-card[data-org-id]");
        if (!readCard) return;
        var readTitle = qs("h3", readCard);
        setNoteModal(
          true,
          readTitle ? readTitle.textContent : "",
          readCard.getAttribute("data-full-text") || ""
        );
        return;
      }

      var checkBtn = e.target.closest("[data-check-item]");
      var titleEl = e.target.closest(".item-card__title-row > h3");
      if (checkBtn || titleEl) {
        if (e.target.closest("a[href]")) return;
        if (reviewLocked) return;
        if ((checkBtn || titleEl).closest(".is-rearranging")) return;
        var checkCard = (checkBtn || titleEl).closest(".item-card[data-org-id]");
        if (!checkCard) return;
        var checkToggle = qs("[data-check-item]", checkCard);
        var nextChecked = checkToggle
          ? checkToggle.getAttribute("aria-pressed") !== "true"
          : checkCard.getAttribute("data-checked") !== "1";
        setItemChecked(checkCard.getAttribute("data-org-id"), nextChecked);
        return;
      }

      var copyBtn = e.target.closest("[data-copy-item]");
      if (copyBtn) {
        if (copyBtn.closest(".is-rearranging")) return;
        var copyCard = copyBtn.closest(".item-card[data-org-id]");
        if (!copyCard) return;
        var copyTitleEl = qs("h3", copyCard);
        var copyTitle = copyTitleEl ? copyTitleEl.textContent : "";
        var copyBody = copyCard.getAttribute("data-full-text") || "";
        copyNote(copyTitle, copyBody).then(function () {
          flashCopyButton(copyBtn);
        }).catch(function () {
          // clipboard unavailable
        });
      }
    });

    if (kanbanView) {
      kanbanView.addEventListener("click", function (e) {
        var statusBtn = e.target.closest("[data-kanban-status][data-kanban-label]");
        if (statusBtn) {
          kanbanStatusFilter = statusBtn.getAttribute("data-kanban-status") || "";
          renderKanban();
          return;
        }
        var whenFilterBtn = e.target.closest("[data-kanban-when]");
        if (whenFilterBtn && !whenFilterBtn.hasAttribute("data-kanban-when-set")) {
          kanbanWhenFilter = whenFilterBtn.getAttribute("data-kanban-when") || "";
          renderKanban();
          return;
        }
        var whenSet = e.target.closest("[data-kanban-when-set]");
        if (whenSet) {
          var whenCard = whenSet.closest("[data-kanban-card]");
          if (!whenCard) return;
          var whenId = whenCard.getAttribute("data-org-id") || "";
          var nextWhen = whenSet.getAttribute("data-kanban-when-set") || "";
          var whenLoc = findItemLocation(whenId);
          if (whenLoc && taskWhen(whenLoc.item) === nextWhen) nextWhen = "";
          setTaskBoardFields(whenId, { when: nextWhen });
          return;
        }
        var kanbanCopy = e.target.closest("[data-kanban-copy]");
        if (!kanbanCopy) return;
        var copyCard = kanbanCopy.closest("[data-kanban-card]");
        if (!copyCard) return;
        var copyLoc = findItemLocation(copyCard.getAttribute("data-org-id") || "");
        if (!copyLoc) return;
        copyNote(
          String(copyLoc.item.title || ""),
          String(copyLoc.item.body || copyLoc.item.why || "")
        ).then(function () {
          flashCopyButton(kanbanCopy);
        }).catch(function () {
          // clipboard unavailable
        });
      });

      kanbanView.addEventListener("change", function (e) {
        var select = e.target.closest("[data-kanban-status-set]");
        if (!select) return;
        var card = select.closest("[data-kanban-card]");
        if (!card) return;
        setTaskBoardFields(card.getAttribute("data-org-id") || "", {
          status: select.value,
          focus: true,
        });
      });

      kanbanView.addEventListener("dragstart", function (e) {
        var card = e.target.closest("[data-kanban-card]");
        if (!card) return;
        if (e.target.closest("button, select, a")) {
          e.preventDefault();
          return;
        }
        kanbanDragId = card.getAttribute("data-org-id") || "";
        card.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", kanbanDragId);
        }
      });

      kanbanView.addEventListener("dragover", function (e) {
        if (!kanbanDragId) return;
        var col = e.target.closest("[data-kanban-column]");
        if (!col) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        qsa("[data-kanban-column]", kanbanView).forEach(function (el) {
          el.classList.toggle("is-drop", el === col);
        });
      });

      kanbanView.addEventListener("drop", function (e) {
        var col = e.target.closest("[data-kanban-column]");
        var id = kanbanDragId;
        kanbanDragId = "";
        qsa("[data-kanban-column]", kanbanView).forEach(function (el) {
          el.classList.remove("is-drop");
        });
        if (!col || !id) return;
        e.preventDefault();
        var status = col.getAttribute("data-kanban-column") || "todo";
        var loc = findItemLocation(id);
        if (!loc || taskStatus(loc.item) === status) return;
        setTaskBoardFields(id, { status: status });
      });

      kanbanView.addEventListener("dragend", function () {
        kanbanDragId = "";
        qsa(".kanban-card.is-dragging, [data-kanban-column].is-drop", kanbanView).forEach(function (el) {
          el.classList.remove("is-dragging", "is-drop");
        });
      });
    }

    phase2Root.addEventListener("dragstart", function (e) {
      if (e.target.closest("[data-kanban-card]")) return;
      if (e.target.closest("[data-filter-menu-wrap]")) {
        e.preventDefault();
        return;
      }
      var filterItem = e.target.closest(
        ".tag-filter__group[data-filter-index], .tag-filter__divider[data-filter-index]"
      );
      if (filterItem) {
        var fromIndex = parseInt(filterItem.getAttribute("data-filter-index") || "-1", 10);
        if (isNaN(fromIndex) || fromIndex < 0) {
          e.preventDefault();
          return;
        }
        closeAllFilterMenus();
        filterDrag.index = fromIndex;
        filterDrag.didDrag = false;
        filterItem.classList.add("is-dragging");
        var bar = qs("[data-tag-filter]", phase2Root);
        if (bar) bar.classList.add("is-reordering");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData(
            "text/plain",
            filterItem.getAttribute("data-filter-tag") || "divider"
          );
        }
        return;
      }

      var notebookNavDrag = e.target.closest(".notebook-nav[data-notebook-tag]");
      if (notebookNavDrag) {
        var dragTag = notebookNavDrag.getAttribute("data-notebook-tag") || "";
        var dragGroup = parseInt(
          notebookNavDrag.getAttribute("data-notebook-group") || "-1",
          10
        );
        if (!dragTag) {
          e.preventDefault();
          return;
        }
        notebookTagDrag.tag = dragTag;
        notebookTagDrag.fromGroup = isNaN(dragGroup) ? -1 : dragGroup;
        notebookTagDrag.didDrag = false;
        notebookNavDrag.classList.add("is-dragging");
        if (notebookFoldersEl) {
          notebookFoldersEl.classList.add("is-reordering-notebooks");
        }
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", dragTag);
        }
        return;
      }

      var notebookNote = e.target.closest(".notebook-note[data-org-id]");
      if (notebookNote) {
        if (!notebookView || !notebookView.classList.contains("is-rearranging")) {
          e.preventDefault();
          return;
        }
        notebookDrag.note = notebookNote;
        notebookDrag.didReorder = false;
        notebookNote.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData(
            "text/plain",
            notebookNote.getAttribute("data-org-id") || ""
          );
        }
        return;
      }

      var card = e.target.closest(".item-card[data-org-id]");
      var section = card ? card.closest("[data-section-bucket].is-rearranging") : null;
      if (!card || !section) {
        e.preventDefault();
        return;
      }
      dragState.section = section;
      dragState.card = card;
      dragState.didReorder = false;
      card.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", card.getAttribute("data-org-id") || "");
      }
    });

    phase2Root.addEventListener("dragover", function (e) {
      if (filterDrag.index >= 0) {
        var filterBar = e.target.closest("[data-tag-filter]");
        if (!filterBar) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        filterDrag.didDrag = true;
        var dropIndex = getFilterDropIndex(filterBar, e.clientX, e.clientY);
        qsa(".tag-filter__group[data-filter-index], .tag-filter__divider[data-filter-index]", filterBar).forEach(function (el) {
          var at = parseInt(el.getAttribute("data-filter-index") || "-1", 10);
          el.classList.toggle("is-drop-before", at === dropIndex);
        });
        filterBar.classList.toggle("is-drop-end", dropIndex === filterLayoutState.length);
        return;
      }

      if (notebookTagDrag.tag) {
        var dropInfo = resolveNotebookTagDrop(e.clientY, e.target);
        if (!dropInfo) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        notebookTagDrag.didDrag = true;
        if (dropInfo.folder.classList.contains("is-collapsed")) {
          dropInfo.folder.classList.remove("is-collapsed");
          var expandToggle = qs(".notebook-folder__toggle", dropInfo.folder);
          if (expandToggle) expandToggle.setAttribute("aria-expanded", "true");
        }
        clearNotebookTagDropIndicators();
        dropInfo.folder.classList.add("is-drop-target");
        var dropList = qs(".notebook-folder__list", dropInfo.folder);
        if (dropList) {
          var dropNavs = qsa(
            ".notebook-nav[data-notebook-tag]:not(.is-dragging)",
            dropList
          );
          if (dropInfo.insertAt < dropNavs.length) {
            dropNavs[dropInfo.insertAt].classList.add("is-drop-before");
          } else if (dropNavs.length) {
            dropNavs[dropNavs.length - 1].classList.add("is-drop-after");
          }
        }
        return;
      }

      if (notebookDrag.note && notebookNotesEl) {
        if (!e.target.closest("[data-notebook-notes]")) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        var afterNote = getNotebookDragAfterElement(e.clientY);
        clearNotebookDropTargets();
        if (afterNote == null) {
          notebookNotesEl.appendChild(notebookDrag.note);
        } else if (afterNote !== notebookDrag.note) {
          notebookNotesEl.insertBefore(notebookDrag.note, afterNote);
          afterNote.classList.add("is-drop-target");
        }
        notebookDrag.didReorder = true;
        markReviewActivity();
        return;
      }

      if (!dragState.card || !dragState.section) return;
      var section = e.target.closest("[data-section-bucket]");
      if (!section || section !== dragState.section) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

      var list = qs("[data-bucket-list]", section);
      if (!list) return;
      var after = getDragAfterElement(list, e.clientY);
      clearDropTargets(section);
      if (after == null) {
        list.appendChild(dragState.card);
      } else if (after !== dragState.card) {
        list.insertBefore(dragState.card, after);
        after.classList.add("is-drop-target");
      }
      dragState.didReorder = true;
      markReviewActivity();
    });

    phase2Root.addEventListener("drop", function (e) {
      if (filterDrag.index >= 0) {
        var dropBar = e.target.closest("[data-tag-filter]");
        if (!dropBar) return;
        e.preventDefault();
        var toIndex = getFilterDropIndex(dropBar, e.clientX, e.clientY);
        var fromIndex = filterDrag.index;
        filterDrag.index = -1;
        dropBar.classList.remove("is-reordering", "is-drop-end");
        qsa(".is-dragging, .is-drop-before", dropBar).forEach(function (el) {
          el.classList.remove("is-dragging", "is-drop-before");
        });
        if (fromIndex !== toIndex && fromIndex + 1 !== toIndex) {
          moveFilterItem(fromIndex, toIndex);
        } else {
          rebuildFilterBar();
        }
        return;
      }

      if (notebookTagDrag.tag) {
        var tagDrop = resolveNotebookTagDrop(e.clientY, e.target);
        var movedTag = notebookTagDrag.tag;
        notebookTagDrag.tag = "";
        notebookTagDrag.fromGroup = -1;
        clearNotebookTagDropIndicators();
        if (notebookFoldersEl) {
          notebookFoldersEl.classList.remove("is-reordering-notebooks");
        }
        qsa(".notebook-nav.is-dragging", notebookFoldersEl || phase2Root).forEach(function (el) {
          el.classList.remove("is-dragging");
        });
        if (!tagDrop) return;
        e.preventDefault();
        moveNotebookTag(movedTag, tagDrop.groupIndex, tagDrop.insertAt);
        return;
      }

      if (notebookDrag.note) {
        e.preventDefault();
        var settleNotebookNote = notebookDrag.note;
        finishNotebookRearrange(settleNotebookNote);
        return;
      }

      if (!dragState.card || !dragState.section) return;
      e.preventDefault();
      var settle = dragState.card;
      var section = dragState.section;
      finishRearrange(section, settle);
    });

    phase2Root.addEventListener("dragend", function () {
      if (filterDrag.index >= 0) {
        var endBar = qs("[data-tag-filter]", phase2Root);
        if (endBar) {
          endBar.classList.remove("is-reordering", "is-drop-end");
          qsa(".is-dragging, .is-drop-before", endBar).forEach(function (el) {
            el.classList.remove("is-dragging", "is-drop-before");
          });
        }
        filterDrag.index = -1;
        setTimeout(function () {
          filterDrag.didDrag = false;
        }, 0);
        return;
      }

      if (notebookTagDrag.tag || notebookFoldersEl && notebookFoldersEl.classList.contains("is-reordering-notebooks")) {
        clearNotebookTagDropIndicators();
        if (notebookFoldersEl) {
          notebookFoldersEl.classList.remove("is-reordering-notebooks");
        }
        qsa(".notebook-nav.is-dragging", notebookFoldersEl || phase2Root).forEach(function (el) {
          el.classList.remove("is-dragging");
        });
        notebookTagDrag.tag = "";
        notebookTagDrag.fromGroup = -1;
        setTimeout(function () {
          notebookTagDrag.didDrag = false;
        }, 0);
        return;
      }

      if (notebookDrag.note) {
        var settleNb = notebookDrag.note;
        if (notebookView && notebookView.classList.contains("is-rearranging")) {
          finishNotebookRearrange(settleNb);
        } else {
          settleNb.classList.remove("is-dragging", "is-drop-target");
          notebookDrag.note = null;
        }
        return;
      }

      if (!dragState.card || !dragState.section) return;
      var settle = dragState.card;
      var section = dragState.section;
      // drop may already have finished; still safe to settle if still rearranging
      if (section.classList.contains("is-rearranging")) {
        finishRearrange(section, settle);
      } else {
        settle.classList.remove("is-dragging", "is-drop-target");
      }
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-move-wrap]")) {
        closeAllMoveMenus();
      }
      if (!e.target.closest("[data-filter-menu-wrap]")) {
        closeAllFilterMenus();
      }
      if (
        !e.target.closest("[data-item-suggest]") &&
        !e.target.closest("[data-panel-suggest]") &&
        !e.target.closest("[data-panel-suggest-panel]")
      ) {
        closeAllSuggestPanels();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (notebookFolderRename.input) {
          abortNotebookFolderRename();
          return;
        }
        closeAllMoveMenus();
        closeAllFilterMenus();
        closeSectionInfoTips();
        closeAllSuggestPanels();
        qsa("[data-section-bucket].is-rearranging", phase2Root).forEach(function (section) {
          finishRearrange(section, null);
        });
        if (notebookView && notebookView.classList.contains("is-rearranging")) {
          finishNotebookRearrange(null);
        }
      }
    });

    phase2Root.addEventListener("keydown", function (e) {
      var renameTarget = e.target.closest("[data-notebook-folder-rename]");
      if (!renameTarget) return;
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      beginNotebookFolderRename(renameTarget.closest(".notebook-folder"));
    });

    phase2Root.addEventListener("input", function (e) {
      var itemInput = e.target.closest("[data-suggest-input]");
      if (itemInput) {
        var itemCard = itemInput.closest(".item-card[data-org-id]");
        if (!itemCard) return;
        setItemSuggestion(itemCard.getAttribute("data-org-id"), itemInput.value);
        return;
      }
      var panelInput = e.target.closest("[data-panel-suggest-input]");
      if (panelInput) {
        setPanelSuggestion(panelInput.getAttribute("data-panel-suggest-input"), panelInput.value);
      }
    });

    phase2Root.addEventListener("submit", function (e) {
      var form = e.target.closest("[data-tag-form]");
      if (!form) return;
      e.preventDefault();
      var card = form.closest(".item-card[data-org-id]");
      var input = qs("[data-tag-input]", form);
      if (!card || !input) return;
      addTagToItem(card.getAttribute("data-org-id"), input.value);
      input.value = "";
      input.focus();
    });

  }

  function jumpToBucketSection(bucket) {
    var section = qs('[data-section-bucket="' + bucket.replace(/"/g, "") + '"]');
    if (!section) return;
    var wasCollapsed = section.classList.contains("is-collapsed");
    if (wasCollapsed) {
      section.classList.remove("is-collapsed");
      var toggle = qs("[data-collapse-toggle]", section);
      if (toggle) {
        toggle.setAttribute("aria-expanded", "true");
      }
    }
    function scroll() {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (wasCollapsed) {
      setTimeout(scroll, 280);
    } else {
      scroll();
    }
  }

  var bucketCountsBar = qs("[data-bucket-counts]");
  if (bucketCountsBar) {
    function closeCountMenus(except) {
      qsa("[data-count-menu].is-open", bucketCountsBar).forEach(function (menu) {
        if (except && menu === except) return;
        menu.classList.remove("is-open");
        var toggle = qs("[data-count-menu-toggle]", menu);
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      });
    }

    function placeCountPanel(menu) {
      var panel = qs(".bucket-counts__panel", menu);
      if (!panel) return;
      requestAnimationFrame(function () {
        if (getComputedStyle(panel).display === "none") return;
        var margin = 12;
        var alignEnd = menu.getAttribute("data-count-align") === "end";
        panel.style.left = alignEnd ? "auto" : "0px";
        panel.style.right = alignEnd ? "0px" : "auto";
        var rect = panel.getBoundingClientRect();
        var shift = 0;
        if (rect.left < margin) shift = rect.left - margin;
        else if (rect.right > window.innerWidth - margin) shift = rect.right - (window.innerWidth - margin);
        if (!shift) return;
        if (alignEnd) {
          panel.style.right = shift + "px";
          panel.style.left = "auto";
        } else {
          panel.style.left = (-shift) + "px";
          panel.style.right = "auto";
        }
      });
    }

    function scrollToJumpTarget(id) {
      var target = document.getElementById(id);
      if (!target) return false;
      var header = qs(".app-header");
      var counts = qs("[data-bucket-counts]");
      var offset = (header ? header.offsetHeight : 0) + (counts ? counts.offsetHeight : 0) + 10;
      var top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      target.classList.remove("is-jump-flash");
      void target.offsetWidth;
      target.classList.add("is-jump-flash");
      return true;
    }

    function countGroupWidth(group) {
      var items = qs(".bucket-counts__group-items", group);
      if (!items) return;
      var probe = items.cloneNode(true);
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.maxWidth = "none";
      probe.style.width = "max-content";
      probe.style.opacity = "0";
      document.body.appendChild(probe);
      group.style.setProperty("--count-group-width", Math.ceil(probe.scrollWidth) + "px");
      probe.remove();
    }

    qsa("[data-count-group]", bucketCountsBar).forEach(countGroupWidth);

    bucketCountsBar.addEventListener("click", function (e) {
      var groupToggle = e.target.closest("[data-count-group-toggle]");
      if (groupToggle && bucketCountsBar.contains(groupToggle)) {
        var group = groupToggle.closest("[data-count-group]");
        if (!group || group.classList.contains("is-open")) return;
        var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        qsa("[data-count-group]", bucketCountsBar).forEach(countGroupWidth);
        requestAnimationFrame(function () {
        qsa("[data-count-group]", bucketCountsBar).forEach(function (other) {
          var on = other === group;
          var toggleBtn = qs("[data-count-group-toggle]", other);
          if (toggleBtn) toggleBtn.setAttribute("aria-expanded", on ? "true" : "false");
          var items = qs(".bucket-counts__group-items", other);
          if (!on) {
            other.classList.remove("is-settled");
            other.classList.remove("is-open");
            if (items) items.setAttribute("aria-hidden", "true");
            return;
          }
          other.classList.add("is-open");
          if (items) items.removeAttribute("aria-hidden");
          function settle(ev) {
            if (ev && ev.propertyName && ev.propertyName !== "max-width") return;
            if (items) items.removeEventListener("transitionend", settle);
            if (other.classList.contains("is-open")) other.classList.add("is-settled");
          }
          if (!items || reduceMotion) {
            settle();
            return;
          }
          items.addEventListener("transitionend", settle);
          setTimeout(settle, 420);
        });
        closeCountMenus();
        });
        return;
      }

      var toggle = e.target.closest("[data-count-menu-toggle]");
      if (toggle && bucketCountsBar.contains(toggle)) {
        var menu = toggle.closest("[data-count-menu]");
        var willOpen = menu && !menu.classList.contains("is-open");
        closeCountMenus(willOpen ? menu : null);
        if (menu && willOpen) {
          menu.classList.add("is-open");
          toggle.setAttribute("aria-expanded", "true");
          placeCountPanel(menu);
        }
        return;
      }

      var jump = e.target.closest("[data-count-jump]");
      if (jump && bucketCountsBar.contains(jump)) {
        var id = jump.getAttribute("data-count-jump") || "";
        if (id && scrollToJumpTarget(id)) {
          e.preventDefault();
          closeCountMenus();
          jump.blur();
        }
        return;
      }

      var btn = e.target.closest("[data-jump-bucket]");
      if (!btn || !bucketCountsBar.contains(btn)) return;
      var bucket = btn.getAttribute("data-jump-bucket");
      if (!bucket) return;
      jumpToBucketSection(bucket);
    });

    qsa("[data-count-menu]", bucketCountsBar).forEach(function (menu) {
      menu.addEventListener("mouseenter", function () {
        placeCountPanel(menu);
      });
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-count-menu]")) closeCountMenus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeCountMenus();
    });
  }

  var phase1ResizeCancel = function () {};
  var phase1LinkDoc = { connections: [], merged: [] };
  var phase1LinkNotes = [];
  var phase1LinksPaint = function () {};
  var phase1History = {
    noteSuggest: function () {},
    push: function () {},
    undo: function () {},
    redo: function () {},
    save: function () {},
  };

  // Phase 1 blocked-URL paste panels + Suggest notes
  (function initPhase1Panels() {
    var root = qs("[data-phase1-root]");
    if (!root) return;

    var phase1SuggestTimer = null;
    var phase1SuggestState = { shorthands: {}, enrichments: {}, ideas: {}, lines: {} };
    var noteSuggestAnchor = null;

    function copySuggestMap(source, accept) {
      var out = {};
      if (!source || typeof source !== "object") return out;
      Object.keys(source).forEach(function (id) {
        var text = String(source[id] || "").trim();
        if (!id || !text) return;
        if (accept && !accept(id)) return;
        out[id] = text;
      });
      return out;
    }

    function normalizePhase1SuggestState(data) {
      var next = { shorthands: {}, enrichments: {}, ideas: {}, lines: {} };
      if (!data || typeof data !== "object") return next;
      next.shorthands = copySuggestMap(data.shorthands);
      next.enrichments = copySuggestMap(data.enrichments, function (id) {
        return /^.+:\d+$/.test(id);
      });
      next.ideas = copySuggestMap(data.ideas, function (id) {
        return /^.+:\d+-\d+$/.test(id);
      });
      next.lines = copySuggestMap(data.lines, function (id) {
        return /^.+:\d+$/.test(id);
      });
      return next;
    }

    try {
      var dataEl = qs("#phase1-suggestions-data");
      phase1SuggestState = normalizePhase1SuggestState(
        dataEl ? JSON.parse(dataEl.textContent || "{}") : null
      );
    } catch (err) {
      phase1SuggestState = normalizePhase1SuggestState(null);
    }

    var attentionCatalog = [];
    var attentionPaste = {};
    try {
      var attentionEl = qs("#phase1-attention-data");
      var parsedAttention = attentionEl ? JSON.parse(attentionEl.textContent || "[]") : [];
      attentionCatalog = Array.isArray(parsedAttention) ? parsedAttention : [];
    } catch (errAttention) {
      attentionCatalog = [];
    }

    function attentionShorthandText(token) {
      var fold = String(token || "").trim().toLowerCase();
      if (!fold) return "";
      var keys = Object.keys(phase1SuggestState.shorthands);
      for (var i = 0; i < keys.length; i++) {
        if (String(keys[i]).trim().toLowerCase() === fold) {
          return String(phase1SuggestState.shorthands[keys[i]] || "").trim();
        }
      }
      return "";
    }

    function attentionLineComment(file, line) {
      return String(phase1SuggestState.lines[String(file) + ":" + String(line)] || "").trim();
    }

    function attentionItemHandled(item) {
      var file = String(item.file || "");
      var line = Number(item.line || 0);
      if (attentionLineComment(file, line) !== "") return true;
      if (item.kind === "blocked") {
        var pasteKey = file + ":" + line;
        if (Object.prototype.hasOwnProperty.call(attentionPaste, pasteKey)) {
          return !!attentionPaste[pasteKey];
        }
        return !!item.pasted;
      }
      if (item.tokenless) return false;
      var tokens = Array.isArray(item.tokens) ? item.tokens : [];
      if (!tokens.length) return false;
      for (var t = 0; t < tokens.length; t++) {
        if (attentionShorthandText(tokens[t]) === "") return false;
      }
      return true;
    }

    function attentionBadgeLabel(uncertainN, blockedN) {
      var parts = [];
      if (uncertainN > 0) {
        parts.push(uncertainN + " shorthand" + (uncertainN === 1 ? "" : "s"));
      }
      if (blockedN > 0) {
        parts.push(blockedN + " blocked URL" + (blockedN === 1 ? "" : "s"));
      }
      return parts.length ? "Needs attention: " + parts.join(", ") : "No attention items";
    }

    function refreshAttentionCounts() {
      var byFile = {};
      var totals = { uncertain: 0, blocked: 0 };
      attentionCatalog.forEach(function (item) {
        if (!item || !item.file) return;
        var file = String(item.file);
        if (!byFile[file]) byFile[file] = { uncertain: 0, blocked: 0 };
        if (attentionItemHandled(item)) return;
        var kind = item.kind === "blocked" ? "blocked" : "uncertain";
        byFile[file][kind] += 1;
        totals[kind] += 1;
      });
      qsa("[data-file-nav]").forEach(function (row) {
        var file = row.getAttribute("data-file-nav") || "";
        var stats = byFile[file] || { uncertain: 0, blocked: 0 };
        var total = stats.uncertain + stats.blocked;
        row.classList.toggle("has-attention", total > 0);
        var badge = qs("[data-file-attention]", row);
        if (!badge) return;
        badge.textContent = total > 0 ? String(total) : "";
        badge.classList.toggle("is-on", total > 0);
        var label = attentionBadgeLabel(stats.uncertain, stats.blocked);
        badge.title = label;
        badge.setAttribute("aria-label", label);
      });
      qsa("[data-review-count]").forEach(function (el) {
        var key = el.getAttribute("data-review-count") || "";
        if (key !== "uncertain" && key !== "blocked") return;
        el.textContent = String(totals[key] || 0);
      });
      var totalEl = qs("[data-attention-total]");
      if (totalEl) totalEl.textContent = "(" + (totals.uncertain + totals.blocked) + ")";
      qsa("[data-attention-kind]").forEach(function (link) {
        var file = link.getAttribute("data-attention-file") || "";
        var line = parseInt(link.getAttribute("data-attention-line") || "0", 10);
        var kind = link.getAttribute("data-attention-kind") || "";
        var match = null;
        for (var i = 0; i < attentionCatalog.length; i++) {
          var entry = attentionCatalog[i];
          if (!entry) continue;
          if (String(entry.file) === file && Number(entry.line) === line && entry.kind === kind) {
            match = entry;
            break;
          }
        }
        link.classList.toggle("is-handled", !!(match && attentionItemHandled(match)));
      });
      qsa("[data-attention-empty]").forEach(function (empty) {
        var panel = empty.parentElement;
        if (!panel) return;
        var visible = qsa("[data-attention-kind]", panel).some(function (link) {
          return !link.classList.contains("is-handled");
        });
        empty.hidden = visible;
      });
    }

    function findShorthandTokenKey(token) {
      var fold = String(token || "").trim().toLowerCase();
      if (!fold) return "";
      var keys = Object.keys(phase1SuggestState.shorthands);
      for (var i = 0; i < keys.length; i++) {
        if (String(keys[i]).toLowerCase() === fold) return keys[i];
      }
      return String(token || "").trim();
    }

    function shorthandInputsForToken(token) {
      var fold = String(token || "").trim().toLowerCase();
      return qsa('[data-phase1-suggest-input][data-phase1-suggest-kind="shorthand"]', root).filter(
        function (el) {
          return String(el.getAttribute("data-phase1-suggest-key") || "").toLowerCase() === fold;
        }
      );
    }

    function syncSuggestInputValue(input, text) {
      if (!input || input === document.activeElement) return;
      if (input.value !== text) input.value = text;
    }

    function syncShorthandUi(token, text) {
      var has = !!String(text || "").trim();
      shorthandInputsForToken(token).forEach(function (input) {
        syncSuggestInputValue(input, text);
        var wrap = input.closest("[data-phase1-shorthand-wrap]");
        if (wrap) wrap.classList.toggle("has-phase1-suggestion", has);
      });
    }

    function syncEnrichmentUi(key, text) {
      var has = !!String(text || "").trim();
      qsa(
        '[data-phase1-suggest-input][data-phase1-suggest-kind="enrichment"][data-phase1-suggest-key="' +
          String(key).replace(/"/g, "") +
          '"]',
        root
      ).forEach(function (input) {
        syncSuggestInputValue(input, text);
      });
      qsa('[data-phase1-enrichment-wrap="' + String(key).replace(/"/g, "") + '"]', root).forEach(
        function (wrap) {
          wrap.classList.toggle("has-phase1-suggestion", has);
        }
      );
    }

    function savePhase1Suggestions() {
      if (isPhasePreview) return Promise.resolve({ ok: false });
      return fetch("index.php?action=save-phase1-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(phase1SuggestState),
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok && data && data.ok };
          });
        })
        .catch(function () {
          return { ok: false };
        });
    }

    function schedulePhase1SuggestSave() {
      if (isPhasePreview) return;
      if (phase1SuggestTimer) clearTimeout(phase1SuggestTimer);
      phase1SuggestTimer = setTimeout(savePhase1Suggestions, 300);
    }

    function setShorthandSuggestion(token, text) {
      var key = String(token || "").trim();
      if (!key) return;
      var trimmed = String(text || "").trim();
      var storedKey = findShorthandTokenKey(key);
      Object.keys(phase1SuggestState.shorthands).forEach(function (existing) {
        if (String(existing).toLowerCase() === key.toLowerCase()) {
          delete phase1SuggestState.shorthands[existing];
        }
      });
      if (trimmed) {
        phase1SuggestState.shorthands[storedKey || key] = trimmed;
      }
      syncShorthandUi(key, String(text || ""));
      refreshAttentionCounts();
      schedulePhase1SuggestSave();
      phase1History.noteSuggest("Suggest · " + (storedKey || key));
    }

    function setEnrichmentSuggestion(id, text) {
      if (!id) return;
      var trimmed = String(text || "").trim();
      if (trimmed) {
        phase1SuggestState.enrichments[id] = trimmed;
      } else {
        delete phase1SuggestState.enrichments[id];
      }
      syncEnrichmentUi(id, String(text || ""));
      schedulePhase1SuggestSave();
      var lineNo = String(id).split(":").pop();
      phase1History.noteSuggest("Suggest · line " + lineNo);
    }

    function suggestionText(bucket, key) {
      if (!bucket || !key) return "";
      return String(bucket[key] || "");
    }

    function syncNoteSuggestMarks() {
      qsa("section.thought", root).forEach(function (section) {
        var key = section.getAttribute("data-idea-key") || "";
        section.classList.toggle(
          "has-idea-suggestion",
          suggestionText(phase1SuggestState.ideas, key).trim() !== ""
        );
      });
      qsa("[data-line-suggest]", root).forEach(function (line) {
        var key = line.getAttribute("data-line-key") || "";
        line.classList.toggle(
          "has-line-suggestion",
          suggestionText(phase1SuggestState.lines, key).trim() !== ""
        );
      });
    }

    function setIdeaSuggestion(id, text) {
      if (!id) return;
      var trimmed = String(text || "").trim();
      if (trimmed) phase1SuggestState.ideas[id] = trimmed;
      else delete phase1SuggestState.ideas[id];
      syncNoteSuggestMarks();
      schedulePhase1SuggestSave();
      phase1History.noteSuggest("Suggest · idea " + id.split(":").slice(1).join(":"));
    }

    function setLineSuggestion(id, text) {
      if (!id) return;
      var trimmed = String(text || "").trim();
      if (trimmed) phase1SuggestState.lines[id] = trimmed;
      else delete phase1SuggestState.lines[id];
      syncNoteSuggestMarks();
      refreshAttentionCounts();
      schedulePhase1SuggestSave();
      phase1History.noteSuggest("Suggest · line " + String(id).split(":").pop());
    }

    function ensureNoteSuggest() {
      var panel = qs("[data-phase1-note-suggest]");
      if (panel) return panel;
      panel = document.createElement("div");
      panel.className = "phase1-note-suggest";
      panel.setAttribute("data-phase1-note-suggest", "");
      panel.setAttribute("data-phase1-suggest", "");
      panel.setAttribute("data-phase1-suggest-panel", "");
      panel.setAttribute("role", "dialog");
      panel.hidden = true;
      var caption = document.createElement("label");
      caption.className = "phase1-suggest__caption";
      caption.setAttribute("data-phase1-note-caption", "");
      caption.setAttribute("for", "phase1-note-suggest-input");
      var input = document.createElement("textarea");
      input.className = "phase1-suggest__input";
      input.id = "phase1-note-suggest-input";
      input.setAttribute("data-phase1-suggest-input", "");
      input.rows = 4;
      input.maxLength = 4000;
      panel.appendChild(caption);
      panel.appendChild(input);
      input.addEventListener("input", function () {
        var kind = input.getAttribute("data-phase1-suggest-kind") || "";
        var key = input.getAttribute("data-phase1-suggest-key") || "";
        if (kind === "idea") setIdeaSuggestion(key, input.value);
        else if (kind === "line") setLineSuggestion(key, input.value);
      });
      document.body.appendChild(panel);
      return panel;
    }

    function placeNoteSuggest(panel, anchor) {
      var rect = anchor.getBoundingClientRect();
      var width = panel.offsetWidth;
      var height = panel.offsetHeight;
      var onEdge = anchor.hasAttribute("data-idea-suggest");
      var left = onEdge ? rect.right + 8 : rect.left;
      var top = onEdge ? rect.top : rect.bottom + 6;
      if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
      if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
      if (left < 8) left = 8;
      if (top < 8) top = 8;
      panel.style.left = left + "px";
      panel.style.top = top + "px";
    }

    function openNoteSuggest(kind, key, anchor) {
      if (isPhasePreview || !key || !anchor) return;
      var panel = ensureNoteSuggest();
      var input = qs("[data-phase1-suggest-input]", panel);
      var caption = qs("[data-phase1-note-caption]", panel);
      var same =
        !panel.hidden &&
        input.getAttribute("data-phase1-suggest-kind") === kind &&
        input.getAttribute("data-phase1-suggest-key") === key;
      closePhase1SuggestPanels();
      if (same) {
        noteSuggestAnchor = null;
        return;
      }
      var bucket = kind === "idea" ? phase1SuggestState.ideas : phase1SuggestState.lines;
      var range = String(key).split(":").slice(1).join(":");
      input.setAttribute("data-phase1-suggest-kind", kind);
      input.setAttribute("data-phase1-suggest-key", key);
      input.value = suggestionText(bucket, key);
      if (kind === "idea") {
        caption.textContent = "Suggestion for this whole idea (" + range.replace("-", "–") + "). Say process the suggestions in chat. The skill rewrites what you suggested.";
        input.placeholder = "e.g. this is one article — keep the steps together";
        panel.setAttribute("aria-label", "Suggestion for this whole idea");
      } else {
        caption.textContent = "Suggestion for this line’s text (line " + range + "). Say process the suggestions in chat. The skill rewrites what you suggested.";
        input.placeholder = "e.g. this line is a task; keep the exact wording";
        panel.setAttribute("aria-label", "Suggestion for this line");
      }
      panel.hidden = false;
      noteSuggestAnchor = anchor;
      placeNoteSuggest(panel, anchor);
      input.focus();
    }

    function closePhase1SuggestPanels(except) {
      qsa("[data-phase1-suggest-panel]", root).forEach(function (panel) {
        if (except && panel === except) return;
        panel.hidden = true;
        var wrap = panel.closest("[data-phase1-suggest]");
        var toggle = wrap ? qs("[data-phase1-suggest-toggle]", wrap) : null;
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      });
      var notePanel = qs("[data-phase1-note-suggest]");
      if (notePanel && notePanel !== except) {
        notePanel.hidden = true;
        noteSuggestAnchor = null;
      }
    }

    function syncBlockUi(block, hasPaste) {
      block.classList.toggle("has-paste", !!hasPaste);
      var status = qs("[data-url-status]", block);
      if (status) {
        status.textContent = hasPaste ? "Saved — return to chat" : "Needs paste";
      }
    }

    function saveUrlPaste(block) {
      if (isPhasePreview) return;
      var file = block.getAttribute("data-url-file") || "";
      var line = parseInt(block.getAttribute("data-url-line") || "0", 10);
      var noteEl = qs("[data-url-note]", block);
      var pasteEl = qs("[data-url-paste]", block);
      var saveBtn = qs("[data-url-save]", block);
      var savedEl = qs("[data-url-saved]", block);
      var userNote = noteEl ? noteEl.value : "";
      var userPaste = pasteEl ? pasteEl.value : "";
      if (saveBtn) saveBtn.disabled = true;

      fetch("index.php?action=save-url-paste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file: file,
          line: line,
          userPaste: userPaste,
          userNote: userNote,
        }),
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (!result.ok || !result.data || !result.data.ok) {
            throw new Error(
              (result.data && result.data.error) || "Save failed"
            );
          }
          var hasPaste =
            String(userPaste || "").trim() !== "" ||
            String(userNote || "").trim() !== "";
          syncBlockUi(block, hasPaste);
          attentionPaste[file + ":" + line] = hasPaste;
          refreshAttentionCounts();
          if (savedEl) {
            savedEl.hidden = false;
            setTimeout(function () {
              savedEl.hidden = true;
            }, 1800);
          }
        })
        .catch(function () {
          if (savedEl) {
            savedEl.hidden = false;
            savedEl.textContent = "Save failed — try again";
            setTimeout(function () {
              savedEl.hidden = true;
              savedEl.textContent = "Saved to artifacts/phase1.json";
            }, 2200);
          }
        })
        .finally(function () {
          if (saveBtn) saveBtn.disabled = false;
        });
    }

    root.addEventListener("click", function (e) {
      if (handlePhase1RegionClick(e)) return;
      if (document.body.classList.contains("is-resizing-thought")) return;
      if (qs(".thought-resize-choice") && !qs(".thought-resize-choice").hidden) return;

      var ideaEdge = e.target.closest("[data-idea-suggest]");
      if (ideaEdge && root.contains(ideaEdge)) {
        e.preventDefault();
        e.stopPropagation();
        var ideaSection = ideaEdge.closest("section.thought");
        openNoteSuggest("idea", ideaSection ? ideaSection.getAttribute("data-idea-key") || "" : "", ideaEdge);
        return;
      }

      var sourceLine = e.target.closest("[data-line-suggest]");
      if (
        sourceLine &&
        root.contains(sourceLine) &&
        !e.target.closest("a[href], button, textarea, input, [data-note-image], [data-phase1-suggest], .url-block")
      ) {
        var selected = window.getSelection ? String(window.getSelection()) : "";
        if (selected.trim() && sourceLine.contains(window.getSelection().anchorNode)) return;
        e.stopPropagation();
        openNoteSuggest("line", sourceLine.getAttribute("data-line-key") || "", sourceLine);
        return;
      }

      var suggestToggle = e.target.closest("[data-phase1-suggest-toggle]");
      if (suggestToggle && root.contains(suggestToggle)) {
        var suggestWrap = suggestToggle.closest("[data-phase1-suggest]");
        var suggestPanel = suggestWrap
          ? qs("[data-phase1-suggest-panel]", suggestWrap)
          : null;
        if (!suggestPanel) return;
        var willOpen = suggestPanel.hidden;
        closePhase1SuggestPanels(willOpen ? suggestPanel : null);
        suggestPanel.hidden = !willOpen;
        suggestToggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
        if (willOpen) {
          var input = qs("[data-phase1-suggest-input]", suggestPanel);
          if (input) input.focus();
        }
        return;
      }

      var btn = e.target.closest("[data-url-save]");
      if (!btn || !root.contains(btn)) return;
      var block = btn.closest("[data-url-block]");
      if (!block) return;
      saveUrlPaste(block);
    });

    root.addEventListener("input", function (e) {
      if (e.target.closest("[data-url-note], [data-url-paste]")) markReviewActivity();
      var input = e.target.closest("[data-phase1-suggest-input]");
      if (!input || !root.contains(input)) return;
      var kind = input.getAttribute("data-phase1-suggest-kind") || "";
      var key = input.getAttribute("data-phase1-suggest-key") || "";
      if (kind === "shorthand") {
        setShorthandSuggestion(key, input.value);
      } else if (kind === "enrichment") {
        setEnrichmentSuggestion(key, input.value);
      } else if (kind === "idea") {
        setIdeaSuggestion(key, input.value);
      } else if (kind === "line") {
        setLineSuggestion(key, input.value);
      }
    });

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-thought-merge-menu]")) return;
      closeThoughtMergeMenus();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var mergeOpen = qs("[data-thought-merge-panel]:not([hidden])");
      if (mergeOpen) {
        closeThoughtMergeMenus();
        e.preventDefault();
        return;
      }
      var panel = qs("[data-phase1-note-suggest]");
      if (!panel || panel.hidden) return;
      panel.hidden = true;
      noteSuggestAnchor = null;
    });

    window.addEventListener(
      "scroll",
      function () {
        var panel = qs("[data-phase1-note-suggest]");
        if (!panel || panel.hidden || !noteSuggestAnchor || !noteSuggestAnchor.isConnected) return;
        placeNoteSuggest(panel, noteSuggestAnchor);
      },
      true
    );

    document.addEventListener("phase1-regions-changed", function () {
      var panel = qs("[data-phase1-note-suggest]");
      if (panel) panel.hidden = true;
      noteSuggestAnchor = null;
      syncNoteSuggestMarks();
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-phase1-suggest]")) {
        closePhase1SuggestPanels();
      }
    });

    initPhase1Links();
    initPhase1Minimap();
    initPhase1Regions();
    initPhase1History();
    refreshAttentionCounts();

    function initPhase1History() {
      var bar = qs("[data-phase1-history]");
      var doc = qs("[data-phase1-lines]");
      if (!bar || !doc) return;
      var entries = [];
      var index = -1;
      var applying = false;
      var burst = null;
      var undoBtn = qs("[data-history-undo]", bar);
      var redoBtn = qs("[data-history-redo]", bar);
      var saveBtn = qs("[data-history-save]", bar);
      var saveLabel = saveBtn ? saveBtn.textContent : "Save";
      var archive = [];
      var journalItems = [];
      var journalTimer = 0;
      var undoGoto = null;
      var undoMenu = qs("[data-undo-menu]", bar);
      var undoMenuList = qs("[data-undo-menu-list]", bar);
      var undoMenuEmpty = qs("[data-undo-menu-empty]", bar);
      var undoMenuToggle = qs("[data-undo-menu-toggle]", bar);
      var undoModal = qs("[data-undo-modal]", bar);
      var undoModalList = qs("[data-undo-modal-list]", bar);
      var undoModalEmpty = qs("[data-undo-modal-empty]", bar);
      var undoModalPager = qs("[data-undo-modal-pager]", bar);
      var undoModalPrev = qs("[data-undo-modal-prev]", bar);
      var undoModalNext = qs("[data-undo-modal-next]", bar);
      var undoModalStatus = qs("[data-undo-modal-status]", bar);
      var undoModalPage = 0;

      function historyFile() {
        return doc.getAttribute("data-phase1-file") || "";
      }

      function undoStoreKey(file) {
        var folder = document.body.getAttribute("data-input-folder") || "";
        return "scattered-notes:undos:" + folder + "\n" + (file || historyFile());
      }

      function undoId() {
        return "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      }

      function undoWhen(at) {
        return formatWallTime(at, true, true);
      }

      function stampEntry(entry) {
        if (!entry.id) entry.id = undoId();
        if (!entry.at) entry.at = Date.now();
        return entry;
      }

      function rememberEntry(entry) {
        stampEntry(entry);
        var known = false;
        for (var i = 0; i < archive.length; i++) {
          if (archive[i].id === entry.id) {
            known = true;
            break;
          }
        }
        if (!known) {
          archive.push({ id: entry.id, label: entry.label, at: entry.at, snap: entry.snap, file: entry.file || historyFile() });
          if (archive.length > 100) archive = archive.slice(archive.length - 100);
        }
        journalUpsert(entry, entry.file || historyFile(), false);
      }

      function journalUpsert(entry, file, silent) {
        if (!entry || !entry.id || !entry.label || !entry.snap) return;
        var name = file || historyFile();
        var row = { id: entry.id, label: entry.label, at: entry.at || Date.now(), file: name, snap: entry.snap };
        var found = false;
        for (var i = 0; i < journalItems.length; i++) {
          if (journalItems[i].id === row.id) {
            journalItems[i] = row;
            found = true;
            break;
          }
        }
        if (!found) journalItems.push(row);
        journalItems.sort(function (a, b) { return (a.at || 0) - (b.at || 0) || String(a.id).localeCompare(String(b.id)); });
        if (journalItems.length > 100) journalItems = journalItems.slice(journalItems.length - 100);
        if (name === historyFile()) {
          var known = false;
          for (i = 0; i < archive.length; i++) {
            if (archive[i].id === row.id) {
              known = true;
              break;
            }
          }
          if (!known) archive.push({ id: row.id, label: row.label, at: row.at, snap: row.snap, file: name });
        }
        if (!silent) scheduleJournalSave();
      }

      function scheduleJournalSave() {
        if (isPhasePreview) return;
        clearTimeout(journalTimer);
        journalTimer = setTimeout(saveJournal, 200);
      }

      function saveJournal() {
        journalTimer = 0;
        if (isPhasePreview) return Promise.resolve();
        return fetch("index.php?action=undo-journal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: journalItems }),
          keepalive: true,
        }).catch(function () {});
      }

      function saveJournalNow() {
        clearTimeout(journalTimer);
        journalTimer = 0;
        if (isPhasePreview) return;
        var body = JSON.stringify({ items: journalItems });
        if (navigator.sendBeacon) {
          var blob = new Blob([body], { type: "application/json" });
          if (navigator.sendBeacon("index.php?action=undo-journal", blob)) return;
        }
        saveJournal();
      }

      function absorbJournal(items) {
        (items || []).forEach(function (item) {
          journalUpsert(item, item && item.file, true);
        });
        if (undoModal && !undoModal.hidden) renderUndoModal();
        maybeApplyUndoGoto();
      }

      function loadJournal() {
        if (isPhasePreview) return;
        fetch("index.php?action=undo-journal")
          .then(function (res) { return res.json(); })
          .then(function (data) {
            if (!data || !data.ok || !Array.isArray(data.items)) return;
            absorbJournal(data.items);
          })
          .catch(function () {});
      }

      function maybeApplyUndoGoto() {
        if (!undoGoto || undoGoto.done || undoGoto.file !== historyFile()) return;
        var found = null;
        journalItems.forEach(function (item) {
          if (item.id === undoGoto.id) found = item;
        });
        if (!found) {
          archive.forEach(function (item) {
            if (item.id === undoGoto.id) found = item;
          });
        }
        if (!found || !found.snap) return;
        undoGoto.done = true;
        goToEntry(found);
      }

      function migrateUndoFile(from, to) {
        if (!from || !to || from === to) return;
        var fromKey = undoStoreKey(from);
        var toKey = undoStoreKey(to);
        try {
          var raw = localStorage.getItem(fromKey);
          if (raw && !localStorage.getItem(toKey)) localStorage.setItem(toKey, raw);
          if (raw) localStorage.removeItem(fromKey);
        } catch (err) {}
        var changed = false;
        journalItems.forEach(function (item) {
          if (item.file === from) {
            item.file = to;
            changed = true;
          }
        });
        if (changed) saveJournalNow();
      }

      function persistUndo() {
        var key = undoStoreKey();
        var payload = { index: index, entries: entries, archive: archive };
        try {
          localStorage.setItem(key, JSON.stringify(payload));
        } catch (err) {
          while (archive.length > 1) {
            archive.shift();
            try {
              localStorage.setItem(key, JSON.stringify({ index: index, entries: entries, archive: archive }));
              return;
            } catch (err2) {}
          }
        }
      }

      function loadUndo() {
        try {
          var raw = localStorage.getItem(undoStoreKey());
          if (!raw) return null;
          var data = JSON.parse(raw);
          if (!data || !Array.isArray(data.entries)) return null;
          return data;
        } catch (err) {
          return null;
        }
      }

      function cloneSuggestions(state) {
        var source = state || phase1SuggestState;
        function copy(bucket) {
          var out = {};
          Object.keys(bucket || {}).sort().forEach(function (key) {
            out[key] = bucket[key];
          });
          return out;
        }
        return {
          shorthands: copy(source.shorthands),
          enrichments: copy(source.enrichments),
          ideas: copy(source.ideas),
          lines: copy(source.lines),
        };
      }

      function readRegions() {
        return phase1Sections(doc).map(function (section) {
          return qsa(".thought-row", section).map(function (row) {
            return row.getAttribute("data-source-line") || "";
          }).filter(Boolean);
        }).filter(function (lines) { return lines.length > 0; });
      }

      function snapshot(suggestions, regions, deleted, links) {
        return {
          suggestions: suggestions || cloneSuggestions(),
          regions: regions || readRegions(),
          deleted: deleted || phase1SessionDeleteList(),
          links: links || phase1LinksClone(),
        };
      }

      function sameSnapshot(a, b) {
        if (!a || !b) return false;
        return JSON.stringify(a.suggestions) === JSON.stringify(b.suggestions)
          && JSON.stringify(a.regions) === JSON.stringify(b.regions)
          && JSON.stringify(phase1NormalizeLineList(a.deleted)) === JSON.stringify(phase1NormalizeLineList(b.deleted))
          && JSON.stringify(a.links || null) === JSON.stringify(b.links || null);
      }

      function liveSnapshot() {
        return snapshot();
      }

      function isDirty() {
        if (index < 0 || !entries[index]) return false;
        return !sameSnapshot(entries[index].snap, liveSnapshot());
      }

      function renderHistory() {
        var dirty = isDirty();
        if (undoBtn) undoBtn.disabled = index <= 0 && !dirty;
        if (redoBtn) redoBtn.disabled = dirty || index >= entries.length - 1;
        renderUndoMenu();
        if (undoModal && !undoModal.hidden) renderUndoModal();
      }

      function sessionUndoItems() {
        var items = [];
        var start = isDirty() ? index : index - 1;
        for (var i = start; i >= 0; i--) {
          if (entries[i]) items.push(entries[i]);
        }
        return items;
      }

      function closeUndoMenu() {
        if (!undoMenu || undoMenu.hidden) return;
        undoMenu.hidden = true;
        if (undoMenuToggle) undoMenuToggle.setAttribute("aria-expanded", "false");
      }

      function closeUndoModal() {
        if (!undoModal) return;
        undoModal.hidden = true;
      }

      function goToEntry(entry) {
        if (!entry || !entry.snap) return;
        var found = -1;
        entries.forEach(function (item, i) {
          if (item.id === entry.id) found = i;
        });
        if (found >= 0) {
          jumpHistory(found);
          return;
        }
        if (burst) {
          clearTimeout(burst.timer);
          burst = null;
        }
        applySnapshot(entry.snap);
        entries = entries.slice(0, Math.max(0, index + 1));
        entries.push(entry);
        if (entries.length > 80) entries.shift();
        index = entries.length - 1;
        rememberEntry(entry);
        renderHistory();
        persistUndo();
      }

      function renderUndoMenu() {
        var showDate = undoShowsDate();
        if (undoMenu) undoMenu.classList.toggle("undo-menu--dated", showDate);
        var dateToggle = qs("[data-undo-show-date]", bar);
        if (dateToggle) dateToggle.setAttribute("aria-checked", showDate ? "true" : "false");
        if (!undoMenuList) return;
        undoMenuList.innerHTML = "";
        var items = sessionUndoItems();
        if (undoMenuEmpty) undoMenuEmpty.hidden = items.length > 0;
        items.forEach(function (entry) {
          var item = document.createElement("li");
          var button = document.createElement("button");
          button.type = "button";
          button.className = "app-header__history-step undo-menu__step";
          var name = document.createElement("span");
          name.className = "undo-menu__label";
          name.textContent = entry.label;
          button.appendChild(name);
          var when = formatWallTime(entry.at, showDate, false);
          if (when) {
            var time = document.createElement("time");
            time.className = "undo-menu__when";
            time.dateTime = new Date(entry.at).toISOString();
            time.textContent = when;
            time.title = formatWallTime(entry.at, true, true);
            button.appendChild(time);
          }
          button.addEventListener("click", function () {
            closeUndoMenu();
            goToEntry(entry);
          });
          item.appendChild(button);
          undoMenuList.appendChild(item);
        });
      }

      function undoModalItems() {
        if (journalItems.length) {
          return journalItems.slice().sort(function (a, b) {
            return (b.at || 0) - (a.at || 0) || String(b.id).localeCompare(String(a.id));
          });
        }
        return archive.slice().reverse();
      }

      function renderUndoModal() {
        if (!undoModalList) return;
        undoModalList.innerHTML = "";
        var items = undoModalItems();
        var pageSize = 10;
        var pages = Math.max(1, Math.ceil(items.length / pageSize));
        if (undoModalPage > pages - 1) undoModalPage = pages - 1;
        if (undoModalPage < 0) undoModalPage = 0;
        var start = undoModalPage * pageSize;
        var pageItems = items.slice(start, start + pageSize);
        if (undoModalEmpty) undoModalEmpty.hidden = items.length > 0;
        if (undoModalPager) undoModalPager.hidden = items.length <= pageSize;
        if (undoModalStatus) {
          var end = items.length === 0 ? 0 : start + pageItems.length;
          undoModalStatus.textContent = items.length === 0 ? "" : (start + 1) + "–" + end + " of " + items.length;
        }
        if (undoModalPrev) undoModalPrev.disabled = undoModalPage <= 0;
        if (undoModalNext) undoModalNext.disabled = undoModalPage >= pages - 1;
        var currentId = entries[index] ? entries[index].id : "";
        pageItems.forEach(function (entry) {
          var item = document.createElement("li");
          var button = document.createElement("button");
          button.type = "button";
          button.className = "app-header__history-step undo-modal__step";
          if (entry.id === currentId && !isDirty()) button.classList.add("is-current");
          var name = document.createElement("span");
          name.textContent = entry.label || "Undo";
          button.appendChild(name);
          var when = undoWhen(entry.at);
          var where = entry.file || "";
          if (when || where) {
            var time = document.createElement("span");
            time.className = "undo-modal__when";
            time.textContent = where && when ? where + " · " + when : (where || when);
            button.appendChild(time);
          }
          button.addEventListener("click", function () {
            var file = entry.file || historyFile();
            if (file && file !== historyFile()) {
              try {
                sessionStorage.setItem("scattered-notes:undo-goto", JSON.stringify({ file: file, id: entry.id }));
              } catch (err) {}
              window.location.href = "index.php?file=" + encodeURIComponent(file);
              return;
            }
            if (entry.id === currentId && !isDirty()) {
              closeUndoModal();
              return;
            }
            closeUndoModal();
            goToEntry(entry);
          });
          item.appendChild(button);
          undoModalList.appendChild(item);
        });
      }

      function pushSnapshot(label, snap) {
        if (applying) return;
        var next = snap || liveSnapshot();
        if (index >= 0 && sameSnapshot(entries[index].snap, next)) return;
        entries = entries.slice(0, index + 1);
        var entry = stampEntry({ label: label, snap: next });
        entries.push(entry);
        if (entries.length > 80) {
          entries.shift();
        }
        index = entries.length - 1;
        rememberEntry(entry);
        renderHistory();
        persistUndo();
      }

      function flushBurst() {
        if (!burst) return;
        var label = burst.label;
        var regions = burst.regions;
        var deleted = burst.deleted;
        clearTimeout(burst.timer);
        burst = null;
        pushSnapshot(label, snapshot(cloneSuggestions(), regions, deleted));
      }

      function applySnapshot(snap) {
        applying = true;
        phase1SuggestState = cloneSuggestions(snap.suggestions);
        qsa("[data-phase1-suggest-input]", root).forEach(function (input) {
          var kind = input.getAttribute("data-phase1-suggest-kind") || "";
          var key = input.getAttribute("data-phase1-suggest-key") || "";
          var text = "";
          if (kind === "shorthand") {
            var stored = findShorthandTokenKey(key);
            text = phase1SuggestState.shorthands[stored] || "";
          } else if (kind === "idea") {
            text = phase1SuggestState.ideas[key] || "";
          } else if (kind === "line") {
            text = phase1SuggestState.lines[key] || "";
          } else {
            text = phase1SuggestState.enrichments[key] || "";
          }
          input.value = text;
          if (kind === "shorthand") syncShorthandUi(key, text);
          else if (kind === "enrichment") syncEnrichmentUi(key, text);
        });
        syncNoteSuggestMarks();
        refreshAttentionCounts();
        var byLine = {};
        qsa(".thought-row", doc).forEach(function (row) {
          byLine[row.getAttribute("data-source-line") || ""] = row;
        });
        phase1SessionDeleted = {};
        phase1NormalizeLineList(snap.deleted).forEach(function (n) {
          phase1SessionDeleted[String(n)] = true;
        });
        var sections = phase1Sections(doc);
        var groups = snap.regions || [];
        while (sections.length < groups.length) {
          var created = phase1NewThought();
          if (sections.length) sections[sections.length - 1].after(created);
          else doc.appendChild(created);
          sections.push(created);
        }
        groups.forEach(function (lines, i) {
          var section = sections[i];
          lines.forEach(function (line) {
            var row = byLine[line];
            if (!row) return;
            var handle = qs('[data-thought-resize="bottom"]', section);
            if (handle) section.insertBefore(row, handle);
            else section.appendChild(row);
          });
        });
        sections.slice(groups.length).forEach(function (section) {
          section.remove();
        });
        var stash = phase1DeletedStash();
        phase1NormalizeLineList(snap.deleted).forEach(function (n) {
          var row = byLine[String(n)];
          if (!row || !stash) return;
          stash.appendChild(row);
        });
        if (snap.links) phase1LinksRestore(snap.links);
        paintPhase1Thoughts();
        applying = false;
        clearTimeout(phase1SuggestTimer);
        clearTimeout(phase1RegionSaveTimer);
        savePhase1Suggestions();
        savePhase1Regions();
        if (snap.links) savePhase1Links();
        renderHistory();
      }

      function jumpHistory(nextIndex) {
        if (nextIndex < 0 || nextIndex >= entries.length || !entries[nextIndex]) return;
        if (burst) {
          clearTimeout(burst.timer);
          burst = null;
        }
        index = nextIndex;
        applySnapshot(entries[index].snap);
        persistUndo();
      }

      phase1History.noteSuggest = function (label) {
        if (applying) return;
        markReviewActivity();
        if (!burst) burst = { label: label, regions: readRegions(), deleted: phase1SessionDeleteList(), timer: 0 };
        burst.label = label;
        clearTimeout(burst.timer);
        burst.timer = setTimeout(flushBurst, 700);
        renderHistory();
      };

      phase1History.push = function (label) {
        markReviewActivity();
        flushBurst();
        pushSnapshot(label || "Edit notes");
      };

      phase1History.undo = function () {
        if (burst) {
          clearTimeout(burst.timer);
          burst = null;
        }
        if (isDirty()) {
          applySnapshot(entries[index].snap);
          return;
        }
        if (index <= 0) return;
        jumpHistory(index - 1);
      };

      phase1History.redo = function () {
        if (burst || isDirty()) return;
        if (index >= entries.length - 1) return;
        jumpHistory(index + 1);
      };

      phase1History.migrateFile = migrateUndoFile;

      phase1History.save = function () {
        flushBurst();
        clearTimeout(phase1SuggestTimer);
        clearTimeout(phase1RegionSaveTimer);
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = "Saving";
        }
        return Promise.all([savePhase1Suggestions(), savePhase1Regions(), savePhase1Links()]).then(function (results) {
          var ok = results.every(function (result) { return result && result.ok; });
          if (!saveBtn) return;
          saveBtn.disabled = false;
          saveBtn.textContent = ok ? "Saved" : "Not saved";
          setTimeout(function () {
            if (saveBtn) saveBtn.textContent = saveLabel;
          }, 1400);
        });
      };

      var undoDateToggle = qs("[data-undo-show-date]", bar);
      if (undoDateToggle) {
        undoDateToggle.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          setUndoShowsDate(undoDateToggle.getAttribute("aria-checked") !== "true");
          renderUndoMenu();
        });
      }
      document.addEventListener("scattered-notes-time", function () {
        renderUndoMenu();
        if (undoModal && !undoModal.hidden) renderUndoModal();
      });

      if (undoMenuToggle && undoMenu) {
        undoMenuToggle.addEventListener("click", function (e) {
          e.stopPropagation();
          if (undoMenu.hidden) {
            closeHeaderDisclosures(undoMenu);
            undoMenu.hidden = false;
            undoMenuToggle.setAttribute("aria-expanded", "true");
            renderUndoMenu();
          } else {
            closeUndoMenu();
          }
        });
        document.addEventListener("click", function (e) {
          if (undoMenu.hidden || bar.contains(e.target)) return;
          closeUndoMenu();
        });
      }
      var undoMore = qs("[data-undo-more]", bar);
      if (undoMore) {
        undoMore.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          closeUndoMenu();
          if (!undoModal) return;
          undoModalPage = 0;
          renderUndoModal();
          undoModal.hidden = false;
          var closeBtn = qs(".undo-modal__close", undoModal);
          if (closeBtn) closeBtn.focus();
        });
      }
      if (undoModal) {
        if (undoModal.parentNode !== document.body) document.body.appendChild(undoModal);
        undoModal.addEventListener("click", function (e) {
          if (e.target.closest("[data-undo-modal-prev]")) {
            e.preventDefault();
            if (undoModalPage > 0) undoModalPage -= 1;
            renderUndoModal();
            return;
          }
          if (e.target.closest("[data-undo-modal-next]")) {
            e.preventDefault();
            undoModalPage += 1;
            renderUndoModal();
            return;
          }
          if (e.target !== undoModal && !e.target.closest("[data-undo-modal-close]")) return;
          e.preventDefault();
          closeUndoModal();
        });
      }
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        if (undoModal && !undoModal.hidden) {
          closeUndoModal();
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (undoMenu && !undoMenu.hidden) {
          closeUndoMenu();
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      if (undoBtn) undoBtn.addEventListener("click", function () { phase1History.undo(); });
      if (redoBtn) redoBtn.addEventListener("click", function () { phase1History.redo(); });
      if (saveBtn) saveBtn.addEventListener("click", function () { phase1History.save(); });
      document.addEventListener("keydown", function (e) {
        if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
        var key = String(e.key || "").toLowerCase();
        var inSuggest = e.target && e.target.closest && e.target.closest("[data-phase1-suggest-input]");
        var typingElsewhere = e.target && (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT" || e.target.isContentEditable) && !inSuggest;
        if (typingElsewhere) return;
        if (key === "s" && !e.shiftKey) {
          e.preventDefault();
          phase1History.save();
          return;
        }
        if (key !== "z") return;
        e.preventDefault();
        if (e.shiftKey) phase1History.redo();
        else phase1History.undo();
      });

      window.addEventListener("pagehide", function () {
        flushBurst();
        saveJournalNow();
      });

      try {
        undoGoto = JSON.parse(sessionStorage.getItem("scattered-notes:undo-goto") || "null");
        sessionStorage.removeItem("scattered-notes:undo-goto");
      } catch (err) {
        undoGoto = null;
      }

      var storedUndo = loadUndo();
      if (storedUndo && storedUndo.entries.length) {
        archive = Array.isArray(storedUndo.archive) ? storedUndo.archive : [];
        archive.forEach(function (entry) {
          journalUpsert(entry, entry && entry.file, true);
        });
        entries = storedUndo.entries.filter(function (entry) {
          return entry && entry.snap && entry.label;
        });
        entries.forEach(stampEntry);
        index = typeof storedUndo.index === "number" ? storedUndo.index : entries.length - 1;
        if (index < 0) index = 0;
        if (index > entries.length - 1) index = entries.length - 1;
        entries.forEach(rememberEntry);
        var liveUndo = liveSnapshot();
        if (!entries.length || !entries[index] || !sameSnapshot(entries[index].snap, liveUndo)) {
          pushSnapshot("Open");
        } else {
          renderHistory();
        }
      } else {
        pushSnapshot("Open");
      }
      loadJournal();
      maybeApplyUndoGoto();
    }
  })();

  function phase1Hue(id, previous) {
    var hues = [199, 152, 42, 270, 330, 12, 88, 230];
    var hue = hues[(id - 1) % hues.length];
    if (previous !== null && hue === previous) {
      hue = hues[id % hues.length];
    }
    return hue;
  }

  function phase1PreviewFrom(row) {
    if (!row) return "";
    var texts = qsa(".line__text", row);
    var text = "";
    for (var i = 0; i < texts.length; i++) {
      var line = texts[i].closest(".line");
      if (line && (line.classList.contains("line--added") || line.classList.contains("line--rewrite"))) continue;
      text = texts[i].textContent || "";
      break;
    }
    text = text.replace(/\s+/g, " ").trim();
    if (text.length > 84) {
      text = text.slice(0, 83).replace(/\s+$/, "") + "…";
    }
    return text;
  }

  function phase1MergeArrow(direction) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "12");
    svg.setAttribute("height", "12");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.4");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", direction === "up" ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6");
    svg.appendChild(path);
    return svg;
  }

  function phase1MergeMenu() {
    var wrap = document.createElement("div");
    wrap.className = "thought-merge";
    wrap.setAttribute("data-thought-merge-menu", "");
    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "thought__action thought-merge__toggle";
    toggle.setAttribute("data-thought-merge-toggle", "");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.appendChild(uiIcon("merge"));
    var toggleLabel = document.createElement("span");
    toggleLabel.className = "ui-icon-label";
    toggleLabel.textContent = "Merge";
    toggle.appendChild(toggleLabel);
    var panel = document.createElement("div");
    panel.className = "thought-merge__menu";
    panel.setAttribute("data-thought-merge-panel", "");
    panel.setAttribute("role", "menu");
    panel.hidden = true;
    function item(direction, label) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "thought-merge__item";
      button.setAttribute("role", "menuitem");
      button.setAttribute("data-thought-merge", direction);
      button.appendChild(phase1MergeArrow(direction === "prev" ? "up" : "down"));
      button.appendChild(document.createTextNode(label));
      return button;
    }
    panel.appendChild(item("prev", "Merge up"));
    panel.appendChild(item("next", "Merge down"));
    wrap.appendChild(toggle);
    wrap.appendChild(panel);
    return wrap;
  }

  function phase1RearrangeMenu() {
    var wrap = document.createElement("div");
    wrap.className = "thought-merge";
    wrap.setAttribute("data-thought-rearrange-menu", "");
    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "thought__action";
    toggle.setAttribute("data-thought-rearrange", "");
    toggle.draggable = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.title = "Move this note up or down, or drag it onto the map";
    toggle.appendChild(uiIcon("reorder"));
    var toggleLabel = document.createElement("span");
    toggleLabel.className = "ui-icon-label";
    toggleLabel.textContent = "Rearrange";
    toggle.appendChild(toggleLabel);
    var panel = document.createElement("div");
    panel.className = "thought-merge__menu";
    panel.setAttribute("data-thought-rearrange-panel", "");
    panel.setAttribute("role", "menu");
    panel.hidden = true;
    function item(direction, label) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "thought-merge__item";
      button.setAttribute("role", "menuitem");
      button.setAttribute("data-thought-reorder", direction);
      button.appendChild(phase1MergeArrow(direction === "prev" ? "up" : "down"));
      button.appendChild(document.createTextNode(label));
      return button;
    }
    panel.appendChild(item("prev", "Move up"));
    panel.appendChild(item("next", "Move down"));
    var hint = document.createElement("p");
    hint.className = "thought-merge__hint";
    hint.textContent = "Or drag this button onto the map";
    panel.appendChild(hint);
    wrap.appendChild(toggle);
    wrap.appendChild(panel);
    return wrap;
  }

  function closeThoughtMergeMenus(except) {
    qsa("[data-thought-merge-panel]").forEach(function (panel) {
      if (except && panel === except) return;
      panel.hidden = true;
      var menu = panel.closest("[data-thought-merge-menu]");
      var toggle = menu ? qs("[data-thought-merge-toggle]", menu) : null;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function phase1ThoughtHeader() {
    var header = document.createElement("header");
    header.className = "thought__head";
    var index = document.createElement("span");
    index.className = "thought__index";
    var range = document.createElement("span");
    range.className = "thought__range";
    var preview = document.createElement("span");
    preview.className = "thought__preview";
    var actions = document.createElement("div");
    actions.className = "thought__actions";
    function action(label, attr, value, icon) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "thought__action";
      if (icon) button.appendChild(uiIcon(icon));
      var text = document.createElement("span");
      text.className = "ui-icon-label";
      text.textContent = label;
      button.appendChild(text);
      button.setAttribute(attr, value);
      return button;
    }
    if (document.querySelector("[data-phase1-file-ops]")) {
      var ownBtn = action("Own file", "data-thought-file", "", "own");
      ownBtn.hidden = true;
      actions.appendChild(ownBtn);
    }
    actions.appendChild(action("Split", "data-thought-split", "", "split"));
    actions.appendChild(phase1MergeMenu());
    if (document.querySelector("[data-phase1-file-ops]")) {
      actions.appendChild(phase1RearrangeMenu());
    }
    var deleteBtn = action("Delete", "data-thought-delete", "", "trash");
    deleteBtn.classList.add("thought__action--danger");
    actions.appendChild(deleteBtn);
    header.appendChild(index);
    header.appendChild(range);
    header.appendChild(preview);
    header.appendChild(actions);
    return header;
  }

  function phase1Sections(doc) {
    return qsa("section.thought", doc || document);
  }

  function phase1IdeaEdge() {
    var edge = document.createElement("button");
    edge.type = "button";
    edge.className = "thought__edge";
    edge.setAttribute("data-idea-suggest", "");
    edge.setAttribute("aria-label", "Suggestion for this whole idea");
    edge.title = "Suggestion for this whole idea";
    return edge;
  }

  function phase1NewThought() {
    var section = document.createElement("section");
    section.className = "thought";
    section.setAttribute("data-thought", "0");
    section.appendChild(phase1IdeaEdge());
    section.appendChild(phase1ThoughtHeader());
    return section;
  }

  function phase1Summary(count) {
    var el = qs("[data-thought-summary]");
    if (!el) return;
    if (count === 0) {
      var emptyText = "No note text in this file yet.";
      if (phase1DeletedIdeaNote()) {
        emptyText += " Deleted ideas stay out of every phase.";
      }
      el.textContent = emptyText + " The map is this whole file.";
      return;
    }
    var mode = el.getAttribute("data-thought-mode") || "dashes";
    var noun = count === 1 ? "note" : "notes";
    var how = (mode === "dashes" || mode === "dividers")
      ? "split on divider lines or two blank lines"
      : "split on blank lines";
    var text = count + " distinct " + noun + ", " + how + ".";
    if (el.getAttribute("data-thought-edited") === "1") {
      text += " Your boundary edits are saved.";
    }
    if (phase1DeletedIdeaNote()) {
      text += " Deleted ideas stay out of every phase.";
    }
    text += " The map is this whole file.";
    el.textContent = text;
  }

  function paintPhase1Thoughts() {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return [];
    var sections = phase1Sections(doc);
    var previous = null;
    sections.forEach(function (section, i) {
      var id = i + 1;
      var hue = phase1Hue(id, previous);
      previous = hue;
      section.style.setProperty("--thought-hue", String(hue));
      section.setAttribute("data-thought", String(id));
      section.id = "thought-" + id;
      var rows = qsa(".thought-row", section);
      var start = rows.length ? rows[0].getAttribute("data-source-line") || "" : "";
      var end = rows.length ? rows[rows.length - 1].getAttribute("data-source-line") || "" : "";
      var file = doc.getAttribute("data-phase1-file") || "";
      section.setAttribute("data-idea-key", start && end ? file + ":" + start + "-" + end : "");
      if (!qs("[data-idea-suggest]", section)) {
        var header = qs(".thought__head", section);
        var edge = phase1IdeaEdge();
        if (header) section.insertBefore(edge, header);
        else section.insertBefore(edge, section.firstChild);
      }
      var indexEl = qs(".thought__index", section);
      if (indexEl) indexEl.textContent = "Note " + id;
      var rangeEl = qs(".thought__range", section);
      if (rangeEl) {
        rangeEl.textContent = start === end ? "line " + start : "lines " + start + "–" + end;
      }
      var previewEl = qs(".thought__preview", section);
      if (previewEl) previewEl.textContent = phase1PreviewFrom(rows[0]);
      var ownBtn = qs("[data-thought-file]", section);
      if (ownBtn) ownBtn.hidden = sections.length < 2;
      var head = qs(".thought__head", section);
      if (head && document.querySelector("[data-phase1-file-ops]")) {
        var canDrag = sections.length > 1;
        head.draggable = canDrag;
        if (canDrag) {
          head.setAttribute("data-thought-drag", "");
          head.title = "Drag to rearrange this note, or drop it on a file";
        } else {
          head.removeAttribute("data-thought-drag");
          head.removeAttribute("title");
        }
      }
      var splitBtn = qs("[data-thought-split]", section);
      if (splitBtn) {
        splitBtn.disabled = rows.length < 2;
        setActionLabel(splitBtn, "Split");
        splitBtn.title = rows.length < 2 ? "A one-line note cannot be split" : "Split this note into two";
        splitBtn.setAttribute("aria-pressed", "false");
      }
      var up = qs('[data-thought-merge="prev"]', section);
      var down = qs('[data-thought-merge="next"]', section);
      var mergeToggle = qs("[data-thought-merge-toggle]", section);
      if (up) up.disabled = i === 0;
      if (down) down.disabled = i === sections.length - 1;
      if (mergeToggle) mergeToggle.disabled = i === 0 && i === sections.length - 1;
      var rearrangeMenu = qs("[data-thought-rearrange-menu]", section);
      if (rearrangeMenu) rearrangeMenu.hidden = sections.length < 2;
      var rearrangeUp = qs('[data-thought-reorder="prev"]', section);
      var rearrangeDown = qs('[data-thought-reorder="next"]', section);
      if (rearrangeUp) rearrangeUp.disabled = i === 0;
      if (rearrangeDown) rearrangeDown.disabled = i === sections.length - 1;
      section.classList.remove("is-splitting");
      syncPhase1ResizeHandle(section, "top", i === 0);
      syncPhase1ResizeHandle(section, "bottom", i === sections.length - 1);
    });
    phase1Summary(sections.length);
    document.dispatchEvent(new CustomEvent("phase1-regions-changed"));
    return sections;
  }

  function syncPhase1ResizeHandle(section, edge, hide) {
    var handle = qs('[data-thought-resize="' + edge + '"]', section);
    if (!handle) {
      handle = document.createElement("button");
      handle.type = "button";
      handle.className = "thought__resize thought__resize--" + edge;
      handle.setAttribute("data-thought-resize", edge);
      handle.setAttribute(
        "aria-label",
        edge === "top" ? "Resize the top of this idea" : "Resize the bottom of this idea"
      );
      handle.title = edge === "top" ? "Drag the top edge to resize" : "Drag the bottom edge to resize";
      if (edge === "top") section.insertBefore(handle, section.firstChild);
      else section.appendChild(handle);
    }
    handle.hidden = hide;
  }

  function clearPhase1SplitMode(except) {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return;
    qsa(".thought.is-splitting", doc).forEach(function (section) {
      if (except && section === except) return;
      section.classList.remove("is-splitting");
      var button = qs("[data-thought-split]", section);
      if (!button) return;
      setActionLabel(button, "Split");
      button.setAttribute("aria-pressed", "false");
    });
  }

  var phase1RegionSaveTimer = 0;
  var phase1RegionSaveChain = Promise.resolve();
  var phase1RegionSaveGen = 0;
  var phase1SessionDeleted = {};

  function phase1NormalizeLineList(list) {
    var seen = {};
    (list || []).forEach(function (n) {
      n = parseInt(n, 10);
      if (n > 0) seen[n] = true;
    });
    return Object.keys(seen).map(function (n) { return parseInt(n, 10); }).sort(function (a, b) { return a - b; });
  }

  function phase1SessionDeleteList() {
    return phase1NormalizeLineList(Object.keys(phase1SessionDeleted || {}));
  }

  function phase1InitialDeletes() {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return [];
    try {
      return phase1NormalizeLineList(JSON.parse(doc.getAttribute("data-phase1-deletes") || "[]"));
    } catch (err) {
      return [];
    }
  }

  function phase1DeletesForSave() {
    var set = {};
    phase1InitialDeletes().forEach(function (n) { set[n] = true; });
    phase1SessionDeleteList().forEach(function (n) { set[n] = true; });
    return phase1NormalizeLineList(Object.keys(set));
  }

  function phase1DeletedIdeaNote() {
    var el = qs("[data-thought-summary]");
    var marked = el && parseInt(el.getAttribute("data-thought-deleted") || "0", 10) > 0;
    return marked || phase1SessionDeleteList().length > 0;
  }

  function phase1DeletedStash() {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return null;
    var stash = qs("[data-phase1-deleted-stash]", doc);
    if (!stash) {
      stash = document.createElement("div");
      stash.setAttribute("data-phase1-deleted-stash", "");
      stash.hidden = true;
      doc.appendChild(stash);
    }
    return stash;
  }

  function savePhase1Regions() {
    var doc = qs("[data-phase1-lines]");
    if (!doc) return Promise.resolve({ ok: false });
    var gen = ++phase1RegionSaveGen;
    var file = doc.getAttribute("data-phase1-file") || "";
    var starts = phase1Sections(doc).map(function (section) {
      var row = qs(".thought-row", section);
      return row ? parseInt(row.getAttribute("data-source-line") || "0", 10) : 0;
    }).filter(function (n) { return n > 0; });
    var deletes = phase1DeletesForSave();
    var run = function () {
      return fetch("index.php?action=save-phase1-regions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: file, starts: starts, deletes: deletes }),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          var summary = qs("[data-thought-summary]");
          var ok = !!(data && data.ok);
          if (gen === phase1RegionSaveGen && summary) {
            if (!ok) {
              summary.setAttribute("data-thought-edited", "0");
              phase1Summary(phase1Sections(doc).length);
              summary.textContent = summary.textContent.replace(
                " The map is this whole file.",
                " Could not save boundary edits. The map is this whole file."
              );
            } else {
              summary.setAttribute("data-thought-edited", data.edited ? "1" : "0");
              phase1Summary(phase1Sections(doc).length);
            }
          }
          return { ok: ok };
        })
        .catch(function () {
          var summary = qs("[data-thought-summary]");
          if (gen === phase1RegionSaveGen && summary && doc) {
            phase1Summary(phase1Sections(doc).length);
            summary.textContent = summary.textContent.replace(
              " The map is this whole file.",
              " Could not save boundary edits. The map is this whole file."
            );
          }
          return { ok: false };
        });
    };
    phase1RegionSaveChain = phase1RegionSaveChain.then(run, run);
    return phase1RegionSaveChain;
  }

  function commitPhase1Regions(label) {
    paintPhase1Thoughts();
    phase1History.push(label || "Edit notes");
    clearTimeout(phase1RegionSaveTimer);
    phase1RegionSaveTimer = setTimeout(savePhase1Regions, 120);
  }

  function handlePhase1RegionClick(e) {
    var mergeToggle = e.target.closest("[data-thought-merge-toggle]");
    if (mergeToggle) {
      e.preventDefault();
      e.stopPropagation();
      if (mergeToggle.disabled) return true;
      var mergePanel = qs("[data-thought-merge-panel]", mergeToggle.parentElement);
      var willOpen = !!(mergePanel && mergePanel.hidden);
      closeThoughtMergeMenus(willOpen ? mergePanel : null);
      if (mergePanel) mergePanel.hidden = !willOpen;
      mergeToggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
      return true;
    }
    if (!e.target.closest("[data-thought-merge-menu]")) closeThoughtMergeMenus();
    var doc = qs("[data-phase1-lines]");
    if (!doc || !doc.contains(e.target)) return false;
    if (e.target.closest("[data-thought-resize]")) return false;
    phase1ResizeCancel();

    var splitAt = e.target.closest("[data-thought-split-at]");
    if (splitAt && doc.contains(splitAt)) {
      e.preventDefault();
      var row = splitAt.closest(".thought-row");
      var section = row ? row.closest("[data-thought]") : null;
      if (!row || !section || !section.classList.contains("is-splitting")) return true;
      var rows = qsa(".thought-row", section);
      if (rows.indexOf(row) <= 0) return true;
      var created = phase1NewThought();
      section.after(created);
      for (var i = rows.indexOf(row); i < rows.length; i++) {
        created.appendChild(rows[i]);
      }
      commitPhase1Regions("Split note");
      return true;
    }

    var splitBtn = e.target.closest("[data-thought-split]");
    if (splitBtn && doc.contains(splitBtn)) {
      e.preventDefault();
      if (splitBtn.disabled) return true;
      var splitSection = splitBtn.closest("[data-thought]");
      if (!splitSection) return true;
      var opening = !splitSection.classList.contains("is-splitting");
      clearPhase1SplitMode(null);
      if (opening) {
        splitSection.classList.add("is-splitting");
        setActionLabel(splitBtn, "Cancel");
        splitBtn.setAttribute("aria-pressed", "true");
      }
      return true;
    }

    var deleteBtn = e.target.closest("[data-thought-delete]");
    if (deleteBtn && doc.contains(deleteBtn)) {
      e.preventDefault();
      var deleteSection = deleteBtn.closest("[data-thought]");
      if (!deleteSection) return true;
      var previewEl = qs(".thought__preview", deleteSection);
      var preview = previewEl ? String(previewEl.textContent || "").trim() : "";
      if (preview.length > 80) preview = preview.slice(0, 79).replace(/\s+$/, "") + "…";
      askUserConfirm({
        title: "Delete this idea?",
        preview: preview,
        message: "It stays out of every phase. The original note file is kept. Undo on this page brings it back.",
        confirmLabel: "Delete",
        danger: true,
      }).then(function (ok) {
        if (!ok || !deleteSection.isConnected) return;
        clearPhase1SplitMode(null);
        var stash = phase1DeletedStash();
        qsa(".thought-row", deleteSection).forEach(function (row) {
          var n = parseInt(row.getAttribute("data-source-line") || "0", 10);
          if (n > 0) phase1SessionDeleted[String(n)] = true;
          if (stash) stash.appendChild(row);
        });
        deleteSection.remove();
        commitPhase1Regions("Delete idea");
      });
      return true;
    }

    var mergeBtn = e.target.closest("[data-thought-merge]");
    if (mergeBtn && doc.contains(mergeBtn)) {
      e.preventDefault();
      closeThoughtMergeMenus();
      if (mergeBtn.disabled) return true;
      var mergeSection = mergeBtn.closest("[data-thought]");
      if (!mergeSection) return true;
      var dir = mergeBtn.getAttribute("data-thought-merge") || "";
      var sections = phase1Sections(doc);
      var index = sections.indexOf(mergeSection);
      var other = dir === "prev" ? sections[index - 1] : sections[index + 1];
      if (!other) return true;
      var target = dir === "prev" ? other : mergeSection;
      var source = dir === "prev" ? mergeSection : other;
      qsa(".thought-row", source).forEach(function (sourceRow) {
        target.appendChild(sourceRow);
      });
      source.remove();
      commitPhase1Regions("Merge notes");
      return true;
    }

    return false;
  }

  function initPhase1Regions() {
    document.addEventListener("click", function (e) {
      var restoreBtn = e.target.closest("[data-restore-lines]");
      if (!restoreBtn) return;
      e.preventDefault();
      var file = restoreBtn.getAttribute("data-restore-file") || "";
      var lines = phase1NormalizeLineList(String(restoreBtn.getAttribute("data-restore-lines") || "").split(","));
      if (!file || !lines.length || restoreBtn.disabled) return;
      var restoreItem = restoreBtn.closest(".deleted-ideas__item");
      var restorePreviewEl = restoreItem ? qs(".deleted-ideas__preview", restoreItem) : null;
      var restorePreview = restorePreviewEl ? String(restorePreviewEl.textContent || "").trim() : "";
      askUserConfirm({
        title: "Restore this idea?",
        preview: restorePreview,
        message: "It shows on this Phase 1 page again. A card deleted in Phase 2 or 3 stays deleted until chat organizes it.",
        confirmLabel: "Restore",
        danger: false,
      }).then(function (ok) {
        if (!ok || !restoreBtn.isConnected) return;
      restoreBtn.disabled = true;
      fetch("index.php?action=restore-phase1-lines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: file, lines: lines }),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (!data || !data.ok) throw new Error((data && data.error) || "Could not restore");
          window.location.reload();
        })
        .catch(function () {
          restoreBtn.disabled = false;
          window.alert("Could not restore this idea.");
        });
      });
    });

    var doc = qs("[data-phase1-lines]");
    if (!doc) return;
    var chooser = document.createElement("div");
    chooser.className = "thought-resize-choice";
    chooser.hidden = true;
    chooser.setAttribute("role", "dialog");
    chooser.setAttribute("aria-label", "What should happen to these lines");
    document.body.appendChild(chooser);
    var resize = null;
    var suppressClick = false;

    function clearResizeMarks() {
      qsa(".is-resize-leaving, .is-resize-joining, .is-resize-boundary, .is-resize-pending, .is-resize-split, .is-resize-give", doc).forEach(function (row) {
        row.classList.remove("is-resize-leaving", "is-resize-joining", "is-resize-boundary", "is-resize-pending", "is-resize-split", "is-resize-give");
      });
      qsa(".thought.is-resizing, .thought.is-resize-receiver", doc).forEach(function (section) {
        section.classList.remove("is-resizing", "is-resize-receiver");
      });
      doc.style.removeProperty("--resize-hue");
    }

    function cancelResizeChoice() {
      clearResizeMarks();
      chooser.hidden = true;
      chooser.innerHTML = "";
      resize = null;
      document.body.classList.remove("is-resizing-thought");
    }

    phase1ResizeCancel = function () {
      if (!resize || !resize.choosing) return;
      cancelResizeChoice();
    };

    function rowsAbovePointer(rows, clientY) {
      var count = 0;
      for (var i = 0; i < rows.length; i++) {
        var rect = rows[i].getBoundingClientRect();
        if (rect.height <= 0) continue;
        if (clientY >= rect.top + rect.height / 2) count += 1;
        else break;
      }
      return count;
    }

    function markResize(state) {
      clearResizeMarks();
      state.section.classList.add("is-resizing");
      var hue = state.section.style.getPropertyValue("--thought-hue").trim();
      if (hue) doc.style.setProperty("--resize-hue", hue);
      if (state.boundary === state.original) return;
      var inward = state.edge === "bottom"
        ? state.boundary < state.original
        : state.boundary > state.original;
      state.combined.forEach(function (row, i) {
        var leaving = inward
          ? (state.edge === "bottom"
            ? i >= state.boundary && i < state.original
            : i >= state.original && i < state.boundary)
          : false;
        var joining = !inward
          ? (state.edge === "bottom"
            ? i >= state.original && i < state.boundary
            : i >= state.boundary && i < state.original)
          : false;
        if (leaving) row.classList.add("is-resize-leaving");
        if (joining) row.classList.add("is-resize-joining");
      });
      if (state.boundary >= 0 && state.boundary < state.combined.length) {
        state.combined[state.boundary].classList.add("is-resize-boundary");
      }
    }

    function placeChooser(x, y) {
      chooser.hidden = false;
      chooser.style.left = "0px";
      chooser.style.top = "0px";
      var rect = chooser.getBoundingClientRect();
      var left = Math.max(12, Math.min(x, window.innerWidth - rect.width - 12));
      var top = Math.max(12, Math.min(y + 10, window.innerHeight - rect.height - 12));
      chooser.style.left = left + "px";
      chooser.style.top = top + "px";
    }

    function openResizeChoice(x, y) {
      if (!resize || resize.boundary === resize.original) {
        cancelResizeChoice();
        return;
      }
      var moved = Math.abs(resize.boundary - resize.original);
      var noun = moved === 1 ? "line" : "lines";
      var inward = resize.edge === "bottom"
        ? resize.boundary < resize.original
        : resize.boundary > resize.original;
      var neighbor = resize.edge === "bottom" ? "the idea below" : "the idea above";
      var message = inward
        ? moved + " " + noun + " would leave this idea."
        : "Take " + moved + " " + noun + " from " + neighbor + ".";
      var actions = inward
        ? [
            ["split", "Split into a new idea"],
            ["give", neighbor.charAt(0).toUpperCase() + neighbor.slice(1) + " takes these lines"],
          ]
        : [["take", "Take over these lines"]];
      chooser.innerHTML = "";
      var text = document.createElement("p");
      text.textContent = message;
      chooser.appendChild(text);
      actions.forEach(function (action) {
        var button = document.createElement("button");
        button.type = "button";
        button.setAttribute("data-resize-choice", action[0]);
        button.textContent = action[1];
        chooser.appendChild(button);
      });
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.setAttribute("data-resize-choice", "cancel");
      cancel.textContent = "Cancel";
      chooser.appendChild(cancel);
      resize.choosing = true;
      resize.affected = resizeAffected(resize);
      document.body.classList.remove("is-resizing-thought");
      placeChooser(x, y);
      paintChoicePreview("");
    }

    function resizeInward(state) {
      return state.edge === "bottom"
        ? state.boundary < state.original
        : state.boundary > state.original;
    }

    function resizeAffected(state) {
      var inward = resizeInward(state);
      var rows = [];
      state.combined.forEach(function (row, i) {
        var selected = inward
          ? (state.edge === "bottom"
            ? i >= state.boundary && i < state.original
            : i >= state.original && i < state.boundary)
          : (state.edge === "bottom"
            ? i >= state.original && i < state.boundary
            : i >= state.boundary && i < state.original);
        if (selected) rows.push(row);
      });
      return rows;
    }

    function paintChoicePreview(choice) {
      if (!resize || !resize.affected) return;
      qsa(".thought.is-resize-receiver", doc).forEach(function (section) {
        section.classList.remove("is-resize-receiver");
      });
      resize.affected.forEach(function (row) {
        row.classList.remove("is-resize-leaving", "is-resize-joining", "is-resize-boundary", "is-resize-pending", "is-resize-split", "is-resize-give");
      });
      var mode = "is-resize-pending";
      var hueSource = resize.section;
      if (choice === "split") {
        mode = "is-resize-split";
      } else if (choice === "give") {
        mode = "is-resize-give";
        hueSource = resize.neighbor;
      } else if (choice === "take") {
        mode = "is-resize-give";
        hueSource = resize.section;
      }
      var hue = hueSource.style.getPropertyValue("--thought-hue").trim();
      if (hue) doc.style.setProperty("--resize-hue", hue);
      resize.affected.forEach(function (row) {
        row.classList.add(mode);
      });
      if (choice === "give" && resize.neighbor) {
        resize.neighbor.classList.add("is-resize-receiver");
      }
    }

    function appendThoughtRows(section, rows) {
      var handle = qs('[data-thought-resize="bottom"]', section);
      rows.forEach(function (row) {
        if (handle) section.insertBefore(row, handle);
        else section.appendChild(row);
      });
    }

    function insertThoughtRowsBefore(section, rows, before) {
      rows.forEach(function (row) {
        section.insertBefore(row, before);
      });
    }

    function applyResize(choice) {
      if (!resize) return;
      var state = resize;
      var boundary = state.boundary;
      var original = state.original;
      var combined = state.combined;
      var section = state.section;
      var neighbor = state.neighbor;
      cancelResizeChoice();
      if (state.edge === "bottom") {
        if (choice === "split") {
          var created = phase1NewThought();
          section.after(created);
          appendThoughtRows(created, combined.slice(boundary, original));
        } else if (choice === "give") {
          var nextFirst = qs(".thought-row", neighbor);
          insertThoughtRowsBefore(neighbor, combined.slice(boundary, original), nextFirst);
        } else if (choice === "take") {
          appendThoughtRows(section, combined.slice(original, boundary));
          if (!qs(".thought-row", neighbor)) neighbor.remove();
        }
      } else if (choice === "split") {
        var createdTop = phase1NewThought();
        section.before(createdTop);
        appendThoughtRows(createdTop, combined.slice(original, boundary));
      } else if (choice === "give") {
        appendThoughtRows(neighbor, combined.slice(original, boundary));
      } else if (choice === "take") {
        var ownFirst = qs(".thought-row", section);
        insertThoughtRowsBefore(section, combined.slice(boundary, original), ownFirst);
        if (!qs(".thought-row", neighbor)) neighbor.remove();
      }
      var resizeLabel = choice === "split"
        ? "Split off lines"
        : (choice === "give" ? "Give lines to the neighbor" : "Take over lines");
      commitPhase1Regions(resizeLabel);
    }

    function beginResize(section, edge, neighbor, pointer) {
      if (resize && resize.choosing) cancelResizeChoice();
      var ownRows = qsa(".thought-row", section);
      var neighborRows = qsa(".thought-row", neighbor);
      if (!ownRows.length || !neighborRows.length) return null;
      var combined = edge === "bottom" ? ownRows.concat(neighborRows) : neighborRows.concat(ownRows);
      var original = edge === "bottom" ? ownRows.length : neighborRows.length;
      resize = {
        section: section,
        neighbor: neighbor,
        edge: edge,
        combined: combined,
        original: original,
        boundary: original,
        choosing: false,
        min: edge === "bottom" ? 1 : 0,
        max: edge === "bottom" ? combined.length : combined.length - 1,
      };
      section.classList.add("is-resizing");
      document.body.classList.add("is-resizing-thought");
      if (pointer !== null && pointer !== undefined) moveResize(pointer);
      return resize;
    }

    function moveResize(clientY) {
      if (!resize || resize.choosing) return;
      var raw = rowsAbovePointer(resize.combined, clientY);
      resize.boundary = Math.max(resize.min, Math.min(resize.max, raw));
      markResize(resize);
    }

    function finishResize(x, y) {
      if (!resize || resize.choosing) return;
      if (resize.boundary === resize.original) {
        cancelResizeChoice();
        return;
      }
      openResizeChoice(x, y);
    }

    doc.addEventListener("pointerdown", function (e) {
      var handle = e.target.closest("[data-thought-resize]");
      if (!handle || handle.hidden || !doc.contains(handle) || e.button !== 0) return;
      var section = handle.closest("section.thought");
      if (!section) return;
      var edge = handle.getAttribute("data-thought-resize") || "";
      var sections = phase1Sections(doc);
      var index = sections.indexOf(section);
      var neighbor = edge === "top" ? sections[index - 1] : sections[index + 1];
      if (!neighbor) return;
      e.preventDefault();
      if (!beginResize(section, edge, neighbor, e.clientY)) return;
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      function onMove(ev) {
        moveResize(ev.clientY);
      }
      function onUp(ev) {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onUp);
        try {
          if (handle.hasPointerCapture(ev.pointerId)) handle.releasePointerCapture(ev.pointerId);
        } catch (err) {}
        suppressClick = true;
        finishResize(ev.clientX, ev.clientY);
      }
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onUp);
    });

    doc.addEventListener("keydown", function (e) {
      var handle = e.target.closest("[data-thought-resize]");
      if (!handle || handle.hidden || !doc.contains(handle)) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      var section = handle.closest("section.thought");
      if (!section) return;
      var edge = handle.getAttribute("data-thought-resize") || "";
      var sections = phase1Sections(doc);
      var index = sections.indexOf(section);
      var neighbor = edge === "top" ? sections[index - 1] : sections[index + 1];
      if (!neighbor) return;
      var state = beginResize(section, edge, neighbor, null);
      if (!state) return;
      var inward = edge === "bottom" ? e.key === "ArrowUp" : e.key === "ArrowDown";
      var next = inward
        ? state.original + (edge === "bottom" ? -1 : 1)
        : state.original + (edge === "bottom" ? 1 : -1);
      if (next < state.min || next > state.max || next === state.original) {
        cancelResizeChoice();
        return;
      }
      e.preventDefault();
      state.boundary = next;
      markResize(state);
      var rect = handle.getBoundingClientRect();
      finishResize(rect.left + rect.width / 2, rect.bottom);
    });

    chooser.addEventListener("pointerover", function (e) {
      var button = e.target.closest("[data-resize-choice]");
      if (!button || !chooser.contains(button)) return;
      paintChoicePreview(button.getAttribute("data-resize-choice") || "");
    });
    chooser.addEventListener("pointerout", function (e) {
      var next = e.relatedTarget && e.relatedTarget.closest
        ? e.relatedTarget.closest("[data-resize-choice]")
        : null;
      if (next && chooser.contains(next)) return;
      paintChoicePreview("");
    });
    chooser.addEventListener("focusin", function (e) {
      var button = e.target.closest("[data-resize-choice]");
      if (!button) return;
      paintChoicePreview(button.getAttribute("data-resize-choice") || "");
    });

    chooser.addEventListener("click", function (e) {
      var button = e.target.closest("[data-resize-choice]");
      if (!button) return;
      e.preventDefault();
      e.stopPropagation();
      var choice = button.getAttribute("data-resize-choice") || "";
      if (choice === "cancel" || !resize) {
        cancelResizeChoice();
        return;
      }
      applyResize(choice);
    });

    document.addEventListener("click", function (e) {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (chooser.hidden || chooser.contains(e.target)) return;
      cancelResizeChoice();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (resize && resize.choosing) {
        cancelResizeChoice();
        return;
      }
      if (!qs(".thought.is-splitting", doc)) return;
      clearPhase1SplitMode(null);
    });
    paintPhase1Thoughts();
  }

  function phase1LinksClone(doc) {
    var source = doc || phase1LinkDoc || { connections: [], merged: [] };
    try {
      return JSON.parse(JSON.stringify(source));
    } catch (err) {
      return { connections: [], merged: [] };
    }
  }

  function savePhase1Links() {
    if (isPhasePreview) return Promise.resolve({ ok: true, links: phase1LinksClone() });
    return fetch("index.php?action=save-phase1-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        connections: phase1LinkDoc.connections || [],
        merged: phase1LinkDoc.merged || [],
      }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok && !!(data && data.ok), links: data && data.links };
        });
      })
      .catch(function () {
        return { ok: false };
      });
  }

  function phase1LinksRestore(links) {
    phase1LinkDoc = phase1LinksClone(links);
    phase1LinksPaint(true);
  }

  function initPhase1Links() {
    var dataEl = qs("#phase1-links-data");
    if (!dataEl || !qs("[data-phase1-root]")) return;
    var payload = null;
    try {
      payload = JSON.parse(dataEl.textContent || "");
    } catch (err) {
      payload = null;
    }
    if (!payload || typeof payload !== "object") return;
    phase1LinkNotes = Array.isArray(payload.notes) ? payload.notes : [];
    phase1LinkDoc = {
      connections: Array.isArray(payload.connections) ? payload.connections : [],
      merged: Array.isArray(payload.merged) ? payload.merged : [],
    };

    var pinKey = "";
    var pinIndex = 0;
    var renderToken = "";
    var pendingDirection = "";
    var placeFrom = "";
    var saving = false;
    var lastFocus = null;

    var carousel = document.createElement("aside");
    carousel.className = "note-carousel";
    carousel.setAttribute("data-note-carousel", "");
    carousel.setAttribute("aria-label", "Related notes");
    carousel.hidden = true;
    carousel.innerHTML =
      '<div class="note-carousel__bar">' +
      '<button type="button" class="note-carousel__arrow" data-note-carousel-prev aria-label="Previous related note">‹</button>' +
      '<button type="button" class="note-carousel__open" data-note-carousel-open>' +
      '<span class="note-carousel__kicker" data-note-carousel-kicker></span>' +
      '<span class="note-carousel__title" data-note-carousel-title></span>' +
      '<span class="note-carousel__preview" data-note-carousel-preview></span>' +
      "</button>" +
      '<button type="button" class="note-carousel__arrow" data-note-carousel-next aria-label="Next related note">›</button>' +
      "</div>" +
      '<p class="note-carousel__count" data-note-carousel-count></p>' +
      '<div class="note-carousel__merges" data-note-merges>' +
      '<button type="button" class="note-carousel__merge" data-note-merge="into-parent">Merge this into parent</button>' +
      '<button type="button" class="note-carousel__merge" data-note-merge="parent-into">Merge parent into this</button>' +
      "</div>" +
      '<div class="note-carousel__place" data-note-place-box="carousel" hidden>' +
      "<p>Put those lines at the top or the bottom?</p>" +
      '<button type="button" data-note-place="top">Top</button>' +
      '<button type="button" data-note-place="bottom">Bottom</button>' +
      '<button type="button" data-note-place="cancel">Cancel</button>' +
      "</div>";
    document.body.appendChild(carousel);

    var modal = document.createElement("div");
    modal.className = "link-modal";
    modal.setAttribute("data-link-modal", "");
    modal.hidden = true;
    modal.innerHTML =
      '<div class="link-modal__backdrop" data-link-modal-close></div>' +
      '<div class="link-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="link-modal-title">' +
      '<div class="link-modal__head">' +
      '<div><h2 id="link-modal-title">Full note</h2>' +
      '<span class="link-modal__kicker" data-link-modal-kicker></span>' +
      '<span class="link-modal__title-note" data-link-modal-title></span></div>' +
      '<button type="button" class="link-modal__close" data-link-modal-close>Close</button>' +
      "</div>" +
      '<p class="link-modal__why" data-link-modal-why></p>' +
      '<div class="link-modal__text" data-link-modal-text></div>' +
      '<div class="link-modal__actions">' +
      '<div class="link-modal__merges" data-link-modal-merges>' +
      '<button type="button" class="link-modal__merge" data-note-merge="into-parent">Merge this into parent</button>' +
      '<button type="button" class="link-modal__merge" data-note-merge="parent-into">Merge parent into this</button>' +
      "</div>" +
      '<div class="link-modal__place" data-note-place-box="modal" hidden>' +
      "<p>Put those lines at the top or the bottom?</p>" +
      '<button type="button" data-note-place="top">Top</button>' +
      '<button type="button" data-note-place="bottom">Bottom</button>' +
      '<button type="button" data-note-place="cancel">Cancel</button>' +
      "</div></div></div>";
    document.body.appendChild(modal);

    function sameRef(a, b) {
      return !!a && !!b && a.file === b.file && Number(a.start) === Number(b.start) && Number(b.end) === Number(a.end);
    }

    function linkKey(ref) {
      if (!ref) return "";
      return String(ref.file) + ":" + String(ref.start) + "-" + String(ref.end);
    }

    function refCopy(ref) {
      return { file: ref.file, start: Number(ref.start), end: Number(ref.end) };
    }

    function refFromKey(key) {
      var match = /^(.*):(\d+)-(\d+)$/.exec(String(key || ""));
      if (!match) return null;
      return { file: match[1], start: parseInt(match[2], 10), end: parseInt(match[3], 10) };
    }

    function findNote(ref) {
      for (var i = 0; i < phase1LinkNotes.length; i++) {
        if (sameRef(phase1LinkNotes[i], ref)) return phase1LinkNotes[i];
      }
      return null;
    }

    function chromeOffset() {
      var header = qs(".app-header");
      var counts = qs("[data-bucket-counts]");
      return (header ? header.offsetHeight : 0) + (counts ? counts.offsetHeight : 0) + 10;
    }

    function currentSection() {
      var doc = qs("[data-phase1-lines]");
      if (!doc) return null;
      var sections = phase1Sections(doc);
      if (!sections.length) return null;
      var focusY = chromeOffset();
      var current = null;
      sections.forEach(function (el) {
        if (current) return;
        var rect = el.getBoundingClientRect();
        if (rect.top <= focusY && rect.bottom > focusY) current = el;
      });
      if (!current) {
        current = sections[0].getBoundingClientRect().top > focusY
          ? sections[0]
          : sections[sections.length - 1];
      }
      return current;
    }

    function carouselContext() {
      var section = currentSection();
      if (!section) return null;
      var current = refFromKey(section.getAttribute("data-idea-key") || "");
      if (!current) return null;
      var asParent = null;
      var asChild = null;
      (phase1LinkDoc.connections || []).forEach(function (connection) {
        if (!connection || !connection.parent) return;
        if (sameRef(connection.parent, current)) asParent = connection;
        (connection.related || []).forEach(function (child) {
          if (sameRef(child, current)) asChild = connection;
        });
      });
      var connection = asParent || asChild;
      if (!connection) return null;
      var slides = (connection.related || []).filter(function (child) {
        return !!findNote(child);
      });
      if (!slides.length) return null;
      var viewingParent = !!asParent;
      var key = linkKey(connection.parent) + (viewingParent ? "|p" : "|c") + ":" + linkKey(current);
      if (key !== pinKey) {
        pinKey = key;
        pinIndex = 0;
        if (!viewingParent) {
          slides.forEach(function (child, i) {
            if (sameRef(child, current)) pinIndex = i;
          });
        }
      }
      if (pinIndex >= slides.length) pinIndex = 0;
      if (pinIndex < 0) pinIndex = 0;
      return {
        current: current,
        parent: connection.parent,
        why: connection.why || "",
        slides: slides,
        index: pinIndex,
        viewingParent: viewingParent,
      };
    }

    function closePlace() {
      pendingDirection = "";
      placeFrom = "";
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      if (placeFrom === "modal") closePlace();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      lastFocus = null;
    }

    function setBusy(on) {
      saving = on;
      qsa("[data-note-merge], [data-note-place], [data-note-carousel-prev], [data-note-carousel-next], [data-note-carousel-open]", carousel)
        .concat(qsa("[data-note-merge], [data-note-place]", modal))
        .forEach(function (button) {
          button.disabled = on;
        });
    }

    function markMerged() {
      qsa("[data-link-mark]").forEach(function (el) { el.remove(); });
      var doc = qs("[data-phase1-lines]");
      if (!doc) return;
      phase1Sections(doc).forEach(function (section) {
        var ref = refFromKey(section.getAttribute("data-idea-key") || "");
        if (!ref) return;
        var note = "";
        (phase1LinkDoc.merged || []).forEach(function (row) {
          if (sameRef(row.part, ref)) note = "Merged into its parent, at the " + row.place + ".";
          else if (!note && sameRef(row.survivor, ref)) note = "Includes a merged note.";
        });
        if (!note) return;
        var el = document.createElement("p");
        el.className = "thought__link-mark";
        el.setAttribute("data-link-mark", "");
        el.textContent = note;
        var header = qs(".thought__head", section);
        if (header) header.after(el);
      });
    }

    function paint(force) {
      var ctx = carouselContext();
      var token = ctx
        ? linkKey(ctx.parent) + ":" + ctx.index + ":" + ctx.slides.length + ":" + placeFrom + ":" + pendingDirection + ":" + linkKey(ctx.current)
        : "";
      if (!force && token === renderToken) return;
      renderToken = token;
      markMerged();
      if (!ctx) {
        carousel.hidden = true;
        closeModal();
        return;
      }
      var selected = ctx.slides[ctx.index];
      var note = findNote(selected);
      var parentNote = findNote(ctx.parent);
      var parentLabel = parentNote && parentNote.preview ? parentNote.preview : linkKey(ctx.parent);
      var kicker = ctx.viewingParent ? "Related to this note" : "Parent: " + parentLabel;
      var title = (note && note.preview) || linkKey(selected);
      if (note && note.file && note.file !== ctx.current.file) title = note.file + " — " + title;
      var preview = note && note.text ? String(note.text).trim() : "";
      if (preview.length > 180) preview = preview.slice(0, 179).replace(/\s+$/, "") + "…";
      carousel.hidden = false;
      carousel.style.setProperty("--thought-hue", note && note.hue ? String(note.hue) : "199");
      qs("[data-note-carousel-kicker]", carousel).textContent = kicker;
      qs("[data-note-carousel-title]", carousel).textContent = title;
      qs("[data-note-carousel-preview]", carousel).textContent = preview;
      qs("[data-note-carousel-count]", carousel).textContent = ctx.slides.length > 1
        ? String(ctx.index + 1) + " of " + String(ctx.slides.length)
        : "1 related note";
      var many = ctx.slides.length > 1;
      qs("[data-note-carousel-prev]", carousel).disabled = saving || !many;
      qs("[data-note-carousel-next]", carousel).disabled = saving || !many;
      var showMerge = !isPhasePreview;
      qs("[data-note-merges]", carousel).hidden = !showMerge || placeFrom === "carousel";
      qs('[data-note-place-box="carousel"]', carousel).hidden = placeFrom !== "carousel";
      qs("[data-link-modal-kicker]", modal).textContent = kicker;
      qs("[data-link-modal-title]", modal).textContent = title;
      qs("[data-link-modal-why]", modal).textContent = (selected && selected.why) || ctx.why || "";
      qs("[data-link-modal-text]", modal).textContent = note && note.text ? note.text : "";
      qs("[data-link-modal-merges]", modal).hidden = !showMerge || placeFrom === "modal";
      qs('[data-note-place-box="modal"]', modal).hidden = placeFrom !== "modal";
    }

    phase1LinksPaint = function (force) {
      pinKey = "";
      renderToken = "";
      paint(!!force);
    };

    function openModal() {
      var ctx = carouselContext();
      if (!ctx) return;
      lastFocus = document.activeElement;
      modal.hidden = false;
      paint(true);
      var closeBtn = qs(".link-modal__close", modal);
      if (closeBtn) closeBtn.focus();
    }

    function step(delta) {
      var ctx = carouselContext();
      if (!ctx || ctx.slides.length < 2) return;
      pinIndex = (ctx.index + delta + ctx.slides.length) % ctx.slides.length;
      closePlace();
      renderToken = "";
      paint(true);
    }

    function askPlace(direction, from) {
      if (isPhasePreview || saving) return;
      pendingDirection = direction;
      placeFrom = from;
      renderToken = "";
      paint(true);
    }

    function commitMerge(place) {
      var ctx = carouselContext();
      if (!ctx || !pendingDirection || saving || isPhasePreview) return;
      var selected = ctx.slides[ctx.index];
      var parent = ctx.parent;
      var intoParent = pendingDirection === "into-parent";
      var survivor = intoParent ? parent : selected;
      var part = intoParent ? selected : parent;
      if (sameRef(survivor, part)) return;
      var next = phase1LinksClone();
      next.merged = (next.merged || []).filter(function (row) {
        return !sameRef(row.part, part);
      });
      next.merged.push({
        survivor: refCopy(survivor),
        part: refCopy(part),
        place: place,
      });
      var partKeys = {};
      next.merged.forEach(function (row) {
        partKeys[linkKey(row.part)] = true;
      });
      var grouped = {};
      var order = [];
      (next.connections || []).forEach(function (connection) {
        var parentRef = sameRef(connection.parent, part) ? refCopy(survivor) : refCopy(connection.parent);
        if (partKeys[linkKey(parentRef)]) return;
        var related = (connection.related || []).filter(function (child) {
          return !sameRef(child, part) && !sameRef(child, survivor) && !sameRef(child, parentRef) && !partKeys[linkKey(child)];
        }).map(function (child) {
          return { file: child.file, start: Number(child.start), end: Number(child.end), why: child.why || "" };
        });
        if (!related.length) return;
        var key = linkKey(parentRef);
        if (!grouped[key]) {
          grouped[key] = { parent: parentRef, why: connection.why || "", related: [] };
          order.push(key);
        }
        related.forEach(function (child) {
          var have = grouped[key].related.some(function (item) { return sameRef(item, child); });
          if (!have) grouped[key].related.push(child);
        });
      });
      next.connections = order.map(function (key) { return grouped[key]; });
      var previous = phase1LinksClone();
      phase1LinkDoc = next;
      pinKey = "";
      closePlace();
      closeModal();
      renderToken = "";
      paint(true);
      setBusy(true);
      savePhase1Links().then(function (result) {
        setBusy(false);
        if (!result || !result.ok) {
          phase1LinkDoc = previous;
          pinKey = "";
          renderToken = "";
          paint(true);
          return;
        }
        if (result.links) phase1LinkDoc = result.links;
        pinKey = "";
        renderToken = "";
        paint(true);
        phase1History.push("Merge related notes");
      });
    }

    carousel.addEventListener("click", function (e) {
      if (e.target.closest("[data-note-carousel-prev]")) {
        e.preventDefault();
        step(-1);
        return;
      }
      if (e.target.closest("[data-note-carousel-next]")) {
        e.preventDefault();
        step(1);
        return;
      }
      var mergeBtn = e.target.closest("[data-note-merge]");
      if (mergeBtn) {
        e.preventDefault();
        askPlace(mergeBtn.getAttribute("data-note-merge") || "", "carousel");
        return;
      }
      var placeBtn = e.target.closest("[data-note-place]");
      if (placeBtn) {
        e.preventDefault();
        var choice = placeBtn.getAttribute("data-note-place") || "";
        if (choice === "cancel") {
          closePlace();
          renderToken = "";
          paint(true);
          return;
        }
        commitMerge(choice);
        return;
      }
      if (e.target.closest("[data-note-carousel-open]")) {
        e.preventDefault();
        openModal();
      }
    });

    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-link-modal-close]")) {
        e.preventDefault();
        closeModal();
        renderToken = "";
        paint(true);
        return;
      }
      var mergeBtn = e.target.closest("[data-note-merge]");
      if (mergeBtn) {
        e.preventDefault();
        askPlace(mergeBtn.getAttribute("data-note-merge") || "", "modal");
        return;
      }
      var placeBtn = e.target.closest("[data-note-place]");
      if (!placeBtn) return;
      e.preventDefault();
      var choice = placeBtn.getAttribute("data-note-place") || "";
      if (choice === "cancel") {
        closePlace();
        renderToken = "";
        paint(true);
        return;
      }
      commitMerge(choice);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (placeFrom) {
        closePlace();
        renderToken = "";
        paint(true);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!modal.hidden) {
        closeModal();
        renderToken = "";
        paint(true);
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    var scrollScheduled = false;
    function schedulePaint() {
      if (scrollScheduled) return;
      scrollScheduled = true;
      requestAnimationFrame(function () {
        scrollScheduled = false;
        paint(false);
      });
    }
    window.addEventListener("scroll", schedulePaint, { passive: true });
    document.addEventListener("phase1-regions-changed", schedulePaint);
    paint(true);
  }

  function initPhase1Minimap() {
    var map = qs("[data-phase1-minimap]");
    var track = map ? qs("[data-minimap-track]", map) : null;
    var viewport = map ? qs("[data-minimap-viewport]", map) : null;
    var doc = qs("[data-phase1-lines]");
    if (!map || !track || !viewport || !doc) return;

    var notes = phase1Sections(doc);
    var buttons = qsa("[data-minimap-note]", map);
    if (document.querySelector("[data-phase1-file-ops]")) {
      buttons.forEach(function (btn) {
        btn.draggable = true;
        if (!btn.title) btn.title = "Drag to rearrange. Click to jump to this note.";
      });
    }
    var dragging = false;
    var dragOffset = 0;

    function syncMinimapNotes() {
      notes = phase1Sections(doc);
      qsa("[data-minimap-note]", map).forEach(function (btn) {
        btn.remove();
      });
      notes.forEach(function (section) {
        var id = section.getAttribute("data-thought") || "";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "minimap__note";
        btn.setAttribute("data-minimap-note", id);
        var hue = section.style.getPropertyValue("--thought-hue").trim();
        if (hue) btn.style.setProperty("--thought-hue", hue);
        if (qs(".line--uncertain", section)) btn.classList.add("has-uncertain");
        if (qs(".line--added", section)) btn.classList.add("has-added");
        if (qs(".url-block", section)) btn.classList.add("has-blocked");
        var indexText = qs(".thought__index", section);
        var rangeText = qs(".thought__range", section);
        var previewText = qs(".thought__preview", section);
        var tip = [indexText, rangeText, previewText].map(function (el) {
          return el ? (el.textContent || "").trim() : "";
        }).filter(Boolean).join(" · ");
        btn.removeAttribute("title");
        btn.setAttribute("aria-label", tip || ("Note " + id));
        if (document.querySelector("[data-phase1-file-ops]")) {
          btn.draggable = true;
          btn.title = "Drag to rearrange. Click to jump to this note.";
        }
        var label = document.createElement("span");
        label.className = "minimap__note-label";
        label.textContent = id;
        btn.appendChild(label);
        track.insertBefore(btn, viewport);
      });
      buttons = qsa("[data-minimap-note]", map);
      var count = qs(".minimap__title span", map);
      if (count) count.textContent = String(notes.length);
    }

    function chromeOffset() {
      var header = qs(".app-header");
      var counts = qs("[data-bucket-counts]");
      return (header ? header.offsetHeight : 0) + (counts ? counts.offsetHeight : 0) + 10;
    }

    function layoutBlocks() {
      var docH = doc.offsetHeight;
      var trackH = track.clientHeight;
      var docRect = doc.getBoundingClientRect();
      if (docH <= 0 || trackH <= 0) return;
      buttons.forEach(function (btn) {
        var id = btn.getAttribute("data-minimap-note") || "";
        var section = qs('[data-thought="' + id.replace(/"/g, "") + '"]', doc);
        if (!section) return;
        var rect = section.getBoundingClientRect();
        var px = Math.max(2, (rect.height / docH) * trackH);
        btn.style.position = "absolute";
        btn.style.left = "0";
        btn.style.right = "0";
        btn.style.flex = "none";
        btn.style.top = ((rect.top - docRect.top) / docH) * trackH + "px";
        btn.style.height = px + "px";
        btn.classList.toggle("is-labeled", px >= 12);
      });
    }

    function placeViewport() {
      var trackH = track.clientHeight;
      var docH = doc.offsetHeight;
      if (trackH <= 0 || docH <= 0) return;
      var size = Math.min(1, window.innerHeight / docH);
      var start = (window.scrollY - contentTop()) / docH;
      if (start < 0) start = 0;
      if (start > 1 - size) start = 1 - size;
      viewport.hidden = false;
      viewport.style.height = Math.max(14, size * trackH) + "px";
      viewport.style.top = start * trackH + "px";
    }

    function updateProgress() {
      var el = qs("[data-minimap-progress]", map);
      if (!el) return;
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      var pct = max <= 0 ? 100 : Math.round((window.scrollY / max) * 100);
      if (pct < 0) pct = 0;
      if (pct > 100) pct = 100;
      el.textContent = pct + "%";
    }

    function contentTop() {
      return doc.getBoundingClientRect().top + window.scrollY;
    }

    function markCurrent() {
      var focusY = chromeOffset() + 8;
      var current = "";
      notes.forEach(function (el) {
        if (current) return;
        var rect = el.getBoundingClientRect();
        if (rect.top <= focusY && rect.bottom > focusY) {
          current = el.getAttribute("data-thought") || "";
        }
      });
      if (!current && notes.length) {
        current = notes[0].getBoundingClientRect().top > focusY
          ? notes[0].getAttribute("data-thought") || ""
          : notes[notes.length - 1].getAttribute("data-thought") || "";
      }
      notes.forEach(function (el) {
        el.classList.toggle("is-current", (el.getAttribute("data-thought") || "") === current);
      });
      buttons.forEach(function (el) {
        var on = (el.getAttribute("data-minimap-note") || "") === current;
        el.classList.toggle("is-current", on);
        if (on) el.setAttribute("aria-current", "true");
        else el.removeAttribute("aria-current");
      });
    }

    function refresh() {
      layoutBlocks();
      placeViewport();
      markCurrent();
      updateProgress();
    }

    var mapToast = qs("[data-map-toast]");
    var mapToastId = "";

    function minimapNoteToast(section) {
      var parts = [];
      qsa(".line", section).forEach(function (line) {
        if (line.classList.contains("line--added") || line.classList.contains("line--rewrite")) return;
        var textEl = qs(".line__text", line);
        if (!textEl) return;
        var text = String(textEl.textContent || "").replace(/\r\n|\r|\n/g, "  ");
        parts.push(text.replace(/^\s+|\s+$/g, ""));
      });
      var text = parts.join("  ").replace(/^\s+|\s+$/g, "");
      var max = 140;
      if (text.length > max) {
        text = text.slice(0, max - 1).replace(/\s+$/, "") + "…";
      }
      return text;
    }

    function mapToastEl() {
      if (mapToast && mapToast.isConnected) return mapToast;
      mapToast = document.createElement("div");
      mapToast.className = "map-toast";
      mapToast.setAttribute("data-map-toast", "");
      mapToast.setAttribute("role", "status");
      mapToast.setAttribute("aria-live", "polite");
      mapToast.hidden = true;
      document.body.appendChild(mapToast);
      return mapToast;
    }

    function hideMapToast() {
      mapToastId = "";
      var toast = mapToastEl();
      toast.classList.remove("is-visible");
      toast.hidden = true;
    }

    function showMapToast(btn) {
      var id = btn.getAttribute("data-minimap-note") || "";
      if (!id || id === mapToastId) return;
      var section = qs('[data-thought="' + id.replace(/"/g, "") + '"]', doc);
      var text = section ? minimapNoteToast(section) : "";
      if (!text) {
        hideMapToast();
        return;
      }
      mapToastId = id;
      var toast = mapToastEl();
      toast.textContent = text;
      toast.hidden = false;
      toast.classList.add("is-visible");
    }

    function noteAt(clientY) {
      var hit = null;
      buttons.forEach(function (btn) {
        var rect = btn.getBoundingClientRect();
        if (clientY >= rect.top && clientY < rect.bottom) hit = btn;
      });
      return hit;
    }

    track.addEventListener("mousemove", function (e) {
      var hit = noteAt(e.clientY);
      if (hit) showMapToast(hit);
      else hideMapToast();
    });

    track.addEventListener("mouseleave", hideMapToast);

    track.addEventListener("click", function (e) {
      if (track.getAttribute("data-suppress-click") === "1") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var btn = e.target.closest("[data-minimap-note]");
      if (!btn || !track.contains(btn)) return;
      var id = btn.getAttribute("data-minimap-note") || "";
      var section = qs('[data-thought="' + id.replace(/"/g, "") + '"]', doc);
      if (!section) return;
      var top = section.getBoundingClientRect().top + window.scrollY - chromeOffset();
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });

    viewport.addEventListener("mousedown", function (e) {
      dragging = true;
      dragOffset = e.clientY - viewport.getBoundingClientRect().top;
      viewport.classList.add("is-dragging");
      e.preventDefault();
    });

    document.addEventListener("mousemove", function (e) {
      if (!dragging) return;
      var rect = track.getBoundingClientRect();
      var y = e.clientY - rect.top - dragOffset;
      var ratio = rect.height > 0 ? y / rect.height : 0;
      var target = contentTop() + ratio * doc.offsetHeight;
      window.scrollTo(0, Math.max(0, target));
    });

    document.addEventListener("mouseup", function () {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove("is-dragging");
    });

    doc.addEventListener("click", function () {
      requestAnimationFrame(refresh);
    });
    window.addEventListener("scroll", function () {
      placeViewport();
      markCurrent();
      updateProgress();
    }, { passive: true });
    document.addEventListener("phase1-regions-changed", function () {
      syncMinimapNotes();
      refresh();
    });
    window.addEventListener("resize", refresh);
    refresh();
  }

  // --- Project switcher ---
  (function initProjects() {
    var menu = qs("[data-projects-menu]");
    var toggle = qs("[data-projects-toggle]");
    var panel = qs("[data-projects-panel]");

    function setProjectsOpen(open) {
      if (!toggle || !panel) return;
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    if (toggle && panel) {
      toggle.addEventListener("click", function (e) {
        e.stopPropagation();
        var willOpen = panel.hidden;
        if (willOpen) closeHeaderDisclosures(panel);
        setProjectsOpen(willOpen);
      });
    }

    document.addEventListener("click", function (e) {
      var button = e.target.closest("[data-switch-project]");
      if (button) {
        e.preventDefault();
        var name = button.getAttribute("data-switch-project") || "";
        var current = menu ? menu.getAttribute("data-current-project") || "" : "";
        var onSnapshot = /[?&]snapshot=/.test(window.location.search);
        if (name !== "" && name === current && !onSnapshot) {
          setProjectsOpen(false);
          return;
        }
        button.disabled = true;
        fetch("index.php?action=switch-project", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folder: name }),
        })
          .then(function (res) {
            return res.json().then(function (data) {
              if (!res.ok || !data || !data.ok) {
                throw new Error((data && data.error) || "Could not switch project");
              }
              window.location.href = "index.php";
            });
          })
          .catch(function (err) {
            button.disabled = false;
            showAppToast(err && err.message ? err.message : "Could not switch project");
          });
        return;
      }
      if (!menu || !e.target.closest("[data-projects-menu]")) {
        setProjectsOpen(false);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setProjectsOpen(false);
    });
  })();

  // --- Phase 3 snapshots ---
  (function initSnapshots() {
    var menu = qs("[data-snapshots-menu]");
    var toggle = qs("[data-snapshots-toggle]");
    var panel = qs("[data-snapshots-panel]");
    var manageBtn = qs("[data-snapshots-manage]");
    var manageLabel = qs("[data-snapshots-manage-label]");
    var aboutBtn = qs("[data-snapshots-about]");
    var aboutText = qs("[data-snapshots-about-text]");
    var saveBtn = qs("[data-save-snapshot]");
    var dialog = qs("[data-snapshot-dialog]");
    var dialogForm = qs("[data-snapshot-dialog-form]");
    var dialogTitle = qs("[data-snapshot-dialog-title]");
    var dialogMessage = qs("[data-snapshot-dialog-message]");
    var dialogNameField = qs("[data-snapshot-dialog-name-field]");
    var dialogName = qs("[data-snapshot-dialog-name]");
    var dialogSubmit = qs("[data-snapshot-dialog-submit]");
    var dialogAction = null;

    function setSnapshotsOpen(open) {
      if (!toggle || !panel) return;
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (!open && manageBtn) {
        panel.classList.remove("is-managing");
        manageBtn.setAttribute("aria-pressed", "false");
        if (manageLabel) manageLabel.textContent = "Manage";
      }
      if (!open && aboutText && aboutBtn) {
        aboutText.hidden = true;
        aboutBtn.setAttribute("aria-expanded", "false");
      }
    }

    if (aboutBtn && aboutText) {
      aboutBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var open = aboutText.hidden;
        aboutText.hidden = !open;
        aboutBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    if (toggle && panel) {
      toggle.addEventListener("click", function (e) {
        e.stopPropagation();
        var willOpen = panel.hidden;
        if (willOpen) closeHeaderDisclosures(panel);
        setSnapshotsOpen(willOpen);
      });
      document.addEventListener("click", function (e) {
        if (!menu || !e.target.closest("[data-snapshots-menu]")) {
          setSnapshotsOpen(false);
        }
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") setSnapshotsOpen(false);
      });
    }

    if (manageBtn && panel) {
      manageBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var managing = panel.classList.toggle("is-managing");
        manageBtn.setAttribute("aria-pressed", managing ? "true" : "false");
        if (manageLabel) manageLabel.textContent = managing ? "Done" : "Manage";
      });
    }

    function updateSnapshot(url, payload) {
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok || !data || !data.ok) {
            throw new Error((data && data.error) || "Snapshot update failed");
          }
          return data;
        });
      });
    }

    function closeSnapshotDialog() {
      if (!dialog) return;
      dialog.hidden = true;
      dialogAction = null;
    }

    function openSnapshotDialog(action, id, name) {
      if (!dialog || !dialogForm || !dialogTitle || !dialogMessage || !dialogSubmit) return;
      dialogAction = { action: action, id: id, name: name };
      var isDelete = action === "delete";
      dialogTitle.textContent = isDelete ? "Delete snapshot?" : "Rename snapshot";
      dialogMessage.textContent = isDelete
        ? 'Delete "' + name + '"? This cannot be undone.'
        : "Choose a new name for this snapshot.";
      dialogNameField.hidden = isDelete;
      dialogName.required = !isDelete;
      dialogName.value = isDelete ? "" : name;
      dialogSubmit.textContent = isDelete ? "Delete" : "Rename";
      dialogSubmit.classList.toggle("app-header__btn--danger", isDelete);
      dialog.hidden = false;
      if (!isDelete) {
        dialogName.focus();
        dialogName.select();
      } else {
        dialogSubmit.focus();
      }
    }

    if (dialog) {
      qsa("[data-snapshot-dialog-cancel]", dialog).forEach(function (btn) {
        btn.addEventListener("click", closeSnapshotDialog);
      });
      dialog.addEventListener("click", function (e) {
        if (dialog.hidden || e.target.closest(".snapshot-dialog__card")) return;
        closeSnapshotDialog();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !dialog.hidden) closeSnapshotDialog();
      });
      dialogForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!dialogAction) return;
        var isDelete = dialogAction.action === "delete";
        var nextName = String(dialogName.value || "").trim();
        if (!isDelete && !nextName) {
          showAppToast("Enter a snapshot name.");
          dialogName.focus();
          return;
        }
        dialogSubmit.disabled = true;
        updateSnapshot(
          "index.php?action=" + (isDelete ? "delete-snapshot" : "rename-snapshot"),
          isDelete ? { id: dialogAction.id } : { id: dialogAction.id, name: nextName }
        )
          .then(function () {
            showAppToast(isDelete ? "Snapshot deleted" : "Snapshot renamed", { saved: true });
            var wasCurrentSnapshot = new URL(window.location.href).searchParams.get("snapshot") === dialogAction.id;
            window.setTimeout(function () {
              window.location.href = wasCurrentSnapshot && isDelete ? "index.php" : window.location.href;
            }, 500);
          })
          .catch(function (err) {
            showAppToast(err && err.message ? err.message : (isDelete ? "Delete failed" : "Rename failed"));
          })
          .then(function () { dialogSubmit.disabled = false; });
      });
    }

    if (panel) {
      panel.addEventListener("click", function (e) {
        var renameBtn = e.target.closest("[data-rename-snapshot]");
        var deleteBtn = e.target.closest("[data-delete-snapshot]");
        var btn = renameBtn || deleteBtn;
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();

        var id = String(btn.getAttribute("data-snapshot-id") || "");
        var name = String(btn.getAttribute("data-snapshot-name") || "Snapshot");
        if (!id) return;
        openSnapshotDialog(renameBtn ? "rename" : "delete", id, name);
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var defaultName = "";
        var meta = qs(".app-header__meta");
        if (meta) {
          var m = meta.textContent.match(/inputs\/([^\s·]+)/);
          if (m) defaultName = m[1];
        }
        var name = window.prompt("Save snapshot as (name required)", defaultName || "");
        if (name === null) return;
        name = String(name || "").trim();
        if (!name) {
          showAppToast("Enter a snapshot name.");
          return;
        }
        saveBtn.disabled = true;
        fetch("index.php?action=save-snapshot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name }),
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, data: data };
            });
          })
          .then(function (result) {
            if (!result.ok || !result.data || !result.data.ok) {
              throw new Error(
                (result.data && result.data.error) || "Save failed"
              );
            }
            var snap = result.data.snapshot || {};
            showAppToast(
              "Saved " + (snap.path || "snapshot") + " — open anytime via Snapshots",
              { saved: true }
            );
            window.setTimeout(function () {
              window.location.reload();
            }, 700);
          })
          .catch(function (err) {
            showAppToast(err && err.message ? err.message : "Save failed");
          })
          .then(function () {
            saveBtn.disabled = false;
          });
      });
    }
  })();

  if (isPhasePreview) {
    var previewEditSelector = [
      "[data-thought-split]",
      "[data-thought-split-at]",
      "[data-thought-merge]",
      "[data-thought-drag]",
      "[data-thought-file]",
      "[data-phase1-split-file]",
      "[data-file-rename]",
      "[data-thought-resize]",
      "[data-idea-suggest]",
      "[data-line-suggest]",
      "[data-phase1-suggest]",
      "[data-url-note]",
      "[data-url-paste]",
      "[data-url-save]",
      "[data-check-item]",
      "[data-move-wrap]",
      "[data-tag-form]",
      "[data-tag-input]",
      "[data-remove-tag]",
      "[data-item-suggest]",
      "[data-panel-suggest]",
      "[data-panel-suggest-input]",
      "[data-rearrange-toggle]",
    ].join(",");

    document.addEventListener(
      "click",
      function (e) {
        if (e.target.closest("a[href]")) return;
        if (!e.target.closest(previewEditSelector)) return;
        e.preventDefault();
        e.stopPropagation();
        showAppToast("Preview only. Back to the current phase to edit.");
      },
      true
    );
    document.addEventListener(
      "pointerdown",
      function (e) {
        if (!e.target.closest("[data-thought-resize]")) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true
    );
    document.addEventListener(
      "dragstart",
      function (e) {
        if (!e.target.closest(".item-card, .notebook, .tag-filter__chip, [data-filter-divider]")) return;
        e.preventDefault();
      },
      true
    );
    document.addEventListener(
      "beforeinput",
      function (e) {
        if (!e.target.closest("[data-phase1-root], [data-phase2-root]")) return;
        if (!e.target.closest("textarea, input")) return;
        e.preventDefault();
      },
      true
    );
  }
  initPhase1FileOps();

  function initPhase1FileOps() {
    var root = qs("[data-phase1-file-ops]");
    if (!root || isPhasePreview) return;
    var doc = qs("[data-phase1-lines]", root);
    var drag = null;

    function currentFile() {
      return doc ? doc.getAttribute("data-phase1-file") || "" : "";
    }

    function setStatus(text, isError) {
      var el = qs("[data-file-ops-status]");
      if (!el) return;
      el.hidden = !text;
      el.textContent = text || "";
      el.classList.toggle("is-error", !!isError);
    }

    function migrateFileStatus(from, to) {
      var key = "scattered-notes:file-status:" + (document.body.getAttribute("data-input-folder") || "");
      try {
        var saved = JSON.parse(localStorage.getItem(key) || "{}");
        if (!saved || typeof saved !== "object" || !Object.prototype.hasOwnProperty.call(saved, from)) return;
        saved[to] = saved[from];
        delete saved[from];
        localStorage.setItem(key, JSON.stringify(saved));
      } catch (err) {}
    }

    var busy = false;
    function commit(body) {
      if (busy) return;
      if (body && /^(merge|split|reorder|move|extract)$/.test(body.op || "")) markReviewActivity();
      busy = true;
      setStatus("Saving…", false);
      var save = phase1History.save();
      var pending = save && typeof save.then === "function" ? save : Promise.resolve();
      pending.catch(function () {}).then(function () {
        return fetch("index.php?action=phase1-files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }).then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok && data && data.ok, data: data || {} };
        });
      }).then(function (result) {
        if (!result.ok) {
          busy = false;
          setStatus((result.data && result.data.error) || "Could not update files.", true);
          return;
        }
        var next = (result.data && result.data.file) || "";
        if (body.op === "rename" && next && next !== body.file) {
          migrateFileStatus(body.file, next);
          migrateFileOrder(body.file, next);
          if (phase1History.migrateFile) phase1History.migrateFile(body.file, next);
        }
        if (body.op === "delete") {
          forgetSidebarFile(body.file);
          var stay = currentFile();
          if (stay && stay !== body.file) next = stay;
          if (!next) {
            window.location.href = "index.php";
            return;
          }
        }
        if (!next) next = body.file || "";
        window.location.href = "index.php?file=" + encodeURIComponent(next);
      }).catch(function () {
        busy = false;
        setStatus("Could not update files.", true);
      });
    }

    function sectionStart(section) {
      var row = section ? qs(".thought-row", section) : null;
      if (!row) return 0;
      var n = parseInt(row.getAttribute("data-source-line") || "0", 10);
      return isNaN(n) ? 0 : n;
    }

    function clearDrop() {
      qsa(".is-drop-target, .is-drop-before, .is-drop-after", root).forEach(function (el) {
        el.classList.remove("is-drop-target", "is-drop-before", "is-drop-after");
      });
    }

    function startRename(row) {
      if (!row || row.querySelector("[data-file-rename]")) return;
      var file = row.getAttribute("data-file-nav") || "";
      var nameEl = qs(".file-nav__name", row);
      var open = qs(".file-nav__open", row);
      var input = document.createElement("input");
      input.type = "text";
      input.className = "file-nav__rename";
      input.setAttribute("data-file-rename", "");
      input.value = file;
      input.setAttribute("aria-label", "Rename " + file);
      input.maxLength = 180;
      if (nameEl) nameEl.hidden = true;
      if (open) open.hidden = true;
      row.appendChild(input);
      row.draggable = false;
      var done = false;
      function finish(save) {
        if (done) return;
        done = true;
        var next = input.value;
        input.remove();
        if (nameEl) nameEl.hidden = false;
        if (open) open.hidden = false;
        row.draggable = true;
        if (!save || next.trim() === "" || next.trim() === file) return;
        commit({ op: "rename", file: file, name: next.trim() });
      }
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        }
      });
      input.addEventListener("blur", function () {
        finish(true);
      });
      input.focus();
      input.select();
    }

    function closeRearrangeMenus(except) {
      qsa("[data-thought-rearrange-panel]", root).forEach(function (panel) {
        if (except && panel === except) return;
        panel.hidden = true;
        var menu = panel.closest("[data-thought-rearrange-menu]");
        var toggle = menu ? qs("[data-thought-rearrange]", menu) : null;
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      });
    }

    function reorderPhase1Note(section, direction) {
      if (!doc || !section) return;
      var sections = qsa("section.thought", doc);
      var index = sections.indexOf(section);
      var targetIndex = direction === "prev" ? index - 1 : index + 1;
      if (index < 0 || targetIndex < 0 || targetIndex >= sections.length) return;
      var starts = sections.map(sectionStart).filter(function (n) { return n > 0; });
      var start = sectionStart(section);
      var from = starts.indexOf(start);
      if (from < 0) return;
      starts.splice(from, 1);
      starts.splice(targetIndex, 0, start);
      commit({ op: "reorder", file: currentFile(), starts: starts });
    }

    root.addEventListener("dblclick", function (e) {
      var nameEl = e.target.closest(".file-nav__name");
      if (!nameEl || !root.contains(nameEl)) return;
      if (mergePickSource) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      startRename(nameEl.closest("[data-file-nav]"));
    });

    root.addEventListener("click", function (e) {
      var split = e.target.closest("[data-phase1-split-file]");
      if (split && root.contains(split)) {
        e.preventDefault();
        e.stopPropagation();
        askUserConfirm({
          title: "Each note as its own file?",
          message: "Every note in this file becomes a file in the sidebar. You can rename them after.",
          confirmLabel: "Separate",
          danger: false,
        }).then(function (ok) {
          if (ok) commit({ op: "split", file: currentFile() });
        });
        return;
      }
      var rearrangeToggle = e.target.closest("[data-thought-rearrange]");
      if (rearrangeToggle && root.contains(rearrangeToggle)) {
        if (rearrangeToggle.getAttribute("data-suppress-click") === "1") {
          rearrangeToggle.removeAttribute("data-suppress-click");
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        var rearrangePanel = qs("[data-thought-rearrange-panel]", rearrangeToggle.parentElement);
        var willOpenRearrange = !!(rearrangePanel && rearrangePanel.hidden);
        closeRearrangeMenus(willOpenRearrange ? rearrangePanel : null);
        qsa("[data-thought-merge-panel]", root).forEach(function (panel) {
          panel.hidden = true;
          var menu = panel.closest("[data-thought-merge-menu]");
          var toggle = menu ? qs("[data-thought-merge-toggle]", menu) : null;
          if (toggle) toggle.setAttribute("aria-expanded", "false");
        });
        if (rearrangePanel) rearrangePanel.hidden = !willOpenRearrange;
        rearrangeToggle.setAttribute("aria-expanded", willOpenRearrange ? "true" : "false");
        return;
      }
      var reorderBtn = e.target.closest("[data-thought-reorder]");
      if (reorderBtn && root.contains(reorderBtn)) {
        e.preventDefault();
        e.stopPropagation();
        closeRearrangeMenus();
        if (reorderBtn.disabled) return;
        reorderPhase1Note(reorderBtn.closest("section.thought"), reorderBtn.getAttribute("data-thought-reorder") || "");
        return;
      }
      var own = e.target.closest("[data-thought-file]");
      if (!own || !root.contains(own)) return;
      e.preventDefault();
      e.stopPropagation();
      var section = own.closest("section.thought");
      var start = sectionStart(section);
      if (!start) return;
      askUserConfirm({
        title: "Move this note into its own file?",
        message: "It will show up in the sidebar. The rest of this file stays here.",
        confirmLabel: "Own file",
        danger: false,
      }).then(function (ok) {
        if (ok) commit({ op: "extract", file: currentFile(), start: start });
      });
    }, true);

    root.addEventListener("dragstart", function (e) {
      var rearrangeHandle = e.target.closest("[data-thought-rearrange]");
      if (rearrangeHandle && root.contains(rearrangeHandle)) {
        var rearrangeSection = rearrangeHandle.closest("section.thought");
        var rearrangeStart = sectionStart(rearrangeSection);
        if (!rearrangeStart) {
          e.preventDefault();
          return;
        }
        drag = { kind: "note", file: currentFile(), start: rearrangeStart };
        rearrangeHandle.setAttribute("data-suppress-click", "1");
        e.dataTransfer.setData("text/plain", "note");
        e.dataTransfer.effectAllowed = "move";
        if (rearrangeSection) rearrangeSection.classList.add("is-dragging");
        return;
      }
      var mapNote = e.target.closest("[data-minimap-note]");
      if (mapNote && root.contains(mapNote)) {
        var mapId = mapNote.getAttribute("data-minimap-note") || "";
        var mapSection = mapId && doc ? qs('[data-thought="' + mapId.replace(/"/g, "") + '"]', doc) : null;
        var mapStart = sectionStart(mapSection);
        if (!mapStart) {
          e.preventDefault();
          return;
        }
        drag = { kind: "note", file: currentFile(), start: mapStart };
        var track = qs("[data-minimap-track]", root);
        if (track) track.setAttribute("data-suppress-click", "1");
        e.dataTransfer.setData("text/plain", "note");
        e.dataTransfer.effectAllowed = "move";
        mapNote.classList.add("is-dragging");
        return;
      }
      var move = e.target.closest("[data-thought-drag]");
      if (move && root.contains(move)) {
        if (e.target.closest("button, a, input, textarea")) {
          e.preventDefault();
          return;
        }
        var section = move.closest("section.thought");
        var start = sectionStart(section);
        if (!start) {
          e.preventDefault();
          return;
        }
        drag = { kind: "note", file: currentFile(), start: start };
        e.dataTransfer.setData("text/plain", "note");
        e.dataTransfer.effectAllowed = "move";
        if (section) section.classList.add("is-dragging");
        return;
      }
      var row = e.target.closest("[data-file-nav]");
      if (!row || !root.contains(row) || e.target.closest("[data-file-rename], [data-file-status]")) return;
      if (mergePickSource) {
        e.preventDefault();
        return;
      }
      drag = { kind: fileOrderMode ? "file-order" : "file", file: row.getAttribute("data-file-nav") || "" };
      if (!drag.file) return;
      e.dataTransfer.setData("text/plain", drag.file);
      e.dataTransfer.effectAllowed = "move";
      row.classList.add("is-dragging");
    });

    root.addEventListener("dragover", function (e) {
      if (!drag) return;
      var row = e.target.closest("[data-file-nav]");
      var section = e.target.closest("section.thought");
      clearDrop();
      if (drag.kind === "file-order" && row && row.getAttribute("data-file-nav") !== drag.file) {
        e.preventDefault();
        var orderRect = row.getBoundingClientRect();
        row.classList.add(e.clientY < orderRect.top + orderRect.height / 2 ? "is-drop-before" : "is-drop-after");
        return;
      }
      if (drag.kind === "file" && row && row.getAttribute("data-file-nav") !== drag.file) {
        e.preventDefault();
        row.classList.add("is-drop-target");
        return;
      }
      if (drag.kind === "note" && row && row.getAttribute("data-file-nav") !== drag.file) {
        e.preventDefault();
        row.classList.add("is-drop-target");
        return;
      }
      if (drag.kind === "note" && section && doc && doc.contains(section) && sectionStart(section) !== drag.start) {
        e.preventDefault();
        var rect = section.getBoundingClientRect();
        section.classList.add(e.clientY < rect.top + rect.height / 2 ? "is-drop-before" : "is-drop-after");
        return;
      }
      var mapNote = e.target.closest("[data-minimap-note]");
      if (drag.kind === "note" && mapNote && root.contains(mapNote)) {
        var mapId = mapNote.getAttribute("data-minimap-note") || "";
        var mapSection = mapId && doc ? qs('[data-thought="' + mapId.replace(/"/g, "") + '"]', doc) : null;
        if (!mapSection || sectionStart(mapSection) === drag.start) return;
        e.preventDefault();
        var mapRect = mapNote.getBoundingClientRect();
        mapNote.classList.add(e.clientY < mapRect.top + mapRect.height / 2 ? "is-drop-before" : "is-drop-after");
      }
    });

    root.addEventListener("drop", function (e) {
      if (!drag) return;
      var kind = drag.kind;
      var fromFile = drag.file;
      var start = drag.start;
      var row = e.target.closest("[data-file-nav]");
      var section = e.target.closest("section.thought");
      var mapNote = e.target.closest("[data-minimap-note]");
      var dropRect = null;
      if (mapNote && doc) {
        var mapId = mapNote.getAttribute("data-minimap-note") || "";
        section = mapId ? qs('[data-thought="' + mapId.replace(/"/g, "") + '"]', doc) : null;
        dropRect = mapNote.getBoundingClientRect();
      } else if (section) {
        dropRect = section.getBoundingClientRect();
      }
      clearDrop();
      drag = null;
      qsa(".is-dragging", root).forEach(function (el) { el.classList.remove("is-dragging"); });
      if (kind === "file-order" && row) {
        var orderName = row.getAttribute("data-file-nav") || "";
        if (!orderName || orderName === fromFile) return;
        e.preventDefault();
        var orderDrop = row.getBoundingClientRect();
        placeFileInOrder(fromFile, orderName, e.clientY >= orderDrop.top + orderDrop.height / 2);
        return;
      }
      if (kind === "file" && row) {
        var into = row.getAttribute("data-file-nav") || "";
        if (!into || into === fromFile) return;
        e.preventDefault();
        askUserConfirm({
          title: "Merge these files?",
          message: "Notes from " + fromFile + " will be added to the end of " + into + ".",
          confirmLabel: "Merge",
          danger: false,
        }).then(function (ok) {
          if (ok) commit({ op: "merge", file: fromFile, into: into });
        });
        return;
      }
      if (kind === "note" && row) {
        var to = row.getAttribute("data-file-nav") || "";
        if (!to || to === fromFile) return;
        e.preventDefault();
        commit({ op: "move", file: fromFile, start: start, to: to });
        return;
      }
      if (kind !== "note" || !section || !doc || !doc.contains(section)) return;
      e.preventDefault();
      var starts = qsa("section.thought", doc).map(sectionStart).filter(function (n) { return n > 0; });
      var from = starts.indexOf(start);
      if (from < 0) return;
      starts.splice(from, 1);
      var target = sectionStart(section);
      var at = starts.indexOf(target);
      if (at < 0) return;
      var rect = dropRect || section.getBoundingClientRect();
      if (e.clientY >= rect.top + rect.height / 2) at += 1;
      starts.splice(at, 0, start);
      commit({ op: "reorder", file: fromFile, starts: starts });
    });

    root.addEventListener("dragend", function () {
      drag = null;
      clearDrop();
      qsa(".is-dragging", root).forEach(function (el) { el.classList.remove("is-dragging"); });
      var track = qs("[data-minimap-track]", root);
      if (track && track.getAttribute("data-suppress-click") === "1") {
        setTimeout(function () {
          track.removeAttribute("data-suppress-click");
        }, 0);
      }
    });

    var fileMenuFile = "";
    var mergePickSource = "";

    function fileOrderKey() {
      return "scattered-notes:file-order:" + (document.body.getAttribute("data-input-folder") || "");
    }

    function readFileOrder() {
      try {
        var order = JSON.parse(localStorage.getItem(fileOrderKey()) || "[]");
        return Array.isArray(order) ? order : [];
      } catch (err) {
        return [];
      }
    }

    function writeFileOrder(names) {
      try {
        localStorage.setItem(fileOrderKey(), JSON.stringify(names));
      } catch (err) {}
    }

    function fileListItems() {
      var list = qs("[data-file-nav-scroll]");
      if (!list) return [];
      return qsa(":scope > li", list);
    }

    function fileNameFromItem(li) {
      var row = li ? qs("[data-file-nav]", li) : null;
      return row ? row.getAttribute("data-file-nav") || "" : "";
    }

    function saveFileOrderFromDom() {
      writeFileOrder(fileListItems().map(fileNameFromItem).filter(Boolean));
    }

    function migrateFileOrder(from, to) {
      var order = readFileOrder();
      if (!order.length) return;
      writeFileOrder(order.map(function (name) { return name === from ? to : name; }));
    }

    function forgetSidebarFile(name) {
      var order = readFileOrder();
      if (order.length) writeFileOrder(order.filter(function (item) { return item !== name; }));
      var key = "scattered-notes:file-status:" + (document.body.getAttribute("data-input-folder") || "");
      try {
        var saved = JSON.parse(localStorage.getItem(key) || "{}");
        if (saved && typeof saved === "object" && Object.prototype.hasOwnProperty.call(saved, name)) {
          delete saved[name];
          localStorage.setItem(key, JSON.stringify(saved));
        }
      } catch (err) {}
    }

    var fileOrderMode = false;

    function placeFileInOrder(name, targetName, after) {
      var list = qs("[data-file-nav-scroll]");
      if (!list || !name || !targetName || name === targetName) return;
      var items = fileListItems();
      var moving = null;
      var target = null;
      items.forEach(function (li) {
        var itemName = fileNameFromItem(li);
        if (itemName === name) moving = li;
        if (itemName === targetName) target = li;
      });
      if (!moving || !target || moving === target) return;
      if (after) list.insertBefore(moving, target.nextSibling);
      else list.insertBefore(moving, target);
      saveFileOrderFromDom();
      markReviewActivity();
    }

    function ensureReorderBar() {
      var bar = qs("[data-file-reorder-bar]", root);
      if (bar) return bar;
      var list = qs("[data-file-nav-scroll]", root);
      if (!list || !list.parentNode) return null;
      bar = document.createElement("div");
      bar.className = "file-nav__reorder";
      bar.setAttribute("data-file-reorder-bar", "");
      bar.hidden = true;
      bar.innerHTML = "<span>Drag files into the order you want.</span><button type=\"button\" data-file-reorder-done>Done</button>";
      list.parentNode.insertBefore(bar, list);
      return bar;
    }

    function setFileOrderMode(on) {
      fileOrderMode = !!on;
      var nav = qs(".file-nav", root);
      if (nav) nav.classList.toggle("is-reordering", fileOrderMode);
      var bar = ensureReorderBar();
      if (bar) bar.hidden = !fileOrderMode;
      if (!fileOrderMode) clearDrop();
    }

    function menuItem(label, icon) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "file-menu__item";
      button.setAttribute("role", "menuitem");
      if (icon) button.appendChild(icon);
      var text = document.createElement("span");
      text.textContent = label;
      button.appendChild(text);
      return button;
    }

    var fileMenu = document.createElement("div");
    fileMenu.className = "file-menu";
    fileMenu.setAttribute("data-file-menu", "");
    fileMenu.setAttribute("role", "menu");
    fileMenu.hidden = true;
    var mergeBranch = menuItem("Merge into another file", uiIcon("merge"));
    mergeBranch.setAttribute("data-file-menu-merge", "");
    mergeBranch.title = "Then click the target file in the sidebar";
    var rearrangeFile = menuItem("Rearrange", uiIcon("reorder"));
    rearrangeFile.setAttribute("data-file-menu-rearrange", "");
    rearrangeFile.title = "Drag files into a new order";
    var renameFile = menuItem("Rename", uiIcon("rename"));
    renameFile.setAttribute("data-file-menu-rename", "");
    var deleteFile = menuItem("Delete", uiIcon("trash"));
    deleteFile.classList.add("file-menu__item--danger");
    deleteFile.setAttribute("data-file-menu-delete", "");
    fileMenu.appendChild(renameFile);
    fileMenu.appendChild(mergeBranch);
    fileMenu.appendChild(rearrangeFile);
    fileMenu.appendChild(deleteFile);
    document.body.appendChild(fileMenu);

    function closeFileMenu() {
      fileMenu.hidden = true;
      fileMenuFile = "";
    }

    function placeFileMenu(x, y) {
      fileMenu.hidden = false;
      fileMenu.style.left = x + "px";
      fileMenu.style.top = y + "px";
      var rect = fileMenu.getBoundingClientRect();
      var left = x;
      var top = y;
      if (rect.right > window.innerWidth - 8) left = Math.max(8, window.innerWidth - rect.width - 8);
      if (rect.bottom > window.innerHeight - 8) top = Math.max(8, window.innerHeight - rect.height - 8);
      fileMenu.style.left = left + "px";
      fileMenu.style.top = top + "px";
    }

    // Merge target picking: after "Merge into another file", the user clicks the
    // target in the left sidebar instead of choosing it from a menu list.
    function sidebarFileNames() {
      var names = [];
      qsa("[data-file-nav]", root).forEach(function (row) {
        var file = row.getAttribute("data-file-nav") || "";
        if (file) names.push(file);
      });
      return names;
    }

    function ensureMergePickBar() {
      var bar = qs("[data-file-merge-bar]", root);
      if (bar) return bar;
      var list = qs("[data-file-nav-scroll]", root);
      if (!list || !list.parentNode) return null;
      bar = document.createElement("div");
      bar.className = "file-nav__merge-pick";
      bar.setAttribute("data-file-merge-bar", "");
      bar.setAttribute("role", "status");
      bar.hidden = true;
      var text = document.createElement("span");
      text.setAttribute("data-file-merge-text", "");
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.setAttribute("data-file-merge-cancel", "");
      cancel.textContent = "Cancel";
      cancel.title = "Stop merging (Esc)";
      bar.appendChild(text);
      bar.appendChild(cancel);
      list.parentNode.insertBefore(bar, list);
      return bar;
    }

    function setMergePickMode(source) {
      source = source || "";
      if (source && sidebarFileNames().filter(function (n) { return n !== source; }).length === 0) source = "";
      if (source && fileOrderMode) setFileOrderMode(false);
      mergePickSource = source;
      var nav = qs(".file-nav", root);
      if (nav) nav.classList.toggle("is-merge-picking", !!mergePickSource);
      var bar = ensureMergePickBar();
      if (bar) {
        bar.hidden = !mergePickSource;
        var text = qs("[data-file-merge-text]", bar);
        if (text) {
          text.textContent = "";
          if (mergePickSource) {
            var strong = document.createElement("strong");
            strong.textContent = mergePickSource;
            text.appendChild(document.createTextNode("Merging "));
            text.appendChild(strong);
            text.appendChild(document.createTextNode(" into\u2026 Click a file below."));
          }
        }
      }
      qsa("[data-file-nav]", root).forEach(function (row) {
        var file = row.getAttribute("data-file-nav") || "";
        var isSource = !!mergePickSource && file === mergePickSource;
        var isTarget = !!mergePickSource && !!file && file !== mergePickSource;
        row.classList.toggle("is-merge-source", isSource);
        row.classList.toggle("is-merge-target", isTarget);
        if (isSource) {
          row.setAttribute("aria-disabled", "true");
          row.title = "This is the file being merged. Pick a different file.";
        } else if (isTarget) {
          row.removeAttribute("aria-disabled");
          row.title = "Merge " + mergePickSource + " into " + file;
        } else {
          row.removeAttribute("aria-disabled");
          row.removeAttribute("title");
        }
      });
      if (mergePickSource) {
        if (bar) bar.scrollIntoView({ block: "nearest" });
        var cancel = bar ? qs("[data-file-merge-cancel]", bar) : null;
        if (cancel) cancel.focus({ preventScroll: true });
      }
    }

    function askMergeFiles(from, into) {
      askUserConfirm({
        title: "Merge into this file?",
        message: "Notes from " + from + " will be added to the end of " + into + ".",
        confirmLabel: "Merge",
        danger: false,
      }).then(function (ok) {
        if (ok) commit({ op: "merge", file: from, into: into });
      });
    }

    function openFileMenu(name, x, y) {
      fileMenuFile = name;
      mergeBranch.disabled = sidebarFileNames().filter(function (n) { return n !== name; }).length === 0;
      rearrangeFile.disabled = fileListItems().length < 2;
      placeFileMenu(x, y);
    }

    fileMenu.addEventListener("click", function (e) {
      e.stopPropagation();
      var branch = e.target.closest("[data-file-menu-merge]");
      if (branch && fileMenu.contains(branch)) {
        if (branch.disabled) return;
        var mergeFrom = fileMenuFile;
        closeFileMenu();
        setMergePickMode(mergeFrom);
        return;
      }
      var rearrange = e.target.closest("[data-file-menu-rearrange]");
      if (rearrange && fileMenu.contains(rearrange)) {
        if (rearrange.disabled) return;
        closeFileMenu();
        setFileOrderMode(true);
        var list = qs("[data-file-nav-scroll]", root);
        if (list) list.scrollIntoView({ block: "nearest" });
        return;
      }
      var rename = e.target.closest("[data-file-menu-rename]");
      if (rename && fileMenu.contains(rename)) {
        var renameName = fileMenuFile;
        var renameRow = null;
        qsa("[data-file-nav]", root).forEach(function (row) {
          if ((row.getAttribute("data-file-nav") || "") === renameName) renameRow = row;
        });
        closeFileMenu();
        if (renameRow) startRename(renameRow);
        return;
      }
      var remove = e.target.closest("[data-file-menu-delete]");
      if (remove && fileMenu.contains(remove)) {
        var name = fileMenuFile;
        closeFileMenu();
        askUserConfirm({
          title: "Delete this file?",
          message: name + " and its notes will be removed from this project.",
          confirmLabel: "Delete",
          danger: true,
        }).then(function (ok) {
          if (ok) commit({ op: "delete", file: name });
        });
      }
    });

    root.addEventListener("contextmenu", function (e) {
      var row = e.target.closest("[data-file-nav]");
      if (!row || !root.contains(row) || e.target.closest("[data-file-rename]")) return;
      e.preventDefault();
      if (mergePickSource) setMergePickMode("");
      openFileMenu(row.getAttribute("data-file-nav") || "", e.clientX, e.clientY);
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-thought-rearrange-menu]")) closeRearrangeMenus();
      if (fileMenu.hidden || fileMenu.contains(e.target)) return;
      closeFileMenu();
    });

    // Capture phase, so a click outside the sidebar still cancels even if
    // something under the pointer stops the click from bubbling.
    document.addEventListener("click", function (e) {
      if (!mergePickSource) return;
      var pickNav = qs(".file-nav", root);
      if (!pickNav || !pickNav.contains(e.target)) setMergePickMode("");
    }, true);

    root.addEventListener("click", function (e) {
      if (e.target.closest("[data-file-reorder-done]")) {
        e.preventDefault();
        setFileOrderMode(false);
        return;
      }
      if (e.target.closest("[data-file-merge-cancel]")) {
        e.preventDefault();
        setMergePickMode("");
        return;
      }
      if (mergePickSource) {
        var pickRow = e.target.closest("[data-file-nav]");
        if (pickRow && root.contains(pickRow)) {
          e.preventDefault();
          e.stopPropagation();
          var pickInto = pickRow.getAttribute("data-file-nav") || "";
          if (!pickInto || pickInto === mergePickSource) return;
          var pickFrom = mergePickSource;
          setMergePickMode("");
          askMergeFiles(pickFrom, pickInto);
        }
        return;
      }
      if (!fileOrderMode) return;
      var link = e.target.closest(".file-nav__open");
      if (!link || !root.contains(link)) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (mergePickSource) {
        setMergePickMode("");
        e.preventDefault();
        return;
      }
      if (fileOrderMode) {
        setFileOrderMode(false);
        e.preventDefault();
        return;
      }
      var rearrangeOpen = qs("[data-thought-rearrange-panel]:not([hidden])", root);
      if (rearrangeOpen) {
        closeRearrangeMenus();
        e.preventDefault();
        return;
      }
      if (fileMenu.hidden) return;
      closeFileMenu();
    });

    var fileScroller = qs("[data-file-nav-scroll]");
    if (fileScroller) fileScroller.addEventListener("scroll", closeFileMenu, { passive: true });
  }

})();

// Original note viewer: source refs on cards open the raw note file with the
// cited lines highlighted. Minimize parks it in a bottom bar so it can be reopened.
(function () {
  var store = document.querySelector("[data-source-store]");
  var modal = document.querySelector("[data-source-modal]");
  var taskbar = document.querySelector("[data-source-taskbar]");
  if (!store || !modal || !taskbar) return;
  var titleEl = modal.querySelector("[data-source-modal-title]");
  var bodyEl = modal.querySelector("[data-source-modal-body]");
  var itemsEl = taskbar.querySelector("[data-source-taskbar-items]");
  var current = null; // { file, line, endLine }
  var minimized = []; // list of { file, line, endLine, scrollTop }
  var lastFocus = null;
  var dock = document.querySelector("[data-source-dock]");
  var dockPanel = dock ? dock.querySelector("[data-source-dock-panel]") : null;

  function setDockOpen(open) {
    if (!dock || !dockPanel) return;
    dockPanel.hidden = !open;
    dock.classList.toggle("is-open", open);
    dock.querySelectorAll("[data-source-dock-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function findContent(file) {
    var nodes = store.querySelectorAll("[data-source-content]");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-source-content") === file) return nodes[i];
    }
    return null;
  }

  function sameRef(a, b) {
    return a.file === b.file && a.line === b.line && a.endLine === b.endLine;
  }

  function refLabel(ref) {
    if (!ref.line) return ref.file;
    return ref.file + ":" + ref.line + (ref.endLine && ref.endLine !== ref.line ? "-" + ref.endLine : "");
  }

  function renderTaskbar() {
    itemsEl.innerHTML = "";
    minimized.forEach(function (ref, idx) {
      var chip = document.createElement("div");
      chip.className = "source-taskbar__item";
      var open = document.createElement("button");
      open.type = "button";
      open.className = "source-taskbar__open";
      open.textContent = refLabel(ref);
      open.title = "Reopen " + refLabel(ref);
      open.addEventListener("click", function () {
        minimized.splice(idx, 1);
        openRef(ref, { restore: true });
      });
      var close = document.createElement("button");
      close.type = "button";
      close.className = "source-taskbar__close";
      close.setAttribute("aria-label", "Close " + refLabel(ref));
      close.textContent = "\u00d7";
      close.addEventListener("click", function () {
        minimized.splice(idx, 1);
        renderTaskbar();
      });
      chip.appendChild(open);
      chip.appendChild(close);
      itemsEl.appendChild(chip);
    });
    taskbar.hidden = minimized.length === 0;
    document.body.classList.toggle("has-source-taskbar", minimized.length > 0);
  }

  function openRef(ref, opts) {
    opts = opts || {};
    var content = findContent(ref.file);
    if (!content) return;
    if (modal.hidden) lastFocus = document.activeElement;
    if (current && !sameRef(current, ref)) parkCurrent();
    minimized = minimized.filter(function (r) { return !sameRef(r, ref); });
    current = ref;
    titleEl.textContent = refLabel(ref);
    bodyEl.innerHTML = "";
    var view = content.cloneNode(true);
    view.removeAttribute("data-source-content");
    bodyEl.appendChild(view);
    var first = null;
    if (ref.line) {
      var end = ref.endLine || ref.line;
      view.querySelectorAll("[data-line]").forEach(function (el) {
        var n = parseInt(el.getAttribute("data-line"), 10);
        if (n >= ref.line && n <= end) {
          el.classList.add("is-cited");
          if (!first) first = el;
        }
      });
    }
    modal.hidden = false;
    renderTaskbar();
    bodyEl.scrollTop = 0;
    if (opts.restore && typeof ref.scrollTop === "number") {
      // Reopened from the bar: put the reader back where they left off.
      bodyEl.scrollTop = ref.scrollTop;
    } else if (first) {
      first.scrollIntoView({ block: "center" });
    }
    var minBtn = modal.querySelector(".source-modal__btn");
    if (minBtn) minBtn.focus({ preventScroll: true });
  }

  function returnFocus() {
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  function parkCurrent() {
    if (!current) return;
    current.scrollTop = bodyEl.scrollTop;
    if (!minimized.some(function (r) { return sameRef(r, current); })) minimized.push(current);
    current = null;
  }

  function minimize() {
    parkCurrent();
    modal.hidden = true;
    renderTaskbar();
    returnFocus();
  }

  function closeModal() {
    current = null;
    modal.hidden = true;
    renderTaskbar();
    returnFocus();
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-source-dock-toggle]")) {
      setDockOpen(dockPanel ? dockPanel.hidden : false);
      return;
    }
    if (dock && dockPanel && !dockPanel.hidden && !e.target.closest("[data-source-dock]") && !e.target.closest("[data-source-modal]")) {
      setDockOpen(false);
    }
    var trigger = e.target.closest("[data-open-source]");
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      var line = parseInt(trigger.getAttribute("data-open-line") || "", 10);
      var endLine = parseInt(trigger.getAttribute("data-open-end-line") || "", 10);
      openRef({
        file: trigger.getAttribute("data-open-source"),
        line: isNaN(line) ? null : line,
        endLine: isNaN(endLine) ? null : endLine,
      });
      return;
    }
    if (e.target.closest("[data-source-minimize]")) {
      minimize();
    } else if (e.target === modal || e.target.closest("[data-source-close]")) {
      closeModal();
    }
  });

  function downloadCurrent() {
    if (!current) return;
    var content = findContent(current.file);
    if (!content) return;
    var lines = [];
    content.querySelectorAll(".source-line__t").forEach(function (el) {
      lines.push(el.textContent);
    });
    var blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = current.file;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  modal.addEventListener("click", function (e) {
    if (e.target.closest("[data-source-download]")) downloadCurrent();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!modal.hidden) minimize();
    else if (dockPanel && !dockPanel.hidden) setDockOpen(false);
  });

})();

(function () {
  "use strict";

  var data = null;
  var tags = [];
  var current = null; // index into tags
  var leagues = []; // unique non-empty competition values, in order of first appearance
  var disabledLeagues = []; // persisted in localStorage, so leagues new in a later week start ON
  var lastTimeKey = ""; // Israel date + passed-match set, used to re-render only when time changes the display

  var STORAGE_KEY = "disabledLeagues";
  var TIME_ZONE = "Asia/Jerusalem";
  var PASSED_AFTER_MINUTES = 120; // a match counts as passed 2 hours after kickoff
  var REFRESH_MS = 60 * 1000;

  var tabsEl = document.getElementById("tabs");
  var leaguesEl = document.getElementById("league-filters");
  var panel = document.getElementById("panel");

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function setText(id, text) {
    var node = document.getElementById(id);
    node.textContent = text || "";
    node.hidden = !text;
  }

  function formatDate(value) {
    if (!value) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : value;
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  // Current date/time in Israel, independent of the device time zone.
  function israelNow() {
    var parts = {};
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    var hour = Number(parts.hour) % 24;
    return {
      date: parts.year + "-" + parts.month + "-" + parts.day,
      minutes: hour * 60 + Number(parts.minute)
    };
  }

  // "YYYY-MM-DD" of the match day. The "day" field has no year ("שבת, 19/12"),
  // so the year comes from updatedAt, adjusted when the week crosses December -> January.
  // Returns null when the date can't be determined (the match is then kept as-is).
  function matchDate(m) {
    var dm = /(\d{1,2})\/(\d{1,2})(?!\/)/.exec(String((m && m.day) || ""));
    var ym = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(data.updatedAt || ""));
    if (!dm || !ym) return null;
    var day = Number(dm[1]), month = Number(dm[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    var year = Number(ym[1]), refMonth = Number(ym[2]);
    if (refMonth >= 11 && month <= 2) year += 1;
    else if (refMonth <= 2 && month >= 11) year -= 1;
    return year + "-" + pad2(month) + "-" + pad2(day);
  }

  function kickoffMinutes(m) {
    var tm = /^(\d{1,2}):(\d{2})$/.exec(String((m && m.time) || "").trim());
    if (!tm) return null;
    var h = Number(tm[1]), min = Number(tm[2]);
    if (h > 23 || min > 59) return null;
    return h * 60 + min;
  }

  // ISO date strings compare correctly as strings.
  function isPastDay(m, now) {
    var d = matchDate(m);
    return d !== null && d < now.date;
  }

  function isPassed(m, now) {
    var d = matchDate(m);
    var k = kickoffMinutes(m);
    return d !== null && k !== null && d === now.date && now.minutes >= k + PASSED_AFTER_MINUTES;
  }

  function normalizeTags(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(function (t) { return t && t.id != null && t.id !== ""; })
      .map(function (t) {
        return { id: String(t.id), label: t.label ? String(t.label) : String(t.id), note: t.note };
      });
  }

  function isAvailableOn(m, tagId) {
    return !!m && Array.isArray(m.availableOn) && m.availableOn.indexOf(tagId) !== -1;
  }

  function leagueOf(m) {
    return m && m.competition != null ? String(m.competition).trim() : "";
  }

  function collectLeagues() {
    var seen = [];
    data.matches.forEach(function (m) {
      var league = leagueOf(m);
      if (league && seen.indexOf(league) === -1) seen.push(league);
    });
    return seen;
  }

  function loadDisabledLeagues() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (x) { return typeof x === "string"; });
    } catch (e) {
      return [];
    }
  }

  function saveDisabledLeagues() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(disabledLeagues));
    } catch (e) {
      // Storage unavailable (private mode, blocked, quota): keep the choice for this visit only.
    }
  }

  function isLeagueEnabled(m) {
    var league = leagueOf(m);
    // Matches without a competition are not tied to any toggle, so they always show.
    return !league || disabledLeagues.indexOf(league) === -1;
  }

  function hasDisabledLeague() {
    return leagues.some(function (l) { return disabledLeagues.indexOf(l) !== -1; });
  }

  // Matches of a tab from today onward, before the league filter.
  function upcomingMatchesFor(tagId, now) {
    return data.matches.filter(function (m) {
      return isAvailableOn(m, tagId) && !isPastDay(m, now);
    });
  }

  // Matches of a tab after applying the day and league filters (used for the list and the tab counts).
  function matchesFor(tagId, now) {
    return upcomingMatchesFor(tagId, now).filter(isLeagueEnabled);
  }

  // True when the week has matches but all of them are on days before today.
  function isWeekOver(now) {
    return data.matches.length > 0 && data.matches.every(function (m) { return isPastDay(m, now); });
  }

  function groupByDay(matches) {
    var groups = [];
    var index = {};
    matches.forEach(function (m) {
      var day = m.day || "";
      if (!(day in index)) {
        index[day] = groups.length;
        groups.push({ day: day, items: [] });
      }
      groups[index[day]].items.push(m);
    });
    return groups;
  }

  function renderMatch(m, now) {
    var passed = isPassed(m, now);
    var li = el("li", "match" + (m.featured ? " is-featured" : "") + (passed ? " is-passed" : ""));

    var time = el("span", "match-time", m.time || "");
    time.setAttribute("dir", "ltr");
    li.appendChild(time);

    li.appendChild(el("div", "match-name", m.match || ""));

    var meta = el("div", "match-meta");
    if (m.competition) meta.appendChild(el("span", "competition", m.competition));
    if (m.channel) meta.appendChild(el("span", "channel", m.channel));
    if (m.featured) meta.appendChild(el("span", "badge badge-featured", "משחק מרכזי"));
    if (m.exception) meta.appendChild(el("span", "badge badge-exception", "חריג"));
    if (passed) meta.appendChild(el("span", "badge badge-passed", "הסתיים"));
    li.appendChild(meta);

    return li;
  }

  function buildTabs() {
    tabsEl.textContent = "";
    tags.forEach(function (t, i) {
      var tab = el("button", "tab");
      tab.type = "button";
      tab.id = "tab-" + i;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "panel");
      tab.setAttribute("aria-selected", "false");
      tab.tabIndex = -1;
      tab.dataset.index = String(i);
      tab.appendChild(el("span", "tab-label", t.label));
      tab.appendChild(el("span", "count", "0"));
      tabsEl.appendChild(tab);
    });
    tabsEl.hidden = !tags.length;
  }

  function buildLeagueFilters() {
    leaguesEl.textContent = "";
    leagues.forEach(function (league) {
      var btn = el("button", "league-toggle", league);
      btn.type = "button";
      btn.dataset.league = league;
      leaguesEl.appendChild(btn);
    });
    leaguesEl.hidden = !tags.length || !leagues.length;
    updateLeagueButtons();
  }

  function updateLeagueButtons() {
    Array.prototype.forEach.call(leaguesEl.children, function (btn) {
      var on = disabledLeagues.indexOf(btn.dataset.league) === -1;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function toggleLeague(league) {
    var i = disabledLeagues.indexOf(league);
    if (i === -1) disabledLeagues.push(league);
    else disabledLeagues.splice(i, 1);
    saveDisabledLeagues();
    updateLeagueButtons();
    render();
  }

  function enableAllLeagues() {
    disabledLeagues = [];
    saveDisabledLeagues();
    updateLeagueButtons();
    render();
    var first = leaguesEl.querySelector(".league-toggle");
    if (first) first.focus();
  }

  leaguesEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".league-toggle");
    if (btn) toggleLeague(btn.dataset.league);
  });

  panel.addEventListener("click", function (e) {
    if (e.target.closest(".reset-leagues")) enableAllLeagues();
  });

  function scrollTabIntoView(tab) {
    if (tabsEl.scrollWidth <= tabsEl.clientWidth) return;
    var t = tab.getBoundingClientRect();
    var c = tabsEl.getBoundingClientRect();
    if (t.left < c.left) tabsEl.scrollLeft -= c.left - t.left + 8;
    else if (t.right > c.right) tabsEl.scrollLeft += t.right - c.right + 8;
  }

  // Everything about "now" that affects the display, so periodic checks re-render only on change.
  function timeKey(now) {
    return now.date + "|" + data.matches.map(function (m) { return isPassed(m, now) ? "1" : "0"; }).join("");
  }

  function render() {
    if (!tags.length) {
      leaguesEl.hidden = true;
      panel.removeAttribute("aria-labelledby");
      panel.textContent = "";
      panel.appendChild(el("p", "state", "אין תגיות זמינות להצגה השבוע."));
      return;
    }

    var now = israelNow();
    lastTimeKey = timeKey(now);

    var active = tags[current];
    Array.prototype.forEach.call(tabsEl.children, function (tab, i) {
      var selected = i === current;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      tab.querySelector(".count").textContent = matchesFor(tags[i].id, now).length;
    });
    panel.setAttribute("aria-labelledby", "tab-" + current);

    panel.textContent = "";

    if (isWeekOver(now)) {
      panel.appendChild(el("p", "state", "אין משחקים להצגה מהיום והלאה."));
      return;
    }

    if (active.note) panel.appendChild(el("p", "tag-note", active.note));

    var matches = matchesFor(active.id, now);
    if (!matches.length) {
      if (hasDisabledLeague() && upcomingMatchesFor(active.id, now).length) {
        var empty = el("div", "state is-filtered");
        empty.appendChild(el("p", "state-text", "אין משחקים בליגות שנבחרו."));
        var reset = el("button", "reset-leagues", "הצג את כל הליגות");
        reset.type = "button";
        empty.appendChild(reset);
        panel.appendChild(empty);
      } else {
        panel.appendChild(el("p", "state", "אין משחקים ב-" + active.label + " מהיום והלאה."));
      }
      return;
    }

    groupByDay(matches).forEach(function (g) {
      var section = el("section", "day");
      if (g.day) section.appendChild(el("h2", "day-title", g.day));
      var list = el("ul", "matches");
      g.items.forEach(function (m) { list.appendChild(renderMatch(m, now)); });
      section.appendChild(list);
      panel.appendChild(section);
    });
  }

  // Keep an open page up to date across midnight and kickoff+2h boundaries.
  function refreshIfTimeChanged() {
    if (!data || !tags.length) return;
    if (timeKey(israelNow()) !== lastTimeKey) render();
  }

  setInterval(refreshIfTimeChanged, REFRESH_MS);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) refreshIfTimeChanged();
  });

  function select(index, focus) {
    if (!tags.length) return;
    current = (index + tags.length) % tags.length;
    render();
    var tab = document.getElementById("tab-" + current);
    if (focus && tab) tab.focus();
    if (tab) scrollTabIntoView(tab);
  }

  tabsEl.addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (tab) select(Number(tab.dataset.index), false);
  });

  tabsEl.addEventListener("keydown", function (e) {
    var next;
    // RTL: ArrowLeft moves to the next tab (visually to the left), ArrowRight to the previous.
    if (e.key === "ArrowLeft") next = current + 1;
    else if (e.key === "ArrowRight") next = current - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tags.length - 1;
    else return;
    e.preventDefault();
    select(next, true);
  });

  function showError() {
    tabsEl.hidden = true;
    leaguesEl.hidden = true;
    panel.removeAttribute("aria-labelledby");
    panel.textContent = "";
    panel.appendChild(el("p", "state is-error", "לא ניתן לטעון את לוח המשחקים. נסו לרענן את הדף."));
  }

  fetch("./matches.json", { cache: "no-store" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (json) {
      data = json || {};
      if (!Array.isArray(data.matches)) data.matches = [];
      tags = normalizeTags(data.tags);
      current = tags.length ? 0 : null;
      leagues = collectLeagues();
      disabledLeagues = loadDisabledLeagues();

      setText("week-label", data.weekLabel);
      setText("window-note", data.windowNote);
      setText("footer-note", data.footerNote);
      setText("updated-at", data.updatedAt ? "עודכן: " + formatDate(data.updatedAt) : "");

      buildTabs();
      buildLeagueFilters();
      render();
    })
    .catch(showError);
})();

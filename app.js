(function () {
  "use strict";

  var data = null;
  var tags = [];
  var current = null; // index into tags

  var tabsEl = document.getElementById("tabs");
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
    var m = /^(d{4})-(d{2})-(d{2})$/.exec(value);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : value;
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

  function matchesFor(tagId) {
    return data.matches.filter(function (m) { return isAvailableOn(m, tagId); });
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

  function renderMatch(m) {
    var li = el("li", "match" + (m.featured ? " is-featured" : ""));

    var time = el("span", "match-time", m.time || "");
    time.setAttribute("dir", "ltr");
    li.appendChild(time);

    li.appendChild(el("div", "match-name", m.match || ""));

    var meta = el("div", "match-meta");
    if (m.competition) meta.appendChild(el("span", "competition", m.competition));
    if (m.channel) meta.appendChild(el("span", "channel", m.channel));
    if (m.featured) meta.appendChild(el("span", "badge badge-featured", "משחק מרכזי"));
    if (m.exception) meta.appendChild(el("span", "badge badge-exception", "חריג"));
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

  function scrollTabIntoView(tab) {
    if (tabsEl.scrollWidth <= tabsEl.clientWidth) return;
    var t = tab.getBoundingClientRect();
    var c = tabsEl.getBoundingClientRect();
    if (t.left < c.left) tabsEl.scrollLeft -= c.left - t.left + 8;
    else if (t.right > c.right) tabsEl.scrollLeft += t.right - c.right + 8;
  }

  function render() {
    if (!tags.length) {
      panel.removeAttribute("aria-labelledby");
      panel.textContent = "";
      panel.appendChild(el("p", "state", "אין תגיות זמינות להצגה השבוע."));
      return;
    }

    var active = tags[current];
    Array.prototype.forEach.call(tabsEl.children, function (tab, i) {
      var selected = i === current;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      tab.querySelector(".count").textContent = matchesFor(tags[i].id).length;
    });
    panel.setAttribute("aria-labelledby", "tab-" + current);

    panel.textContent = "";

    if (active.note) panel.appendChild(el("p", "tag-note", active.note));

    var matches = matchesFor(active.id);
    if (!matches.length) {
      panel.appendChild(el("p", "state", "אין משחקים ב-" + active.label + " השבוע."));
      return;
    }

    groupByDay(matches).forEach(function (g) {
      var section = el("section", "day");
      if (g.day) section.appendChild(el("h2", "day-title", g.day));
      var list = el("ul", "matches");
      g.items.forEach(function (m) { list.appendChild(renderMatch(m)); });
      section.appendChild(list);
      panel.appendChild(section);
    });
  }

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

      setText("week-label", data.weekLabel);
      setText("window-note", data.windowNote);
      setText("footer-note", data.footerNote);
      setText("updated-at", data.updatedAt ? "עודכן: " + formatDate(data.updatedAt) : "");

      buildTabs();
      render();
    })
    .catch(showError);
})();

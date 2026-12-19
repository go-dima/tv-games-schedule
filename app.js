(function () {
  "use strict";

  var PROVIDERS = [
    { id: "charlton", label: "צ'רלטון" },
    { id: "freetv", label: "FreeTV" }
  ];

  var data = null;
  var current = "charlton";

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
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : value;
  }

  function matchesFor(provider) {
    return (data.matches || []).filter(function (m) {
      return m && m.provider === provider;
    });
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

  function render() {
    PROVIDERS.forEach(function (p) {
      var tab = document.getElementById("tab-" + p.id);
      var selected = p.id === current;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById("count-" + p.id).textContent = matchesFor(p.id).length;
    });
    panel.setAttribute("aria-labelledby", "tab-" + current);

    panel.textContent = "";

    var note = data.providerNotes && data.providerNotes[current];
    if (note) panel.appendChild(el("p", "provider-note", note));

    var matches = matchesFor(current);
    if (!matches.length) {
      var label = PROVIDERS.filter(function (p) { return p.id === current; })[0].label;
      panel.appendChild(el("p", "state", "אין משחקים ב-" + label + " השבוע."));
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

  function select(provider) {
    current = provider;
    render();
  }

  tabsEl.addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (tab) select(tab.dataset.provider);
  });

  tabsEl.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    var next = current === "charlton" ? "freetv" : "charlton";
    select(next);
    document.getElementById("tab-" + next).focus();
  });

  function showError() {
    tabsEl.hidden = true;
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

      setText("week-label", data.weekLabel);
      setText("window-note", data.windowNote);
      setText("footer-note", data.footerNote);
      setText("updated-at", data.updatedAt ? "עודכן: " + formatDate(data.updatedAt) : "");

      tabsEl.hidden = false;
      render();
    })
    .catch(showError);
})();

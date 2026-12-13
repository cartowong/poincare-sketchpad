/* Poincaré Sketchpad site — direction 2. Vanilla JS, no dependencies.
   1. Reset buttons for live figures (all pages).
   2. Download: mark the reader's platform.
   3. Getting Started: the pinned stage. */
(function () {
    "use strict";
    var doc = document;

    /* 1. Reset buttons: <button data-reset="id-of-poincare-diagram"> */
    doc.addEventListener("click", function (e) {
        var b = e.target.closest ? e.target.closest("[data-reset]") : null;
        if (!b) return;
        var d = doc.getElementById(b.getAttribute("data-reset"));
        if (d && typeof d.reset === "function") d.reset();
    });

    /* 2. Download: highlight the reader's own platform; all rows stay visible. */
    var files = doc.querySelector(".files");
    if (files) {
        var ua = navigator.userAgent || "";
        var os = /Windows/i.test(ua) ? "windows"
               : /Macintosh|Mac OS X/i.test(ua) && !/iPhone|iPad|iPod/i.test(ua) ? "macos"
               : /Linux|X11/i.test(ua) && !/Android/i.test(ua) ? "linux" : "";
        var row = os && files.querySelector('[data-os="' + os + '"]');
        if (row) {
            row.classList.add("is-yours");
            var btn = row.querySelector(".btn");
            if (btn) btn.classList.add("solid");
        }
    }

    /* 3. Getting Started: the pinned stage.
       Each figure part is written in the text, right under its step. When the
       window is wide, the parts move into the stage frame named by their
       data-frame; when it is narrow, they move back. Which frame shows is
       decided by which step group ("beat") crosses a line 40% down the
       viewport. Nothing here scrolls the page. */
    var stage = doc.querySelector(".stage");
    if (!stage || !("IntersectionObserver" in window)) return;
    doc.documentElement.classList.add("js");

    var beats = [].slice.call(doc.querySelectorAll(".beat"));
    var frames = [].slice.call(stage.querySelectorAll(".frame"));
    var ticks = [].slice.call(stage.querySelectorAll(".rail a"));
    var parts = [].slice.call(doc.querySelectorAll(".part[data-frame]"));
    var secEl = stage.querySelector(".stage-sec");
    var numEl = stage.querySelector(".stage-num");
    var capEl = stage.querySelector(".stage-cap");

    // remember where each part belongs in the text
    parts.forEach(function (p) {
        var slot = doc.createElement("span");
        slot.hidden = true;
        p.parentNode.insertBefore(slot, p);
        p._slot = slot;
    });

    var wide = window.matchMedia("(min-width: 901px)");
    function place() {
        parts.forEach(function (p) {
            if (wide.matches) {
                doc.getElementById(p.getAttribute("data-frame")).appendChild(p);
            } else {
                p._slot.parentNode.insertBefore(p, p._slot.nextSibling);
            }
        });
        // keep text order inside each frame
        if (wide.matches) frames.forEach(function (f) {
            [].slice.call(f.querySelectorAll(".part"))
                .sort(function (a, b) { return (+a.getAttribute("data-order") || 0) - (+b.getAttribute("data-order") || 0); })
                .forEach(function (p) { f.appendChild(p); });
        });
    }
    place();
    if (wide.addEventListener) wide.addEventListener("change", place); else wide.addListener(place);

    var current = -1;
    function show(i) {
        if (i === current) return;
        current = i;
        beats.forEach(function (b, k) { b.classList.toggle("is-on", k === i); });
        frames.forEach(function (f, k) {
            var on = k === i;
            f.classList.toggle("is-on", on);
            if (on) f.removeAttribute("inert"); else f.setAttribute("inert", "");
        });
        ticks.forEach(function (t, k) {
            t.classList.toggle("is-on", k === i);
            if (k === i) t.setAttribute("aria-current", "step"); else t.removeAttribute("aria-current");
        });
        var b = beats[i];
        secEl.innerHTML = "<b>" + b.getAttribute("data-sec") + "</b> " + b.getAttribute("data-title");
        numEl.textContent = String(i + 1);
        capEl.textContent = b.getAttribute("data-cap") || "";
    }

    var visible = {};
    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible[beats.indexOf(en.target)] = en.isIntersecting; });
        for (var i = 0; i < beats.length; i++) if (visible[i]) { show(i); return; }
        // the line is above the first beat or below the last: keep the nearest
        if (current < 0) show(0);
    }, { rootMargin: "-40% 0px -60% 0px", threshold: 0 });
    beats.forEach(function (b) { io.observe(b); });
    show(0);
})();

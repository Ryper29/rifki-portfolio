(() => {
  const cards = [...document.querySelectorAll(".img-card")];
  if (!cards.length) return;

  const items = [];
  const triggers = [];

  const svgNS = "http://www.w3.org/2000/svg";
  const makeIcon = (d) => {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  };

  let supportsDisplayTransition;
  const canTransitionDisplay = () => {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  };

  const supportsTopLayerExit = () =>
    Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay();

  const dialog = document.createElement("dialog");
  dialog.className = "lb";
  dialog.setAttribute("closedby", "any");
  dialog.setAttribute("aria-labelledby", "lb-title");

  const shell = document.createElement("div");
  shell.className = "lb-shell";

  const bar = document.createElement("div");
  bar.className = "lb-bar";

  const meta = document.createElement("div");
  meta.className = "lb-meta";

  const title = document.createElement("h1");
  title.id = "lb-title";
  title.className = "lb-title";

  const count = document.createElement("span");
  count.className = "lb-count";

  meta.append(title, count);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "lb-btn lb-close";
  closeBtn.setAttribute("aria-label", "Close preview");
  closeBtn.setAttribute("autofocus", "");
  closeBtn.appendChild(makeIcon("M18 6L6 18M6 6l12 12"));

  bar.append(meta, closeBtn);

  const stage = document.createElement("div");
  stage.className = "lb-stage";

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "lb-nav lb-prev";
  prevBtn.setAttribute("aria-label", "Previous screenshot");
  prevBtn.appendChild(makeIcon("M15 18l-6-6 6-6"));

  const figure = document.createElement("figure");
  figure.className = "lb-figure";

  const imgEl = document.createElement("img");
  imgEl.className = "lb-img";
  imgEl.alt = "";
  figure.appendChild(imgEl);

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "lb-nav lb-next";
  nextBtn.setAttribute("aria-label", "Next screenshot");
  nextBtn.appendChild(makeIcon("M9 18l6-6-6-6"));

  stage.append(prevBtn, figure, nextBtn);
  shell.append(bar, stage);
  dialog.appendChild(shell);

  let cur = 0;

  const preload = (idx) => {
    const item = items[(idx + items.length) % items.length];
    if (!item || !item.src) return;
    const pre = new Image();
    pre.src = item.src;
  };

  const show = (idx) => {
    cur = (idx + items.length) % items.length;
    const item = items[cur];
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    title.textContent = item.label;
    count.textContent = `${cur + 1} / ${items.length}`;
    if (items.length > 1) {
      preload(cur + 1);
      preload(cur - 1);
    }
  };

  const openAt = (idx) => {
    dialog.removeAttribute("data-closing");
    show(idx);
    if (!dialog.open) dialog.showModal();
  };

  const closeTopLayer = async (el) => {
    if (!el.open) return;
    if (!supportsTopLayerExit()) {
      el.setAttribute("data-closing", "");
      const animations = el.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 600)),
        ]);
      }
      if (!el.hasAttribute("data-closing")) return;
      el.removeAttribute("data-closing");
    }
    el.close();
  };

  cards.forEach((card) => {
    const wrap = card.querySelector(".img-wrap");
    const img = wrap && wrap.querySelector("img");
    const labelEl = card.querySelector(".img-label");
    if (!wrap || !img) return;

    const idx = items.length;
    const labelText = (labelEl && labelEl.textContent.trim()) || img.alt || `Screenshot ${idx + 1}`;
    items.push({
      src: img.getAttribute("src") || "",
      alt: img.alt || labelText,
      label: labelText,
    });

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "img-wrap";
    btn.setAttribute("aria-label", `Enlarge screenshot: ${labelText}`);
    btn.appendChild(img);
    btn.addEventListener("click", () => openAt(idx));
    wrap.replaceWith(btn);
    triggers.push(btn);
  });

  if (!items.length) return;

  if (items.length <= 1) {
    prevBtn.hidden = true;
    nextBtn.hidden = true;
  }

  document.body.appendChild(dialog);

  closeBtn.addEventListener("click", () => closeTopLayer(dialog));
  prevBtn.addEventListener("click", () => show(cur - 1));
  nextBtn.addEventListener("click", () => show(cur + 1));

  dialog.addEventListener("cancel", (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeTopLayer(dialog);
    }
  });

  dialog.addEventListener("close", () => {
    dialog.removeAttribute("data-closing");
    dialog.returnValue = "";
  });

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, target) => {
      const r = target.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e, shell);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e, shell)) {
        closeTopLayer(dialog);
      }
      pressedOutside = false;
    });
  }

  dialog.addEventListener("keydown", (e) => {
    if (!dialog.open || items.length <= 1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      show(cur - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      show(cur + 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      show(0);
    } else if (e.key === "End") {
      e.preventDefault();
      show(items.length - 1);
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;
  stage.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true },
  );
  stage.addEventListener(
    "touchend",
    (e) => {
      if (items.length <= 1 || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        show(dx < 0 ? cur + 1 : cur - 1);
      }
    },
    { passive: true },
  );
})();

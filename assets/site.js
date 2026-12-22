const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const header = document.querySelector(".header");
const menuToggle = document.querySelector(".menu-toggle");
const menu = document.querySelector("#site-menu");

function updateHeader() {
  header.classList.toggle("is-scrolled", window.scrollY > 12);
}

function setMenu(open) {
  menu.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
}

updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });
menuToggle.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.classList.contains("open")) {
    setMenu(false);
    menuToggle.focus();
  }
});
const desktop = window.matchMedia("(min-width: 801px)");
desktop.addEventListener("change", () => setMenu(false));

const intro = document.querySelector(".intro");
if (intro && document.documentElement.classList.contains("show-intro")) {
  const dismissIntro = () => document.documentElement.classList.remove("show-intro");
  intro.addEventListener("animationend", (event) => {
    if (event.target === intro) dismissIntro();
  });
  document.addEventListener("focusin", dismissIntro, { once: true });
  setTimeout(dismissIntro, 1800);
}

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  document.documentElement.classList.add("motion");
  const revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("revealed");
      observer.unobserve(entry.target);
    }
  }, { threshold: .08 });
  document.querySelectorAll("[data-reveal]").forEach((element) => revealObserver.observe(element));
  document.addEventListener("focusin", (event) => {
    event.target.closest("[data-reveal]")?.classList.add("revealed");
  });
  const countObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target;
      const target = Number(element.dataset.count);
      const begin = performance.now();
      const tick = (now) => {
        const progress = Math.min((now - begin) / 650, 1);
        const value = Math.round(target * (1 - (1 - progress) ** 3));
        element.textContent = value + "+";
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      observer.unobserve(element);
    }
  });
  document.querySelectorAll("[data-count]").forEach((element) => countObserver.observe(element));
}

const book = document.querySelector("[data-book]");
if (book && "IntersectionObserver" in window) {
  const stage = book.querySelector(".book-inner");
  const pages = [...stage.querySelectorAll("[data-course]")];
  const toolbar = book.querySelector(".book-toolbar");
  const pause = book.querySelector("[data-book-pause]");
  const linkedCourse = pages.findIndex((page) => "#" + page.id === location.hash);
  let current = Math.max(0, linkedCourse);
  let inView = false;
  let paused = false;
  let timer;

  function showCourse() {
    pages.forEach((page, index) => {
      const inactive = !reducedMotion.matches && index !== current;
      page.inert = inactive;
      page.classList.toggle("inactive", inactive);
    });
  }

  function turnPage() {
    const leaf = pages[current].cloneNode(true);
    leaf.removeAttribute("id");
    leaf.removeAttribute("data-course");
    leaf.classList.add("turning-leaf");
    leaf.setAttribute("aria-hidden", "true");
    leaf.inert = true;
    stage.append(leaf);
    leaf.addEventListener("animationend", () => leaf.remove(), { once: true });

    current = (current + 1) % pages.length;
    showCourse();
    scheduleTurn();
  }

  function scheduleTurn() {
    clearTimeout(timer);
    const reading = stage.contains(document.activeElement);
    if (!reducedMotion.matches && inView && !document.hidden && !paused && !reading) {
      timer = setTimeout(turnPage, 3000);
    }
  }

  function updateBookMotion() {
    stage.querySelector(".turning-leaf")?.remove();
    book.classList.toggle("enhanced", !reducedMotion.matches);
    toolbar.hidden = reducedMotion.matches;
    showCourse();
    scheduleTurn();
  }

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    scheduleTurn();
  }, { threshold: .32 }).observe(book);
  stage.addEventListener("focusin", scheduleTurn);
  stage.addEventListener("focusout", () => queueMicrotask(scheduleTurn));
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.textContent = paused ? "Resume page turns" : "Pause page turns";
    scheduleTurn();
  });
  document.addEventListener("visibilitychange", scheduleTurn);
  reducedMotion.addEventListener("change", updateBookMotion);
  updateBookMotion();
}

const params = new URLSearchParams(location.search);
for (const form of document.querySelectorAll("[data-message-form]")) {
  const registration = form.dataset.messageForm === "registration";
  const phone = form.elements.namedItem("phone");
  const result = form.querySelector("[data-result]");
  const feedback = form.querySelector("[data-feedback]");

  if (registration) {
    const track = form.elements.namedItem("track");
    const course = form.elements.namedItem("course");
    const trackValue = params.get("track");
    const courseIndex = Number(params.get("course"));
    if ([...track.options].some((option) => option.value && option.value === trackValue)) track.value = trackValue;
    if (Number.isInteger(courseIndex) && courseIndex > 0 && courseIndex < course.options.length) {
      course.selectedIndex = courseIndex;
      if (!track.value) track.value = "Training";
    }
  } else {
    form.elements.namedItem("subject").value = (params.get("subject") || "").slice(0, 120);
  }

  function validatePhone() {
    const value = phone.value.trim();
    const digits = value.replace(/\D/g, "");
    phone.setCustomValidity(value && (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 15)
      ? "Enter a valid phone number with 10 to 15 digits."
      : "");
  }

  form.addEventListener("input", (event) => {
    if (event.target.matches("input, textarea")) event.target.setCustomValidity("");
    if (event.target === phone) validatePhone();
    result.hidden = true;
    feedback.textContent = "";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    validatePhone();
    for (const field of form.querySelectorAll("input[required]:not([type=tel]), textarea[required]")) {
      field.setCustomValidity(field.value.trim() ? "" : "Please fill in this field.");
    }
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const subject = registration ? "Uletap registration interest" : String(data.get("subject")).trim();
    const rows = [...data.entries()].flatMap(([key, val]) => {
      const value = String(val).trim();
      const caption = form.elements.namedItem(key).labels[0].textContent.replace(" (optional)", "");
      return value ? [`${caption}: ${value}`] : [];
    });
    const message = [registration ? "Hello Uletap, I’d like to register." : "Hello Uletap, I have an inquiry.", "", ...rows].join("\n");
    form.querySelector("[data-send-whatsapp]").href = "https://wa.me/919845046406?text=" + encodeURIComponent(message);
    form.querySelector("[data-send-email]").href = "mailto:uletapteam@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message);
    result.hidden = false;
    feedback.textContent = registration
      ? "Your registration details are ready. Choose WhatsApp or email to send them to Uletap."
      : "Your inquiry is ready. Choose WhatsApp or email to send it to Uletap.";
    feedback.focus();
  });
}

for (const stages of document.querySelectorAll("[data-stage-slider]")) {
  if (!("IntersectionObserver" in window)) break;

  const slides = [...stages.querySelectorAll(".stage-slide")];
  const toggle = stages.querySelector("[data-stage-toggle]");
  const interval = Number(stages.dataset.interval || 2000);
  const pauseLabel = toggle.textContent;
  const resumeLabel = pauseLabel.replace("Pause", "Resume");
  let current = 0;
  let visible = false;
  let paused = false;
  let timer;

  function showStage() {
    slides.forEach((slide, index) => {
      const selected = index === current;
      slide.classList.toggle("is-current", selected);
      slide.inert = !reducedMotion.matches && !selected;
    });
  }

  function scheduleStage() {
    clearTimeout(timer);
    if (visible && !paused && !document.hidden && !reducedMotion.matches) {
      timer = setTimeout(() => {
        current = (current + 1) % slides.length;
        showStage();
        scheduleStage();
      }, interval);
    }
  }

  function updateStageMotion() {
    stages.classList.toggle("sliding-stages", !reducedMotion.matches);
    toggle.hidden = reducedMotion.matches;
    showStage();
    scheduleStage();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scheduleStage();
  }, { threshold: .4 }).observe(stages);
  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.textContent = paused ? resumeLabel : pauseLabel;
    scheduleStage();
  });
  document.addEventListener("visibilitychange", scheduleStage);
  reducedMotion.addEventListener("change", updateStageMotion);
  updateStageMotion();
}


const pathway = document.querySelector("[data-pillar-cycle]");
if (pathway && "IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    pathway.classList.toggle("cycling", entry.isIntersecting);
  }, { threshold: .15 }).observe(pathway.querySelector(".pillar-grid"));
}

const archStage = document.querySelector("[data-arch-pipeline]");
if (archStage) {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const canvas = archStage.querySelector(".arch-canvas");
  const svg = archStage.querySelector("[data-arch-wires]");
  const nodes = [...archStage.querySelectorAll("[data-arch-node]")]
    .sort((a, b) => Number(a.dataset.archNode) - Number(b.dataset.archNode));
  const tiers = [...archStage.querySelectorAll("[data-tier]")];
  const stepDots = [...archStage.querySelectorAll("[data-arch-jump]")];
  const stepItems = [...archStage.querySelectorAll(".arch-step-item")];
  const phaseLabel = archStage.querySelector("[data-arch-phase-label]");
  const toggleBtn = archStage.querySelector("[data-arch-toggle]");
  const toggleLabel = archStage.querySelector("[data-arch-toggle-label]");
  const prevBtn = archStage.querySelector("[data-arch-prev]");
  const nextBtn = archStage.querySelector("[data-arch-next]");
  const progressBar = archStage.querySelector("[data-arch-progress]");
  const panel = archStage.querySelector("[data-arch-panel]");
  const metaStep = archStage.querySelector("[data-arch-step]");
  const metaDuration = archStage.querySelector("[data-arch-duration]");
  const titleEl = archStage.querySelector("[data-arch-title]");
  const descEl = archStage.querySelector("[data-arch-desc]");
  const tagsEl = archStage.querySelector("[data-arch-tags]");
  const ctaEl = archStage.querySelector("[data-arch-cta]");
  const intervalMs = Number(archStage.dataset.interval || 3600);

  let current = 0;
  let userPaused = false;
  let hovered = false;
  let inView = false;
  let timerId = 0;
  let rafId = 0;
  let wireEntries = [];
  let swapTimer = 0;

  archStage.style.setProperty("--arch-dur", `${intervalMs}ms`);

  function isAutoRunning() {
    return !reducedMotion.matches && !userPaused && !hovered && inView && !document.hidden;
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function buildConnectorPath(fromNode, toNode, canvasRect) {
    const a = fromNode.getBoundingClientRect();
    const b = toNode.getBoundingClientRect();
    const ax = a.left - canvasRect.left;
    const ay = a.top - canvasRect.top;
    const bx = b.left - canvasRect.left;
    const by = b.top - canvasRect.top;

    const sameColumn = Math.abs((ax + a.width / 2) - (bx + b.width / 2)) < Math.max(a.width, b.width) * 0.65;
    if (sameColumn) {
      const x1 = ax + a.width / 2;
      const y1 = ay + a.height;
      const x2 = bx + b.width / 2;
      const y2 = by;
      const midY = (y1 + y2) / 2;
      return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
    }

    const movingRight = bx > ax;
    const x1 = movingRight ? ax + a.width : ax;
    const y1 = ay + a.height / 2;
    const x2 = movingRight ? bx : bx + b.width;
    const y2 = by + b.height / 2;
    const bend = Math.max(36, Math.abs(x2 - x1) * 0.52) * (movingRight ? 1 : -1);
    return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
  }

  function drawWires() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
    svg.setAttribute("width", String(rect.width));
    svg.setAttribute("height", String(rect.height));
    svg.replaceChildren();

    const defs = svgEl("defs");
    const grad = svgEl("linearGradient", {
      id: "arch-wire-grad",
      gradientUnits: "userSpaceOnUse",
      x1: "0",
      y1: "0",
      x2: String(rect.width),
      y2: "0"
    });
    grad.append(
      svgEl("stop", { offset: "0%", "stop-color": "#5294ff" }),
      svgEl("stop", { offset: "45%", "stop-color": "#a78bfa" }),
      svgEl("stop", { offset: "78%", "stop-color": "#2dd4bf" }),
      svgEl("stop", { offset: "100%", "stop-color": "#c5f36b" })
    );
    defs.append(grad);
    svg.append(defs);

    wireEntries = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const d = buildConnectorPath(nodes[i], nodes[i + 1], rect);
      const base = svgEl("path", { d, class: "arch-wire-base" });
      const lit = svgEl("path", { d, class: "arch-wire-lit is-dim" });
      const packetGroup = svgEl("g", { class: "arch-packet-glow", opacity: "0" });
      const trail2 = svgEl("circle", { r: "3", fill: "#c5f36b", opacity: "0.28" });
      const trail1 = svgEl("circle", { r: "4.2", fill: "#ffffff", opacity: "0.52" });
      const head = svgEl("circle", { r: "5.2", fill: "#c5f36b" });
      packetGroup.append(trail2, trail1, head);

      svg.append(base, lit, packetGroup);
      let length = 0;
      try {
        length = lit.getTotalLength();
      } catch {
        length = 0;
      }
      wireEntries.push({ index: i, lit, length, packetGroup, head, trail1, trail2, offset: (i * 0.27) % 1 });
    }
    syncWireStates();
  }

  function syncWireStates() {
    wireEntries.forEach((wire) => {
      const isLit = wire.index < current;
      const isLeading = wire.index === current - 1;
      wire.lit.classList.toggle("is-dim", !isLit);
      wire.lit.classList.toggle("is-active", isLit);
      wire.head.setAttribute("fill", isLeading ? "#c5f36b" : "#7dd3fc");
      wire.trail2.setAttribute("fill", isLeading ? "#c5f36b" : "#5294ff");
      if (reducedMotion.matches || !isLit) {
        wire.packetGroup.setAttribute("opacity", "0");
      }
    });
  }

  let lastFrame = performance.now();
  function animatePackets(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.08);
    lastFrame = now;

    if (!reducedMotion.matches && !userPaused && inView && !document.hidden) {
      for (const wire of wireEntries) {
        if (!wire.length || wire.index >= current) continue;
        const isLeading = wire.index === current - 1;
        const speed = isLeading ? 0.62 : 0.26;
        wire.offset = (wire.offset + dt * speed) % 1;

        const pHead = wire.lit.getPointAtLength(wire.offset * wire.length);
        const p1 = wire.lit.getPointAtLength(Math.max(0, wire.offset - 0.07) * wire.length);
        const p2 = wire.lit.getPointAtLength(Math.max(0, wire.offset - 0.14) * wire.length);

        wire.head.setAttribute("cx", String(pHead.x));
        wire.head.setAttribute("cy", String(pHead.y));
        wire.trail1.setAttribute("cx", String(p1.x));
        wire.trail1.setAttribute("cy", String(p1.y));
        wire.trail2.setAttribute("cx", String(p2.x));
        wire.trail2.setAttribute("cy", String(p2.y));
        wire.packetGroup.setAttribute("opacity", isLeading ? "1" : "0.62");
      }
    }
    rafId = requestAnimationFrame(animatePackets);
  }

  function restartProgressBar() {
    progressBar.classList.remove("is-running");
    void progressBar.offsetWidth;
    if (isAutoRunning()) {
      progressBar.classList.add("is-running");
    }
  }

  function scheduleNext() {
    clearTimeout(timerId);
    restartProgressBar();
    if (isAutoRunning()) {
      timerId = setTimeout(() => {
        setActiveStep((current + 1) % nodes.length);
      }, intervalMs);
    }
  }

  function applyInspector(node) {
    const isGoal = node.dataset.step === "GOAL";
    metaStep.textContent = isGoal ? "Final Outcome" : `Step ${node.dataset.step} / 06`;
    metaDuration.textContent = node.dataset.duration || "";
    titleEl.textContent = node.dataset.title || "";
    descEl.textContent = node.dataset.desc || "";
    ctaEl.textContent = node.dataset.cta || "Explore Course";
    ctaEl.href = node.dataset.href || "./services/index.html#training";
    tagsEl.replaceChildren();
    (node.dataset.tags || "").split(",").filter(Boolean).forEach((tag) => {
      const li = document.createElement("li");
      li.textContent = tag.trim();
      tagsEl.append(li);
    });
  }

  function updateInspector(node) {
    clearTimeout(swapTimer);
    if (reducedMotion.matches) {
      applyInspector(node);
      panel.classList.remove("is-swapping");
      return;
    }
    panel.classList.add("is-swapping");
    swapTimer = setTimeout(() => {
      applyInspector(node);
      panel.classList.remove("is-swapping");
    }, 140);
  }

  function setActiveStep(index, { instant = false } = {}) {
    current = (index + nodes.length) % nodes.length;
    const activeNode = nodes[current];
    const phase = activeNode.dataset.phase || "0";

    archStage.dataset.phase = phase;
    phaseLabel.textContent = activeNode.dataset.phaseLabel || "";

    nodes.forEach((node, i) => {
      const isActive = i === current;
      const isDone = i < current;
      node.classList.toggle("is-active", isActive);
      node.classList.toggle("is-done", isDone);
      node.classList.toggle("is-upcoming", i > current);
      node.setAttribute("aria-pressed", String(isActive));
    });

    tiers.forEach((tier) => {
      tier.classList.toggle("is-tier-active", tier.dataset.tier === phase);
    });

    stepDots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === current);
      dot.classList.toggle("is-done", i < current);
    });

    stepItems.forEach((item, i) => {
      item.classList.toggle("is-done", i < current);
    });

    syncWireStates();
    if (instant) {
      applyInspector(activeNode);
    } else {
      updateInspector(activeNode);
    }

    scheduleNext();
  }

  function setPaused(nextPaused) {
    userPaused = nextPaused;
    archStage.classList.toggle("is-paused", userPaused || reducedMotion.matches);
    toggleBtn.setAttribute("aria-pressed", String(userPaused));
    toggleBtn.setAttribute("aria-label", userPaused ? "Play live animation" : "Pause live animation");
    toggleLabel.textContent = userPaused ? "Play" : "Pause";
    scheduleNext();
  }

  nodes.forEach((node, index) => {
    node.addEventListener("click", (event) => {
      if (event.target.closest(".arch-node-link")) return;
      setActiveStep(index);
    });
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setActiveStep(index);
      }
    });
  });

  stepDots.forEach((dot, index) => {
    dot.addEventListener("click", () => setActiveStep(index));
  });

  prevBtn.addEventListener("click", () => setActiveStep(current - 1));
  nextBtn.addEventListener("click", () => setActiveStep(current + 1));
  toggleBtn.addEventListener("click", () => setPaused(!userPaused));

  archStage.addEventListener("mouseenter", () => {
    hovered = true;
    scheduleNext();
  });
  archStage.addEventListener("mouseleave", () => {
    hovered = false;
    scheduleNext();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      scheduleNext();
    }, { threshold: 0.2 }).observe(archStage);
  } else {
    inView = true;
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => drawWires()).observe(canvas);
  }
  window.addEventListener("resize", drawWires);
  document.addEventListener("visibilitychange", scheduleNext);
  reducedMotion.addEventListener("change", () => {
    archStage.classList.toggle("is-paused", userPaused || reducedMotion.matches);
    toggleBtn.hidden = reducedMotion.matches;
    syncWireStates();
    scheduleNext();
  });

  toggleBtn.hidden = reducedMotion.matches;
  archStage.classList.toggle("is-paused", reducedMotion.matches);
  setActiveStep(0, { instant: true });
  requestAnimationFrame(() => {
    drawWires();
    if (!rafId) rafId = requestAnimationFrame(animatePackets);
  });
  window.addEventListener("load", drawWires, { once: true });
}

/* Dancing AI Agent Bot Widget (4 fixed default questions only) */
(() => {
  if (document.querySelector("[data-agent-bot]")) return;
  const siteScript = document.querySelector('script[src*="assets/site.js"]');
  const siteBase = siteScript
    ? new URL("../", siteScript.src).href
    : new URL("./", document.baseURI).href;

  const pageUrl = (path) => new URL(path, siteBase).href;

  const faqItems = [
    {
      q: "What courses does Uletap offer?",
      html: `<p>Uletap offers 6 hands-on tracks: <strong>Python Automation</strong>, <strong>Datacenter Operations</strong>, <strong>Cloud MAAS</strong>, <strong>Kubernetes with CI/CD</strong>, <strong>Mastering Cloud / Claude</strong>, and <strong>AI and Its Agents</strong>.</p><p><a href="${pageUrl("services/index.html#training")}">Explore all courses →</a></p>`
    },
    {
      q: "How does placement support work?",
      html: `<p>Our 5-step process covers: <strong>01</strong> Skill Assessment, <strong>02</strong> Hands-on Training, <strong>03</strong> Certification, <strong>04</strong> Resume &amp; Mock Interviews, and <strong>05</strong> Job Placement in India &amp; the Middle East.</p><p><a href="${pageUrl("about/index.html#placements")}">View placement process →</a></p>`
    },
    {
      q: "Do you provide freelancing mentorship?",
      html: `<p>Yes! Mentors guide you on finding suitable client projects, scoping and delivering real work, and turning completed projects into a strong portfolio.</p><p><a href="${pageUrl("services/index.html#freelancing")}">Explore freelancing track →</a></p>`
    },
    {
      q: "How can I register or contact Uletap?",
      html: `<p>Call or WhatsApp <a href="tel:+919845046406">+91 98450 46406</a>, email <a href="mailto:uletapteam@gmail.com">uletapteam@gmail.com</a>, or submit your details online.</p><p><a href="${pageUrl("registration/index.html")}">Register now →</a> &nbsp;·&nbsp; <a href="${pageUrl("contact/index.html")}">Contact Us →</a></p>`
    }
  ];

  const botSvg = (cls = "agent-svg", idPrefix = "agL") => `
    <svg class="${cls}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g class="agent-arm-l">
        <rect x="6" y="34" width="9" height="16" rx="4.5" fill="#60a5fa" stroke="#0b1d3a" stroke-width="1.5"/>
        <circle cx="10.5" cy="51" r="4" fill="#c5f36b"/>
      </g>
      <g class="agent-arm-r">
        <rect x="49" y="34" width="9" height="16" rx="4.5" fill="#a78bfa" stroke="#0b1d3a" stroke-width="1.5"/>
        <circle cx="53.5" cy="51" r="4" fill="#c5f36b"/>
      </g>
      <rect x="17" y="33" width="30" height="22" rx="10" fill="url(#${idPrefix}Body)" stroke="#7dd3fc" stroke-width="1.5"/>
      <circle cx="32" cy="44" r="5" fill="#0b1d3a" stroke="#22d3ee" stroke-width="1.5"/>
      <circle cx="32" cy="44" r="2.2" fill="#c5f36b"/>
      <g class="agent-head">
        <line x1="32" y1="8" x2="32" y2="14" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round"/>
        <circle class="agent-antenna-orb" cx="32" cy="6" r="3.6" fill="#22d3ee"/>
        <rect x="14" y="13" width="36" height="22" rx="10" fill="url(#${idPrefix}Head)" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="19" y="18" width="26" height="12" rx="6" fill="#061229"/>
        <circle class="agent-eye" cx="26.5" cy="24" r="2.6" fill="#22d3ee"/>
        <circle class="agent-eye" cx="37.5" cy="24" r="2.6" fill="#22d3ee"/>
        <path d="M28.5 27.6c1.9 1.6 5.1 1.6 7 0" stroke="#c5f36b" stroke-width="1.8" stroke-linecap="round"/>
      </g>
      <defs>
        <linearGradient id="${idPrefix}Head" x1="14" y1="13" x2="50" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#f8fbff"/>
          <stop offset="100%" stop-color="#c7dbff"/>
        </linearGradient>
        <linearGradient id="${idPrefix}Body" x1="17" y1="33" x2="47" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#e0edff"/>
          <stop offset="100%" stop-color="#93b4f5"/>
        </linearGradient>
      </defs>
    </svg>`;

  const root = document.createElement("aside");
  root.className = "agent-bot";
  root.setAttribute("data-agent-bot", "");
  root.setAttribute("aria-label", "Uletap AI assistant");
  root.innerHTML = `
    <div class="agent-panel" role="dialog" aria-label="Uletap AI Agent" hidden>
      <div class="agent-head-bar" data-agent-drag>
        <div class="agent-id">
          <div class="agent-mini">${botSvg("agent-mini-svg", "agM")}</div>
          <div>
            <strong>Uletap AI Agent</strong>
            <span>Online · Ready to help</span>
          </div>
        </div>
        <span class="agent-drag-hint" aria-hidden="true">Drag to move</span>
        <button class="agent-close" type="button" data-agent-close aria-label="Close assistant">×</button>
      </div>
      <div class="agent-messages" data-agent-log aria-live="polite">
        <div class="agent-msg is-bot">
          <p>Hi there! 👋 I’m the Uletap AI guide. Choose any of the <strong>4 questions</strong> below and I’ll answer it for you.</p>
        </div>
      </div>
      <div class="agent-questions">
        <p class="agent-q-label">Default questions</p>
        ${faqItems.map((item, idx) => `<button class="agent-q-btn" type="button" data-agent-q="${idx}">${item.q}</button>`).join("")}
      </div>
    </div>
    <button class="agent-greet" type="button" data-agent-greet><span class="agent-greet-dot" aria-hidden="true"></span> Hi there! Ask me 👋</button>
    <button class="agent-launcher" type="button" data-agent-launcher aria-expanded="false" aria-label="Open Uletap AI Agent">${botSvg("agent-svg", "agL")}</button>
  `;

  document.body.append(root);

  const panel = root.querySelector(".agent-panel");
  const launcher = root.querySelector("[data-agent-launcher]");
  const dragBar = root.querySelector("[data-agent-drag]");
  const greetBtn = root.querySelector("[data-agent-greet]");
  const closeBtn = root.querySelector("[data-agent-close]");
  const log = root.querySelector("[data-agent-log]");
  const qBtns = [...root.querySelectorAll("[data-agent-q]")];
  const POS_KEY = "uletap_agent_pos";
  let replyTimer = 0;
  let suppressClick = false;

  function applyPosition(left, top, save = false) {
    const rect = root.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    const clampedLeft = Math.min(Math.max(8, left), maxLeft);
    const clampedTop = Math.min(Math.max(8, top), maxTop);

    root.style.left = `${clampedLeft}px`;
    root.style.top = `${clampedTop}px`;
    root.style.right = "auto";
    root.style.bottom = "auto";
    root.classList.toggle("is-left", clampedLeft + rect.width / 2 < window.innerWidth / 2);
    root.classList.toggle("is-top", clampedTop + rect.height / 2 < window.innerHeight / 2);

    if (save) {
      try {
        localStorage.setItem(POS_KEY, JSON.stringify({ left: clampedLeft, top: clampedTop }));
      } catch {}
    }
  }

  function restorePosition() {
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY) || "null");
      if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
        applyPosition(saved.left, saved.top);
      }
    } catch {}
  }

  function enableDrag(handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button:not([data-agent-launcher])")) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const rect = root.getBoundingClientRect();
      const origLeft = rect.left;
      const origTop = rect.top;
      let moved = false;

      handle.setPointerCapture(event.pointerId);

      const onMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!moved && Math.hypot(dx, dy) > 5) {
          moved = true;
          root.classList.add("is-dragging");
        }
        if (moved) applyPosition(origLeft + dx, origTop + dy);
      };

      const onEnd = () => {
        if (moved) {
          suppressClick = true;
          const endRect = root.getBoundingClientRect();
          applyPosition(endRect.left, endRect.top, true);
          setTimeout(() => { suppressClick = false; }, 40);
        }
        root.classList.remove("is-dragging");
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onEnd);
        handle.removeEventListener("pointercancel", onEnd);
      };

      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onEnd);
      handle.addEventListener("pointercancel", onEnd);
    });
  }

  enableDrag(launcher);
  enableDrag(dragBar);
  restorePosition();
  window.addEventListener("resize", () => {
    if (root.style.left) {
      const rect = root.getBoundingClientRect();
      applyPosition(rect.left, rect.top);
    }
  });

  function setOpen(open) {
    panel.hidden = !open;
    root.classList.toggle("is-open", open);
    launcher.setAttribute("aria-expanded", String(open));
    if (root.style.left) {
      requestAnimationFrame(() => {
        const rect = root.getBoundingClientRect();
        applyPosition(rect.left, rect.top);
      });
    }
    if (open) {
      qBtns[0]?.focus();
    } else {
      launcher.focus();
    }
  }

  function appendMsg(role, html) {
    const div = document.createElement("div");
    div.className = `agent-msg is-${role}`;
    div.innerHTML = html;
    log.append(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function askQuestion(index) {
    const item = faqItems[index];
    if (!item) return;
    clearTimeout(replyTimer);

    appendMsg("user", `<p>${item.q}</p>`);
    if (reducedMotion.matches) {
      appendMsg("bot", item.html);
      return;
    }

    root.classList.add("is-thinking");
    qBtns.forEach((btn) => { btn.disabled = true; });
    const typing = appendMsg("bot", `<span class="agent-typing" aria-label="Thinking"><i></i><i></i><i></i></span>`);

    replyTimer = setTimeout(() => {
      typing.remove();
      appendMsg("bot", item.html);
      root.classList.remove("is-thinking");
      qBtns.forEach((btn) => { btn.disabled = false; });
    }, 520);
  }

  launcher.addEventListener("click", () => {
    if (suppressClick) return;
    setOpen(panel.hidden);
  });
  greetBtn.addEventListener("click", () => setOpen(true));
  closeBtn.addEventListener("click", () => setOpen(false));
  qBtns.forEach((btn) => {
    btn.addEventListener("click", () => askQuestion(Number(btn.dataset.agentQ)));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });
})();

/* Multi-Agent Hero Image Sliders (About & Services) */
for (const slider of document.querySelectorAll("[data-hero-slider]")) {
  const slides = [...slider.querySelectorAll(".hero-slide")];
  const dots = [...slider.querySelectorAll("[data-hero-dot]")];
  const prevBtn = slider.querySelector("[data-hero-prev]");
  const nextBtn = slider.querySelector("[data-hero-next]");
  const intervalMs = Number(slider.dataset.interval || 4000);
  if (slides.length < 2) continue;

  let current = 0;
  let hovered = false;
  let timer = 0;

  function render() {
    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === current);
      dot.setAttribute("aria-pressed", String(i === current));
    });
  }

  function schedule() {
    clearTimeout(timer);
    if (!reducedMotion.matches && !hovered && !document.hidden) {
      timer = setTimeout(() => {
        current = (current + 1) % slides.length;
        render();
        schedule();
      }, intervalMs);
    }
  }

  function goTo(index) {
    current = (index + slides.length) % slides.length;
    render();
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener("click", () => goTo(i)));
  prevBtn?.addEventListener("click", () => goTo(current - 1));
  nextBtn?.addEventListener("click", () => goTo(current + 1));
  slider.addEventListener("mouseenter", () => { hovered = true; schedule(); });
  slider.addEventListener("mouseleave", () => { hovered = false; schedule(); });
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", schedule);

  render();
  schedule();
}

/* Cybersecurity Courses Horizontal Slide Format */
for (const cyber of document.querySelectorAll("[data-cyber-slider]")) {
  const track = cyber.querySelector(".cyber-track");
  const slides = [...cyber.querySelectorAll(".cyber-slide")];
  const dots = [...cyber.querySelectorAll("[data-cyber-dot]")];
  const prevBtn = cyber.querySelector("[data-cyber-prev]");
  const nextBtn = cyber.querySelector("[data-cyber-next]");
  const toggleBtn = cyber.querySelector("[data-cyber-toggle]");
  const progress = cyber.querySelector("[data-cyber-progress]");
  const intervalMs = Number(cyber.dataset.interval || 3400);
  if (!track || slides.length < 2) continue;

  cyber.style.setProperty("--cyber-dur", `${intervalMs}ms`);
  let current = 0;
  let paused = false;
  let hovered = false;
  let inView = false;
  let timer = 0;

  function running() {
    return !reducedMotion.matches && !paused && !hovered && inView && !document.hidden;
  }

  function restartBar() {
    if (!progress) return;
    progress.classList.remove("is-running");
    void progress.offsetWidth;
    if (running()) progress.classList.add("is-running");
  }

  function render() {
    if (!reducedMotion.matches) {
      track.style.transform = `translateX(-${current * 100}%)`;
    } else {
      track.style.transform = "none";
    }
    slides.forEach((slide, i) => {
      slide.setAttribute("aria-hidden", String(!reducedMotion.matches && i !== current));
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === current);
      dot.setAttribute("aria-pressed", String(i === current));
    });
  }

  function schedule() {
    clearTimeout(timer);
    restartBar();
    if (running()) {
      timer = setTimeout(() => {
        current = (current + 1) % slides.length;
        render();
        schedule();
      }, intervalMs);
    }
  }

  function goTo(index) {
    current = (index + slides.length) % slides.length;
    render();
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener("click", () => goTo(i)));
  prevBtn?.addEventListener("click", () => goTo(current - 1));
  nextBtn?.addEventListener("click", () => goTo(current + 1));
  toggleBtn?.addEventListener("click", () => {
    paused = !paused;
    toggleBtn.textContent = paused ? "Resume" : "Pause";
    toggleBtn.setAttribute("aria-pressed", String(paused));
    schedule();
  });
  cyber.addEventListener("mouseenter", () => { hovered = true; schedule(); });
  cyber.addEventListener("mouseleave", () => { hovered = false; schedule(); });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }, { threshold: 0.25 }).observe(cyber);
  } else {
    inView = true;
  }

  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", () => { render(); schedule(); });

  render();
  schedule();
}

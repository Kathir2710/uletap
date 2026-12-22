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

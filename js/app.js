import { gsap } from "gsap";
import { findFriend } from "./draw.js";
import { openSealed } from "./seal.js";
import { LETTERS } from "./letters.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const el = {
  screens: document.querySelectorAll(".screen"),
  themeColor: document.querySelector('meta[name="theme-color"]'),
  yes: document.getElementById("btn-yes"),
  form: document.getElementById("sign-form"),
  nameInput: document.getElementById("name-input"),
  codeInput: document.getElementById("code-input"),
  signButton: document.getElementById("btn-sign"),
  signError: document.getElementById("sign-error"),
  pile: document.getElementById("pile"),
  listStatus: document.getElementById("list-status"),
  yours: document.getElementById("yours"),
  letterCard: document.getElementById("letter-card"),
  letterSeal: document.getElementById("letter-seal"),
  giver: document.getElementById("letter-giver"),
  recipient: document.getElementById("letter-recipient"),
  close: document.getElementById("btn-close"),
};

let currentGiver = null;
let currentRecipient = null;

/* Shrink a screen's content (CSS zoom) until it fits the phone's height, whatever the phone. */
const MIN_ZOOM = 0.6; // below this it's a landscape/tiny viewport: let it scroll instead
const fitScreen = (screen) => {
  if (!screen || screen.classList.contains("hidden")) return;
  const box = screen.querySelector("[data-fit]");
  if (!box) return;
  box.style.zoom = "";
  box.style.minHeight = "";
  // Measure the content at its natural height (see .measuring in style.css).
  screen.classList.add("measuring");
  const need = box.offsetHeight;
  const chrome = screen.offsetHeight - need; // section padding + frame border around the box
  screen.classList.remove("measuring");
  const have = window.innerHeight - chrome; // innerHeight = the visible area on iOS Safari
  if (have <= 0 || need <= have) return; // fits: the CSS min-height fills the screen
  const zoom = Math.max(MIN_ZOOM, have / need);
  box.style.zoom = zoom;
  box.style.minHeight = `${have / zoom}px`; // px lengths get zoomed, so this fills `have` exactly
};
const fitVisible = () => {
  for (const screen of el.screens) if (!screen.classList.contains("hidden")) fitScreen(screen);
};
addEventListener("resize", fitVisible);
addEventListener("load", fitVisible);
addEventListener("pageshow", fitVisible);
document.fonts?.ready.then(fitVisible);

const show = (id) => {
  for (const screen of el.screens) {
    screen.classList.toggle("hidden", screen.id !== id);
    screen.classList.toggle("flex", screen.id === id);
  }
  fitScreen(document.getElementById(id));
  requestAnimationFrame(() => fitScreen(document.getElementById(id))); // again once layout/fonts settle
  scrollTo(0, 0);
  el.themeColor.content = id === "screen-letter" ? "#1F4D2B" : "#F5EDDF";
  gsap.fromTo(`#${id}`, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power2.out" });
};

/* ---------- 1 · Welcome ---------- */

const startWelcome = () => {
  show("screen-welcome");
  gsap.killTweensOf(el.yes);
  gsap.set(el.yes, { autoAlpha: 0, y: 16, scale: 0.96 });

  gsap.timeline()
    .from("[data-intro]", { autoAlpha: 0, y: 14, duration: 0.8, stagger: 0.18, ease: "power3.out" })
    // "Yes!" comes in together with the rest of the page
    .to(el.yes, { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, ease: "back.out(1.6)" }, 0.3)
    .to(el.yes, {
      boxShadow: "inset 0 0 0 5px #A91E2C, inset 0 0 0 7px #E3C788, 0 16px 38px -4px rgb(169 30 44 / .6)",
      duration: 1.4, ease: "sine.inOut", repeat: -1, yoyo: true,
    });
};

el.yes.addEventListener("click", () => {
  gsap.killTweensOf(el.yes);
  el.nameInput.value = "";
  el.codeInput.value = "";
  el.signError.textContent = "";
  show("screen-sign");
  gsap.delayedCall(0.35, () => el.nameInput.focus());
});

/* ---------- 2 · Sign the register ---------- */

const signError = (message, input) => {
  el.signError.textContent = message;
  gsap.fromTo(el.signError, { x: -8 }, { x: 0, duration: 0.6, ease: "elastic.out(1, 0.25)" });
  input.focus();
};

el.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (el.signButton.disabled) return;

  const name = el.nameInput.value;
  const code = el.codeInput.value;
  const giver = findFriend(name);

  if (!giver) {
    return signError(name.trim()
      ? "The elves can't find that name on the register."
      : "Please sign your name first.", el.nameInput);
  }
  if (!code.trim()) return signError("Please enter your secret code.", el.codeInput);

  // Unlocking takes a moment on purpose (it makes guessing codes slow).
  el.signError.textContent = "The elves are checking…";
  el.signButton.disabled = true;
  const recipient = await openSealed(LETTERS[giver], code);
  el.signButton.disabled = false;

  if (!recipient) return signError("The elves don't recognise that code.", el.codeInput);

  el.signError.textContent = "";
  document.activeElement?.blur();
  currentGiver = giver;
  currentRecipient = recipient;
  startNiceList();
});

/* ---------- 3 · The Nice List ---------- */

const envelopeMarkup = (number) => `
  <svg class="env-folds" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 100 L80 56 L160 100"/>
  </svg>
  <span class="env-flap" aria-hidden="true">
    <svg viewBox="0 0 160 100" preserveAspectRatio="none"><path d="M0 0 L80 56 L160 0 Z"/></svg>
  </span>
  <span class="env-seal" aria-hidden="true"><span class="seal"><svg><use href="#star"/></svg></span></span>
  <span class="env-label" aria-hidden="true">Nice List</span>
  <span class="env-no" aria-hidden="true">NO. ${number}</span>`;

const createEnvelope = (design, index) => {
  const envelope = document.createElement("button");
  envelope.type = "button";
  envelope.className = `envelope env--${design}`;
  envelope.tabIndex = -1;
  envelope.innerHTML = envelopeMarkup(index + 1);
  // a slightly messy pile
  gsap.set(envelope, {
    x: gsap.utils.random(-10, 10),
    y: gsap.utils.random(-8, 8),
    rotation: gsap.utils.random(-8, 8),
    zIndex: index,
  });
  return envelope;
};

/**
 * Riffle shuffle: pull an envelope from the lower half of the pile, swing it out
 * to the side and drop it back on top. Fast at first, then it settles.
 * Resolves with the envelope that ends on top.
 */
const shufflePile = (envelopes) => {
  const order = [...envelopes]; // bottom -> top
  const tl = gsap.timeline();
  let duration = 0.34;
  let at = 0;

  for (let step = 0; step < 12; step++) {
    const pick = gsap.utils.random(order.slice(0, Math.ceil(order.length / 2)));
    order.splice(order.indexOf(pick), 1);
    order.push(pick);
    const dir = step % 2 === 0 ? 1 : -1;

    tl.to(pick, {
      xPercent: dir * gsap.utils.random(62, 78),
      yPercent: gsap.utils.random(-14, -4),
      rotation: `+=${dir * gsap.utils.random(10, 18)}`,
      duration: duration * 0.45,
      ease: "power2.out",
    }, at)
      .set(pick, { zIndex: envelopes.length + step }) // lands on top
      .to(pick, {
        xPercent: 0,
        yPercent: 0,
        rotation: gsap.utils.random(-8, 8),
        duration: duration * 0.55,
        ease: "power2.inOut",
      });

    at += duration * (step < 8 ? 0.6 : 1); // early swings overlap, later ones slow down
    if (step >= 7) duration *= 1.2;
  }

  return tl.then(() => order.at(-1));
};

const startNiceList = async () => {
  el.pile.replaceChildren();
  gsap.set(el.pile, { autoAlpha: 1 });
  gsap.set(el.yours, { autoAlpha: 0, y: 10 });
  el.listStatus.textContent = "The elves are shuffling…";
  show("screen-list");

  const designs = gsap.utils.shuffle([1, 2, 3, 4, 5, 6]);
  const envelopes = designs.map(createEnvelope);
  el.pile.append(...envelopes);

  await gsap.from(envelopes, { y: -40, autoAlpha: 0, duration: 0.5, stagger: 0.06, ease: "power2.out" });
  const chosen = reducedMotion ? envelopes.at(-1) : await shufflePile(envelopes);

  // The top envelope is the one.
  gsap.to(envelopes.filter((env) => env !== chosen), { filter: "saturate(.75) brightness(.97)", duration: 0.6 });
  chosen.classList.add("chosen");
  chosen.tabIndex = 0;
  chosen.ariaLabel = "Your letter. Tap to break the seal.";
  el.listStatus.textContent = "The elves have chosen.";

  await gsap.timeline()
    .to(chosen, { x: 0, y: 0, yPercent: -4, rotation: 0, scale: 1.06, duration: 0.9, ease: "power3.out" })
    .to(el.yours, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power2.out" }, "-=0.3");

  const glow = gsap.to(chosen, {
    boxShadow: "0 0 34px 6px rgb(227 199 136 / .75), 0 26px 44px -14px rgb(31 77 43 / .55)",
    duration: 1.2, ease: "sine.inOut", repeat: -1, yoyo: true,
  });
  chosen.focus({ preventScroll: true });

  chosen.addEventListener("click", () => {
    glow.kill();
    gsap.timeline({ onComplete: openLetter })
      .to(chosen.querySelector(".env-seal .seal"), { scale: 1.35, rotation: 25, autoAlpha: 0, duration: 0.45, ease: "power2.in" })
      .to(chosen.querySelector(".env-flap"), { rotationX: 180, transformPerspective: 800, duration: 0.8, ease: "power3.inOut" }, "-=0.15")
      .to(chosen, { y: "+=12", scale: 1.1, duration: 0.5, ease: "power2.out" }, "<0.3")
      .to(el.pile, { autoAlpha: 0, duration: 0.35 });
  }, { once: true });
};

/* ---------- 4 · The letter ---------- */

const openLetter = () => {
  el.giver.textContent = currentGiver;
  el.recipient.textContent = currentRecipient;
  show("screen-letter");

  gsap.timeline()
    .from(el.letterCard, { y: 70, scale: 0.96, autoAlpha: 0, duration: 1.1, ease: "power3.out" })
    .from(el.letterSeal, { scale: 1.5, rotation: -25, autoAlpha: 0, duration: 0.7, ease: "back.out(2)" }, "-=0.5")
    .from("[data-letter-line]", { autoAlpha: 0, y: 10, duration: 0.6, stagger: 0.12 }, "-=0.3")
    .from(el.recipient, { autoAlpha: 0, scale: 0.8, duration: 0.9, ease: "back.out(1.7)" }, "-=0.5")
    .from("[data-letter]", { autoAlpha: 0, duration: 0.8, stagger: 0.2 }, "-=0.4");
};

el.close.addEventListener("click", () => {
  currentGiver = null;
  currentRecipient = null;
  el.codeInput.value = "";
  el.giver.textContent = "";
  el.recipient.textContent = "";
  startWelcome();
});

startWelcome();

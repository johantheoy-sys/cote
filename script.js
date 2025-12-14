// script.js (ES module)
// Behavior:
// - When "No" is pressed: remove status text and make the "Yes" button bigger each time (no cap).
// - Additionally: the "No" button moves away from the "Yes" button as if colliding.
// - "Yes" behavior: unchanged (shows modal + attempts to send email).
//
// Notes:
// - Movement is implemented by accumulating a translate offset on the No button.
// - Off-container movement is clamped so the No button stays visible inside the container.

const EMAILJS_USER_ID    = "";     // e.g. "user_xxx" (non-empty to enable EmailJS)
const EMAILJS_SERVICE_ID = "";     // e.g. "service_xxx"
const EMAILJS_TEMPLATE_ID= "";     // e.g. "template_xxx"
const API_URL = "/api/accept";     // fallback server endpoint

// Init EmailJS if available
if (window.emailjs && EMAILJS_USER_ID) {
  try { window.emailjs.init(EMAILJS_USER_ID); } catch (e) { console.warn("emailjs init failed", e); }
}

const yesBtn = document.getElementById("yesBtn");
const noBtn = document.getElementById("noBtn");
const modal = document.getElementById("letterModal");
const closeModal = document.getElementById("closeModal");
const statusEl = document.getElementById("status");
const container = document.getElementById("container");

// Ensure yes has an initial CSS variable for scale
if (!getComputedStyle(yesBtn).getPropertyValue("--btn-scale")) {
  yesBtn.style.setProperty("--btn-scale", "1");
}

function showModal() {
  modal.setAttribute("aria-hidden", "false");
}
function hideModal() {
  modal.setAttribute("aria-hidden", "true");
}

closeModal.addEventListener("click", hideModal);
modal.addEventListener("click", (e) => { if (e.target === modal) hideModal(); });

/* YES / email sending logic (unchanged) */
async function sendViaEmailJS() {
  if (!window.emailjs || !EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID) {
    throw new Error("EmailJS not configured");
  }
  const templateParams = {
    to_name: "Recipient",
    from_name: "May I Court You? Web App",
    message: "Someone clicked YES on the 'May I Court You?' page."
  };
  return window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
}

async function sendViaServer() {
  const payload = {
    message: "Someone clicked YES on the 'May I Court You?' page.",
    time: new Date().toISOString()
  };
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(()=>res.statusText);
    throw new Error(`Server error ${res.status}: ${text}`);
  }
  return res.json().catch(()=>({ok:true}));
}

async function onYes() {
  showModal();
  if (statusEl) statusEl.textContent = "Sending confirmation...";
  try {
    if (EMAILJS_USER_ID && EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID) {
      await sendViaEmailJS();
      if (statusEl) statusEl.textContent = "Message sent — thank you! (via EmailJS)";
    } else {
      await sendViaServer();
      if (statusEl) statusEl.textContent = "Message sent — thank you! (via server)";
    }
  } catch (err) {
    console.error(err);
    if (statusEl) statusEl.textContent = "Could not send message. Check console or server.";
  }
}

yesBtn.addEventListener("click", onYes);

/* NO button behavior: clear status, enlarge Yes (no cap), and move No away */
let noMoveX = 0;
let noMoveY = 0;
let noClicks = 0;
const SCALE_STEP = 1.10; // Yes grows 10% each No press
const BASE_PUSH = 36; // px per click base
const RANDOM_JITTER = 12; // px random

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

noBtn.addEventListener("click", () => {
  // remove status text
  if (statusEl) statusEl.textContent = "";

  // grow yes button (no cap)
  const computed = getComputedStyle(yesBtn).getPropertyValue("--btn-scale").trim();
  const currentScale = parseFloat(computed) || 1;
  const nextScale = currentScale * SCALE_STEP;
  yesBtn.style.setProperty("--btn-scale", String(nextScale));

  // compute vector from yes center to no center
  const yesRect = yesBtn.getBoundingClientRect();
  const noRect = noBtn.getBoundingClientRect();
  const contRect = container.getBoundingClientRect();

  const yesCx = yesRect.left + yesRect.width / 2;
  const yesCy = yesRect.top + yesRect.height / 2;
  const noCx = noRect.left + noRect.width / 2;
  const noCy = noRect.top + noRect.height / 2;

  let dx = noCx - yesCx;
  let dy = noCy - yesCy;
  let len = Math.hypot(dx, dy) || 1;
  let nx = dx / len;
  let ny = dy / len;

  // add some perpendicular jitter so movement looks more natural occasionally
  const perp = Math.random() * (Math.random() < 0.5 ? -1 : 1) * (Math.random() * 12);
  const px = -ny * perp;
  const py = nx * perp;

  // magnitude grows with clicks, plus jitter
  noClicks += 1;
  const push = BASE_PUSH + (noClicks - 1) * 6 + Math.random() * RANDOM_JITTER;

  noMoveX += nx * push + px;
  noMoveY += ny * push + py;

  // Clamp so the no button's visual center stays inside the container (with small margin)
  const margin = 8;
  const targetCenterX = noCx + noMoveX;
  const targetCenterY = noCy + noMoveY;

  const minX = contRect.left + margin + noRect.width / 2;
  const maxX = contRect.right - margin - noRect.width / 2;
  const minY = contRect.top + margin + noRect.height / 2;
  const maxY = contRect.bottom - margin - noRect.height / 2;

  let clampedCenterX = clamp(targetCenterX, minX, maxX);
  let clampedCenterY = clamp(targetCenterY, minY, maxY);

  // if clamping happened, adjust move offsets accordingly
  noMoveX = clampedCenterX - noCx;
  noMoveY = clampedCenterY - noCy;

  // apply transform with a little rotation for impact effect
  const rotate = (Math.random() - 0.5) * 12; // -6deg..6deg
  noBtn.style.transition = "transform 360ms cubic-bezier(.2,.9,.2,1)";
  noBtn.style.transform = `translate(${noMoveX}px, ${noMoveY}px) rotate(${rotate}deg)`;
});
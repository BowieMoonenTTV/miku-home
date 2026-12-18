// One-time first-run question: "Do you use a screen reader?"
// Shown only when no choice has been saved in miku.prefs (keys "sr" and "speak").
// Yes  -> screen reader mode on (Miku's voice off for replies, so no double speech).
// No   -> screen reader mode off (Miku's voice on).
// Escape (decide later) -> nothing is saved, so it asks again next launch.
// The ?screenreader=1 address skips the question and is never saved (see app.js).

// Pure rule, so it can be unit tested.
export function firstRunNeeded(prefs, search) {
  const saved = prefs && (prefs.sr !== undefined || prefs.speak !== undefined);
  const srAddress = new URLSearchParams(search || "").get("screenreader");
  return !saved && !(srAddress === "1" || srAddress === "true");
}

// What to save for an answer. null means "save nothing".
export function firstRunChoice(answer) {
  if (answer === "yes") return { sr: true, speak: false };
  if (answer === "no") return { sr: false, speak: true };
  return null;
}

export const FIRST_RUN_ANNOUNCEMENT =
  "Do you use a screen reader? Choose Yes or No. You can change this later in Settings. Press \"Decide later\" or Escape to decide later.";

// Wires up the dialog. `onAnswer(answer, saved, confirmationText)` runs after Yes or No
// inside the user click gesture (returning true means onAnswer already handled the single
// combined announcement). `onDecideLater()` runs after Escape / Decide later.
export function setupFirstRun({ dialog, yesButton, noButton, laterButton, prefs, savePrefs, announce, onAnswer, onDecideLater }) {
  let returnFocus = null;
  const isOpen = () => dialog.open;
  const focusables = () => [yesButton, noButton, laterButton].filter(Boolean);
  // Same as Escape: decide later, save nothing, ask again next launch.
  function decideLater() {
    close();
    announce("No answer saved. Miku will ask again next time you open the app.");
    if (onDecideLater) onDecideLater();
  }
  function close() {
    dialog.close();
    // Focus back where it was, or the typing box if that place is gone.
    const target = returnFocus && returnFocus.isConnected && returnFocus !== document.body ? returnFocus : document.getElementById("text-input");
    if (target) target.focus();
  }

  function answer(a) {
    const choice = firstRunChoice(a);
    if (choice) { Object.assign(prefs, choice); savePrefs(); }
    close();
    const confirmation = a === "yes"
      ? "Saved. Your screen reader will read replies. Miku's voice is off. You can change this later in Settings."
      : "Saved. Miku will speak replies aloud. You can change this later in Settings.";
    const handled = onAnswer ? onAnswer(a, choice, confirmation) : false;
    if (!handled) announce(confirmation);
  }

  function open() {
    returnFocus = document.activeElement;
    // A native modal dialog: the browser makes the page behind it inert, so screen readers stay inside.
    dialog.showModal();
    yesButton.focus();
    announce(FIRST_RUN_ANNOUNCEMENT);
  }

  // Escape on a native modal dialog fires "cancel"; decide later, save nothing, tell the user.
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    decideLater();
  });
  if (laterButton) laterButton.addEventListener("click", decideLater);

  yesButton.addEventListener("click", () => answer("yes"));
  noButton.addEventListener("click", () => answer("no"));
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const list = focusables();
      const i = list.indexOf(document.activeElement);
      // Trap Tab inside the dialog.
      e.preventDefault();
      list[e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i + 1) % list.length].focus();
    }
  });

  return { open, isOpen };
}

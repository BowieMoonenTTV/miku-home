// Opt-in haptic output: International Morse code replies and distinct status-alert
// vibrations, using the Vibration API (navigator.vibrate). Everything is local; nothing
// is sent anywhere. Browsers without vibration (most desktops, iPhone Safari) simply
// report "unsupported" and never throw.

export const MORSE = Object.freeze({
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
  K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-",
  U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--", "/": "-..-.", "(": "-.--.", ")": "-.--.-",
  "&": ".-...", ":": "---...", ";": "-.-.-.", "=": "-...-", "+": ".-.-.", "-": "-....-", "_": "..--.-", '"': ".-..-.",
  "@": ".--.-.",
});

// Dot length in milliseconds for each speed. Dash = 3 dots, gap inside a letter = 1 dot,
// gap between letters = 3 dots, gap between words = 7 dots.
export const MORSE_SPEEDS = Object.freeze({ slow: 120, medium: 80, fast: 55 });
export const DEFAULT_MORSE_SPEED = "medium";
// Long replies are cut to this many characters so one vibration never runs for minutes.
export const MAX_MORSE_CHARS = 120;
export const UNSUPPORTED_NOTE = "This device or browser does not support vibration output; captions and voice still work.";

// Distinct short patterns for status alerts (milliseconds: vibrate, pause, vibrate...).
export const ALERT_PATTERNS = Object.freeze({
  listening: Object.freeze([40]),
  reply: Object.freeze([60, 60, 60]),
  error: Object.freeze([150, 80, 150]),
});

export function clampMorseSpeed(v) {
  return Object.prototype.hasOwnProperty.call(MORSE_SPEEDS, v) ? v : DEFAULT_MORSE_SPEED;
}

// Plain ASCII-ish text: accents removed (é -> E), curly quotes straightened, upper case.
function normalize(text) {
  return String(text ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .toUpperCase();
}

// Cuts long text to max characters, at a word boundary when one is close enough.
export function capMorseText(text, max = MAX_MORSE_CHARS) {
  const s = String(text ?? "").trim();
  if (s.length <= max) return { text: s, truncated: false };
  let cut = s.slice(0, max);
  const space = cut.lastIndexOf(" ");
  if (space >= Math.floor(max * 0.6)) cut = cut.slice(0, space);
  return { text: cut.trim(), truncated: true };
}

// Text -> Morse string: letters separated by one space, words by " / ".
// Characters with no Morse code (for example emoji) are skipped.
export function textToMorse(text) {
  const words = normalize(text).split(/\s+/).filter(Boolean);
  const out = [];
  for (const word of words) {
    const letters = [];
    for (const ch of word) if (MORSE[ch]) letters.push(MORSE[ch]);
    if (letters.length) out.push(letters.join(" "));
  }
  return out.join(" / ");
}

// Text -> Vibration API pattern [vibrate, pause, vibrate, pause, ...] in milliseconds.
export function morseToPattern(text, { speed = DEFAULT_MORSE_SPEED, maxChars = MAX_MORSE_CHARS } = {}) {
  const dot = MORSE_SPEEDS[clampMorseSpeed(speed)];
  const capped = capMorseText(text, maxChars).text;
  const morse = textToMorse(capped);
  const pattern = [];
  const words = morse ? morse.split(" / ") : [];
  words.forEach((word, wi) => {
    if (wi > 0) pattern.push(7 * dot); // gap between words (replaces the letter gap)
    word.split(" ").forEach((letter, li) => {
      if (li > 0) pattern.push(3 * dot); // gap between letters
      [...letter].forEach((sym, si) => {
        if (si > 0) pattern.push(dot); // gap inside a letter
        pattern.push(sym === "-" ? 3 * dot : dot);
      });
    });
  });
  return pattern;
}

export function patternDuration(pattern) {
  return (pattern || []).reduce((a, b) => a + b, 0);
}

export function vibrationSupported(nav = globalThis.navigator) {
  try { return !!nav && typeof nav.vibrate === "function"; } catch { return false; }
}

function callVibrate(nav, pattern) {
  try { return nav.vibrate(pattern) !== false; } catch { return false; }
}

// Vibrates text in Morse code. Returns { ok, supported, truncated, pattern, duration }.
export function vibrateMorse(text, { speed = DEFAULT_MORSE_SPEED, nav = globalThis.navigator } = {}) {
  if (!vibrationSupported(nav)) return { ok: false, supported: false, truncated: false, pattern: [], duration: 0 };
  const truncated = capMorseText(text).truncated;
  const pattern = morseToPattern(text, { speed });
  if (!pattern.length) return { ok: false, supported: true, truncated, pattern, duration: 0 };
  return { ok: callVibrate(nav, pattern), supported: true, truncated, pattern, duration: patternDuration(pattern) };
}

// Vibrates a status alert: "listening", "reply" or "error".
export function vibrateAlert(kind, { nav = globalThis.navigator } = {}) {
  const pattern = ALERT_PATTERNS[kind];
  if (!pattern) return { ok: false, supported: vibrationSupported(nav), pattern: [] };
  if (!vibrationSupported(nav)) return { ok: false, supported: false, pattern: [...pattern] };
  return { ok: callVibrate(nav, [...pattern]), supported: true, pattern: [...pattern] };
}

// Stops any vibration in progress.
export function stopMorseVibration(nav = globalThis.navigator) {
  if (!vibrationSupported(nav)) return false;
  try { nav.vibrate(0); return true; } catch { return false; }
}

// Simple local replies for standalone mode. Pure functions, easy to test.

export function welcomeGreeting({ assistant = "Miku" } = {}) {
  return `Hi, I'm ${assistant}. Miku Home is your local-only voice assistant. Everything runs on this device with no phoning home. Press Speak or type a message to start, or say "help" to hear what I can do.`;
}

export function localReply(text, { now = new Date(), name = "Bowie", assistant = "Miku" } = {}) {
  const t = String(text || "").toLowerCase().trim();
  if (!t) return "I didn't catch anything. You can type instead.";
  if (/\b(say )?(hi|hello|hey)\b/.test(t)) return `Hi ${name}, it's ${assistant}.`;
  if (/\b(weather|forecast|temperature|rain|snow|sunny|cloudy|wind)\b/.test(t)) {
    return "I'm running locally on this device with no internet access, so I can't check the live weather. Everything stays offline and private.";
  }
  if (/\b(news|headlines|happened|happening|current events)\b/.test(t)) {
    return "I'm running locally on this device with no internet access, so I can't check the news. Everything stays offline and private.";
  }
  if (/\btime\b/.test(t)) return `It's ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
  if (/\bdate\b|\bwhat\s+day(\s+is\s+(it|today))?\b|\bwhich\s+day\b|\bday\s+of\s+the\s+week\b|^\s*(today|what'?s\s+today|what\s+is\s+today)\s*\??\s*$/.test(t)) {
    return `Today is ${now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}.`;
  }
  if (/\bhelp\b|what can you do/.test(t)) return "In standalone mode I can say hi, tell the time and date, repeat my last reply, and read back what you type. Home Assistant controls come when the home server is online.";
  if (/\b(light|lights|tv|cast|speaker|google home)\b/.test(t)) return "Home controls need Home Assistant, which isn't connected yet. I've noted your request in the captions.";
  if (/\bthank/.test(t)) return "You're welcome.";
  return `You said: ${text}. I'm in standalone mode, so I can only do simple things for now.`;
}

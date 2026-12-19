// pa11y WCAG2AA (HTML_CodeSniffer) + axe runners against the local server or BASE_URL.
import pa11y from "pa11y";
import { createMikuServer } from "../server/server.js";
let base = process.env.BASE_URL, server;
if (!base) { server = createMikuServer(); await new Promise((r) => server.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${server.address().port}/`; }
let failed = 0;
// The last run opens the Home Assistant settings so its form is audited too.
for (const [path, actions] of [["", []], ["privacy.html", []], ["status.html", []], ["", ["click element #ha-settings summary", "check field #ha-enabled"]], ["", ["click element #ai-settings summary", "check field #ai-enabled"]], ["", ["click element #whisper-settings summary", "check field #whisper-enabled", "check field #confirm-speech"]], ["", ["click element #haptic-settings summary", "check field #morse-toggle", "check field #haptic-alerts-toggle", "check field #visual-alert-toggle", "check field #als-toggle", "click element #als-settings summary", "click element #als-scan-toggle"]]]) {
  const r = await pa11y(base + path, { actions, standard: "WCAG2AA", runners: ["htmlcs", "axe"], includeWarnings: false, timeout: 60000,
    chromeLaunchConfig: { executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] } });
  const errs = r.issues.filter((i) => i.type === "error");
  console.log(`${errs.length ? "FAIL" : "PASS"}  pa11y WCAG2AA ${base + path}${actions.length ? (actions[0].includes("#ai-") ? " (local AI settings open)" : actions[0].includes("#whisper-") ? " (local speech settings open)" : actions[0].includes("#haptic-") ? " (vibration settings and ALS helper open, scanning)" : " (Home Assistant settings open)") : ""}: ${errs.length} errors`);
  for (const e of errs) console.log(`   - [${e.runner}] ${e.code}: ${e.message} (${e.selector})`);
  failed += errs.length;
}
server?.close();
process.exit(failed ? 1 : 0);

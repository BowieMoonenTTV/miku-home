// A tiny fake "CyberPower PC" wake-on-LAN listener for tests. It listens for UDP on 127.0.0.1 only,
// records every magic packet it receives, and can run a callback when one arrives (for example to
// flip a mock Ollama from asleep to awake). No real machine, no network and no external requests.
import { createSocket } from "node:dgram";

export function createMockWol({ onPacket = () => {} } = {}) {
  const packets = [];
  const sock = createSocket("udp4");
  sock.on("message", (msg) => { packets.push(Buffer.from(msg)); onPacket(msg, packets.length); });
  return {
    packets,
    async start() {
      await new Promise((r) => sock.bind(0, "127.0.0.1", r));
      return sock.address().port;
    },
    stop() { try { sock.close(); } catch { /* already closed */ } },
  };
}

// True when a packet is a valid magic packet for the MAC: 6 x 0xFF, then the MAC 16 times.
export function isMagicPacket(packet, mac) {
  const bytes = Buffer.from(mac.replace(/[:-]/g, ""), "hex");
  if (packet.length !== 102) return false;
  for (let i = 0; i < 6; i++) if (packet[i] !== 0xff) return false;
  for (let i = 0; i < 16; i++) if (!packet.subarray(6 + i * 6, 12 + i * 6).equals(bytes)) return false;
  return true;
}

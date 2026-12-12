import { DurableObject } from "cloudflare:workers";

const origins = new Set([
  "https://community.nymrel.com",
  "https://nymrel-community-tools.vercel.app",
]);
const day = 86400000;

export class CheckIn extends DurableObject {
  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  async update(action, due, previous) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const storage = this.ctx.storage;
      const current = await storage.get("plan");
      const now = Date.now();
      if (current && current.due + day <= now) return null;
      if (action === "read") return current || null;
      if (current && current.state !== "waiting") return current;
      if (current && action === "create") return current;
      if (!current && action !== "create") return null;
      if (action === "arrived" || action === "cancelled") {
        const result = { state: action, due: current.due };
        await storage.put("plan", result);
        return result;
      }
      if (!Number.isSafeInteger(due) || due <= now || due > now + 7 * day)
        return null;
      if (action === "extend" && (current.due !== previous || due <= previous))
        return current;
      const plan = { state: "waiting", due };
      await storage.setAlarm(due + day);
      await storage.put("plan", plan);
      return plan;
    });
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!origins.has(origin)) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const reject = () => new Response(null, { status: 400, headers });
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (
      request.method !== "POST" ||
      request.headers.get("Content-Type") !== "application/json" ||
      Number(request.headers.get("Content-Length")) > 512
    )
      return reject();
    const data = await request.json().catch(() => null);
    if (
      !data ||
      typeof data.key !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.key) ||
      !["read", "create", "extend", "arrived", "cancelled"].includes(
        data.action,
      )
    )
      return reject();
    // The viewer's capability is a one-way digest of the writer's random key.
    const id =
      data.action === "read"
        ? data.key
        : Array.from(
            new Uint8Array(
              await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(data.key),
              ),
            ),
            (b) => b.toString(16).padStart(2, "0"),
          ).join("");
    const stub = env.PLANS.get(env.PLANS.idFromName(id));
    const result = await stub.update(data.action, data.due, data.previous);
    return result
      ? Response.json({ ...result, now: Date.now() }, { headers })
      : reject();
  },
};

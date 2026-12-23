import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { prettyJson, projectStore } from "./server/projectStore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Plugin Dev Server: menulis log anomali biomekanis naik-turun kuda secara real-time
 * langsung ke file disk `logs/mount_anomalies.log` setiap kali anomali terdeteksi di browser!
 */
function mountAnomalyDiskLoggerPlugin(): Plugin {
  const logDir = path.resolve(__dirname, "logs");
  const logFile = path.join(logDir, "mount_anomalies.log");

  const ensureLogFile = (reset = false) => {
    fs.mkdirSync(logDir, { recursive: true });
    if (reset || !fs.existsSync(logFile)) {
      const header = [
        `# RIGMO MAX — LIVE MOUNT/DISMOUNT BIOMECHANICAL ANOMALY LOG`,
        `# File: ${logFile}`,
        `# Started: ${new Date().toISOString()}`,
        `# ==============================================================================`,
        "",
      ].join("\n");
      fs.writeFileSync(logFile, header, "utf8");
    }
  };

  return {
    name: "rigmo-mount-anomaly-disk-logger",
    configureServer(server) {
      ensureLogFile(false);
      server.middlewares.use("/__rigmo_anomaly_log", (req, res) => {
        if (req.method === "DELETE") {
          ensureLogFile(true);
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true, file: logFile }));
          return;
        }
        if (req.method === "GET") {
          ensureLogFile(false);
          res.statusCode = 200;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(fs.readFileSync(logFile, "utf8"));
          return;
        }
        if (req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += String(chunk);
          });
          req.on("end", () => {
            try {
              ensureLogFile(false);
              if (body.length > 0) {
                fs.appendFileSync(logFile, body, "utf8");
              }
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: true, file: logFile }));
            } catch (err) {
              res.statusCode = 500;
              res.end(String(err));
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end("Method Not Allowed");
      });
    },
  };
}


/**
 * Plugin Dev Server: render film frame-baked. Browser mengirim piksel RGBA mentah per frame yang langsung
 * di-stream ke stdin ffmpeg (H.264), lalu audio WAV per scene di-mux menjadi `renders/<job>/<job>.mp4` (+ SRT).
 */
function rigmoFilmRenderPlugin(): Plugin {
  const root = path.resolve(__dirname, "renders");
  type Job = {
    state: string;
    log: string;
    out?: string;
    stream?: fs.WriteStream;
    frames: number;
  };
  const jobs = new Map<string, Job>();
  const safe = (v: string | null) => (v && /^[\w-]{1,80}$/.test(v) ? v : null);
  const readBody = (req: import("http").IncomingMessage) =>
    new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks)));
      req.on("error", reject);
    });
  return {
    name: "rigmo-film-render",
    configureServer(server) {
      server.middlewares.use("/__rigmo_render", async (req, res) => {
        const url = new URL(req.url ?? "/", "http://x");
        const job = safe(url.searchParams.get("job"));
        const send = (code: number, obj: unknown) => {
          res.statusCode = code;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(obj));
        };
        if (!job) return send(400, { error: "job tidak valid" });
        const dir = path.join(root, job);
        const { spawn } = await import("child_process");
        try {
          if (url.pathname === "/start" && req.method === "POST") {
            jobs.get(job)?.stream?.end();
            fs.rmSync(dir, { recursive: true, force: true });
            fs.mkdirSync(dir, { recursive: true });
            const stream = fs.createWriteStream(path.join(dir, "video.h264"));
            jobs.set(job, { state: "rendering", log: "", stream, frames: 0 });
            return send(200, { ok: true, dir });
          }
          const entry = jobs.get(job);
          if (url.pathname === "/chunk" && req.method === "POST") {
            if (!entry?.stream) return send(409, { error: "job belum dimulai" });
            const body = await readBody(req);
            if (!entry.stream.write(body)) await new Promise<void>((r) => entry.stream!.once("drain", () => r()));
            entry.frames++;
            return send(200, { ok: true });
          }
          if (url.pathname === "/file" && req.method === "POST") {
            const name = url.searchParams.get("name");
            if (!name || !/^(audio_\d{3}\.wav|subtitles\.srt|snap_[\w-]{1,60}\.png)$/.test(name)) return send(400, { error: "nama file" });
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, name), await readBody(req));
            return send(200, { ok: true });
          }
          if (url.pathname === "/finish" && req.method === "POST") {
            if (!entry?.stream) return send(409, { error: "job belum dimulai" });
            const fps = Number(url.searchParams.get("fps")) || 24;
            const out = path.join(dir, `${job}.mp4`);
            entry.state = "encoding";
            entry.out = out;
            await new Promise((r) => entry.stream!.end(r));
            const args = ["-y", "-framerate", String(fps), "-f", "h264", "-i", path.join(dir, "video.h264")];
            const parts = fs.readdirSync(dir).filter((f) => /^audio_\d{3}\.wav$/.test(f)).sort();
            if (parts.length) {
              const list = path.join(dir, "audio_list.txt");
              fs.writeFileSync(list, parts.map((f) => `file '${path.join(dir, f).split(path.sep).join("/")}'`).join("\n"));
              args.push("-f", "concat", "-safe", "0", "-i", list, "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k");
            }
            args.push("-c:v", "copy", "-movflags", "+faststart", out);
            const mux = spawn("ffmpeg", args, { windowsHide: true });
            mux.stderr.on("data", (d: Buffer) => {
              entry.log = (entry.log + String(d)).slice(-4000);
            });
            mux.on("close", (c: number) => {
              entry.state = c === 0 ? "done" : `error ${c}`;
              if (c === 0) fs.rmSync(path.join(dir, "video.h264"), { force: true });
            });
            return send(200, { ok: true, out });
          }
          if (url.pathname === "/cancel" && req.method === "POST") {
            entry?.stream?.end();
            if (entry) entry.state = "cancelled";
            return send(200, { ok: true });
          }
          if (url.pathname === "/status") {
            return send(200, entry ? { state: entry.state, out: entry.out, log: entry.log, frames: entry.frames } : { state: "unknown" });
          }
          return send(404, { error: "endpoint" });
        } catch (err) {
          return send(500, { error: String(err) });
        }
      });
    },
  };
}

/** Plugin Dev Server: library pose dan take (rekaman gerak) yang bisa dipakai di project mana pun → `actor-anim/`. */
function rigmoAnimPlugin(): Plugin {
  const dir = path.resolve(__dirname, "actor-anim");
  const safe = (v: string | null) => (v && /^[\w-]{1,80}$/.test(v) ? v : null);
  return {
    name: "rigmo-actor-anim",
    configureServer(server) {
      server.middlewares.use("/__rigmo_anim", (req, res) => {
        const url = new URL(req.url ?? "/", "http://x");
        const send = (code: number, body: unknown) => {
          res.statusCode = code;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        try {
          // Library pose → actor-anim/poses.json
          if (url.searchParams.get("poses")) {
            const pf = path.join(dir, "poses.json");
            if (req.method === "GET") {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              return res.end(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : "[]");
            }
            if (req.method === "POST") {
              let body = "";
              req.on("data", (c) => (body += String(c)));
              req.on("end", () => {
                try {
                  if (!Array.isArray(JSON.parse(body))) throw new Error("array");
                  fs.mkdirSync(dir, { recursive: true });
                  fs.writeFileSync(pf, body, "utf8");
                  send(200, { ok: true });
                } catch (err) {
                  send(400, { error: String(err) });
                }
              });
              return;
            }
          }
          // Library take (rekaman Playtest) → actor-anim/takes/<id>.json
          const takesDir = path.join(dir, "takes");
          const takeId = safe(url.searchParams.get("take"));
          if (req.method === "GET" && url.searchParams.get("takes")) {
            const list: unknown[] = [];
            if (fs.existsSync(takesDir)) {
              for (const f of fs.readdirSync(takesDir)) {
                if (!f.endsWith(".json")) continue;
                try {
                  const c = JSON.parse(fs.readFileSync(path.join(takesDir, f), "utf8"));
                  list.push({ id: c.id, name: c.name, createdAt: c.createdAt, n: c.n, mounted: c.mounted, hasHuman: !!c.human?.length, hasHorse: !!c.horse?.length });
                } catch {
                  // rusak: lewati
                }
              }
            }
            return send(200, list);
          }
          if (takeId) {
            const tf = path.join(takesDir, `${takeId}.json`);
            if (req.method === "GET") {
              if (!fs.existsSync(tf)) return send(404, { error: "take" });
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              return res.end(fs.readFileSync(tf, "utf8"));
            }
            if (req.method === "DELETE") {
              // tidak dihapus permanen: dipindah ke takes/trash
              if (fs.existsSync(tf)) {
                fs.mkdirSync(path.join(takesDir, "trash"), { recursive: true });
                fs.renameSync(tf, path.join(takesDir, "trash", `${takeId}.json`));
              }
              return send(200, { ok: true });
            }
            if (req.method === "POST") {
              let body = "";
              req.on("data", (c) => (body += String(c)));
              req.on("end", () => {
                try {
                  JSON.parse(body);
                  fs.mkdirSync(takesDir, { recursive: true });
                  fs.writeFileSync(tf, body, "utf8");
                  send(200, { ok: true });
                } catch (err) {
                  send(400, { error: String(err) });
                }
              });
              return;
            }
          }
          return send(405, { error: "method" });
        } catch (err) {
          return send(500, { error: String(err) });
        }
      });
    },
  };
}

/**
 * Plugin Dev Server: penyimpanan di disk.
 *  • `/__rigmo_doc`       → `projects/<project>/` (lihat server/projectStore.ts, ikut git)
 *  • `/__rigmo_mapasset`  → `maps/<id>.json` (base map buatan user, ikut git)
 *  • `/__rigmo_castasset` → `rigmo-data/cast/<id>.json` (pemeran buatan user)
 * GET tanpa id = daftar, GET ?id= = isi, POST ?id= = tulis, DELETE ?id= = pindah ke rigmo-data/trash.
 */
interface Store {
  list(): unknown[];
  get(id: string): unknown;
  put(id: string, value: never): void;
  remove(id: string): void;
}

function jsonFolder(folder: string, trash: string): Store {
  const file = (id: string) => {
    if (!/^[\w.-]{1,100}$/.test(id)) throw new Error("id");
    return path.join(folder, `${id}.json`);
  };
  return {
    list: () => (fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(folder, f), "utf8"))) : []),
    get: (id) => (fs.existsSync(file(id)) ? JSON.parse(fs.readFileSync(file(id), "utf8")) : null),
    put(id, value) {
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(file(id), prettyJson(value) + "\n", "utf8");
    },
    remove(id) {
      if (!fs.existsSync(file(id))) return;
      fs.mkdirSync(trash, { recursive: true });
      fs.renameSync(file(id), path.join(trash, `${Date.now()}_${id}.json`));
    },
  };
}

function rigmoStorePlugin(): Plugin {
  const trash = path.join(__dirname, "rigmo-data", "trash");
  const stores: Record<string, Store> = {
    "/__rigmo_doc": projectStore(__dirname),
    "/__rigmo_mapasset": jsonFolder(path.join(__dirname, "maps"), trash),
    "/__rigmo_castasset": jsonFolder(path.join(__dirname, "rigmo-data", "cast"), trash),
  };
  return {
    name: "rigmo-store",
    configureServer(server) {
      for (const [route, store] of Object.entries(stores)) {
        server.middlewares.use(route, (req, res) => {
          const query = new URL(req.url ?? "/", "http://x").searchParams;
          const id = query.get("id"), base = query.get("base");
          const send = (code: number, body: unknown) => {
            res.statusCode = code;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(body));
          };
          const run = (fn: () => void) => {
            try {
              fn();
            } catch (err) {
              send(400, { error: String(err) });
            }
          };
          run(() => {
            if (req.method === "GET" && !id) return send(200, store.list());
            if (!id) return send(400, { error: "id" });
            if (req.method === "GET") {
              const found = store.get(id);
              return found ? send(200, found) : send(404, { error: "not found" });
            }
            if (req.method === "DELETE") {
              store.remove(id);
              return send(200, { ok: true });
            }
            if (req.method !== "POST") return send(405, { error: "method" });
            const chunks: Buffer[] = [];
            req.on("data", (c: Buffer) => chunks.push(c));
            req.on("end", () => run(() => {
              // Versi disk berubah sejak project dibuka (git pull, AI): jangan ditimpa diam-diam.
              const now = base === null ? null : (store.get(id) as { savedAt?: string } | null);
              if (now && (now.savedAt ?? "") !== base) return send(409, { error: "conflict" });
              store.put(id, JSON.parse(Buffer.concat(chunks).toString("utf8")) as never);
              send(200, { ok: true });
            }));
          });
        });
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), mountAnomalyDiskLoggerPlugin(), rigmoFilmRenderPlugin(), rigmoAnimPlugin(), rigmoStorePlugin()],
  // Data project ditulis saat mengedit: jangan memicu reload halaman
  server: { watch: { ignored: ["**/projects/**", "**/maps/*.json", "**/actor-anim/**", "**/renders/**", "**/logs/**", "**/rigmo-data/**"] } },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});

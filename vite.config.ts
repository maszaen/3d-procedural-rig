import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), mountAnomalyDiskLoggerPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});

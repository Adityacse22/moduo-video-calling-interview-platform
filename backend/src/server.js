import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import ENV from "./lib/env.js";
import { connectToDB } from "./lib/db.js";
import { serve } from "inngest/express";
import { functions, inngest } from "./lib/inngest.js";
import { clerkMiddleware } from "@clerk/express";
import chatsRouter from "./routes/chats.route.js";
import sessionsRouter from "./routes/sessions.route.js";

const app = express();

// Get the actual directory of THIS file (server.js)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const allowedDevOrigins = new Set([
  ENV.CLIENT_URL,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

// Middlewares
app.use(express.json());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g. curl/postman) and same-origin calls
      if (!origin) return callback(null, true);

      const isKnownOrigin = allowedDevOrigins.has(origin);
      const isLocalhostPort =
        /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

      if (isKnownOrigin || isLocalhostPort) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
  })
);
app.use("/api/inngest", serve({ client: inngest, functions }));
app.use(clerkMiddleware()); // makes `req.auth()` accessible

// API routes should come BEFORE static file serving
app.use("/api/chats", chatsRouter);
app.use("/api/sessions", sessionsRouter);
app.get("/api/test", (_, res) => {
  res.status(200).json({ msg: "Hello from the test server!" });
});

// Global error handler to catch auth rejections and route errors
app.use((err, req, res, next) => {
  console.error("Global Express Error:", err);
  res.status(err.status || 500).json({ message: err.message || "Internal Server Error" });
});

// In production, serve the React app
if (ENV.NODE_ENV === "production") {
  // serve static files from the React build
  app.use(express.static(path.join(__dirname, "../../frontend/dist")));

  // catch-all route: for any route not matched above, serve index.html
  // allows React Router to handle routing on the client side
  app.get("/{*any}", (_, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/dist/index.html"));
  });
}

async function startServer() {
  await connectToDB();
  app.listen(ENV.PORT, () => {
    console.log(`Server running on port ${ENV.PORT}`);
    console.log(`Environment: ${ENV.NODE_ENV}`);
  });
}

(async () => {
  try {
    await startServer();
  } catch (error) {
    console.error("Error starting the server:", error);
  }
})();

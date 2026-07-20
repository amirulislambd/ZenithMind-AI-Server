import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import itemsRouter from "./routes/items";
import aiRouter from "./routes/ai.route";
import homeRouter from "./routes/home";
import { dbPromise } from "./lib/mongodb";

dotenv.config();
const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  }),
);

app.use(express.json());

app.use("/api", aiRouter);
app.use("/api", itemsRouter);
app.use("/api", homeRouter);

app.get("/api/ping-root", (req, res) => {
  res.json({
    success: true,
    message: "ROOT ROUTE WORKING",
  });
});

app.get("/", (req: Request, res: Response) => {
  res.json({ success: true, message: "ZenithMind AI Server API Layer Active" });
});

const PORT = process.env.PORT || 5000;

dbPromise
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running dynamically on execution port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed. Server not started.", err);
    process.exit(1);
  });
import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import itemsRouter from "./routes/items";
import aiRouter from "./routes/ai.route";
import homeRouter from "./routes/home";
import { dbPromise } from "./lib/mongodb";
import dashboardRouter from "./routes/dashboard";

dotenv.config();
const app = express();

app.use(cors());

app.use(express.json());

app.use("/api", aiRouter);
app.use("/api", itemsRouter);
app.use("/api", homeRouter);
app.use("/api", dashboardRouter);

app.get("/", (req: Request, res: Response) => {
  res.json({ success: true, message: "ZenithMind AI Server API Layer Active" });
});

const PORT = Number(process.env.PORT) || 5000;

dbPromise
  .then(() => {
    console.log("✅ Database connection is ready.");
  })
  .catch((err) => {
    console.error(
      "⚠️ Database connection unavailable. Continuing in fallback mode.",
      err,
    );
  });

if (!process.env.VERCEL && require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running dynamically on execution port ${PORT}`);
  });
}

export default app;
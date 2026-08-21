import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.Routes.js";
import walletRoutes from "./routes/wallet.Routes.js";
import transactionRoutes from "./routes/transaction.Routes.js";
import deviceRoutes from "./routes/device.Routes.js";
import offlineTransactionRoutes from "./routes/offlineTransaction.Routes.js";
import syncRoutes from "./routes/sync.Routes.js";
import cryptoRoutes from "./routes/crypto.Routes.js";

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SajiloPay API is running",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/transactions/offline",offlineTransactionRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/crypto", cryptoRoutes);

export default app;
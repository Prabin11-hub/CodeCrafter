// This is the backend server entry file.
// It starts the Express server.

import dotenv from "dotenv";
import app from "./app.js";

dotenv.config();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`SajiloPay API running on port ${PORT}`);
});
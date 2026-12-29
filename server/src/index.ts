import express from "express";
import mongoose from "mongoose";
import "dotenv/config";


import { redis } from "./redis.js";
import { userInfo } from "node:os";
import { authRouter } from "./routes/auth.js";
import { testRouter } from "./routes/test.js";

const app = express();
app.use(express.json());
app.use(authRouter);
app.use(testRouter);

app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

app.get("/about", (req, res) => {
    res.json({ name: "Sabir" });
});

async function start() {
    try {
        await mongoose.connect(process.env.MONGO_URI!);
        console.log("MongoDB connected");

        const port = process.env.PORT || 3000;
        await redis.connect();
        app.listen(port, () => console.log(`Server running on port ${port}`));
    } catch (error) {
        console.error("Startup failed:", error);
        process.exit(1);
    }
}

start();


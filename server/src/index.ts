import express from "express";
import mongoose from "mongoose";
import "dotenv/config";


import { authRouter } from "./modules/auth/auth.routes.js";
import { testRouter } from "./modules/execution/test.routes.js";
import { redis } from "./shared/redis.js";
import { projectRouter } from "./modules/projects/project.routes.js";
import { reportRouter } from "./modules/reports/report.routes.js";
import { connectQueue } from "./shared/queue.js";

const app = express();
app.use(express.json());
app.use(authRouter);
app.use(testRouter);
app.use(projectRouter);
app.use(reportRouter);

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

        await redis.connect();
        await connectQueue();
        console.log("RabbitMQ connected");

        const port = process.env.PORT || 3000;
        app.listen(port, () => console.log(`Server running on port ${port}`));
    } catch (error) {
        console.error("Startup failed:", error);
        process.exit(1);
    }
}

start();


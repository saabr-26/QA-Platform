import express from "express";
import mongoose from "mongoose";
import "dotenv/config";


import { authRouter } from "./modules/auth/auth.routes.js";
import { testRouter } from "./modules/execution/test.routes.js";
import { redis } from "./shared/redis.js";
import { projectRouter } from "./modules/projects/project.routes.js";
import { reportRouter } from "./modules/reports/report.routes.js";
import { connectQueue } from "./shared/queue.js";
import { createServer } from "node:http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

const app = express();
app.use(express.json());
app.use(authRouter);
app.use(testRouter);
app.use(projectRouter);
app.use(reportRouter);

const server = createServer(app);
const io = new Server(server);

io.use((socket, next) => {
    try {
        const user = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET!) as { userId: string };
        socket.data.userId = user.userId;
        next();
    } catch {
        next(new Error("Unauthorized"));
    }
});
io.on("connection", (socket) => { socket.join(socket.data.userId); });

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
        const subscriber = redis.duplicate();
        subscriber.on("error", (e) => console.error("Redis:", e.message));
        await subscriber.connect();
        await subscriber.subscribe("progress", (message) => {
            const { userId, ...data } = JSON.parse(message);
            io.to(userId).emit("progress", data);
        });
        await connectQueue();
        console.log("RabbitMQ connected");

        const port = process.env.PORT || 3000;
        server.listen(port, () => console.log(`Server running on port ${port}`));
    } catch (error) {
        console.error("Startup failed:", error);
        process.exit(1);
    }
}

start();


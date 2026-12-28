import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import "dotenv/config";


import { randomUUID } from "node:crypto";
import { redis } from "./redis.js";

import { User } from "./models/user.js";
import { requireAuth } from "./middleware/auth.js";
import { userInfo } from "node:os";

const app = express();
app.use(express.json());

app.post("/register", async (req, res) => {
    console.log("Content-Type:", req.headers["content-type"]);
    console.log("Fields received:", Object.keys(req.body ?? {}));
    const { name, email, password } = req.body ?? {};

    if (!name || !email || typeof password !== "string" || password.length < 8) {
        res.status(400).json({ message: "Name, email and 8+ character password required" });
        return;
    }

    try {
        const hashed = await bcrypt.hash(password, 10);
        const user = await User.create({ name, email, password: hashed });
        res.status(201).json({ id: user._id, name: user.name, email: user.email });
    } catch (error: any) {
        if (error.code === 11000) {
            res.status(409).json({ message: "Email already registered" });
            return;
        }
        console.error(error);
        res.status(500).json({ message: "Something went wrong" });
    }
})


app.post("/login", async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string") {
        res.status(400).json({ message: "Email and Password required" });
        return;
    }

    try {
        const user = await User.findOne({ email })
        const match = user && (await bcrypt.compare(password, user.password));

        if (!user || !match) {
            res.status(401).json({ message: "Invalid email or Password" });
            return;
        }

        const token = jwt.sign(
            { userId: user._id.toString() },
            process.env.JWT_SECRET!,
            { expiresIn: "15m" }
        );

        const jti = randomUUID();      // unique id for this token
        const refreshToken = jwt.sign(
            { userId: user._id.toString(), jti },
            process.env.JWT_REFRESH_SECRET!,
            { expiresIn: "7d" }
        );

        await redis.set(`refresh:${jti}`, user._id.toString(), { EX: 7 * 24 * 60 * 60 });
        res.json({ token, refreshToken });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Something went Wrong" });
    }
});

function readRefreshToken(token: string) {
    try {
        return jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as { userId: string; jti: string };
    } catch {
        return null;
    }
}

app.post("/refresh", async (req, res) => {
    const payload = readRefreshToken(req.body?.refreshToken);
    if (!payload || !(await redis.exists(`refresh:${payload.jti}`))) {
        res.status(401).json({ message: "Invalid or expired Refresh Token" });
        return;
    }
    const token = jwt.sign({ userId: payload.userId }, process.env.JWT_SECRET!, { expiresIn: "15m" });
    res.json(token);
});

app.post("/logout", async (req, res) => {
    const payload = readRefreshToken(req.body?.refreshToken);
    if (payload) await redis.del(`refresh:${payload.jti}`);
    res.json({ message: "Logged out!" });
})

app.get("/me", requireAuth, async (req, res) => {
    try {
        const user = await User.findById(res.locals.userId).select("-password");

        if (!user) {
            res.status(404).json({ message: "User not found" });
            return;
        }

        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Something went wrong" });
    }
});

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


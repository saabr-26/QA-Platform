import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import jwt from "jsonwebtoken";
import "dotenv/config";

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

        const refreshToken = jwt.sign(
            { userId: user._id.toString() },
            process.env.JWT_REFRESH_SECRET!,
            { expiresIn: "7d" }
        );
        res.json({ token, refreshToken });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Something went Wrong" });
    }
});

app.post("/refresh", (req, res) => {
    const { refreshToken } = req.body ?? {};

    try {
        const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as { userId: string };
        const token = jwt.sign(
            { userId: payload.userId },
            process.env.JWT_SECRET!,
            { expiresIn: "15m" }
        )
        res.json({ token });
    } catch {
        res.status(401).json({ message: "Invalid or expired refresh token" });
    }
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
        app.listen(port, () => console.log(`Server running on port ${port}`));
    } catch (error) {
        console.error("Startup failed:", error);
        process.exit(1);
    }
}

start();


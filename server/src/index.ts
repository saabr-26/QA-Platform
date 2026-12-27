import express from "express";

import "dotenv/config";
import mongoose from "mongoose";

import bcrypt from "bcryptjs";
import { User } from "./models/user.js";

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


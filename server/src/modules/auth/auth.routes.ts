import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { User } from "./User.js";
import { requireAuth } from "./auth.middleware.js";
import { redis } from "../../shared/redis.js";

export const authRouter = Router();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,     // 15 minutes
    limit: 10,                  // 10 request per IP
    message: { message: "Too many attempts Try again later" },
});

authRouter.post("/register", authLimiter, async (req, res) => {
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

authRouter.post("/login", authLimiter, async (req, res) => {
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

authRouter.post("/refresh", async (req, res) => {
    const payload = readRefreshToken(req.body?.refreshToken);
    if (!payload || !(await redis.exists(`refresh:${payload.jti}`))) {
        res.status(401).json({ message: "Invalid or expired Refresh Token" });
        return;
    }
    const token = jwt.sign({ userId: payload.userId }, process.env.JWT_SECRET!, { expiresIn: "15m" });
    res.json(token);
});

authRouter.post("/logout", async (req, res) => {
    const payload = readRefreshToken(req.body?.refreshToken);
    if (payload) await redis.del(`refresh:${payload.jti}`);
    res.json({ message: "Logged out!" });
})

authRouter.get("/me", requireAuth, async (req, res) => {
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
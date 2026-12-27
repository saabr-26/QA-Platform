import express from "express";

import "dotenv/config";
import mongoose from "mongoose";

const app = express();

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


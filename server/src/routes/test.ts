import mongoose from "mongoose";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { runSteps } from "../runner/runSteps.js";
import { TestRun } from "../models/testRun.js";

export const testRouter = Router();

testRouter.post("/run-test", requireAuth, async (req, res) => {
    const steps = req.body?.steps;

    if (!Array.isArray(steps) || steps.length === 0 || steps.length > 20 ||
        !steps.every((s) => typeof s?.action === "string")) {
        res.status(400).json({ message: "Send 1 to 20 valid steps" });
        return;
    }

    try {
        const outcome = await runSteps(steps);
        // Not storing typed values such as passwords
        const safeSteps = steps.map((s) => (s.action === "fill" ? { ...s, value: "***" } : s));
        const safeResults = outcome.results.map((r, i) =>
            steps[i].action === "fill" && r.error ? { ...r, error: "Fill step failed" } : r
        );
        const run = await TestRun.create({
            userId: res.locals.userId,
            passed: outcome.passed,
            steps: safeSteps,
            results: safeResults,
        });
        res.json({ runId: run._id, ...outcome });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not run test" });
    }
});

testRouter.get("/runs", requireAuth, async (req, res) => {
    const runs = await TestRun.find({ userId: res.locals.userId })
        .sort({ createdAt: -1 })
        .limit(20);
    res.json(runs);
});

testRouter.get("/runs/:id", requireAuth, async (req, res) => {
    const { id } = req.params;
    const run = mongoose.isValidObjectId(id)
        ? await TestRun.findOne({ _id: id, userId: res.locals.userId })
        : null;

    if (!run) {
        res.status(404).json({ message: "Run not found" });
        return;
    }
    res.json(run);
});
import mongoose from "mongoose";
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { runSteps, getPageElements } from "./runSteps.js";
import { generateSteps } from "../ai/generateSteps.js";
import { TestRun } from "../reports/TestRun.js";
import path from "node:path";
import { executeAndSave } from "./execute.js";

export const testRouter = Router();

testRouter.post("/run-test", requireAuth, async (req, res) => {
    const steps = req.body?.steps;

    if (!Array.isArray(steps) || steps.length === 0 || steps.length > 20 ||
        !steps.every((s) => typeof s?.action === "string")) {
        res.status(400).json({ message: "Send 1 to 20 valid steps" });
        return;
    }

    try {
        // const outcome = await runSteps(steps);
        // // Not storing typed values such as passwords
        // const safeSteps = steps.map((s) => (s.action === "fill" ? { ...s, value: "***" } : s));
        // const safeResults = outcome.results.map((r, i) =>
        //     steps[i].action === "fill" && r.error ? { ...r, error: "Fill step failed" } : r
        // );
        // const run = await TestRun.create({
        //     userId: res.locals.userId,
        //     passed: outcome.passed,
        //     steps: safeSteps,
        //     results: safeResults,
        // });
        // // res.json({ runId: run._id, ...outcome });
        // res.json(await executeAndSave(res.locals.userId, steps));

        res.json(await executeAndSave(res.locals.userId, steps));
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

testRouter.post("/generate", requireAuth, async (req, res) => {
    const { url, description } = req.body ?? {};
    if (typeof url !== "string" || typeof description !== "string" || description.length > 500) {
        res.status(400).json({ message: "Send a url and a short description" });
        return;
    }
    try {
        console.log("1. Reading page...");
        const elements = await getPageElements(url);
        console.log("2. Page read. Asking Gemini...");
        const steps = await generateSteps(url, description, elements);
        console.log("3. Done");
        res.json({ steps });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not generate steps" });
    }
});

testRouter.get("/runs/:id/screenshot", requireAuth, async (req, res) => {
    const id = String(req.params.id);
    const run = mongoose.isValidObjectId(id)
        ? await TestRun.findOne({ _id: id, userId: res.locals.userId })
        : null;

    if (!run?.screenshot) {
        res.status(404).json({ message: "Screenshot not found" });
        return;
    }
    res.sendFile(path.resolve("screenshots", run.screenshot));
});
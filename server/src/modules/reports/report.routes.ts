import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../auth/auth.middleware.js";
import { TestCase } from "../projects/models.js";
import { TestRun } from "./TestRun.js";

export const reportRouter = Router();

reportRouter.get("/projects/:projectId/report", requireAuth, async (req, res) => {
    const projectId = String(req.params.projectId);
    if (!mongoose.isValidObjectId(projectId)) {
        res.status(400).json({ message: "Invalid project ID" });
        return;
    }

    const userId = res.locals.userId;
    const cases = await TestCase.find({ projectId, userId });
    const runs = await TestRun.find({ userId, testCaseId: { $in: cases.map((c) => c._id) } })
        .sort({ createdAt: -1 });
    const passed = runs.filter((r) => r.passed).length;

    res.json({
        totalCases: cases.length,
        totalRuns: runs.length,
        passed,
        failed: runs.length - passed,
        passRate: runs.length ? Math.round((passed / runs.length) * 100) : 0,
        cases: cases.map((c) => {
            const own = runs.filter((r) => String(r.testCaseId) === String(c._id));
            return {
                name: c.name,
                runs: own.length,
                lastResult: !own[0] ? "not run" : own[0].passed ? "passed" : "failed",
                lastRunId: own[0]?._id,
            };
        }),
    });
});
import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../auth/auth.middleware.js";
import { executeAndSave, validSteps } from "../execution/execute.js";
import type { Step } from "../execution/runSteps.js";
import { Project, TestCase } from "./models.js";
import { randomUUID } from "node:crypto";
import { publish, setStatus } from "../../shared/queue.js";
import { redis } from "../../shared/redis.js";

export const projectRouter = Router();

const findOwn = (model: mongoose.Model<any>, id: string, userId: string) =>
    mongoose.isValidObjectId(id) ? model.findOne({ _id: id, userId }).lean() : null;

projectRouter.post("/projects", requireAuth, async (req, res) => {
    const { name, url } = req.body ?? {};
    if (typeof name !== "string" || typeof url !== "string" || !name || !url) {
        res.status(400).json({ message: "Name and url required" });
        return;
    }
    res.status(201).json(await Project.create({ userId: res.locals.userId, name, url }));
});

projectRouter.get("/projects", requireAuth, async (req, res) => {
    res.json(await Project.find({ userId: res.locals.userId }));
});

projectRouter.post("/projects/:projectId/cases", requireAuth, async (req, res) => {
    const { name, steps } = req.body ?? {};
    const project = await findOwn(Project, String(req.params.projectId), res.locals.userId);
    if (!project) {
        res.status(404).json({ message: "Project not found" });
        return;
    }
    if (typeof name !== "string" || !name || !validSteps(steps)) {
        res.status(400).json({ message: "Name and 1 to 20 steps required" });
        return;
    }
    res.status(201).json(await TestCase.create({
        userId: res.locals.userId, projectId: project._id, name, steps,
    }));
});

projectRouter.get("/projects/:projectId/cases", requireAuth, async (req, res) => {
    const projectId = String(req.params.projectId);
    res.json(mongoose.isValidObjectId(projectId)
        ? await TestCase.find({ projectId, userId: res.locals.userId })
        : []);
});

projectRouter.post("/cases/:caseId/run", requireAuth, async (req, res) => {
    const caseId = String(req.params.caseId);
    const testCase: any = await findOwn(TestCase, caseId, res.locals.userId);
    if (!testCase) {
        res.status(404).json({ message: "Test case not found" });
        return;
    }
    res.json(await executeAndSave(res.locals.userId, testCase.steps as Step[], caseId));
});

projectRouter.post("/cases/:caseId/queue", requireAuth, async (req, res) => {
    const testCaseId = String(req.params.caseId);
    if (!(await findOwn(TestCase, testCaseId, res.locals.userId))) {
        res.status(404).json({ message: "Test case not found" });
        return;
    }
    const job = { jobId: randomUUID(), userId: res.locals.userId, testCaseId, attempt: 1 };
    await setStatus(job, { status: "queued" });
    await publish(job);
    res.status(202).json({ jobId: job.jobId });
});

projectRouter.get("/jobs/:jobId", requireAuth, async (req, res) => {
    const data = await redis.get(`job:${res.locals.userId}:${req.params.jobId}`);
    if (!data) res.status(404).json({ message: "Job not found" });
    else res.json(JSON.parse(String(data)));
});
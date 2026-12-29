import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { runSteps } from "../runner/runSteps.js";

export const testRouter = Router();

testRouter.post("/run-test", requireAuth, async (req, res) => {
    const steps = req.body?.steps;

    if (!Array.isArray(steps) || steps.length === 0 || steps.length > 20 ||
        !steps.every((s) => typeof s?.action === "string")) {
        res.status(400).json({ message: "Send 1 to 20 valid steps" });
        return;
    }

    try {
        res.json(await runSteps(steps));
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not run test" });
    }
});
import { runSteps, type Step } from "./runSteps.js";
import { TestRun } from "../reports/TestRun.js";

export const validSteps = (steps: any) =>
    Array.isArray(steps) && steps.length > 0 && steps.length <= 20 &&
    steps.every((s) => typeof s?.action === "string");

export async function executeAndSave(userId: string, steps: Step[], testCaseId?: string,
    onStep?: (action: string, status: string) => void) {
    const outcome = await runSteps(steps, onStep);
    const run = await TestRun.create({
        userId,
        ...(outcome.screenshot ? { screenshot: outcome.screenshot } : {}),
        ...(testCaseId ? { testCaseId } : {}),
        passed: outcome.passed,
        steps: steps.map((s) => (s.action === "fill" ? { ...s, value: "***" } : s)),
        results: outcome.results.map((r, i) =>
            steps[i]?.action === "fill" && r.error ? { ...r, error: "Fill step failed" } : r),
    });
    return { runId: run._id, ...outcome };
}
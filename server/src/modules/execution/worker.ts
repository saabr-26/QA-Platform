import "dotenv/config";
import mongoose from "mongoose";
import { redis } from "../../shared/redis.js";
import { connectQueue, publish, setStatus, QUEUE, type Job } from "../../shared/queue.js";
import { TestCase } from "../projects/models.js";
import { executeAndSave } from "./execute.js";

await mongoose.connect(process.env.MONGO_URI!);
await redis.connect();
const channel = await connectQueue();
await channel.prefetch(2); // 2 jobs at a time

await channel.consume(QUEUE, async (msg) => {
    if (!msg) return;
    const job = JSON.parse(msg.content.toString()) as Job;
    try {
        await setStatus(job, { status: "running" });
        const testCase: any = await TestCase.findOne({ _id: job.testCaseId, userId: job.userId }).lean();
        if (!testCase) throw new Error("Test case not found");
        const { runId, passed } = await executeAndSave(job.userId, testCase.steps, job.testCaseId,
            (action, status) => {
                redis.publish("progress", JSON.stringify({ userId: job.userId, jobId: job.jobId, action, status }))
                    .catch(console.error);
            });
        await setStatus(job, { status: "done", passed, runId });
        channel.ack(msg);
    } catch (error) {
        console.error(`Attempt ${job.attempt} failed:`, error);
        if (job.attempt < 3) {
            await publish({ ...job, attempt: job.attempt + 1 });
            channel.ack(msg);
        } else {
            await setStatus(job, { status: "error" });
            channel.nack(msg, false, false); // goes to the dead-letter queue
        }
    }
});
console.log("Worker waiting for jobs");
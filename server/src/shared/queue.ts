import amqp, { type ConfirmChannel } from "amqplib";
import { redis } from "./redis.js";

export const QUEUE = "test-runs";
const DEAD = "test-runs.dead";
export type Job = { jobId: string; userId: string; testCaseId: string; attempt: number };
let channel: ConfirmChannel;

export async function connectQueue() {
    const connection = await amqp.connect(process.env.RABBITMQ_URL!);
    connection.on("error", (e) => console.error("RabbitMQ:", e.message));
    connection.on("close", () => process.exit(1));
    channel = await connection.createConfirmChannel();
    await channel.assertQueue(DEAD, { durable: true });
    await channel.assertQueue(QUEUE, { durable: true, deadLetterExchange: "", deadLetterRoutingKey: DEAD });
    return channel;
}

export async function publish(job: Job) {
    channel.sendToQueue(QUEUE, Buffer.from(JSON.stringify(job)), { persistent: true });
    await channel.waitForConfirms();
}

export const setStatus = (job: Job, data: object) =>
    redis.set(`job:${job.userId}:${job.jobId}`, JSON.stringify(data), { EX: 86400 });
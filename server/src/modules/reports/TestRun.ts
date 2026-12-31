import mongoose from "mongoose";

const testRunSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        testCaseId: { type: mongoose.Schema.Types.ObjectId, ref: "TestCase" },
        passed: { type: Boolean, required: true },
        screenshot: String,
        steps: [{ action: String, by: String, selector: String, name: String, value: String }],
        results: [{ action: String, status: String, error: String }],
    },
    { timestamps: true }
);

export const TestRun = mongoose.model("TestRun", testRunSchema);
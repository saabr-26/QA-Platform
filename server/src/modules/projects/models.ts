import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

export const Project = mongoose.model("Project", new mongoose.Schema({
    userId: { type: ObjectId, required: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
}, { timestamps: true }));

export const TestCase = mongoose.model("TestCase", new mongoose.Schema({
    userId: { type: ObjectId, required: true },
    projectId: { type: ObjectId, ref: "Project", required: true },
    name: { type: String, required: true },
    steps: [{ action: String, by: String, selector: String, name: String, value: String }],
}, { timestamps: true }));
import { useEffect, useState } from "react";
import { api } from "./api";
import Generate from "./Generate";

type Case = { _id: string; name: string };
type Result = { action: string; status: string; error?: string };

export default function Cases({ projectId, onBack }: { projectId: string; onBack: () => void }) {
    const [cases, setCases] = useState<Case[]>([]);
    const [status, setStatus] = useState("");
    const [results, setResults] = useState<Result[]>([]);
    const [image, setImage] = useState("");
    const [busy, setBusy] = useState(false);

    function loadCases() {
        api(`/projects/${projectId}/cases`).then(setCases).catch((e) => setStatus(e.message));
    }

    useEffect(loadCases, [projectId]);

    async function run(caseId: string) {
        setBusy(true);
        setResults([]);
        setImage("");
        try {
            const { jobId } = await api(`/cases/${caseId}/queue`, { method: "POST" });

            let job = { status: "queued", passed: false, runId: "" };
            for (let i = 0; i < 60 && job.status !== "done" && job.status !== "error"; i++) {
                setStatus(job.status);
                await new Promise((resolve) => setTimeout(resolve, 2000));
                job = await api(`/jobs/${jobId}`);
            }
            if (job.status !== "done") throw new Error("Test did not finish. Check the worker.");

            setStatus(job.passed ? "Passed" : "Failed");
            const saved = await api(`/runs/${job.runId}`);
            setResults(saved.results);

            const res = await fetch(`/api/runs/${job.runId}/screenshot`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (res.ok) setImage(URL.createObjectURL(await res.blob()));
        } catch (e: any) {
            setStatus(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <button onClick={onBack}>Back</button>
            <h1>Test cases</h1>
            <Generate projectId={projectId} onSaved={loadCases} />
            {cases.map((c) => (
                <button key={c._id} disabled={busy} onClick={() => run(c._id)}>Run: {c.name}</button>
            ))}
            <h2>{status}</h2>
            <ul>
                {results.map((r, i) => (
                    <li key={i}>{r.action}: {r.status} {r.error}</li>
                ))}
            </ul>
            {image && <img src={image} alt="Final page" style={{ width: "100%" }} />}
        </div>
    );
}
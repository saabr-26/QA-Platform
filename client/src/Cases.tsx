import { useEffect, useState } from "react";
import { api } from "./api";
import Generate from "./Generate";
import { io } from "socket.io-client";

type Case = { _id: string; name: string };
type Result = { action: string; status: string; error?: string };

export default function Cases({ projectId, siteUrl, onBack }: { projectId: string; siteUrl: string; onBack: () => void }) {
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
        const socket = io({ auth: { token: localStorage.getItem("token") } });
        const events: (Result & { jobId: string })[] = [];
        let current = "";
        socket.on("progress", (event) => {
            events.push(event);
            setResults(events.filter((e) => e.jobId === current));
        });
        try {
            const { jobId } = await api(`/cases/${caseId}/queue`, { method: "POST" });
            current = jobId;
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
            socket.disconnect();
            setBusy(false);
        }
    }

    const tone = status === "Passed" ? "passed" : status === "queued" || status === "running" ? "running" : "failed";

    return (
        <main className="page">
            <header>
                <h1>Test cases</h1>
                <button className="ghost" onClick={onBack}>Back to projects</button>
            </header>
            <div className="columns">
                <div>
                    <section className="card">
                        <h2>Saved tests</h2>
                        {cases.length === 0 && <p>No tests yet. Create one below.</p>}
                        {cases.map((c) => (
                            <div key={c._id} className="row">
                                <span>{c.name}</span>
                                <button disabled={busy} onClick={() => run(c._id)}>Run test</button>
                            </div>
                        ))}
                    </section>
                    <Generate projectId={projectId} siteUrl={siteUrl} onSaved={loadCases} />
                </div>
                <section className="card" aria-live="polite">
                    <h2>Latest run</h2>
                    {status ? <span className={`badge ${tone}`}>{status}</span> : <p>Run a test to see each step here.</p>}
                    <ol className="timeline">
                        {results.map((r, i) => (
                            <li key={i} className={r.status === "passed" ? "passed" : "failed"}>
                                {r.action}
                                {r.error && <small>{r.error}</small>}
                            </li>
                        ))}
                    </ol>
                    {image && <img src={image} alt="Final page" />}
                </section>
            </div>
        </main>
    );
}
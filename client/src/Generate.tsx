import { useState } from "react";
import { api } from "./api";

export default function Generate({ projectId, siteUrl, onSaved }: { projectId: string; siteUrl: string; onSaved: () => void }) {
    const [url, setUrl] = useState(siteUrl);
    const [description, setDescription] = useState("");
    const [name, setName] = useState("");
    const [steps, setSteps] = useState('[{ "action": "goto", "value": "https://" }]');
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function generate() {
        setBusy(true);
        setMessage("Generating...");
        try {
            const data = await api("/generate", { method: "POST", body: JSON.stringify({ url, description }) });
            setSteps(JSON.stringify(data.steps, null, 2));
            setMessage("Check the steps, then save.");
        } catch (e: any) {
            setMessage(e.message);
        } finally {
            setBusy(false);
        }
    }

    async function save() {
        setBusy(true);
        try {
            await api(`/projects/${projectId}/cases`, {
                method: "POST",
                body: JSON.stringify({ name, steps: JSON.parse(steps) }),
            });
            setSteps("");
            setName("");
            setMessage("Saved!");
            onSaved();
        } catch (e: any) {
            setMessage(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="card">
            <h2>New test with AI</h2>
            <input placeholder="Page URL" value={url} onChange={(e) => setUrl(e.target.value)} />
            <input placeholder="What should be tested?" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
            <button disabled={busy} onClick={generate}>Generate</button>
            {steps && (
                <>
                    <textarea rows={12} aria-label="Test steps" value={steps} onChange={(e) => setSteps(e.target.value)} />
                    <input placeholder="Test name" value={name} onChange={(e) => setName(e.target.value)} />
                    <button disabled={busy} onClick={save}>Save test case</button>
                </>
            )}
            <p>{message}</p>
        </section>
    );
}
import { useEffect, useState } from "react";
import { api } from "./api";
import Cases from "./Cases";
import { Header, Footer } from "./Layout";

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function login() {
    try {
      const data = await api("/login", { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("token", data.token);
      onLogin();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <main className="auth">
      <section className="hero">
        <h1>Break it before your users do.</h1>
        <p>Describe a test. Watch a real browser run it, step by step.</p>
      </section>
      <form className="card" onSubmit={(e) => { e.preventDefault(); login(); }}>
        <h2>Log in</h2>
        <input type="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" aria-label="Password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button>Log in</button>
        <p className="error">{error}</p>
      </form>
    </main>
  );
}

function Projects() {
  const [projects, setProjects] = useState<{ _id: string; name: string; url: string }[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    api("/projects").then(setProjects).catch((e) => setError(e.message));
  }, []);

  async function addWebsite() {
    setError("");
    try {
      const site = new URL(url.trim());
      const project = await api("/projects", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() || site.hostname.replace(/^www\./, ""), url: site.href }),
      });
      setProjects([...projects, project]);
      setName("");
      setUrl("");
    } catch (e: any) {
      setError(e.message);
    }
  }

  if (selected) return <Cases projectId={selected} siteUrl={projects.find((p) => p._id === selected)?.url ?? ""} onBack={() => setSelected("")} />;
  return (
    <main className="page">
      <header>
        <h1>My projects</h1>
      </header>
      <form className="card" onSubmit={(e) => { e.preventDefault(); addWebsite(); }}>
        <h2>Add a website</h2>
        <input type="url" required aria-label="Website URL" placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input aria-label="Website name" placeholder="Name (optional, taken from the address)" value={name} onChange={(e) => setName(e.target.value)} />
        <button>Add website</button>
      </form>
      <p className="error">{error}</p>
      <div className="grid">
        {projects.map((p) => (
          <button key={p._id} className="project" onClick={() => setSelected(p._id)}>
            <strong>{p.name}</strong>
            <span>{p.url}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(localStorage.getItem("token")));
  return (
    <>
      <Header loggedIn={loggedIn} />
      {loggedIn ? <Projects /> : <Login onLogin={() => setLoggedIn(true)} />}
      <Footer />
    </>
  );
}
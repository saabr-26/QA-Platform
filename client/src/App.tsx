import { useEffect, useState } from "react";
import { api } from "./api";
import Cases from "./Cases";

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
    <div>
      <h1>Login</h1>
      <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button onClick={login}>Log in</button>
      <p>{error}</p>
    </div>
  );
}

function Projects() {
  const [projects, setProjects] = useState<{ _id: string; name: string; url: string }[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");

  useEffect(() => {
    api("/projects").then(setProjects).catch((e) => setError(e.message));
  }, []);

  if (selected) return <Cases projectId={selected} onBack={() => setSelected("")} />;
  return (
    <div>
      <h1>My projects</h1>
      <p>{error}</p>
      <ul>
        {projects.map((p) => <li key={p._id}><button onClick={() => setSelected(p._id)}>{p.name}</button></li>)}
      </ul>
    </div>
  );
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(localStorage.getItem("token")));
  return loggedIn ? <Projects /> : <Login onLogin={() => setLoggedIn(true)} />;
}
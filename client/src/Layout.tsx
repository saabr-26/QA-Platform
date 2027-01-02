function logout() {
    localStorage.removeItem("token");
    location.reload();
}

export function Header({ loggedIn }: { loggedIn: boolean }) {
    return (
        <nav className="topbar">
            <a href="/" className="brand">
                <img src="/favicon.svg" alt="" width="36" height="36" />
                BugScout
            </a>
            {loggedIn && (
                <div>
                    <a href="/">My projects</a>
                    <button onClick={logout}>Log out</button>
                </div>
            )}
        </nav>
    );
}

export function Footer() {
    return (
        <footer className="footer">
            <strong>BugScout: AI-powered website testing</strong>
            <p>
                <a href="mailto:itsssbn123@gmail.com">itsssbn123@gmail.com</a>
                <a href="tel:+918303781758">+91 83037 81758</a>
                <a href="https://github.com/saabr-26" target="_blank" rel="noreferrer">GitHub</a>
                <a href="https://www.linkedin.com/in/saabr426/" target="_blank" rel="noreferrer">LinkedIn</a>
            </p>
            <small>© {new Date().getFullYear()} Mohd Sabir</small>
        </footer>
    );
}

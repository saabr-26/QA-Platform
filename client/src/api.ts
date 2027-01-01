export async function api(path: string, options: RequestInit = {}) {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        if (res.status === 401 && token) {
            localStorage.removeItem("token");
            location.reload(); // token expired, so log in again
        }
        throw new Error(data.message ?? "Request failed");
    }
    return data;
}
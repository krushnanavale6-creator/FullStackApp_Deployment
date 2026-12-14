
async function getCsrfToken() {
    const response = await fetch("/api/auth/csrf", {
        method: "GET",
        credentials: "same-origin"
    });

    if (!response.ok) {
        throw new Error("Failed to retrieve CSRF token");
    }

    return await response.json();
}

getCsrfToken()
    .then(data => {
        console.log("CSRF header:", data.headerName);
        console.log("CSRF token received:", Boolean(data.token));
    })
    .catch(error => {
        console.error("CSRF error:", error);
    });

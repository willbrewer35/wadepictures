
const API_URL = window.API_URL;

let adminToken = null;
let selectedFiles = [];
let uploading = false;

const loginOverlay = document.getElementById("loginOverlay");
const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
const loginButton = document.getElementById("loginButton");

const logoutButton = document.getElementById("logoutButton");
const fileInput = document.getElementById("fileInput");
const dropZone = document.getElementById("dropZone");
const fileList = document.getElementById("fileList");
const fileCount = document.getElementById("fileCount");

const clearButton = document.getElementById("clearButton");
const uploadButton = document.getElementById("uploadButton");

const progressSection = document.getElementById("progressSection");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const progressStatus = document.getElementById("progressStatus");

const resultsSection = document.getElementById("resultsSection");
const resultsList = document.getElementById("resultsList");

const MAX_FILES = 500;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const BATCH_SIZE = 5;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp"
];

if (!API_URL) {
    loginError.textContent = "API configuration could not be loaded.";
    loginButton.disabled = true;
}

// Login
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const password = passwordInput.value;

    loginButton.disabled = true;
    loginButton.textContent = "Checking...";
    loginError.textContent = "";

    try {
        const response = await fetch(`${API_URL}/api/admin/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ password })
        });

        const data = await response.json();

        if (!response.ok || !data.token) {
            throw new Error(data.error || "Incorrect password.");
        }

        adminToken = data.token;
        passwordInput.value = "";
        loginOverlay.hidden = true;

    } catch (error) {
        loginError.textContent = error.message;

    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Unlock Dashboard";
    }
});

// Logout
logoutButton.addEventListener("click", async () => {
    if (adminToken) {
        try {
            await fetch(`${API_URL}/api/admin/logout`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${adminToken}`
                }
            });

        } catch (error) {
            console.error("Logout request failed:", error);
        }
    }

    adminToken = null;
    loginOverlay.hidden = false;
    loginError.textContent = "";
    passwordInput.value = "";
});

// File selection
fileInput.addEventListener("change", () => {
    addFiles(Array.from(fileInput.files));
    fileInput.value = "";
});

// Drag and drop
dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("drag-over");

    addFiles(Array.from(event.dataTransfer.files));
});

// Add files
function addFiles(files) {
    if (uploading) return;

    let added = 0;

    for (const file of files) {
        if (selectedFiles.length >= MAX_FILES) {
            alert(`You can upload a maximum of ${MAX_FILES} photos at once.`);
            break;
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
            alert(`${file.name} is not a supported image type.`);
            continue;
        }

        if (file.size > MAX_FILE_SIZE) {
            alert(`${file.name} is larger than 15 MB.`);
            continue;
        }

        if (selectedFiles.some(existing =>
            existing.name === file.name &&
            existing.size === file.size &&
            existing.lastModified === file.lastModified
        )) {
            continue;
        }

        selectedFiles.push(file);
        added++;
    }

    if (added > 0) {
        resultsSection.hidden = true;
    }

    renderFiles();
}

// Render selected files
function renderFiles() {
    fileList.innerHTML = "";

    fileCount.textContent =
        `${selectedFiles.length} photo${selectedFiles.length === 1 ? "" : "s"}`;

    if (selectedFiles.length === 0) {
        fileList.innerHTML =
            '<p class="empty-message">No photos selected yet.</p>';
    }

    selectedFiles.forEach((file, index) => {
        const item = document.createElement("div");
        item.className = "file-item";

        const image = document.createElement("img");
        const previewURL = URL.createObjectURL(file);

        image.src = previewURL;
        image.alt = "";

        image.onload = () => URL.revokeObjectURL(previewURL);
        image.onerror = () => URL.revokeObjectURL(previewURL);

        const info = document.createElement("div");
        info.className = "file-info";

        const name = document.createElement("strong");
        name.textContent = file.name;

        const size = document.createElement("span");
        size.textContent =
            `${(file.size / 1024 / 1024).toFixed(2)} MB`;

        info.appendChild(name);
        info.appendChild(size);

        const remove = document.createElement("button");
        remove.className = "remove-file";
        remove.textContent = "Remove";
        remove.disabled = uploading;

        remove.addEventListener("click", () => {
            selectedFiles.splice(index, 1);
            renderFiles();
        });

        item.appendChild(image);
        item.appendChild(info);
        item.appendChild(remove);

        fileList.appendChild(item);
    });

    clearButton.disabled = selectedFiles.length === 0 || uploading;
    uploadButton.disabled = selectedFiles.length === 0 || uploading;
}

// Clear selection
clearButton.addEventListener("click", () => {
    if (uploading) return;

    selectedFiles = [];
    renderFiles();
});

// Send one batch to the server
function uploadBatch(files) {
    return new Promise((resolve, reject) => {
        const formData = new FormData();

        files.forEach(file => {
            formData.append("images", file);
        });

        const xhr = new XMLHttpRequest();

        xhr.open("POST", `${API_URL}/api/admin/upload`);

        xhr.timeout = 180000;

        xhr.setRequestHeader(
            "Authorization",
            `Bearer ${adminToken}`
        );

        xhr.onload = () => {
            let data = {};

            try {
                data = JSON.parse(xhr.responseText);
            } catch {
                data = {};
            }

            if (xhr.status === 401 || xhr.status === 403) {
                reject({
                    auth: true,
                    message: "Your session expired. Please log in again."
                });
                return;
            }

            if (xhr.status < 200 || xhr.status >= 300) {
                reject({
                    message: data.error || `Server returned HTTP ${xhr.status}.`
                });
                return;
            }

            if (!Array.isArray(data.results)) {
                reject({
                    message: "The server returned an unexpected response."
                });
                return;
            }

            resolve(data.results);
        };

        xhr.onerror = () => {
            reject({
                message: "Network connection interrupted."
            });
        };

        xhr.ontimeout = () => {
            reject({
                message: "Upload timed out."
            });
        };

        xhr.onabort = () => {
            reject({
                message: "Upload was interrupted."
            });
        };

        xhr.send(formData);
    });
}

// Display one result
function addResult(filename, success, message) {
    const row = document.createElement("div");
    row.className = "result-item";

    const name = document.createElement("span");
    name.textContent = filename;

    const status = document.createElement("span");

    if (success) {
        status.textContent = "Uploaded";
        status.className = "result-success";
    } else {
        status.textContent = message || "Failed";
        status.className = "result-error";
    }

    row.appendChild(name);
    row.appendChild(status);

    resultsList.appendChild(row);
}

// Upload all batches
uploadButton.addEventListener("click", async () => {
    if (!adminToken || selectedFiles.length === 0 || uploading) return;

    uploading = true;

    const filesToUpload = [...selectedFiles];

    uploadButton.disabled = true;
    clearButton.disabled = true;

    progressSection.hidden = false;
    resultsSection.hidden = false;

    resultsList.innerHTML = "";

    progressBar.style.width = "0%";
    progressText.textContent = "0%";

    let successful = 0;
    let failed = 0;
    let uncertain = 0;
    let processed = 0;

    // Keep track of files confirmed as successfully uploaded.
    const confirmedFiles = new Set();

    // Process batches sequentially.
    const totalBatches = Math.ceil(filesToUpload.length / BATCH_SIZE);

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const start = batchIndex * BATCH_SIZE;

        const batch = filesToUpload.slice(
            start,
            start + BATCH_SIZE
        );

        progressStatus.textContent =
            `Uploading batch ${batchIndex + 1} of ${totalBatches}...`;

        try {
            const results = await uploadBatch(batch);

            const returnedNames = new Set();

            results.forEach(result => {
                const filename = result.filename || "Unknown file";

                returnedNames.add(filename);

                if (result.success) {
                    successful++;

                    const matchingFile = batch.find(
                        file => file.name === filename
                    );

                    if (matchingFile) {
                        confirmedFiles.add(matchingFile);
                    }

                    addResult(filename, true);

                } else {
                    failed++;

                    addResult(
                        filename,
                        false,
                        result.error || "Upload failed."
                    );
                }
            });

            // Detect files the server did not report.
            batch.forEach(file => {
                if (!returnedNames.has(file.name)) {
                    uncertain++;

                    addResult(
                        file.name,
                        false,
                        "No confirmation received. Check the gallery before retrying."
                    );
                }
            });

        } catch (error) {
            if (error.auth) {
                adminToken = null;
                loginOverlay.hidden = false;

                loginError.textContent = error.message;

                // Remaining files have not been attempted.
                const remaining = filesToUpload.slice(
                    processed + batch.length
                );

                remaining.forEach(file => {
                    addResult(
                        file.name,
                        false,
                        "Not attempted because the session expired."
                    );
                });

                failed += remaining.length;

                break;
            }

            console.error("Batch upload failed:", error);

            // We cannot know whether the server saved some files
            // before the connection was interrupted.
            batch.forEach(file => {
                uncertain++;

                addResult(
                    file.name,
                    false,
                    `${error.message} Check the gallery before retrying.`
                );
            });
        }

        processed += batch.length;

        const percentage = Math.round(
            (processed / filesToUpload.length) * 100
        );

        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `${percentage}%`;

        progressStatus.textContent =
            `${processed} of ${filesToUpload.length} photos processed. ` +
            `${successful} confirmed uploaded.`;
    }

    // Remove only files confirmed as uploaded.
    selectedFiles = selectedFiles.filter(
        file => !confirmedFiles.has(file)
    );

    uploading = false;

    renderFiles();

    progressBar.style.width = "100%";
    progressText.textContent = "100%";

    progressStatus.textContent =
        `Finished: ${successful} uploaded, ` +
        `${failed} failed, ${uncertain} unconfirmed.`;

    if (selectedFiles.length > 0) {
        progressStatus.textContent +=
            ` ${selectedFiles.length} files remain selected for review.`;
    }
});

// Initial state
renderFiles();

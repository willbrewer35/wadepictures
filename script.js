
const API_URL = "https://ships-diamonds-saturn-incomplete.trycloudflare.com";

let currentDownloadCount = 0;

// Load all gallery images
async function loadImages() {
    const gallery = document.getElementById("gallery");

    try {
        const response = await fetch(`${API_URL}/api/images`);

        if (!response.ok) {
            throw new Error("Failed to load images");
        }

        const images = await response.json();

        gallery.innerHTML = "";

        images.forEach(image => {
            const img = document.createElement("img");

            img.src = `${API_URL}${image.url}`;
            img.alt = image.name;
            img.loading = "lazy";

            img.addEventListener("click", () => {
                const viewer = document.getElementById("imageViewer");
                const fullImage = document.getElementById("fullImage");
                const downloadButton = document.getElementById("downloadButton");
                const downloadCount = document.getElementById("downloadCount");

                fullImage.src = img.src;
                fullImage.alt = image.name;

                // Set the direct download URL
                const downloadURL =
                    `${API_URL}/api/images/${encodeURIComponent(image.name)}/download`;

                downloadButton.href = downloadURL;
                downloadButton.dataset.filename = image.name;
                downloadButton.setAttribute("download", image.name);

                // Remember current download count
                currentDownloadCount = image.downloads;
                downloadCount.textContent =
                    `Downloads: ${currentDownloadCount}`;

                viewer.classList.add("active");
            });

            gallery.appendChild(img);
        });

    } catch (error) {
        console.error("Gallery loading error:", error);
        gallery.textContent = "Unable to load images.";
    }
}

// Set up viewer and download functionality
document.addEventListener("DOMContentLoaded", () => {
    const viewer = document.getElementById("imageViewer");
    const closeButton = document.getElementById("closeViewer");
    const downloadButton = document.getElementById("downloadButton");
    const downloadCount = document.getElementById("downloadCount");

    // Close viewer
    closeButton.addEventListener("click", () => {
        viewer.classList.remove("active");
    });

    // Close viewer by clicking background
    viewer.addEventListener("click", event => {
        if (event.target === viewer) {
            viewer.classList.remove("active");
        }
    });

    // Native browser download
    downloadButton.addEventListener("click", () => {
        if (!downloadButton.dataset.filename) return;

        // Update displayed count immediately
        currentDownloadCount++;

        downloadCount.textContent =
            `Downloads: ${currentDownloadCount}`;
    });

    // Load gallery
    loadImages();
});

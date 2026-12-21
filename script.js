const API_URL = "https://subdivision-power-royal-movement.trycloudflare.com";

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

            // Open fullscreen viewer
            img.addEventListener("click", () => {
                const viewer = document.getElementById("imageViewer");
                const fullImage = document.getElementById("fullImage");
                const downloadButton = document.getElementById("downloadButton");
                const downloadCount = document.getElementById("downloadCount");

                fullImage.src = img.src;
                fullImage.alt = image.name;

                // Remember which image is being viewed
                downloadButton.dataset.filename = image.name;

                // Display current download count
                downloadCount.textContent = `Downloads: ${image.downloads}`;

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

    // Close viewer using X
    closeButton.addEventListener("click", () => {
        viewer.classList.remove("active");
    });

    // Close viewer by clicking background
    viewer.addEventListener("click", event => {
        if (event.target === viewer) {
            viewer.classList.remove("active");
        }
    });

    // Download image and update counter
    downloadButton.addEventListener("click", async event => {
        event.preventDefault();

        const filename = downloadButton.dataset.filename;

        if (!filename) return;

        try {
            // Request the dedicated download endpoint
            const response = await fetch(
                `${API_URL}/api/images/${encodeURIComponent(filename)}/download`
            );

            if (!response.ok) {
                throw new Error("Image download failed");
            }

            // Convert response into a downloadable file
            const blob = await response.blob();
            const objectURL = URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = objectURL;
            link.download = filename;

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(objectURL), 1000);

            // Retrieve updated download count
            const imagesResponse = await fetch(`${API_URL}/api/images`);

            if (!imagesResponse.ok) {
                throw new Error("Unable to refresh download count");
            }

            const images = await imagesResponse.json();

            const updatedImage = images.find(
                image => image.name === filename
            );

            if (updatedImage) {
                downloadCount.textContent =
                    `Downloads: ${updatedImage.downloads}`;
            }

        } catch (error) {
            console.error("Download error:", error);
            alert("Unable to download image.");
        }
    });

    // Load gallery
    loadImages();
});
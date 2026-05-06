/**
 * 4X Gallery Module
 * Handles the image gallery viewing mode
 */
(function() {
    'use strict';

    // Initialize namespace
    window.FourX = window.FourX || {};

    FourX.Gallery = {
        galleryContainer: null,
        overlay: null,
        currentImageIndex: -1,
        images: [], // Stores { postId, thumbUrl, fullUrl, fileName, postElement }
        isVisible: false,

        init: function() {
            FourX.debug("Gallery module initialized");
            // No direct DOM manipulation on init, wait for hotkey
        },

        /**
         * Toggles the visibility of the gallery mode.
         */
        toggleGallery: function() {
            if (this.isVisible) {
                this.hideGallery();
            } else {
                this.showGallery();
            }
        },

        /**
         * Shows the gallery mode.
         */
        showGallery: function() {
            if (this.isVisible) return;

            FourX.debug("Showing gallery");
            this.isVisible = true;
            this.extractImages();
            this.renderGalleryUI();
            this.setupEventListeners();
            this.updateCurrentImage(0); // Start with the first image

            document.body.classList.add('fourx-gallery-active');
        },

        /**
         * Hides the gallery mode.
         */
        hideGallery: function() {
            if (!this.isVisible) return;

            FourX.debug("Hiding gallery");
            this.isVisible = false;
            this.cleanupEventListeners();
            if (this.galleryContainer) {
                this.galleryContainer.remove();
                this.galleryContainer = null;
            }
            if (this.overlay) {
                this.overlay.remove();
                this.overlay = null;
            }
            document.body.classList.remove('fourx-gallery-active');
        },

        /**
         * Extracts all image data from the current thread.
         */
        extractImages: function() {
            this.images = [];
            const posts = document.querySelectorAll('.post');
            posts.forEach(post => {
                const imageLink = post.querySelector('.file-link');
                const postImage = post.querySelector('.post-image');
                const fileInfo = post.querySelector('.file-info');

                if (imageLink && postImage && fileInfo) {
                    const postId = post.id.replace('p', '');
                    const fullUrl = imageLink.href;
                    const thumbUrl = postImage.src;
                    const fileNameMatch = fileInfo.textContent.match(/File: (.*?)\s\(/);
                    const fileName = fileNameMatch ? fileNameMatch[1] : 'image';

                    this.images.push({
                        postId: postId,
                        thumbUrl: thumbUrl,
                        fullUrl: fullUrl,
                        fileName: fileName,
                        postElement: post // Keep reference to the original post element
                    });
                }
            });
            FourX.debug(`Extracted ${this.images.length} images.`);
        },

        /**
         * Renders the gallery UI (overlay and sidebar).
         */
        renderGalleryUI: function() {
            // Create overlay for the main image display
            this.overlay = FourX.DOM.createElement('div', { className: 'fourx-gallery-overlay' });
            document.body.appendChild(this.overlay);

            // Create gallery container (sidebar)
            this.galleryContainer = FourX.DOM.createElement('div', { className: 'fourx-gallery-sidebar' });
            document.body.appendChild(this.galleryContainer);

            const galleryHeader = FourX.DOM.createElement('div', {
                className: 'fourx-gallery-header',
                html: '<h3>Image Gallery</h3><button class="fourx-gallery-close-btn">×</button>'
            });
            this.galleryContainer.appendChild(galleryHeader);

            galleryHeader.querySelector('.fourx-gallery-close-btn').addEventListener('click', () => this.hideGallery());

            const thumbnailList = FourX.DOM.createElement('div', { className: 'fourx-gallery-thumbnail-list' });
            this.galleryContainer.appendChild(thumbnailList);

            this.images.forEach((image, index) => {
                const thumbItem = FourX.DOM.createElement('div', {
                    className: 'fourx-gallery-thumbnail-item',
                    dataset: { index: index, postId: image.postId }
                }, [
                    FourX.DOM.createElement('img', { src: image.thumbUrl, alt: image.fileName, loading: 'lazy' }),
                    FourX.DOM.createElement('span', { className: 'fourx-gallery-thumbnail-postid', text: `No.${image.postId}` })
                ]);
                thumbItem.addEventListener('click', () => this.updateCurrentImage(index));
                thumbnailList.appendChild(thumbItem);
            });

            // Add basic CSS for the gallery
            FourX.DOM.addCSS(`
                .fourx-gallery-active body {
                    overflow: hidden; /* Prevent scrolling when gallery is active */
                }
                .fourx-gallery-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: calc(100% - 250px); /* Adjust for sidebar width */
                    height: 100%;
                    background-color: rgba(0, 0, 0, 0.8);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 9999;
                    transition: opacity 0.3s ease-in-out;
                    opacity: 0;
                    pointer-events: none;
                }
                .fourx-gallery-active .fourx-gallery-overlay {
                    opacity: 1;
                    pointer-events: auto;
                }
                .fourx-gallery-overlay img {
                    max-width: 90%;
                    max-height: 90%;
                    object-fit: contain;
                    box-shadow: 0 0 20px rgba(0, 0, 0, 0.5);
                }
                .fourx-gallery-sidebar {
                    position: fixed;
                    top: 0;
                    right: 0;
                    width: 250px;
                    height: 100%;
                    background-color: #222;
                    color: #eee;
                    z-index: 10000;
                    box-shadow: -5px 0 15px rgba(0, 0, 0, 0.5);
                    transform: translateX(100%);
                    transition: transform 0.3s ease-in-out;
                    display: flex;
                    flex-direction: column;
                }
                .fourx-gallery-active .fourx-gallery-sidebar {
                    transform: translateX(0);
                }
                .fourx-gallery-header {
                    padding: 10px;
                    border-bottom: 1px solid #333;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .fourx-gallery-header h3 {
                    margin: 0;
                    font-size: 1.2em;
                }
                .fourx-gallery-close-btn {
                    background: none;
                    border: none;
                    color: #eee;
                    font-size: 1.5em;
                    cursor: pointer;
                }
                .fourx-gallery-thumbnail-list {
                    flex-grow: 1;
                    overflow-y: auto;
                    padding: 10px;
                }
                .fourx-gallery-thumbnail-item {
                    display: flex;
                    align-items: center;
                    margin-bottom: 10px;
                    cursor: pointer;
                    border: 2px solid transparent;
                    transition: border-color 0.2s ease-in-out;
                    padding: 5px;
                    border-radius: 5px;
                }
                .fourx-gallery-thumbnail-item.selected {
                    border-color: #553311; /* Highlight color */
                    background-color: #333;
                }
                .fourx-gallery-thumbnail-item img {
                    width: 60px;
                    height: 60px;
                    object-fit: cover;
                    margin-right: 10px;
                    border-radius: 3px;
                }
                .fourx-gallery-thumbnail-postid {
                    font-size: 0.9em;
                    color: #bbb;
                }
            `, 'fourx-gallery-styles');
        },

        /**
         * Updates the main image display and highlights the corresponding thumbnail.
         * @param {number} index - The index of the image to display.
         */
        updateCurrentImage: function(index) {
            if (index < 0 || index >= this.images.length) {
                FourX.debug("Invalid image index:", index);
                return;
            }

            this.currentImageIndex = index;
            const currentImage = this.images[this.currentImageIndex];

            // Update main image in overlay
            let mainImageElement = this.overlay.querySelector('img');
            if (!mainImageElement) {
                mainImageElement = FourX.DOM.createElement('img');
                this.overlay.innerHTML = ''; // Clear previous content
                this.overlay.appendChild(mainImageElement);
            }
            mainImageElement.src = currentImage.fullUrl;
            mainImageElement.alt = currentImage.fileName;

            // Update thumbnail highlight
            const thumbnailItems = this.galleryContainer.querySelectorAll('.fourx-gallery-thumbnail-item');
            thumbnailItems.forEach((item, idx) => {
                if (idx === this.currentImageIndex) {
                    item.classList.add('selected');
                    this.scrollToThumbnail(item);
                } else {
                    item.classList.remove('selected');
                }
            });
        },

        /**
         * Scrolls the thumbnail list to center the given thumbnail item.
         * @param {Element} thumbnailItem - The thumbnail DOM element to scroll to.
         */
        scrollToThumbnail: function(thumbnailItem) {
            const list = this.galleryContainer.querySelector('.fourx-gallery-thumbnail-list');
            if (!list || !thumbnailItem) return;

            const listRect = list.getBoundingClientRect();
            const itemRect = thumbnailItem.getBoundingClientRect();

            const scrollAmount = (itemRect.top + itemRect.bottom) / 2 - (listRect.top + listRect.bottom) / 2;
            list.scrollBy({
                top: scrollAmount,
                behavior: 'smooth'
            });
        },

        /**
         * Navigates to the next image in the gallery.
         */
        nextImage: function() {
            if (this.images.length === 0) return;
            const newIndex = (this.currentImageIndex + 1) % this.images.length;
            this.updateCurrentImage(newIndex);
        },

        /**
         * Navigates to the previous image in the gallery.
         */
        prevImage: function() {
            if (this.images.length === 0) return;
            const newIndex = (this.currentImageIndex - 1 + this.images.length) % this.images.length;
            this.updateCurrentImage(newIndex);
        },

        /**
         * Sets up event listeners for gallery navigation (keyboard, mouse wheel).
         */
        setupEventListeners: function() {
            document.addEventListener('keydown', this.handleKeyDown);
            if (this.galleryContainer) {
                this.galleryContainer.addEventListener('wheel', this.handleMouseWheel, { passive: false });
            }
        },

        /**
         * Cleans up event listeners when the gallery is hidden.
         */
        cleanupEventListeners: function() {
            document.removeEventListener('keydown', this.handleKeyDown);
            if (this.galleryContainer) {
                this.galleryContainer.removeEventListener('wheel', this.handleMouseWheel);
            }
        },

        /**
         * Handles keyboard events for gallery navigation.
         * @param {KeyboardEvent} event
         */
        handleKeyDown: (event) => {
            if (!FourX.Gallery.isVisible) return;

            switch (event.key) {
                case 'ArrowRight':
                    event.preventDefault();
                    FourX.Gallery.nextImage();
                    break;
                case 'ArrowLeft':
                    event.preventDefault();
                    FourX.Gallery.prevImage();
                    break;
                case 'Escape':
                    event.preventDefault();
                    FourX.Gallery.hideGallery();
                    break;
            }
        },

        /**
         * Handles mouse wheel events for gallery scrolling.
         * @param {WheelEvent} event
         */
        handleMouseWheel: (event) => {
            if (!FourX.Gallery.isVisible) return;

            // Prevent page scroll when scrolling gallery sidebar
            event.preventDefault();

            const thumbnailList = FourX.Gallery.galleryContainer.querySelector('.fourx-gallery-thumbnail-list');
            if (thumbnailList) {
                thumbnailList.scrollBy({
                    top: event.deltaY,
                    behavior: 'auto' // Use 'auto' for immediate response, 'smooth' for animation
                });
            }
        }
    };
})();

# Astro Art Portfolio: Architecture & Design Specification

**Target AI Instructions:**
You are an AI agent tasked with generating a boilerplate and project structure for a new Astro-based web application. Please read the architectural requirements, design choices, and specific technical constraints outlined in this document. Generate the folder structure, core configuration, and specific component templates as detailed below.

---

## 1. Project Overview & Core Tech Stack
*   **Framework:** Astro (Static Site Generation / SSG).
*   **Primary Goal:** Maximum speed, zero client-side JavaScript by default, and high maintainability without heavy framework overhead (replacing a deprecated React application).
*   **Content:** Static art portfolio displaying high-resolution images and videos. 
*   **Asset Hosting:** All media assets (images, videos) are stored in AWS S3 and served via an AWS CloudFront distribution. The frontend will reference these absolute URLs.

## 2. Routing & Architecture
*   **Multi-Page Application (MPA):** No single-page application (SPA) routing.
*   **URL Structure:** Each page and artwork must have its own dedicated URL.
    *   Example: `/home`
    *   Example: `/projects/artpiece1`
*   **Data Management:** Art pieces and projects should be easily manageable via Markdown (`.md`/`.mdx`) files or simple Astro data collections. The developer prefers adjusting code/CSS directly in the editor over a CMS.

## 3. UI/UX & Layout Elements
*   **Media-Driven UI:** The visual structure heavily relies on media.
    *   **Backgrounds:** Full-screen rendered images.
    *   **Buttons:** Rendered as small, looping, muted videos rather than standard HTML buttons.
*   **Hover Interactions ("Glowing" Video Buttons):**
    *   *Constraint:* Do NOT change the `<video src>` attribute on hover (causes network lag/flickering).
    *   *Implementation:* Stack the base video and the "glowing" video directly on top of each other using CSS absolute positioning. Keep the glowing video pre-loaded at `opacity: 0` and toggle to `opacity: 1` on hover for instant, seamless transitions.

## 4. Specific Technical Implementations

### 4.1. Transparent Video Alpha Channel Component
**Problem:** Safari/iOS supports HEVC (`.mp4`) with transparency. Chrome/Firefox support WebM with transparency. Standard `<source>` tags fail because both browsers falsely claim they can play the other's format, resulting in videos with solid black backgrounds instead of transparency.
**Solution:** Use a vanilla JavaScript custom element (Astro Island / Web Component) to perform User-Agent detection and serve the correct URL before rendering.
**Required Component Pattern (`TransparentVideo.astro`):**
```html
---
const { webmSrc, hevcSrc, alt } = Astro.props;
---
<transparent-video data-webm={webmSrc} data-hevc={hevcSrc}>
  <video autoplay loop muted playsinline aria-label={alt}></video>
</transparent-video>

<script>
  class TransparentVideo extends HTMLElement {
    connectedCallback() {
      const video = this.querySelector('video');
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      video.src = isSafari ? this.dataset.hevc : this.dataset.webm;
    }
  }
  customElements.define('transparent-video', TransparentVideo);
</script>
```

### 4.2. Mobile Landscape Orientation Prompt
**Problem:** The site requires landscape viewing on mobile devices.
**Solution:** Do NOT use JavaScript device detection. Use CSS Media Queries.
**Required CSS Pattern:**
Create an overlay component that forces the user to rotate their device if they are in portrait mode.
```css
.landscape-prompt { display: none; }
@media screen and (orientation: portrait) {
  .landscape-prompt {
    display: flex;
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    z-index: 9999;
    background-color: black;
    /* Add prompt text/icons here */
  }
}
```

### 4.3. High-Res Art Viewer (Pan/Zoom & Canvas)
*   **Requirement:** Users need to interact with full-screen canvas viewovers and deep pan/zoom functionality for high-resolution art.
*   **Solution:** Utilize Astro's "Islands Architecture". Keep the main page static, but mount a lightweight vanilla JS library (such as PhotoSwipe for lightboxes or OpenSeadragon for gigapixel deep-zoom) specifically for the artwork viewer container. 
*   **Optimization:** Load these scripts only on the specific artwork pages and ideally lazy-load them (e.g., using `client:visible` or standard dynamic imports).

---
**Final Instruction for AI:** Please generate the initialization commands, the `src/` folder structure, and the baseline code for `TransparentVideo.astro`, the orientation prompt CSS, and a sample project page (`src/pages/projects/[slug].astro`) based on this specification.

* This need to run on port 3000 when started on nginx

* currently there is a single video which I want to be the fullscreen background to start

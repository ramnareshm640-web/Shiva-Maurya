SHIVAGAME - GitHub Pages folder structure

Files:
- index.html: main website homepage (kept compact; game JavaScript is loaded separately)
- site.js: original website logic and embedded games/assets extracted from index.html
- games/: the seven separately uploaded standalone game pages

How to upload:
1. Extract this ZIP.
2. Open your GitHub repository.
3. Upload the CONTENTS of the extracted folder to the repository root (not the ZIP itself).
4. Keep index.html and site.js in the root.
5. Keep the games folder and all its HTML files together.
6. Commit changes and open your GitHub Pages website.

Important:
- Do not rename site.js or the games folder.
- The games use external Three.js/CDN resources where present, so an internet connection is needed for those features.
- Existing games already built into the original SHIVAGAME page are preserved. Their original embedded game code remains in site.js; the seven newly supplied game pages are separate files in games/.

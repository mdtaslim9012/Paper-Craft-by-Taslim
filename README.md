# PaperCraft — Manual Question Paper Creator

A browser-only question paper creator built with React, Vite and Tiptap.

## Product principles

- No login or registration
- No backend, database or cloud storage
- No AI features or AI API
- Paper content is edited and exported in the browser
- PDF and editable DOCX downloads
- Supports institution details, exam details, rich text, tables, embedded images and common mathematical symbols

## Requirements

- Node.js 20.19+ or 22.12+ recommended
- npm

## Run locally on Windows

1. Extract the ZIP.
2. Open the extracted `papercraft` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:

```bash
npm install
npm run dev
```

5. Open the local URL printed by Vite, usually `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The production website is generated in `dist/`.

## Deploy to Netlify (free plan)

1. Push this project to a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project**.
3. Connect GitHub and select the repository.
4. Set:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Deploy.

No environment variables or backend URL are required.

## Privacy and storage

PaperCraft does not intentionally send paper content to an application backend or store it in a cloud database. The editor content and image data remain in the current browser tab while the page is open. Downloaded files are saved by the browser to the user's device. Closing or refreshing the tab can discard unsaved work.

The app imports Google Fonts through CSS when internet access is available; system font fallbacks are provided. If strict offline operation is required, remove the Google Fonts `@import` in `src/styles/global.css` and use locally installed fonts.

## Important export notes

- PDF is rendered in the browser using html2pdf.js and may take longer for image-heavy papers.
- DOCX is generated in the browser using the `docx` package.
- Complex page pagination can differ between PDF and Word because the two formats use different layout engines. Always review the exported file before printing.
- For Hindi/Devanagari output, use a Unicode font such as Noto Sans Devanagari installed on the device. DOCX rendering also depends on fonts installed on the computer where Word-compatible software opens the document.
- Images are embedded as browser data URLs and are not uploaded. Keep each inserted image under 5 MB.

## Scope intentionally excluded

Cloud saving, accounts, authentication, teacher management, paper history, database, server-side generation, AI question generation and analytics.

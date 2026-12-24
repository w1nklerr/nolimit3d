# nolimit3D (nolimit3d)

A 3D video studio in the browser. Describe a scene, paste the prompt into claude.ai, paste Claude's reply
back, tweak it on the timeline and export an MP4 (H.264 + AAC) rendered on the visitor's own computer.

- `/` landing page with the three-step unlock (post link, follow with Skip) and a real deadline
- `/studio/` the studio: templates, timeline, gizmo editing, files (images, GLB), export
- `public/config.json` brand, X handle, post link, deadline and kit path, read at runtime
- `public/kit/nolimit3d-kit.zip` the Claude Code studio kit, built by `python3 kit/build_kit.py <VideoLab path>`

## Develop
```bash
npm install
npm run dev
```
`npm run build` writes the static site to `dist/` (any static host, Vercel imports it as a Vite project).
`node scripts/fonts.mjs` regenerates the 3D text fonts from the bundled OFL fonts.

## Licences
Three.js (MIT), Mediabunny and its AAC encoder (MPL-2.0, the encoder bundles FFmpeg's AAC encoder under
LGPL-2.1), fonts from @fontsource (SIL OFL). Every sound is synthesized at runtime.

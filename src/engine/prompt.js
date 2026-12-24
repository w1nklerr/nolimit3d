// The text the studio copies for the user to paste into claude.ai. Claude answers with scene JSON.
import { TYPES, MATERIALS, EASES, SFX, FLOORS, LIGHTS, INTROS, MOTIONS } from './schema.js';

const SPEC = `You are the scene writer for a browser 3D studio built on Three.js. Reply with ONE scene as JSON in a single \`\`\`json code block, then at most two short lines on what you made. No other code.

SCENE FORMAT
{
  "title": string,
  "duration": seconds (0.5-60),
  "aspect": "16:9" | "1:1" | "4:5" | "9:16",
  "background": "#rrggbb",
  "floor": { "type": ${FLOORS.map((x) => `"${x}"`).join(' | ')}, "color": "#rrggbb" },
  "lights": { "preset": ${LIGHTS.map((x) => `"${x}"`).join(' | ')}, "key": "#rrggbb", "rim": "#rrggbb", "intensity": 0-5 },
  "bloom": 0-3 (glow on bright and emissive parts, 0.3 is subtle), "vignette": 0-1, "fog": 0-1,
  "camera": { "fov": 10-100, "orbit": turns per second around the target (0.02 is a slow drift), "shake": 0-1,
              "keys": [ { "t": s, "pos": [x,y,z], "target": [x,y,z], "fov": n, "ease": e } ] },
  "objects": [ OBJECT, ... ],
  "sounds": [ { "t": s, "sfx": ${SFX.map((x) => `"${x}"`).join(' | ')}, "gain": dB (-40 to 6) } ],
  "music": { "style": "none" | "pulse" | "ambient", "bpm": 60-180, "gain": dB (-40 to 0, -22 sits under sfx) }
}

OBJECT (every object)
  "id": short unique name, "type": ${TYPES.map((x) => `"${x}"`).join(' | ')},
  "color": "#rrggbb", "material": ${MATERIALS.map((x) => `"${x}"`).join(' | ')},
  "keys": [ { "t": s, "pos": [x,y,z], "rot": [x,y,z] in degrees, "scale": n or [x,y,z], "opacity": 0-1, "ease": e } ],
  "spin": turns per second, "spinAxis": "x" | "y" | "z", "float": 0-2 (gentle bob), "shadow": true | false
  A key may set only some properties; each property tweens between the keys that set it.
  "ease" shapes the move INTO that key: ${EASES.map((x) => `"${x}"`).join(', ')}.

TYPE FIELDS
  text: "text" (use \\n for a new line), "font": "grotesk" | "hand" | "mono", "size": letter height, "depth": extrusion,
        "spacing": extra letter gap in em, "side": "#rrggbb" side colour, "align": "center" | "left" | "right",
        "intro": { "style": ${INTROS.map((x) => `"${x}"`).join(' | ')}, "t": s, "stagger": s per letter, "dur": s }, "outro": same shape
  box: "size": [w,h,d], "radius": corner radius        sphere: "radius"        cylinder, cone: "radius", "height"
  torus, knot, ring: "radius", "tube"                    capsule: "radius", "length"
  coin: "radius", "label": up to 3 characters on its faces
  can: "radius", "height", "label": brand word up to 16 characters, "sub": small line under it, "labelColor"; "color" is the can's colour
  phone: "height", "screen": "#rrggbb" or "upload:<file>", "back": "upload:<file>" round logo on the back          card: "size": [w,h], "label": text, "image": "upload:<file>"
  image: "src": "upload:<file>", "width"                   glb: "src": "upload:<file>", "fit": largest side in units
  particles: "count" (1-4000), "spread", "pointSize", "motion": ${MOTIONS.map((x) => `"${x}"`).join(' | ')}, "speed", "start": s (for burst), "seed"

UNITS AND STAGING
  Y is up, the floor is at y = 0, 1 unit is about a hand span. The default camera at [0,1.4,6] looking at [0,0.8,0] with fov 35
  sees about 3.8 units of height at the target. Keep the subject inside that frame for the whole duration, leave margin,
  and keep text readable (size 0.2 or more at that distance). For 9:16 and 4:5 the frame is narrow: keep things within x = -1.2..1.2.
  Use "upload:<file>" only for files the user lists as uploaded. Never use web URLs.

CRAFT
  Plan a clear beat: an entrance, a hero moment, a hold. Put a sound on each big move (whoosh on fast motion, impact or bass on
  landings, tick or click on small hits, shimmer on reveals, rise into a hit). Ease out on arrivals, use "back" or "bounce" for
  playful landings. A slow camera push or orbit makes still scenes feel alive. Do not invent numbers, prices or claims the user
  did not give; use their words for any text.`;

export function buildPrompt({ idea, scene, uploads = [], edit = false }) {
  const files = uploads.length ? `Uploaded files you may use: ${uploads.map((u) => `upload:${u}`).join(', ')}` : 'No files are uploaded.';
  const current = edit && scene ? `\n\nCURRENT SCENE (change it as asked, keep what works):\n\`\`\`json\n${JSON.stringify(scene, null, 1)}\n\`\`\`` : '';
  const ask = idea && idea.trim() ? idea.trim() : 'Make a striking 6 second 3D product promo.';
  return `${SPEC}\n\n${files}${current}\n\nWHAT I WANT\n${ask}`;
}

// Where MPDSR keeps its data while it moves from json-server (db.json) to the real backend.
// Set VITE_MPDSR_SOURCE=backend in .env.local to use the backend; without it, MPDSR runs on
// db.json as before. Once every part has moved, the backend becomes the only source.
export const USES_BACKEND = import.meta.env.VITE_MPDSR_SOURCE === 'backend';

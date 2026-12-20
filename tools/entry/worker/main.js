// Entry point for Cloudflare (wrangler.toml: main = "main.js"). The schema is bundled from the entry page's own file,
// so the page, the Worker and the apply step read the same description of every entry.
import schema from '../../../beta/entry/schema.json';
import { makeWorker } from './worker.js';

export default makeWorker(schema);

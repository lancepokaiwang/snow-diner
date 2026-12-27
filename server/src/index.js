import { handle, cleanup } from './api.js';

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (event, env, ctx) => ctx.waitUntil(cleanup(env)),
};

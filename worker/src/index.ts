// Điểm vào Cloudflare Worker. Khoá Claude: `wrangler secret put ANTHROPIC_API_KEY`.
import Anthropic from '@anthropic-ai/sdk';
import { handle, type Env } from './app.ts';

export default {
  async fetch(req: Request, env: Env & { ANTHROPIC_API_KEY: string }): Promise<Response> {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return handle(req, env, {
      now: () => Date.now(),
      // deno-lint-ignore no-explicit-any
      callClaude: (params: any) => client.beta.messages.create(params) as any
    });
  }
};

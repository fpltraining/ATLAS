// Điểm vào Cloudflare Worker. Khoá Claude: `wrangler secret put ANTHROPIC_API_KEY`.
import Anthropic from '@anthropic-ai/sdk';
import { handle, type Env } from './app.ts';

export default {
  async fetch(req: Request, env: Env & { ANTHROPIC_API_KEY: string }): Promise<Response> {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return handle(req, env, {
      now: () => Date.now(),
      // deno-lint-ignore no-explicit-any
      callClaude: (params: any) => client.beta.messages.create(params) as any,
      // Chữ gốc giáo trình: chỉ GitHub (commit đã ghim) và trang mục lục của app; lưu đệm 1 ngày ở Cloudflare
      fetchText: async (url: string) => {
        if (!/^https:\/\/(raw\.githubusercontent\.com\/openstax\/|fpltraining\.github\.io\/)/.test(url)) return null;
        const r = await fetch(url, { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
        return r.ok ? await r.text() : null;
      }
    });
  }
};

import { buildSystemPrompt, createGeminiChatStream } from '@/lib/ai';
import { getSessionUser, requireWorkspaceAccess } from '@/lib/auth';
import { query } from '@/lib/db';
import { jsonError } from '@/lib/utils';
import { aiChatSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError('Unauthorized', 401);

    const body = await request.json().catch(() => null);
    const parsed = aiChatSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Invalid chat payload', 400);
    }

    let wsContext: {
      workspaceName?: string;
      workspaceSlug?: string;
      otpLength?: number;
      otpExpiry?: number;
      otpType?: string;
      currentPage?: string;
    } = { currentPage: parsed.data.current_page };

    if (parsed.data.workspace_id) {
      const access = await requireWorkspaceAccess(user.id, parsed.data.workspace_id);
      if (access) {
        const ws = await query<{
          name: string;
          slug: string;
          otp_length: number;
          otp_expiry_seconds: number;
          otp_type: string;
        }>(
          'SELECT name, slug, otp_length, otp_expiry_seconds, otp_type FROM workspaces WHERE id = $1 LIMIT 1',
          [parsed.data.workspace_id]
        );
        if (ws.rows[0]) {
          wsContext = {
            ...wsContext,
            workspaceName: ws.rows[0].name,
            workspaceSlug: ws.rows[0].slug,
            otpLength: ws.rows[0].otp_length,
            otpExpiry: ws.rows[0].otp_expiry_seconds,
            otpType: ws.rows[0].otp_type,
          };
        }
      }
    }

    const stream = await createGeminiChatStream({
      messages: parsed.data.messages,
      systemPrompt: buildSystemPrompt(wsContext),
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI assistant unavailable';
    return jsonError(message, 502);
  }
}

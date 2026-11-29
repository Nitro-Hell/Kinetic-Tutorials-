import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { users } from '@/src/db/schema.ts';
import { authenticateRequest } from '@/src/lib/auth-server.ts';

const preferencesSchema = z.object({
  preferredLanguage: z.enum(['en', 'hi']),
});

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = preferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid language selection.' }, { status: 400 });
    }

    await db
      .update(users)
      .set({
        preferredLanguage: parsed.data.preferredLanguage,
        updatedAt: new Date(),
      })
      .where(eq(users.id, authUser.id));

    return NextResponse.json({
      success: true,
      preferredLanguage: parsed.data.preferredLanguage,
    });
  } catch (error) {
    console.error('Update user language preference failed:', error);
    return NextResponse.json({ error: 'Unable to save preference.' }, { status: 500 });
  }
}

import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { webcam } from '#lib/server/db/schema.ts';
import { enforce } from '#lib/server/rate-limit.ts';
import { _database, _WRITE_LIMIT } from '../+server.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ params, request, locals }) => {
	const user = locals.user;
	if (!user) error(401, 'Sign in with OpenStreetMap first.');
	enforce(request, 'contrib-write', _WRITE_LIMIT.requests, _WRITE_LIMIT.windowMs);
	const db = _database();
	const [row] = await db.select().from(webcam).where(eq(webcam.id, params.id));
	if (!row) error(404, 'No such webcam.');
	if (row.createdBy !== user.id) error(403, 'Only the person who saved this webcam can change it.');

	await db.delete(webcam).where(eq(webcam.id, row.id));
	return new Response(null, { status: 204 });
};

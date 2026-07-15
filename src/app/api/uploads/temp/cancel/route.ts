import fs from 'fs/promises';
import path from 'path';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tempFilename } = body || {};
    if (!tempFilename || typeof tempFilename !== 'string' || !tempFilename.endsWith('.tmp')) {
      return new Response(JSON.stringify({ success: false, error: 'invalid_temp_filename' }), { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'medical-certificates');
    const filePath = path.join(uploadDir, tempFilename);

    await fs.unlink(filePath);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (err: any) {
    if (err && (err.code === 'ENOENT' || err.code === 'ENOENT')) {
      return new Response(JSON.stringify({ success: false, error: 'not_found' }), { status: 404 });
    }
    return new Response(JSON.stringify({ success: false, error: 'server_error' }), { status: 500 });
  }
}

export const GET = () => new Response(null, { status: 405 });

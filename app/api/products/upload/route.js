import { put } from '@vercel/blob'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { auth, isTrustedRequestOrigin } from '@/lib/auth'
import { db } from '@/lib/db'
import { businesses } from '@/lib/db/schema'

export const runtime = 'nodejs'

const allowedTypes = new Map([
  ['image/jpeg', { extension: 'jpg', matches: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', matches: bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ['image/webp', { extension: 'webp', matches: bytes => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' }],
])

export async function POST(request) {
  if (!isTrustedRequestOrigin(request.headers.get('origin'), new URL(request.url).origin)) {
    return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 })
  }
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return NextResponse.json({ error: 'Inicie sessão para enviar imagens.' }, { status: 401 })

  try {
    const [business] = await db.select({ id: businesses.id, status: businesses.status })
      .from(businesses).where(eq(businesses.owner, session.user.id)).limit(1)
    if (!business) return NextResponse.json({ error: 'Crie um negócio antes de enviar imagens.' }, { status: 403 })
    if (business.status === 'blocked') return NextResponse.json({ error: 'A conta está bloqueada.' }, { status: 403 })

    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Escolha uma imagem até 5 MB.' }, { status: 400 })
    }

    const type = allowedTypes.get(file.type)
    if (!type) return NextResponse.json({ error: 'Formato não suportado. Use JPG, PNG ou WebP.' }, { status: 400 })
    const bytes = Buffer.from(await file.arrayBuffer())
    if (!type.matches(bytes)) return NextResponse.json({ error: 'O conteúdo do ficheiro não corresponde a uma imagem válida.' }, { status: 400 })

    const target = formData.get('target') === 'service' ? 'services' : 'products'
    const blob = await put(`${target}/${business.id}/${crypto.randomUUID()}.${type.extension}`, file, {
      access: 'public',
      contentType: file.type,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    })
    return NextResponse.json({ url: blob.url }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Não foi possível enviar a imagem agora.' }, { status: 500 })
  }
}

import { put } from '@vercel/blob'
import { generateImage, gateway } from 'ai'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { auth, isTrustedRequestOrigin } from '@/lib/auth'
import { db } from '@/lib/db'
import { businesses } from '@/lib/db/schema'

export const runtime = 'nodejs'
export const maxDuration = 60

const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : ''

export async function POST(request) {
  if (!isTrustedRequestOrigin(request.headers.get('origin'), new URL(request.url).origin)) {
    return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 })
  }

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return NextResponse.json({ error: 'Inicie sessão para gerar imagens.' }, { status: 401 })

  try {
    const [business] = await db.select({ id: businesses.id, name: businesses.name, type: businesses.type, status: businesses.status })
      .from(businesses).where(eq(businesses.owner, session.user.id)).limit(1)
    if (!business) return NextResponse.json({ error: 'Crie um negócio antes de gerar imagens.' }, { status: 403 })
    if (business.status === 'blocked') return NextResponse.json({ error: 'A conta está bloqueada.' }, { status: 403 })

    const body = await request.json()
    const serviceName = text(body.serviceName, 100)
    const description = text(body.description, 1200)
    if (!serviceName) return NextResponse.json({ error: 'Informe o nome do serviço.' }, { status: 400 })

    const prompt = [
      `Create one photorealistic, polished portfolio photograph for the service “${serviceName}” offered by a ${business.type} business called “${business.name}”.`,
      description ? `Service details: ${description}.` : '',
      'Use soft natural light, a clean uncluttered background, realistic materials, balanced composition, and an editorial commercial-photography style.',
      'Show the service or its relevant tools and setting, not a text graphic. No words, signage, watermark, logo, collage, or artificial UI. Keep the image tasteful, professional, and suitable for a public business listing.',
    ].filter(Boolean).join(' ')

    const { image } = await generateImage({
      model: gateway.image('google/gemini-3.1-flash-image'),
      prompt,
      aspectRatio: '4:3',
      abortSignal: AbortSignal.timeout(55_000),
    })

    const contentType = image.mediaType || 'image/png'
    const extension = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/webp' ? 'webp' : 'png'
    const blob = await put(`services/${business.id}/${crypto.randomUUID()}.${extension}`, Buffer.from(image.uint8Array), {
      access: 'public',
      contentType,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    })

    return NextResponse.json({ url: blob.url }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Não foi possível gerar a imagem agora. Tente novamente.' }, { status: 502 })
  }
}

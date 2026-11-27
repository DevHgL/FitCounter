import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AnalysisError, analyzeFoodImage, type AnalyzableMediaType } from "@/lib/food-analysis";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const BodySchema = z.object({
  photoPath: z.string().min(1),
  hint: z.string().max(500).optional(),
});

const MEDIA_TYPES: AnalyzableMediaType[] = ["image/jpeg", "image/png", "image/webp"];

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || !body.data.photoPath.startsWith(`${userId}/`)) {
    return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
  }

  const { data: blob, error } = await supabase.storage
    .from("meal-photos")
    .download(body.data.photoPath);
  if (error || !blob) {
    return NextResponse.json({ error: "Foto não encontrada" }, { status: 404 });
  }

  const mediaType = blob.type as AnalyzableMediaType;
  if (!MEDIA_TYPES.includes(mediaType)) {
    return NextResponse.json({ error: "Formato de imagem não suportado" }, { status: 415 });
  }

  try {
    const analysis = await analyzeFoodImage({
      imageBase64: Buffer.from(await blob.arrayBuffer()).toString("base64"),
      mediaType,
      hint: body.data.hint,
    });
    return NextResponse.json(analysis);
  } catch (err) {
    if (err instanceof AnalysisError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Muitas análises seguidas. Aguarde um pouco." }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error", err.status, err.message);
      return NextResponse.json({ error: "Serviço de análise indisponível." }, { status: 502 });
    }
    throw err;
  }
}

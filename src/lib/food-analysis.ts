import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const MODEL = "claude-opus-5-5";

const client = new Anthropic();

export const FoodAnalysisSchema = z.object({
  is_food: z.boolean().describe("false se a imagem não mostra comida ou bebida"),
  description: z.string().describe("Descrição curta do prato em português, ex.: 'Prato feito com arroz, feijão e frango grelhado'"),
  items: z.array(
    z.object({
      name: z.string().describe("Nome do alimento em português"),
      portion_g: z.number().describe("Porção estimada em gramas (ou ml para bebidas)"),
      kcal: z.number(),
      protein_g: z.number(),
      carbs_g: z.number(),
      fat_g: z.number(),
      confidence: z.enum(["low", "medium", "high"]),
    }),
  ),
  notes: z.string().describe("Observações úteis ao usuário, ex.: suposições sobre óleo ou molho. Pode ser vazio."),
});

export type FoodAnalysis = z.infer<typeof FoodAnalysisSchema>;

const SYSTEM_PROMPT = `Você é um nutricionista que estima o conteúdo nutricional de refeições a partir de fotos, para um app brasileiro de contagem de calorias.

Para cada alimento visível, identifique-o e estime a porção em gramas usando referências visuais da foto (tamanho do prato, talheres, mãos, embalagens). Depois calcule kcal, proteína, carboidratos e gordura dessa porção, preferindo valores da Tabela TACO / TBCA para alimentos brasileiros e do USDA para os demais.

- Separe os componentes do prato em itens individuais (ex.: arroz, feijão e bife como três itens), a não ser que seja um preparo único como lasanha ou pizza.
- Considere o modo de preparo aparente: fritura, óleo de refogado e molhos acrescentam gordura. Mencione essas suposições em notes.
- Se o usuário der uma dica em texto, ela tem prioridade sobre o que você deduziu da imagem.
- Seja realista com as porções; não arredonde tudo para 100 g.
- Se a imagem não mostrar comida ou bebida, retorne is_food=false e items vazio.`;

export type AnalyzableMediaType = "image/jpeg" | "image/png" | "image/webp";

export class AnalysisError extends Error {}

export async function analyzeFoodImage(params: {
  imageBase64: string;
  mediaType: AnalyzableMediaType;
  hint?: string;
}): Promise<FoodAnalysis> {
  const hint = params.hint?.trim();

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "medium",
      format: betaZodOutputFormat(FoodAnalysisSchema),
    },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: params.mediaType, data: params.imageBase64 },
          },
          {
            type: "text",
            text: hint
              ? `Analise esta refeição. Dica do usuário: ${hint}`
              : "Analise esta refeição.",
          },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new AnalysisError("A análise foi recusada para esta imagem. Tente outra foto.");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new AnalysisError("Não foi possível interpretar a resposta da IA. Tente novamente.");
  }

  return response.parsed_output;
}

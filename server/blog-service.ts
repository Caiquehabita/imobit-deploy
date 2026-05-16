import { storage } from "./storage";
import type { InsertBlogPost } from "@shared/schema";
import { randomUUID } from "crypto";
import { objectStorageClient } from "./objectStorage";

const PERPLEXITY_API_URL = "https://api.perplexity.ai/chat/completions";
const BLOG_IMAGES_BUCKET = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "";

const TOPIC_POOL_PULSO = [
  "Euribor e crédito habitação: como estão as taxas de juro em Portugal e o impacto na compra de casa",
  "Medidas do Governo para habitação jovem: programas de apoio, isenções de IMT, e crédito bonificado",
  "Mercado de arrendamento em Setúbal e Margem Sul: rendas, rentabilidade e direitos dos inquilinos",
  "Reabilitação urbana nos centros históricos de Setúbal, Almada e Barreiro: projetos em curso e oportunidades",
  "Golden Visa e residentes não habituais: o que mudou em 2026 para investidores estrangeiros",
  "Construção nova na Margem Sul: empreendimentos em Palmela, Montijo e Alcochete",
  "Certificação energética: como afeta o valor de venda e arrendamento dos imóveis",
  "Leilões imobiliários: como participar e encontrar oportunidades abaixo do valor de mercado",
  "Mercado de luxo na Península de Tróia e Arrábida: tendências e perfil dos compradores",
  "Impacto de novas infraestruturas (metro ligeiro, aeroporto de Alcochete) nos preços da Margem Sul",
  "Fiscalidade imobiliária 2026: IMI, IMT, mais-valias e deduções para proprietários",
  "Guia prático: documentos e passos para comprar casa em Portugal",
  "Comparação de custos de vida: Margem Sul vs Lisboa, Cascais e Sintra",
  "Habitação sustentável: painéis solares, eficiência energética e casas passivas no Alentejo litoral",
  "Mercado imobiliário europeu: onde está Portugal no ranking de valorização",
  "Arrendar vs comprar em 2026: simulação de custos para jovens casais na Margem Sul",
  "Investir em alojamento local na costa de Sesimbra e Arrábida: regras e rentabilidade",
  "Bairros emergentes: zonas de Seixal, Moita e Montijo que estão a valorizar rapidamente",
  "Heranças e partilhas de imóveis: guia jurídico simplificado",
  "Como avaliar corretamente o valor de um imóvel antes de vender",
];

const TOPIC_POOL_RADAR = [
  "Análise de preços por metro quadrado: Setúbal vs Almada vs Seixal vs Palmela vs Sesimbra",
  "Previsões para o segundo semestre de 2026: tendências do mercado imobiliário português",
  "Indicadores económicos e o seu impacto no imobiliário: inflação, PIB e desemprego",
  "Oportunidades em imóveis para reabilitar: como identificar negócios com potencial",
  "Perfil do comprador na Margem Sul: quem está a comprar e porquê",
  "Rendimento de investimento imobiliário: comparação entre zonas da Margem Sul",
  "Evolução dos preços nos últimos 5 anos em Setúbal e concelhos vizinhos",
  "Comparação internacional: preços portugueses vs Espanha, França e Itália",
  "Dicas para vender a casa rapidamente e ao melhor preço na Margem Sul",
  "Análise do mercado de garagens e estacionamentos na Margem Sul",
  "Terrenos para construção na Margem Sul: disponibilidade, preços e regulamentos",
  "O efeito Airbnb no mercado da Margem Sul: dados e perspectivas",
  "Imóveis comerciais e escritórios em Setúbal: uma alternativa de investimento",
  "Como a inteligência artificial está a transformar o setor imobiliário em Portugal",
  "Seguro habitação: o que cobrir e quanto custa em 2026",
  "Condominios e gestão de propriedade: custos escondidos da compra de apartamento",
  "Perspetivas demográficas da Margem Sul e o seu efeito no mercado imobiliário",
  "Crédito habitação: comparação entre bancos portugueses em 2026",
  "Imóveis de banco e fundos imobiliários: como aceder a oportunidades especiais",
  "Tendências de design e arquitetura nas novas construções da Margem Sul",
];

const GUIDE_CURRICULUM: { chapter: number; title: string; topic: string }[] = [
  {
    chapter: 1,
    title: "Arrendar ou Comprar? Como Decidir em 2026",
    topic: "Analisa os prós e contras de arrendar vs comprar casa em Portugal em 2026. Inclui simulação de custos mensais para um casal na Margem Sul com orçamento de 200.000€, comparando prestação de crédito vs renda, impostos, e construção de património a longo prazo. Inclui critérios para tomar a decisão certa.",
  },
  {
    chapter: 2,
    title: "Quanto Posso Pedir ao Banco? Crédito Habitação Explicado",
    topic: "Explica como os bancos calculam o montante máximo de crédito habitação em Portugal: taxa de esforço (máx. 35%), DSTI, rendimento líquido, historial de crédito. Inclui exemplos concretos para rendimentos de 1.500€, 2.500€ e 4.000€ mensais. Menciona o regime jovem e isenções de IMT para menores de 35 anos.",
  },
  {
    chapter: 3,
    title: "Euribor, Taxa Fixa ou Mista? Escolher o Melhor Crédito",
    topic: "Explica as diferenças entre crédito habitação com taxa variável (Euribor + spread), taxa fixa e taxa mista em Portugal. Inclui dados atuais da Euribor a 6 e 12 meses, exemplos de prestações para um empréstimo de 150.000€ em cada modalidade, e quando cada opção compensa. Menciona portabilidade do crédito.",
  },
  {
    chapter: 4,
    title: "Todos os Custos de Comprar Casa (Além do Preço)",
    topic: "Lista e explica todos os custos adicionais da compra de casa em Portugal: IMT (tabela 2026), Imposto de Selo (0,8%), escritura e registos, avaliação bancária, comissão de mediação, seguros obrigatórios (vida + multirriscos), obras iniciais. Cria uma tabela-resumo com custos estimados para imóvel de 200.000€.",
  },
  {
    chapter: 5,
    title: "Como Escolher a Zona Certa na Margem Sul",
    topic: "Guia para escolher a zona ideal na Margem Sul (Setúbal, Almada, Seixal, Barreiro, Moita, Montijo, Palmela, Sesimbra, Alcochete) considerando: preço médio por m², transportes e acessibilidade, escolas, comércio, projeção de valorização. Cria uma comparação por perfil de comprador: família, jovem solteiro, investidor.",
  },
  {
    chapter: 6,
    title: "Como Avaliar um Imóvel: O Que Ver nas Visitas",
    topic: "Guia prático para visitar e avaliar imóveis em Portugal: o que verificar estruturalmente (paredes, telhado, humidade, instalações), como interpretar a certidão predial e o caderneta predial, o que é o certificado energético e como afeta o valor, sinais de alerta a não ignorar. Inclui checklist para levar nas visitas.",
  },
  {
    chapter: 7,
    title: "Negociar o Preço: Estratégias que Funcionam",
    topic: "Técnicas práticas para negociar o preço de compra de um imóvel em Portugal: como usar o valor patrimonial tributário (VPT), tempo no mercado como argumento, propostas por escrito, margem típica de negociação na Margem Sul (dados reais). Explica CPCV (contrato promessa) e o papel do sinal. Erros a evitar.",
  },
  {
    chapter: 8,
    title: "CPCV: O Contrato Promessa que Protege o seu Investimento",
    topic: "Explica em detalhe o CPCV (Contrato Promessa de Compra e Venda) em Portugal: o que deve conter, valor do sinal (tipicamente 10-20%), consequências do incumprimento (perda de sinal vs. devolução em dobro), cláusulas de condição suspensiva (aprovação de crédito), prazo típico. Quando recorrer a advogado.",
  },
  {
    chapter: 9,
    title: "O Processo de Aprovação do Crédito Habitação Passo a Passo",
    topic: "Descreve todo o processo de aprovação de crédito habitação em Portugal: pré-aprovação vs. aprovação definitiva, documentos necessários (IRS, recibos, CPCV), avaliação do imóvel pelo banco, FINE (Ficha de Informação Normalizada Europeia), prazo médio de aprovação. Dicas para acelerar o processo e não ter surpresas.",
  },
  {
    chapter: 10,
    title: "Escritura: O Dia da Compra da sua Casa",
    topic: "Explica o que acontece no dia da escritura de compra e venda em Portugal: quem está presente (notário, banco, vendedor, comprador, mediadora), documentos necessários, como funciona o pagamento, o que é o registo predial e quando sai a certidão definitiva. Custos do notário em 2026. O que fazer depois da escritura.",
  },
  {
    chapter: 11,
    title: "Impostos após a Compra: IMI, Mais-valias e Deduções",
    topic: "Explica os impostos recorrentes após comprar casa em Portugal: IMI (como é calculado, valor médio na Margem Sul, isenções para habitação própria), mais-valias na futura venda (e como reduzir com reinvestimento), deduções no IRS para habitação, benefícios para jovens compradores em 2026.",
  },
  {
    chapter: 12,
    title: "Dicas Finais: Os 10 Erros mais Comuns dos Compradores",
    topic: "Apresenta os 10 erros mais comuns de quem compra casa pela primeira vez em Portugal, com soluções práticas: não verificar dívidas do imóvel, não ler o CPCV com atenção, não considerar todos os custos, pressa na decisão, não negociar o spread, etc. Encerra a série 'Guia do Comprador' com um checklist final de compra.",
  },
];

const CATEGORIES: Record<string, {
  name: string;
  getPrompt: (topic: string, existingTitles: string[]) => string;
}> = {
  pulso: {
    name: "Pulso Imobiliário",
    getPrompt: (topic, existingTitles) => `Escreve um artigo informativo e profissional sobre o seguinte tema específico do mercado imobiliário português:

TEMA: ${topic}

REGRAS OBRIGATÓRIAS:
- O título do artigo deve ser ORIGINAL e ESPECÍFICO ao tema acima. NÃO uses títulos genéricos como "Margem Sul: O Novo Epicentro", "O Futuro Promissor", ou "Oportunidades em Alta". Sê criativo e concreto.
- Títulos já usados que DEVES EVITAR: ${existingTitles.slice(-10).map(t => `"${t}"`).join(", ")}
- Foca-te na região de Setúbal, Margem Sul (Almada, Seixal, Barreiro, Moita, Montijo, Palmela, Sesimbra, Alcochete).
- Inclui dados concretos, números e fontes quando possível.

Formato: Título atrativo (máximo 12 palavras), resumo de 2 frases, depois o artigo completo com 3-5 parágrafos.
Usa linguagem acessível e profissional em Português de Portugal. Usa Markdown: ## para subtítulos, **negrito** para dados importantes, - para listas.`,
  },
  radar: {
    name: "Radar do Mercado",
    getPrompt: (topic, existingTitles) => `Escreve uma análise detalhada sobre o seguinte tema do mercado imobiliário:

TEMA: ${topic}

REGRAS OBRIGATÓRIAS:
- O título deve ser ORIGINAL, CONCRETO e diferente de todos os anteriores. NÃO uses títulos genéricos como "Margem Sul: O Novo Epicentro", "O Futuro Promissor", ou "Oportunidades em Alta". Sê específico ao tema.
- Títulos já usados que DEVES EVITAR: ${existingTitles.slice(-10).map(t => `"${t}"`).join(", ")}
- Foco em Portugal, especialmente Margem Sul de Lisboa (Setúbal, Almada, Seixal, Barreiro, Palmela, Sesimbra).
- Inclui comparações, dados e dicas práticas.

Formato: Título atrativo (máximo 12 palavras), resumo de 2 frases, depois o artigo completo com 4-6 parágrafos.
Usa linguagem acessível e profissional em Português de Portugal. Usa Markdown: ## para subtítulos, **negrito** para dados, - para listas.`,
  },
  guia: {
    name: "Guia do Comprador",
    getPrompt: (topic, existingTitles) => topic,
  },
};

const BLOG_STOCK_IMAGES: Record<string, string[]> = {
  pulso: [
    "/attached_assets/stock_images/blog_real_estate_1_1.jpg",
    "/attached_assets/stock_images/blog_real_estate_1_2.jpg",
    "/attached_assets/stock_images/blog_real_estate_1_3.jpg",
    "/attached_assets/stock_images/blog_real_estate_3_1.jpg",
    "/attached_assets/stock_images/blog_real_estate_3_2.jpg",
    "/attached_assets/stock_images/blog_real_estate_3_3.jpg",
    "/attached_assets/stock_images/blog_interior_1.jpg",
    "/attached_assets/stock_images/blog_interior_2.jpg",
    "/attached_assets/stock_images/blog_interior_3.jpg",
  ],
  radar: [
    "/attached_assets/stock_images/blog_real_estate_2_1.jpg",
    "/attached_assets/stock_images/blog_real_estate_2_2.jpg",
    "/attached_assets/stock_images/blog_real_estate_2_3.jpg",
    "/attached_assets/stock_images/blog_construction_1.jpg",
    "/attached_assets/stock_images/blog_construction_2.jpg",
    "/attached_assets/stock_images/blog_construction_3.jpg",
    "/attached_assets/stock_images/blog_portugal_city_1.jpg",
    "/attached_assets/stock_images/blog_portugal_city_2.jpg",
    "/attached_assets/stock_images/blog_portugal_city_3.jpg",
  ],
  guia: [
    "/attached_assets/stock_images/blog_guide_1_1.jpg",
    "/attached_assets/stock_images/blog_guide_1_2.jpg",
    "/attached_assets/stock_images/blog_guide_1_3.jpg",
    "/attached_assets/stock_images/blog_guide_2_1.jpg",
    "/attached_assets/stock_images/blog_guide_2_2.jpg",
    "/attached_assets/stock_images/blog_guide_2_3.jpg",
  ],
};

let imageRotationIndex = 0;

function getBlogImage(category: string): string {
  const images = BLOG_STOCK_IMAGES[category] || BLOG_STOCK_IMAGES.pulso;
  const image = images[imageRotationIndex % images.length];
  imageRotationIndex++;
  return image;
}

export async function generateDalleImage(title: string, category: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("[Blog] OPENAI_API_KEY not set, using stock image fallback");
    return getBlogImage(category);
  }

  if (!BLOG_IMAGES_BUCKET) {
    console.warn("[Blog] DEFAULT_OBJECT_STORAGE_BUCKET_ID not set, using stock image fallback");
    return getBlogImage(category);
  }

  try {
    console.log(`[Blog] Generating DALL-E 3 image for: "${title}"`);

    const categoryPrompts: Record<string, string> = {
      pulso: "modern Portuguese real estate market, Setúbal coastal town, contemporary apartment building, bright daylight, architectural photography style",
      radar: "aerial view of Margem Sul Lisbon metropolitan area, real estate investment concept, modern urban development, Portugal",
      guia: "Portuguese family looking at house, real estate consultation, modern home interior, warm professional atmosphere, Portugal",
    };
    const styleHint = categoryPrompts[category] || categoryPrompts.pulso;

    const prompt = `High-quality professional blog header image for an article titled "${title}". Scene: ${styleHint}. Style: Clean, editorial, photorealistic. No text, no watermarks, no logos. Wide format.`;

    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt,
        n: 1,
        size: "1792x1024",
        quality: "standard",
        response_format: "url",
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[Blog] DALL-E error: ${response.status} - ${err}`);
      return getBlogImage(category);
    }

    const data = await response.json();
    const imageUrl: string = data.data?.[0]?.url;
    if (!imageUrl) {
      return getBlogImage(category);
    }

    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      console.error("[Blog] Failed to download DALL-E image");
      return getBlogImage(category);
    }

    const buffer = Buffer.from(await imageResponse.arrayBuffer());
    const imageId = randomUUID();
    const bucket = objectStorageClient.bucket(BLOG_IMAGES_BUCKET);
    const file = bucket.file(`public/blog-images/${imageId}.jpg`);

    await file.save(buffer, {
      contentType: "image/jpeg",
      metadata: { cacheControl: "public, max-age=31536000" },
    });

    const publicUrl = `/api/blog-image/${imageId}.jpg`;
    console.log(`[Blog] DALL-E image stored: ${publicUrl}`);
    return publicUrl;
  } catch (err) {
    console.error("[Blog] generateDalleImage error:", err);
    return getBlogImage(category);
  }
}

async function callPerplexity(prompt: string): Promise<string> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) {
    throw new Error("PERPLEXITY_API_KEY not configured");
  }

  const response = await fetch(PERPLEXITY_API_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        {
          role: "system",
          content: "És um especialista em mercado imobiliário português e consultor financeiro. Escreves artigos educativos, práticos e baseados em dados reais. Responde sempre em Português de Portugal.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 2500,
      temperature: 0.5,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Perplexity API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

function parseArticle(raw: string): { title: string; summary: string; content: string; tags: string[] } {
  const lines = raw.trim().split("\n").filter((l: string) => l.trim());

  let title = lines[0]?.replace(/^#+\s*/, "").replace(/^\*\*/, "").replace(/\*\*$/, "").trim() || "Mercado Imobiliário - Análise do Dia";
  let summary = "";
  let contentLines: string[] = [];
  let foundSummary = false;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!foundSummary && line.length > 20 && !line.startsWith("#")) {
      summary = line.replace(/^\*\*/, "").replace(/\*\*$/, "").trim();
      foundSummary = true;
    } else if (foundSummary) {
      contentLines.push(lines[i]);
    }
  }

  const content = contentLines.join("\n").trim() || raw;
  if (!summary) {
    summary = content.substring(0, 200) + "...";
  }

  const tagKeywords = ["imobiliário", "preços", "Setúbal", "Margem Sul", "crédito", "habitação", "investimento", "leilão", "Euribor", "comprar", "IMT"];
  const tags = tagKeywords.filter(tag => raw.toLowerCase().includes(tag.toLowerCase()));

  return { title, summary, content, tags };
}

const usedTopicTracker: Record<string, Set<string>> = {
  pulso: new Set(),
  radar: new Set(),
};

function pickRandomTopic(category: "pulso" | "radar"): string {
  const pool = category === "pulso" ? TOPIC_POOL_PULSO : TOPIC_POOL_RADAR;
  const used = usedTopicTracker[category];
  const available = pool.filter(t => !used.has(t));
  if (available.length === 0) {
    used.clear();
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const chosen = available[Math.floor(Math.random() * available.length)];
  used.add(chosen);
  return chosen;
}

async function generateGuideChapter(): Promise<any> {
  const existingGuide = await storage.getAllBlogPosts("guia");
  const nextChapterIndex = existingGuide.length;

  if (nextChapterIndex >= GUIDE_CURRICULUM.length) {
    console.log(`[Blog] Guia do Comprador series complete (${GUIDE_CURRICULUM.length} chapters published)`);
    return null;
  }

  const chapter = GUIDE_CURRICULUM[nextChapterIndex];
  const prevChapter = nextChapterIndex > 0 ? GUIDE_CURRICULUM[nextChapterIndex - 1] : null;

  console.log(`[Blog] Generating Guia do Comprador — Capítulo ${chapter.chapter}: "${chapter.title}"`);

  const prevRef = prevChapter
    ? `\n\nNota: Este é o Capítulo ${chapter.chapter} de 12 da série "Guia do Comprador". No capítulo anterior (${prevChapter.chapter}: "${prevChapter.title}") abordámos os conceitos fundamentais de ${prevChapter.topic.substring(0, 60)}... Começa com uma breve referência ao capítulo anterior e ao que o leitor já aprendeu.`
    : `\n\nNota: Este é o Capítulo 1 de 12 da série "Guia do Comprador" da Imobit. Apresenta a série no início: um programa completo de 12 artigos para guiar o leitor em todo o processo de compra de casa em Portugal.`;

  const prompt = `Escreve um artigo educativo detalhado e prático sobre o seguinte tema para o Blog Imobit:

CAPÍTULO ${chapter.chapter} DE 12 — SÉRIE "GUIA DO COMPRADOR"
TÍTULO SUGERIDO: "${chapter.title}"
TEMA A DESENVOLVER: ${chapter.topic}
${prevRef}

REGRAS OBRIGATÓRIAS:
- Usa o título sugerido acima (podes adaptar ligeiramente, mantendo o essencial)
- O artigo deve ser educativo, prático e baseado em dados reais de Portugal em 2026
- Inclui exemplos concretos com números reais (preços, percentagens, prazos)
- Escreve para alguém que está a comprar casa pela primeira vez
- Termina com 3 dicas práticas ou um resumo do que aprendeu neste capítulo
- Menciona subtilmente que pode contactar o Caique IA da Imobit para ajuda personalizada

Formato:
- Linha 1: O título do artigo
- Linha 2-3: Resumo de 2 frases (o que o leitor vai aprender)
- Resto: Artigo completo com 4-6 parágrafos
Usa Markdown: ## para subtítulos, **negrito** para dados importantes, - para listas.
Responde em Português de Portugal.`;

  const raw = await callPerplexity(prompt);
  const parsed = parseArticle(raw);

  const finalTitle = parsed.title.includes("Capítulo")
    ? parsed.title
    : `Capítulo ${chapter.chapter}: ${parsed.title}`;

  const imageUrl = await generateDalleImage(finalTitle, "guia");

  const post: InsertBlogPost = {
    title: finalTitle,
    summary: parsed.summary,
    content: parsed.content,
    category: "guia",
    imageUrl: imageUrl || getBlogImage("guia"),
    tags: [...parsed.tags, "guia", `capitulo-${chapter.chapter}`] as any,
    published: true,
  };

  const created = await storage.createBlogPost(post);
  console.log(`[Blog] Guia chapter ${chapter.chapter}/12 published: "${finalTitle}"`);
  return created;
}

export async function generateBlogPost(category: "pulso" | "radar" | "guia"): Promise<any> {
  if (category === "guia") {
    return generateGuideChapter();
  }

  const cat = CATEGORIES[category];
  if (!cat) throw new Error(`Unknown category: ${category}`);

  console.log(`[Blog] Generating ${cat.name} post...`);

  const existingPosts = await storage.getAllBlogPosts();
  const existingTitles = existingPosts.map(p => p.title);
  const existingTitlesLower = new Set(existingTitles.map(t => t.toLowerCase()));

  const MAX_RETRIES = 3;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const topic = pickRandomTopic(category);
    console.log(`[Blog] Attempt ${attempt}/${MAX_RETRIES} - Topic: "${topic}"`);

    const today = new Date().toLocaleDateString("pt-PT", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
    const prompt = `${cat.getPrompt(topic, existingTitles)}\n\nData de hoje: ${today}. Inclui a data no contexto do artigo.`;

    const raw = await callPerplexity(prompt);
    const { title, summary, content, tags } = parseArticle(raw);

    if (existingTitlesLower.has(title.toLowerCase())) {
      console.log(`[Blog] Duplicate title detected: "${title}" — retrying...`);
      continue;
    }

    const imageUrl = await generateDalleImage(title, category);

    const post: InsertBlogPost = {
      title,
      summary,
      content,
      category,
      imageUrl: imageUrl || getBlogImage(category),
      tags: tags as any,
      published: true,
    };

    const created = await storage.createBlogPost(post);
    console.log(`[Blog] Created post: "${title}" (${category})`);
    return created;
  }

  console.error(`[Blog] Failed to generate unique post after ${MAX_RETRIES} attempts`);
  return null;
}

export async function shouldGenerateToday(category: string): Promise<boolean> {
  const latest = await storage.getLatestBlogPostByCategory(category);
  if (!latest) return true;

  const now = new Date();
  const lastPostDate = new Date(latest.createdAt!);
  const hoursDiff = (now.getTime() - lastPostDate.getTime()) / (1000 * 60 * 60);
  return hoursDiff >= 20;
}

export async function runDailyBlogGeneration(): Promise<void> {
  console.log("[Blog] Starting daily blog generation check...");

  const today = new Date();
  const dayMod = today.getDate() % 3;
  const category = dayMod === 0 ? "pulso" : dayMod === 1 ? "radar" : "guia";

  try {
    if (category === "guia") {
      const guideChapters = await storage.getAllBlogPosts("guia");
      if (guideChapters.length >= GUIDE_CURRICULUM.length) {
        console.log(`[Blog] Guia series complete. Falling back to pulso today.`);
        const shouldGenPulso = await shouldGenerateToday("pulso");
        if (shouldGenPulso) await generateBlogPost("pulso");
        return;
      }
    }

    const shouldGenerate = await shouldGenerateToday(category);
    if (shouldGenerate) {
      const result = await generateBlogPost(category as "pulso" | "radar" | "guia");
      if (result) {
        console.log(`[Blog] Daily ${category} post generated successfully`);
      } else {
        console.warn(`[Blog] Daily ${category} post generation failed`);
      }
    } else {
      console.log(`[Blog] ${category} post already exists for today, skipping`);
    }
  } catch (error) {
    console.error("[Blog] Error generating daily post:", error);
  }
}

export function startBlogScheduler(): void {
  console.log("[Blog] Blog scheduler started - daily posts enabled (pulso/radar/guia rotation)");

  setTimeout(async () => {
    await runDailyBlogGeneration();
  }, 30000);

  setInterval(async () => {
    await runDailyBlogGeneration();
  }, 24 * 60 * 60 * 1000);
}

import { db } from "./db";
import { editorialPosts } from "../shared/schema";
import { eq, and } from "drizzle-orm";
import { postToInstagram } from "./social-auto-post";

const CALENDAR_POSTS = [
  { dayNumber: 1, postDate: "13/03", dayOfWeek: "Sexta", pilar: "Mercado", format: "Carrossel", title: "Precos das casas em Portugal batem NOVO RECORDE em 2026", copyText: "Os precos das casas em Portugal subiram 12,2% em fevereiro e atingiram um novo maximo historico de 3.076 euros/m2.\n\nSetubal subiu 13,5% no ultimo ano.\n\nO que isto significa para quem quer comprar ou vender na Margem Sul?\n\nA Imobit analisa o mercado por si com IA. Pesquise agora em imobitc.com", hashtags: "#MercadoImobiliario #PrecosCasas #Setubal #MargemSul #Imobit #Imobiliario2026", visualNotes: "Criar carrossel com graficos de precos por distrito. Destaque para Setubal (3.261 eur/m2).", postingTime: "19:00" },
  { dayNumber: 2, postDate: "14/03", dayOfWeek: "Sabado", pilar: "Educativo", format: "Imagem + Texto", title: "5 erros que os compradores cometem na Margem Sul", copyText: "Comprar casa e um dos maiores investimentos da vida. Nao cometa estes erros:\n\n1. Nao pesquisar precos por zona\n2. Ignorar custos com escritura e IMT\n3. Nao verificar documentacao do imovel\n4. Decidir sem visitar pessoalmente\n5. Nao comparar ofertas de credito\n\nNa Imobit verificamos todos os imoveis e respondemos em menos de 5 minutos. Pesquise em imobitc.com", hashtags: "#ComprarCasa #DicasImobiliarias #MargemSul #Imobit #PrimeiroImovel", visualNotes: "Design com icones para cada erro. Cores limpas e profissionais.", postingTime: "12:30" },
  { dayNumber: 3, postDate: "15/03", dayOfWeek: "Domingo", pilar: "Marca", format: "Video/Reel", title: "Como a IA da Imobit encontra o seu imovel ideal em segundos", copyText: "Esqueca filtros complicados. Na Imobit basta escrever o que procura em linguagem natural:\n\n'Apartamento T2 perto da praia em Sesimbra ate 200 mil euros'\n\nA nossa IA analisa todos os imoveis disponiveis e apresenta as melhores opcoes em segundos.\n\nExperimente agora em imobitc.com - e gratis!", hashtags: "#Imobit #IAImobiliaria #TecnologiaImobiliaria #PesquisaInteligente #CasaIdeal", visualNotes: "Gravacao de ecra mostrando a pesquisa IA no site. Texto animado.", postingTime: "18:00" },
  { dayNumber: 4, postDate: "16/03", dayOfWeek: "Segunda", pilar: "Imoveis", format: "Carrossel", title: "TOP 5 zonas para investir na Margem Sul em 2026", copyText: "A Margem Sul e uma das regioes com maior valorizacao em Portugal (+20,2% no distrito de Setubal).\n\nAs 5 zonas mais promissoras:\n1. Almada - proximidade a Lisboa, precos competitivos\n2. Seixal - boa acessibilidade, crescimento rapido\n3. Barreiro - reabilitacao urbana em curso\n4. Montijo - nova ponte e investimento publico\n5. Sesimbra - turismo e qualidade de vida\n\nDescubra imoveis nestas zonas em imobitc.com", hashtags: "#InvestimentoImobiliario #MargemSul #Setubal #Almada #Seixal #Barreiro #Imobit", visualNotes: "Mapa da Margem Sul com as 5 zonas destacadas e preco medio/m2.", postingTime: "19:30" },
  { dayNumber: 5, postDate: "17/03", dayOfWeek: "Terca", pilar: "Noticias", format: "Imagem + Texto", title: "NOVIDADE: IVA reduzido para 6% na construcao de habitacao", copyText: "O Parlamento aprovou o pacote fiscal para habitacao que inclui:\n\n- IVA reduzido de 23% para 6% na construcao\n- Isencao de IMT para jovens ate 35 anos (ate ~330 mil euros)\n- Deducao IRS ate 900 euros para inquilinos\n- Isencao de mais-valias para reinvestimento em arrendamento\n\nBoas noticias para quem quer comprar ou construir!\n\nSaiba mais sobre oportunidades em imobitc.com", hashtags: "#PacoteFiscal #Habitacao #IVA6 #IMTJovem #Imobiliario #Portugal2026 #Imobit", visualNotes: "Design informativo estilo 'breaking news' com os 4 pontos principais.", postingTime: "12:00" },
  { dayNumber: 6, postDate: "18/03", dayOfWeek: "Quarta", pilar: "Engagement", format: "Imagem + Enquete", title: "Se pudesse comprar casa em qualquer zona da Margem Sul, qual escolheria?", copyText: "Imagine que o dinheiro nao era problema. Onde compraria a sua casa de sonho?\n\nA) Sesimbra - vista para o mar\nB) Arrabida - natureza pura\nC) Almada - vida urbana perto de Lisboa\nD) Comporta - exclusividade e tranquilidade\n\nComente com a sua resposta! A Imobit tem imoveis em todas estas zonas.\n\nPesquise o seu em imobitc.com", hashtags: "#MargemSul #CasaDeSonho #Sesimbra #Almada #Arrabida #Imobit", visualNotes: "Imagem dividida em 4 quadrantes com fotos de cada zona. Usar enquete no Instagram Stories.", postingTime: "11:00" },
  { dayNumber: 7, postDate: "19/03", dayOfWeek: "Quinta", pilar: "Educativo", format: "Carrossel", title: "Guia completo: Credito Habitacao em Portugal 2026", copyText: "Pedir credito habitacao pode parecer complicado. Simplificamos para si:\n\n1. Avaliacao de capacidade (max 35% dos rendimentos)\n2. Entrada minima: 10-20% do valor do imovel\n3. Garantia Estado jovens: ate 15% financiamento (sem entrada!)\n4. Euribor 3M atual: ~2,5%\n5. Spread bancario tipico: 0,8-1,5%\n\nUse a nossa calculadora em imobitc.com para simular ja!\n\nEspecialistas disponiveis via WhatsApp 24/7", hashtags: "#CreditoHabitacao #BancoPortugal #Euribor #FinanciamentoImovel #Imobit #ComprarCasa", visualNotes: "Carrossel passo a passo. Cada slide = 1 passo. Icons minimalistas.", postingTime: "19:00" },
  { dayNumber: 8, postDate: "20/03", dayOfWeek: "Sexta", pilar: "Imoveis", format: "Imagem + Texto", title: "Moradia T3 com jardim em Setubal por 285.000 euros - Oportunidade!)", copyText: "Moradia independente com 3 quartos, jardim privado e garagem.\n\nLocalizada em zona residencial tranquila de Setubal, a 10 minutos do centro.\n\nPorque este imovel e especial:\n- Cozinha remodelada em 2024\n- Janelas duplas (eficiencia energetica)\n- Jardim de 120m2 com espaco para piscina\n- Garagem para 2 carros\n- Proxima de escolas e servicos\n\nInteressado? Fale connosco no WhatsApp ou pesquise mais em imobitc.com", hashtags: "#Moradia #Setubal #T3 #Jardim #OportunidadeImovel #MargemSul #Imobit", visualNotes: "Fotos reais do imovel. Destaque para jardim e cozinha.", postingTime: "12:00" },
  { dayNumber: 9, postDate: "21/03", dayOfWeek: "Sabado", pilar: "Mercado", format: "Imagem + Texto", title: "Arrendamento em Portugal: precos sobem mas procura nao para", copyText: "O mercado de arrendamento em Portugal esta em ebulicao:\n\nLisboa: 1.850 euros/mes para T2\nPorto: 1.200 euros/mes para T2\nSetúbal: 950 euros/mes para T2\n\nA Margem Sul continua 30-40% mais barata que Lisboa com ligacoes de 20-30 minutos.\n\nValor ou localizacao? Na Imobit encontra as duas coisas.\n\nimobitc.com - Arrendamento e Venda na Margem Sul", hashtags: "#Arrendamento #MercadoArrendamento #Setubal #MargemSul #PrecosCasas #Imobit", visualNotes: "Comparativo visual de precos por cidade. Grafico de barras.", postingTime: "18:00" },
  { dayNumber: 10, postDate: "22/03", dayOfWeek: "Domingo", pilar: "Engagement", format: "Video/Reel", title: "Voce sabia? Factos surpreendentes sobre o mercado imobiliario portugues", copyText: "Factos que vao surpreender-te sobre o mercado imobiliario portugues:\n\nO preco medio de uma casa em Portugal e 3.076 euros/m2\nO metro quadrado em Lisboa chega a 6.059 euros\nPortugal tem a 2a maior subida de precos da UE (+17,7%)\nA Margem Sul valorizou 20,2% no ultimo ano\n\nO mais surpreendente? Ainda ha oportunidades incriveis na Margem Sul!\n\nDescubra as melhores em imobitc.com", hashtags: "#FaciosImobiliarios #PortugalImobiliario #MargemSul #Curiosidades #Imobit", visualNotes: "Reel estilo 'Did you know?' com texto animado e musica vibrante.", postingTime: "19:00" },
  { dayNumber: 11, postDate: "23/03", dayOfWeek: "Segunda", pilar: "Educativo", format: "Imagem + Texto", title: "IMT Jovem 2026: quanto pode poupar na compra da sua casa?", copyText: "Tem menos de 35 anos e vai comprar a primeira casa? Boa noticia!\n\nCom o IMT Jovem 2026 pode poupar:\n- Ate 330.539 euros: ISENCAO TOTAL de IMT\n- Entre 330.540 - 396.287 euros: Reducao proporcional\n\nExemplo pratico:\nCasa de 250.000 euros = POUPA ate 13.125 euros em IMT!\n\nMais informacoes sobre incentivos para jovens em imobitc.com", hashtags: "#IMTJovem #PrimeiraHabitacao #ComprarCasa #JovensPT #Poupanca #Imobit #Portugal2026", visualNotes: "Calculadora visual mostrando poupanca real. Design atrativo para jovens.", postingTime: "12:00" },
  { dayNumber: 12, postDate: "24/03", dayOfWeek: "Terca", pilar: "Marca", format: "Carrossel", title: "Porque a Imobit e diferente das imobiliarias tradicionais", copyText: "A Imobit nao e uma imobiliaria convencional. Somos uma plataforma tecnologica imobiliaria:\n\nImobiliaria tradicional:\n- Horas de espera por respostas\n- Informacao desatualizada\n- Processo manual e lento\n\nImobit:\n- Resposta em menos de 5 minutos via WhatsApp\n- IA que encontra o imovel ideal em segundos\n- Todos os imoveis verificados e atualizados\n- Negociacao direta sem intermediarios desnecessarios\n\nExperience a diferenca em imobitc.com", hashtags: "#Imobit #IAImobiliaria #NegociacaoSemParar #Tecnologia #ImobiliarioDigital", visualNotes: "Comparativo visual lado a lado. Tradicional vs Imobit.", postingTime: "19:00" },
  { dayNumber: 13, postDate: "25/03", dayOfWeek: "Quarta", pilar: "Imoveis", format: "Carrossel", title: "Apartamento T2 em Almada com vista para o rio - 210.000 euros", copyText: "Apartamento T2 renovado com vista privilegiada para o Tejo.\n\nCaracteristicas principais:\n- 2 quartos com roupeiros embutidos\n- Sala ampla com varanda\n- Cozinha equipada\n- Casa de banho completa\n- Estacionamento privado\n- Edificio com elevador\n\nA 5 minutos da estacao de metro e 20 minutos de Lisboa de barco ou A2.\n\nNao perca esta oportunidade! Contacte-nos em imobitc.com", hashtags: "#Almada #T2 #VistaRio #Tejo #ApartamentoAlmada #MargemSul #Imobit", visualNotes: "Fotos reais: sala, quarto, varanda com vista para o rio.", postingTime: "12:00" },
  { dayNumber: 14, postDate: "26/03", dayOfWeek: "Quinta", pilar: "Mercado", format: "Imagem + Texto", title: "Tendencias imobiliarias que vao marcar 2026 em Portugal", copyText: "O mercado imobiliario portugues esta a evoluir rapidamente. O que esperar em 2026:\n\n1. QUALIDADE DE VIDA - compradores priorizam espacos e natureza\n2. SUSTENTABILIDADE - certificacao energetica valoriza imoveis\n3. TIPOLOGIAS FLEXIVEIS - escritorio em casa e essencial\n4. ARRABIDA E MARGEM SUL - proxima fronteira de valorizacao\n5. TECNOLOGIA - IA e visitas virtuais mudam como se compra\n\nEsteja na frente das tendencias. Pesquise em imobitc.com", hashtags: "#Tendencias2026 #MercadoImobiliario #Portugal #InvestimentoImobiliario #Imobit", visualNotes: "Cada tendencia num slide visual. Design moderno e limpo.", postingTime: "19:00" },
  { dayNumber: 15, postDate: "27/03", dayOfWeek: "Sexta", pilar: "Educativo", format: "Imagem + Texto", title: "Quanto vale realmente a sua casa em 2026? Saiba como calcular", copyText: "O valor da sua casa pode ter mudado muito no ultimo ano.\n\nFatores que aumentam o valor:\n+ Renovacoes recentes (cozinha, casas de banho)\n+ Certificado energetico A ou B\n+ Lugares de estacionamento\n+ Zonas verdes e vistas\n+ Proximidade a transportes\n\nFatores que reduzem:\n- Estado de conservacao deteriorado\n- Falta de certificados e documentacao\n- Ruido ou fraca exposicao solar\n\nQuer saber o valor exato? Peca uma avaliacao gratuita em imobitc.com", hashtags: "#AvaliacaoImovel #ValorCasa #VenderCasa #Imobit #MercadoImobiliario #MargemSul", visualNotes: "Design com dois grupos: + e -. Checklist visual.", postingTime: "12:00" },
  { dayNumber: 16, postDate: "28/03", dayOfWeek: "Sabado", pilar: "Engagement", format: "Imagem + Texto", title: "Sabado de desafio: conhece estas zonas da Margem Sul?", copyText: "Teste os seus conhecimentos sobre a Margem Sul!\n\nSabia que...\n\nA Sesimbra tem um dos melhores indices de qualidade de vida do pais?\nO Montijo vai ter uma nova ponte ate 2030?\nO Barreiro tem os precos mais acessiveis da Margem Sul?\nO Seixal tem crescido 15% ao ano em populacao?\n\nE uma regiao de surpresas e oportunidades.\n\nDescubra imoveis nesta regiao incrivel em imobitc.com", hashtags: "#MargemSul #Curiosidades #Sesimbra #Montijo #Barreiro #Seixal #Imobit", visualNotes: "Quiz visual estilo cards. Cada facto = 1 imagem com a zona.", postingTime: "11:00" },
  { dayNumber: 17, postDate: "29/03", dayOfWeek: "Domingo", pilar: "Imoveis", format: "Imagem + Texto", title: "Terreno para construcao em Sesimbra: 1.200m2 por 185.000 euros", copyText: "Oportunidade unica para construir a sua casa de sonho na Arrabida!\n\nTerreno com:\n- 1.200m2 em zona de construcao\n- Vista parcial para o mar\n- Viabilidade para moradia V4\n- Acesso a infraestruturas basicas\n- Documentacao totalmente em ordem\n\nSesimbra: qualidade de vida sem igual, natureza preservada, a 40km de Lisboa.\n\nInteressado? Contacte-nos em imobitc.com ou WhatsApp", hashtags: "#Sesimbra #TerrenoConstucao #ConstrucaoPropia #Arrabida #InvestimentoImobiliario #Imobit", visualNotes: "Fotos do terreno e da zona envolvente. Vista aerea se possivel.", postingTime: "19:00" },
  { dayNumber: 18, postDate: "30/03", dayOfWeek: "Segunda", pilar: "Educativo", format: "Carrossel", title: "Passo a passo: como vender a sua casa pelo melhor preco em 2026", copyText: "Quer vender a sua casa pelo maximo valor possivel? Siga estes passos:\n\n1. AVALIACAO - conhea o preco real de mercado\n2. DOCUMENTACAO - certifique-se que esta em ordem\n3. HOME STAGING - prepare a casa para as fotos\n4. FOTOGRAFIAS - qualidade faz diferenca de 10-20% no preco\n5. DIVULGACAO - multiplos canais = mais compradores\n6. NEGOCIACAO - nao aceite a primeira proposta\n7. ESCRITURA - acompanhamento ate ao fim\n\nNa Imobit fazemos tudo isto por si. Fale connosco em imobitc.com", hashtags: "#VenderCasa #DicasVenda #HomeStaging #MercadoImobiliario #MargemSul #Imobit", visualNotes: "Carrossel com 7 slides, um por passo. Icons e cores consistentes.", postingTime: "12:00" },
  { dayNumber: 19, postDate: "31/03", dayOfWeek: "Terca", pilar: "Mercado", format: "Imagem + Texto", title: "Margem Sul vs Lisboa: onde comprar casa em 2026?", copyText: "A questao que toda a gente faz: Lisboa ou Margem Sul?\n\nLisboa:\n- Preco medio: 6.059 euros/m2\n- T2 tipico: 350.000 - 450.000 euros\n- Estacionamento: quase impossivel\n\nMargem Sul:\n- Preco medio: 2.500 - 3.200 euros/m2\n- T2 tipico: 170.000 - 250.000 euros\n- Qualidade de vida muito superior\n- 20-30 minutos de Lisboa\n\nMais espaco, mais qualidade, mesmo acesso. A escolha e clara!\n\nPesquise imoveis na Margem Sul em imobitc.com", hashtags: "#MargemSulVsLisboa #ComprarCasa #Setubal #Almada #Imobit #MercadoImobiliario", visualNotes: "Comparativo visual lado a lado. Lisboa vs Margem Sul.", postingTime: "19:00" },
  { dayNumber: 20, postDate: "01/04", dayOfWeek: "Quarta", pilar: "Marca", format: "Imagem + Texto", title: "1 mes de Imobit: historias reais de familias que encontraram a casa ideal", copyText: "Em apenas 30 dias, ajudamos familias a encontrar a casa dos seus sonhos na Margem Sul.\n\nO que disseram:\n\n'Em 3 dias tinhamos 5 opcoes perfeitas para visitar' - Familia Silva, Almada\n\n'O Caique (IA) respondeu as 23h com informacao completa sobre o imovel' - Ana M., Setubal\n\n'Poupamos 3 meses de pesquisa graças a plataforma' - Ricardo e Marta, Seixal\n\nA sua historia e a proxima. Comece em imobitc.com", hashtags: "#Testemunhos #CasaIdeal #MargemSul #Imobit #Satisfacao #FamiliasFelizes", visualNotes: "Design com citacoes reais. Fotos das familias (com autorizacao) ou ilustracoes.", postingTime: "12:00" },
  { dayNumber: 21, postDate: "02/04", dayOfWeek: "Quinta", pilar: "Imoveis", format: "Carrossel", title: "3 imoveis exclusivos que acabaram de entrar no mercado", copyText: "Novidades quentes no mercado da Margem Sul!\n\nImovel 1: Moradia T4 em Barreiro - 320.000 euros\nJardim 200m2, garagem dupla, totalmente remodelada\n\nImovel 2: Apartamento T2 em Seixal - 195.000 euros\nVista para o rio, 2024, edificio moderno\n\nImovel 3: Loja com cave em Almada - 285.000 euros\nZona comercial premium, excelente rentabilidade\n\nJanela de oportunidade pequena! Contacte-nos em imobitc.com ou WhatsApp", hashtags: "#NovosImoveis #MargemSul #Barreiro #Seixal #Almada #OportunidadeUnica #Imobit", visualNotes: "1 slide por imovel com foto principal e preco destacado.", postingTime: "19:00" },
  { dayNumber: 22, postDate: "03/04", dayOfWeek: "Sexta", pilar: "Educativo", format: "Imagem + Texto", title: "Certificado Energetico: porque e tao importante na venda e compra de casa", copyText: "O certificado energetico passou de formalidade a fator decisivo de venda.\n\nPorque importa:\n- Casas classe A/B vendem por 8-15% mais\n- Compradores poupen 200-500 euros/ano em energia\n- Obrigatorio por lei para vender ou arrendar\n- Validade de 10 anos\n\nCusto: 150-400 euros (depende da area)\nTempo: 1-2 semanas\n\nValeu a pena em todas as casas que vendemos com certificado A!\n\nSaiba mais em imobitc.com", hashtags: "#CertificadoEnergetico #EficienciaEnergetica #VenderCasa #ValorImovel #Imobit", visualNotes: "Grafico de classes energeticas. Destaque para A/B. Comparativo de poupanca.", postingTime: "12:00" },
  { dayNumber: 23, postDate: "04/04", dayOfWeek: "Sabado", pilar: "Engagement", format: "Imagem + Texto", title: "Fim de semana de pesquisa: que tipo de imovel procura?", copyText: "Ajude-nos a ajuda-lo melhor!\n\nQue tipo de imovel procura na Margem Sul?\n\nA) Apartamento T2-T3 para primeira habitacao\nB) Moradia com jardim para a familia\nC) Investimento para arrendamento\nD) Terreno para construcao propria\nE) Imovel de ferias/segundaria\n\nComente abaixo e a nossa IA Caique encontra as melhores opcoes para si em imobitc.com!", hashtags: "#PesquisaImovel #MargemSul #Imobit #TipoImovel #ComprarCasa #Apartamento #Moradia", visualNotes: "Design tipo questionario visual. 5 opcoes com icones representativos.", postingTime: "11:00" },
  { dayNumber: 24, postDate: "05/04", dayOfWeek: "Domingo", pilar: "Mercado", format: "Imagem + Texto", title: "Pascoa na Margem Sul: qualidade de vida que procura em casa", copyText: "Pascoa e tempo de reflexao. E se a sua proxima casa fosse aqui?\n\nA Margem Sul oferece o que Lisboa ja nao consegue:\n\nRio a 5 minutos\nParques naturais a 15 minutos\nPraias a 20-30 minutos\nLisboa a 30 minutos\nPrecos 30-40% mais baixos\n\nA qualidade de vida que a sua familia merece esta mais perto do que pensa.\n\nComece a sua pesquisa hoje em imobitc.com", hashtags: "#QualidadeDeVida #MargemSul #Pascoa #CasaIdeal #Setubal #Sesimbra #Imobit", visualNotes: "Foto da natureza/rio da Margem Sul. Estacao primavera.", postingTime: "11:00" },
  { dayNumber: 25, postDate: "06/04", dayOfWeek: "Segunda", pilar: "Engagement", format: "Imagem + Enquete", title: "Quanto acha que custa um T2 novo em Almada? Tente adivinhar!", copyText: "Desafio imobiliario!\n\nQuanto acha que custa um apartamento T2 novo em Almada?\n\nA) 150.000 - 180.000 euros\nB) 180.000 - 220.000 euros\nC) 220.000 - 280.000 euros\nD) Mais de 280.000 euros\n\nResposta amanha! Comente a sua opcao.\n\nDica: pesquise em imobitc.com e descubra ja!", hashtags: "#Quiz #PrecosCasas #Almada #MargemSul #DesafioImobiliario #Imobit", visualNotes: "Design tipo gameshow com as 4 opcoes. Cores vibrantes.", postingTime: "11:00" },
  { dayNumber: 26, postDate: "07/04", dayOfWeek: "Terca", pilar: "Mercado", format: "Imagem + Texto", title: "Portugal: 2a maior subida de precos de casas na Uniao Europeia", copyText: "Os precos das casas em Portugal cresceram 17,7% - a 2a maior subida em toda a UE.\n\nO mercado portugues continua fortemente dinamico:\n- Procura superior a oferta\n- Investimento estrangeiro crescente\n- Incentivos governamentais\n- Juros relativamente acessiveis\n\nOportunidade ou preocupacao? Na Imobit ajudamos a tomar a melhor decisao.\n\nimobitc.com", hashtags: "#PortugalImobiliario #UniaoEuropeia #SubidaPrecos #Investimento #Imobit", visualNotes: "Mapa da UE com destaque para Portugal. Ranking das maiores subidas.", postingTime: "19:00" },
  { dayNumber: 27, postDate: "08/04", dayOfWeek: "Quarta", pilar: "Educativo", format: "Imagem + Texto", title: "3 razoes para investir em imobiliario na Margem Sul em 2026", copyText: "A Margem Sul e uma das apostas mais inteligentes para 2026:\n\n1. VALORIZACAO: +20,2% no ultimo ano (acima da media nacional)\n2. ACESSIBILIDADE: precos 30% abaixo de Lisboa com boa ligacao\n3. PROCURA: cada vez mais familias e investidores procuram esta zona\n\nBONUS: teletrabalho tornou a qualidade de vida mais importante que a proximidade ao escritorio.\n\nInvista com informacao. Pesquise em imobitc.com", hashtags: "#InvestirMargemSul #3Razoes #Imobiliario2026 #Setubal #Imobit", visualNotes: "Design com 3 icones grandes: seta para cima, preco, pessoas.", postingTime: "12:00" },
  { dayNumber: 28, postDate: "09/04", dayOfWeek: "Quinta", pilar: "Marca", format: "Imagem + Texto", title: "Fale connosco pelo WhatsApp - resposta garantida em menos de 5 minutos", copyText: "Na Imobit acreditamos que o tempo e precioso. Por isso garantimos:\n\nResposta em menos de 5 minutos\nAtendimento personalizado\nInformacao verificada e atualizada\nAcompanhamento do inicio ao fim\n\nNao perca tempo a esperar. Envie-nos uma mensagem pelo WhatsApp ou pesquise diretamente em imobitc.com\n\nA sua casa ideal esta a 5 minutos de distancia.", hashtags: "#Imobit #WhatsApp #AtendimentoRapido #ServicoPersonalizado #MargemSul", visualNotes: "Design com icone WhatsApp grande. Numero visivel. Temporizador '5 min'.", postingTime: "18:00" },
  { dayNumber: 29, postDate: "10/04", dayOfWeek: "Sexta", pilar: "Imoveis", format: "Carrossel", title: "Seixal: a zona da Margem Sul que mais cresce em 2026", copyText: "O Seixal tem vindo a afirmar-se como uma das zonas mais dinamicas da Margem Sul:\n\n- Precos ainda acessiveis comparados com Almada\n- Excelente acessibilidade (A2, comboio, autocarros)\n- Crescimento urbano com novas infraestruturas\n- Proximidade a Lisboa em menos de 30 minutos\n- Oferta diversificada: apartamentos, moradias, terrenos\n\nIdeal para familias jovens e investidores que procuram valorizacao.\n\nDescubra imoveis no Seixal em imobitc.com", hashtags: "#Seixal #MargemSul #ComprarCasa #InvestirSeixal #Imobit #Imobiliario2026", visualNotes: "Fotos do Seixal: rio, parques, zona ribeirinha. Dados de precos comparativos.", postingTime: "19:00" },
  { dayNumber: 30, postDate: "11/04", dayOfWeek: "Sabado", pilar: "Engagement", format: "Carrossel", title: "Resumo do mes: o que aconteceu no mercado imobiliario em marco 2026", copyText: "O mercado imobiliario em marco 2026 em resumo:\n\nPrecos continuam a subir (+12,2% vs 2025)\nPacote fiscal da habitacao aprovado\nIVA reduzido para 6% na construcao\nIMT Jovem atualizado para ~330 mil euros\nOferta de casas continua limitada (-13%)\nMargem Sul destaca-se com +20,2% de valorizacao\n\nAbril traz novas oportunidades. Fique atento e pesquise em imobitc.com\n\nPartilhe com quem esta a pensar comprar casa!", hashtags: "#ResumoDoMes #Marco2026 #MercadoImobiliario #Portugal #Imobit #MargemSul", visualNotes: "Carrossel resumo com 1 facto por slide. Design consistente com a marca.", postingTime: "19:00" },
];

async function publishToFacebook(post: typeof CALENDAR_POSTS[0], imageUrl?: string): Promise<string | null> {
  const accessToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  const pageId = "936061776251283";
  if (!accessToken) return null;

  const message = `${post.copyText}\n\n${post.hashtags}`;

  try {
    let endpoint = `https://graph.facebook.com/v18.0/${pageId}/feed`;
    const params: Record<string, string> = {
      message,
      access_token: accessToken,
    };

    if (imageUrl) {
      endpoint = `https://graph.facebook.com/v18.0/${pageId}/photos`;
      params.url = imageUrl;
      params.caption = message;
    }

    const body = new URLSearchParams(params).toString();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = await res.json() as any;
    if (data.id) {
      console.log(`[Editorial] Post dia ${post.dayNumber} publicado no Facebook: ${data.id}`);
      return data.id;
    }
    console.error(`[Editorial] Erro Facebook:`, data);
    return null;
  } catch (err: any) {
    console.error(`[Editorial] Erro ao publicar:`, err.message);
    return null;
  }
}

async function generatePostImage(post: typeof CALENDAR_POSTS[0]): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const pilarPrompts: Record<string, string> = {
    "Mercado": "Professional real estate market data visualization, Portugal, Setubal region, charts and graphs, modern infographic style, blue and white color scheme",
    "Educativo": "Educational real estate guide illustration, Portugal, modern minimalist design, icons and text, professional financial advice",
    "Marca": "Modern Portuguese real estate technology company, AI-powered platform, professional branding, blue and gold colors",
    "Imoveis": "Beautiful Portuguese property for sale, Margem Sul region, Setubal, modern architecture, warm lighting, real estate photography",
    "Engagement": "Engaging social media post for Portuguese real estate, colorful, vibrant, interactive design elements",
    "Noticias": "Breaking news style Portuguese real estate update, newspaper layout, bold typography, urgent feel",
  };

  const prompt = `${pilarPrompts[post.pilar || "Mercado"] || pilarPrompts["Mercado"]}, cinematic composition, National Geographic quality, 16:9 format. Subject: ${post.title}`;

  try {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "dall-e-3", prompt, n: 1, size: "1792x1024", quality: "hd", style: "natural" }),
    });
    const data = await res.json() as any;
    return data.data?.[0]?.url || null;
  } catch {
    return null;
  }
}

export async function seedEditorialCalendar(): Promise<void> {
  const existing = await db.select().from(editorialPosts).limit(1);
  if (existing.length > 0) {
    console.log(`[Editorial] Calendario ja carregado (${existing.length}+ posts)`);
    return;
  }
  console.log(`[Editorial] A carregar ${CALENDAR_POSTS.length} posts do calendario...`);
  for (const post of CALENDAR_POSTS) {
    await db.insert(editorialPosts).values({ ...post, status: "pending" });
  }
  console.log(`[Editorial] Calendario carregado com sucesso!`);
}

function parseDatePT(dateStr: string): Date {
  const [day, month] = dateStr.split("/").map(Number);
  const year = month >= 3 ? 2026 : 2026;
  return new Date(year, month - 1, day);
}

function getPortugalNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Lisbon" }));
}

const MAX_RETRY_ATTEMPTS = 3;
const retryCountMap = new Map<string, number>();

async function publishPost(post: any): Promise<void> {
  const retryCount = retryCountMap.get(post.id) || 0;
  if (retryCount >= MAX_RETRY_ATTEMPTS) {
    console.log(`[Editorial] Post dia ${post.dayNumber} atingiu max ${MAX_RETRY_ATTEMPTS} tentativas, a ignorar`);
    return;
  }
  retryCountMap.set(post.id, retryCount + 1);

  console.log(`[Editorial] A publicar: Dia ${post.dayNumber} - "${post.title}" (tentativa ${retryCount + 1})`);
  await db.update(editorialPosts).set({ status: "posting" }).where(eq(editorialPosts.id, post.id));
  try {
    let imageUrl = post.imageUrl || await generatePostImage(post as any);
    let fbId = post.facebookPostId || await publishToFacebook(post as any, imageUrl || undefined);

    if (!fbId && imageUrl) {
      console.log(`[Editorial] FB com imagem falhou, a tentar sem imagem...`);
      fbId = await publishToFacebook(post as any, undefined);
    }

    const ok = !!fbId;
    await db.update(editorialPosts).set({
      status: ok ? "posted" : "failed",
      facebookPostId: fbId || undefined,
      imageUrl: imageUrl || undefined,
      postedAt: ok ? new Date() : undefined,
      errorMessage: ok ? undefined : `FB: falhou (tentativa ${retryCount + 1}/${MAX_RETRY_ATTEMPTS})`,
    }).where(eq(editorialPosts.id, post.id));
    console.log(`[Editorial] Post dia ${post.dayNumber}: FB=${fbId ? "OK" : "FALHOU"}`);

    if (ok) {
      retryCountMap.delete(post.id);
    }
  } catch (err: any) {
    await db.update(editorialPosts).set({ status: "failed", errorMessage: `${err.message} (tentativa ${retryCount + 1}/${MAX_RETRY_ATTEMPTS})` }).where(eq(editorialPosts.id, post.id));
    console.error(`[Editorial] Erro no post ${post.dayNumber}:`, err.message);
  }
}

async function checkAndPublishPosts(): Promise<void> {
  const now = getPortugalNow();
  const todayStr = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentHour = now.getHours();
  const currentMin = now.getMinutes();
  const currentTotalMin = currentHour * 60 + currentMin;

  const pending = await db.select().from(editorialPosts)
    .where(and(eq(editorialPosts.postDate, todayStr), eq(editorialPosts.status, "pending")));

  for (const post of pending) {
    if (!post.postingTime) continue;
    const [h, m] = post.postingTime.split(":").map(Number);
    const postTotalMin = h * 60 + m;
    if (currentTotalMin >= postTotalMin && currentTotalMin <= postTotalMin + 30) {
      await publishPost(post);
    }
  }
}

async function retryFailedPosts(): Promise<void> {
  const now = getPortugalNow();
  const todayStr = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;

  const failed = await db.select().from(editorialPosts)
    .where(and(eq(editorialPosts.postDate, todayStr), eq(editorialPosts.status, "failed")));

  if (failed.length > 0) {
    console.log(`[Editorial] ${failed.length} posts falhados hoje, a tentar novamente...`);
    for (const post of failed) {
      await publishPost(post);
    }
  }
}

export async function resetFailedPosts(): Promise<number> {
  const result = await db.update(editorialPosts)
    .set({ status: "pending", errorMessage: null })
    .where(eq(editorialPosts.status, "failed"))
    .returning();
  if (result.length > 0) {
    console.log(`[Editorial] ${result.length} posts falhados resetados para pendente`);
  }
  return result.length;
}

export async function startEditorialCalendarService(): Promise<void> {
  await seedEditorialCalendar();
  console.log("[Editorial] Servico de calendario editorial iniciado");
  setInterval(checkAndPublishPosts, 60 * 1000);
  setInterval(retryFailedPosts, 30 * 60 * 1000);
  checkAndPublishPosts();
}

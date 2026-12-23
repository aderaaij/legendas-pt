import type { TargetLanguage } from "../languages";

/**
 * Language names in Portuguese, keyed by code. Capitalized for labels (study
 * card faces); `inline()` gives the lowercase form used in running text.
 */
const languageNames = {
  pt: "Português",
  es: "Espanhol",
  en: "Inglês",
};

const inline = (language: TargetLanguage) =>
  languageNames[language].toLowerCase();

const episodeCount = (n: number) =>
  `${n} ${n === 1 ? "episódio" : "episódios"}`;

/**
 * Portuguese (pt-PT) UI strings — the reference dictionary. Its shape defines
 * `Dictionary`; every other language must provide the same keys (enforced by
 * the type checker). Functions are allowed for interpolation/plurals because
 * dictionaries are imported directly (never passed as server→client props).
 */
export const pt = {
  meta: {
    title: "CENA — Aprende português com televisão",
    description:
      "Aprende português através de frases extraídas das tuas séries favoritas. Explora, estuda com repetição espaçada e exporta para Anki.",
  },
  /** Names of the content languages (a show's language, and English). */
  languageNames,
  nav: {
    library: "Biblioteca",
    toggleTheme: "Alternar direção visual",
    upload: "Carregar legendas",
    login: "Entrar",
    signup: "Criar conta",
    languageSwitch: "Mudar de língua",
  },
  footer: {
    tagline: "Aprende português com televisão",
    privacy: "Privacidade",
    terms: "Termos",
  },
  userMenu: {
    profile: "Perfil",
    upload: "Carregar legendas",
    signOut: "Terminar sessão",
  },
  watch: {
    on: (broadcaster: string) => `Ver no ${broadcaster}`,
    onSeason: (broadcaster: string, season: number) =>
      `Ver no ${broadcaster} · T${season}`,
    original: "Ver original",
  },
  common: {
    loading: "A carregar…",
    retry: "Tentar novamente",
    close: "Fechar",
    edit: "Editar",
    unknownError: "Erro desconhecido",
    backToLibrary: "Voltar à biblioteca",
    /** Noun only, for a label next to/under a number. */
    phraseNoun: (n: number): string => (n === 1 ? "frase" : "frases"),
    phraseCount: (n: number) => `${n} ${n === 1 ? "frase" : "frases"}`,
    extractionNoun: (n: number): string =>
      n === 1 ? "extração" : "extrações",
    episodeCount,
    season: (n: number) => `Temporada ${n}`,
    avatarAlt: (email: string) => `Avatar de ${email}`,
  },
  auth: {
    email: "Email",
    password: "Palavra-passe",
    submitting: "A carregar...",
    toSignup: "Ainda não tens conta? Cria uma",
    toLogin: "Já tens conta? Entra",
    checkEmail: "Verifica o teu email: enviámos-te um link de confirmação.",
    unexpectedError: "Ocorreu um erro inesperado",
  },
  home: {
    loading: "A carregar séries…",
    loadError: (message: string) =>
      `Não foi possível carregar as séries: ${message}`,
    emptyTitle: "Ainda não há séries",
    emptyBody: "Carrega legendas para começar a criar a tua biblioteca.",
    featured: "Em destaque",
    studyNow: "Estudar agora",
    rows: {
      recentTitle: "Adicionado recentemente",
      recentNote: "Atualizado esta semana",
      mostPhrases: "Mais frases para estudar",
    },
  },
  show: {
    premiere: (year: string | number) => `Estreia ${year}`,
    studyFirstEpisode: "Estudar primeiro episódio",
    episodesHeading: "Episódios",
    clickEpisodeHint: "Clica num episódio para ver as frases",
    emptyTitle: "Sem episódios",
    emptyBody: "Esta série ainda não tem episódios com frases extraídas.",
    episodeFallback: (n?: number): string =>
      n != null ? `Episódio ${n}` : "Episódio",
    notFound: {
      title: "Série não encontrada",
      body: "A série que procuras não existe ou foi removida.",
    },
    meta: {
      title: (show: string, language: TargetLanguage) =>
        `${show} — Frases em ${inline(language)}`,
      description: (show: string, language: TargetLanguage, episodes: number) =>
        `Aprende ${inline(language)} com frases de ${show}. ${episodeCount(
          episodes
        )} ${
          episodes === 1 ? "disponível" : "disponíveis"
        } com frases extraídas para estudar.`,
      ogDescription: (
        show: string,
        language: TargetLanguage,
        episodes: number
      ) =>
        `Aprende ${inline(language)} com frases de ${show}. ${episodeCount(
          episodes
        )} ${episodes === 1 ? "disponível" : "disponíveis"}.`,
    },
  },
  episode: {
    seasonEpisode: (season: number, episode: number) =>
      `Temporada ${season}, Episódio ${episode}`,
    startStudy: "Iniciar estudo",
    editEpisode: "Editar episódio",
    phrasesHeading: "Frases",
    gridView: "Grelha",
    listView: "Lista",
    noFavorites: "Ainda não há frases favoritas. Marca algumas com o coração!",
    noMatches: "Nenhuma frase corresponde aos filtros.",
    emptyTitle: "Sem frases",
    emptyBody: "Este episódio ainda não tem frases extraídas.",
    notFound: {
      title: "Episódio não encontrado",
      body: "O episódio que procuras não existe ou foi removido.",
    },
    meta: {
      title: (show: string, code: string, language: TargetLanguage) =>
        `${show} ${code} — Frases em ${inline(language)}`,
      description: ({
        show,
        language,
        season,
        episode,
        title,
      }: {
        show: string;
        language: TargetLanguage;
        season?: number;
        episode?: number;
        title?: string;
      }) =>
        `Aprende frases em ${inline(language)} de ${show}, temporada ${season}, episódio ${episode}${
          title ? ` — ${title}` : ""
        }. Cartões interativos e repetição espaçada.`,
      ogTitle: (show: string, code: string, language: TargetLanguage) =>
        `${show} ${code} — Aprende ${inline(language)}`,
      ogDescription: (show: string, code: string, language: TargetLanguage) =>
        `Frases em ${inline(language)} de ${show} ${code}`,
    },
  },
  phrase: {
    sortLabel: "Ordenar",
    sort: {
      none: "Ordem original",
      alphabetical: "A-Z",
      reverseAlphabetical: "Z-A",
      progressHigh: "Mais progresso",
      progressLow: "Menos progresso",
    },
    filterAll: "Todas",
    filterFavorites: "Favoritas",
    addFavorite: "Adicionar aos favoritos",
    removeFavorite: "Remover dos favoritos",
  },
  anki: {
    exportButton: "Exportar Anki",
    title: "Exportar frases",
    selectedOf: (selected: number, total: number) =>
      `${selected} de ${total} selecionadas`,
    selectAll: "Selecionar todas",
    clear: "Limpar",
    toAnki: "Para Anki (.txt)",
    asCsv: "Como CSV",
    empty: "Seleciona frases para exportar",
    /** Download filename prefix, followed by the phrases' language. */
    filePrefix: "frases",
  },
  study: {
    loading: "A carregar cartões…",
    noCardsTitle: "Sem cartões disponíveis",
    noCards: "Não há cartões para estudar neste momento.",
    loadFailed: "Não foi possível carregar os cartões. Tenta novamente.",
    retry: "Tentar de novo",
    completeTitle: "Sessão concluída!",
    goodJob: (episode: string) => `Bom trabalho com ${episode}`,
    statCards: "cartões",
    statAccuracy: "precisão",
    statDuration: "duração",
    saveProgressStrong: "Inicia sessão para guardar o teu progresso",
    saveProgressRest: "e obter um agendamento de repetição personalizado.",
    studyAgain: "Estudar de novo",
    sessionTitle: "Sessão de estudo",
    switchDirection: "Trocar direção (R)",
    guestFooter:
      "Inicia sessão para guardar o progresso e teres repetição espaçada personalizada.",
    cardOf: (n: number, total: number) => `Cartão ${n} de ${total}`,
    revealHint: "Clica para revelar a tradução",
    howDidItGo: "Como correu esta frase?",
    ratings: {
      again: { label: "Outra vez", hint: "Esqueci por completo" },
      hard: { label: "Difícil", hint: "Custou a lembrar" },
      good: { label: "Bom", hint: "Lembrei com esforço" },
      easy: { label: "Fácil", hint: "Lembrei logo" },
    },
    keyHintBefore: "Carrega",
    spaceKey: "Espaço",
    keyHintAfter: "ou clica no cartão para ver a resposta",
    progress: "Progresso",
    correct: "Certas",
    wrong: "Erradas",
    accuracy: "Precisão",
    /** FSRS learning states, as shown on study cards and phrase cards. */
    states: {
      new: "Nova",
      learning: "A aprender",
      review: "Revisão",
      relearning: "Reaprender",
      mastered: "Dominada",
    },
  },
  /** Episode Essentials: the short deck that prepares you to watch an episode. */
  essentials: {
    button: "Essenciais",
    buttonHint: "As expressões de que precisas para acompanhar este episódio",
    readiness: (known: number, total: number) => `${known}/${total} sabidas`,
    ready: "Pronto para ver",
    sessionTitle: "Essenciais do episódio",
    heardIn: "Ouve-se em",
    revealHint: "Clica para ver o significado",
    howDidItGo: "Já sabias esta?",
    again: { label: "Outra vez", hint: "Volta daqui a pouco" },
    gotIt: { label: "Já sei", hint: "Conta como sabida" },
    remaining: (n: number) => (n === 1 ? "Falta 1" : `Faltam ${n}`),
    alreadyKnown: (n: number) => (n === 1 ? "1 já sabida" : `${n} já sabidas`),
    completeTitle: "Pronto para ver!",
    completeBody: (episode: string) => `Já sabes todos os essenciais de ${episode}.`,
    allKnownTitle: "Já sabes tudo",
    allKnownBody: "Já sabes todos os essenciais deste episódio. Queres praticá-los outra vez?",
    practiceAll: "Praticar todos",
    statEssentials: "essenciais",
    statFirstTry: "à primeira",
  },
  /** CEFR levels (QECR) on phrase cards, and the filter by level. */
  levels: {
    label: "Nível",
    hint: "Nível estimado do QECR (A1 a C2)",
    filterLabel: "Filtrar frases por nível",
    all: "Todos",
    none: "Sem nível",
  },
  /** Requesting a series (/request). */
  requests: {
    navLink: "Pedir uma série",
    meta: {
      title: "Pedir uma série — CENA",
      description: "Pede uma série da RTP Play ou da RTVE Play para a biblioteca",
    },
    title: "Pedir uma série",
    intro:
      "Falta alguma série na biblioteca? Cola o endereço da RTP Play ou da RTVE Play. Verificamos logo se tem legendas, porque sem elas não a podemos adicionar.",
    signIn: "Inicia sessão para pedires uma série.",
    urlLabel: "Endereço da série",
    urlHint:
      "O endereço da página da série ou de um episódio, a começar por https://",
    submit: "Pedir série",
    checking: "A verificar as legendas…",
    results: {
      created: (title: string) =>
        `Pedido registado: ${title}. Vamos analisá-lo em breve.`,
      in_library: "Esta série já está na biblioteca:",
      already_requested: "Esta série já foi pedida e está à espera de análise.",
      invalid_url:
        "Este endereço não é de uma série da RTP Play nem da RTVE Play.",
      no_subtitles:
        "Esta série não tem legendas, por isso não a podemos adicionar.",
      not_found: "Não encontrámos episódios de uma série neste endereço.",
      could_not_check:
        "Não conseguimos verificar se esta série tem legendas. Tenta novamente mais tarde.",
      rate_limited: "Fizeste muitos pedidos em pouco tempo. Tenta mais tarde.",
      too_many_open:
        "Já tens vários pedidos por analisar. Espera por uma resposta antes de fazeres outro.",
      error: "Não foi possível enviar o pedido. Tenta novamente.",
    },
    mineHeading: "Os teus pedidos",
    statuses: {
      open: "À espera de análise",
      added: "Adicionada",
      dismissed: "Não aceite",
    },
  },
  /** Reader suggestions for a better translation, from the phrase cards. */
  suggestions: {
    button: "Sugerir outra tradução",
    viewOwn: "Ver a tua sugestão",
    title: "Sugerir outra tradução",
    current: "Tradução atual",
    textLabel: "A tua tradução, em inglês",
    noteLabel: "Nota (opcional)",
    notePlaceholder: "O que é que a tradução atual tem de errado?",
    submit: "Enviar sugestão",
    submitting: "A enviar…",
    sent: "Sugestão enviada. Vamos analisá-la antes de mudar a tradução.",
    errors: {
      empty: "Escreve a tua tradução.",
      tooLong: "O texto é demasiado longo.",
      unchanged: "Essa já é a tradução atual.",
      alreadyOpen: "Já tens uma sugestão por analisar para esta frase.",
      limit: "Tens muitas sugestões por analisar. Tenta de novo quando algumas tiverem resposta.",
      phraseMissing: "Esta frase já não existe. Atualiza a página.",
      failed: "Não foi possível enviar a sugestão. Tenta novamente.",
    },
  },
  /** The phrase search page (/search). */
  search: {
    title: "Pesquisar frases",
    intro: "Descobre como uma palavra ou expressão é usada nas séries.",
    label: "Palavra ou expressão, em português ou inglês",
    placeholder: "Português ou inglês…",
    idle: "Escreve uma palavra ou expressão para começar.",
    tooShort: "Escreve pelo menos duas letras.",
    loading: "A pesquisar…",
    error: "Não foi possível pesquisar. Tenta novamente.",
    empty: (query: string) => `Nenhuma frase encontrada para “${query}”.`,
    resultCount: (n: number) =>
      n === 1 ? "1 frase encontrada" : `${n} frases encontradas`,
    capped: (n: number) =>
      `A mostrar ${n} frases, mas há mais. Escreve mais para restringir a pesquisa.`,
    meta: {
      title: "Pesquisar frases — CENA",
      description:
        "Pesquisa frases em português e inglês e descobre em que episódio se ouvem.",
    },
  },
  profile: {
    title: "Perfil",
    signInTitle: "Inicia sessão para ver o teu perfil",
    signInBody: "Acompanha o teu progresso e vê estatísticas detalhadas.",
    signInHint: "Usa o menu de navegação para iniciar sessão.",
    meta: {
      title: "Perfil — CENA",
      description: "Perfil e estatísticas de aprendizagem",
    },
    stats: {
      heading: "Estatísticas de aprendizagem",
      loadError: "Não foi possível carregar as estatísticas",
      emptyTitle: "Ainda não começaste a estudar nenhuma frase.",
      emptyHint: (button: string) =>
        `Abre um episódio e carrega em "${button}" para começar!`,
      cards: {
        total: { title: "Total de cartões", description: "Frases estudadas" },
        new: { title: "Novas", description: "Ainda por aprender" },
        learning: { title: "A aprender", description: "Em aprendizagem" },
        review: { title: "Revisão", description: "Prontas para rever" },
        relearning: { title: "Reaprender", description: "Precisam de prática" },
        accuracy: { title: "Precisão", description: "Taxa de acerto" },
      },
      studyProgress: "Progresso de estudo",
      totalReviews: { title: "Total de revisões", description: "Vezes estudadas" },
      lapses: { title: "Lapsos", description: "Cartões esquecidos" },
      readyTitle: "Pronto para estudar!",
      readyBefore: "Tens",
      readyAfter: (n: number): string =>
        n === 1 ? "cartão para rever." : "cartões para rever.",
      readyHint: "Abre qualquer episódio para continuar a tua aprendizagem.",
    },
  },
};

export type Dictionary = typeof pt;

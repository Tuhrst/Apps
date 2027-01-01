import type { StudyTask, Subject } from '../types/study';
import { addDays, getTodayKey } from './dateUtils';
import { saveAttachmentBlob } from './fileStorage';

export const SAMPLE_ATTACHMENT_SUMMARY_ID = 'att-seed-resumo-funcoes';
export const SAMPLE_ATTACHMENT_SVG_ID = 'att-seed-esquema-mruv';

export function buildSeedSubjects(): Subject[] {
  return [
    { id: 'sub-mat', name: 'Matemática', color: '#3B5BDB' },
    { id: 'sub-fis', name: 'Física', color: '#0284C7' },
    { id: 'sub-qui', name: 'Química', color: '#0D9488' },
    { id: 'sub-bio', name: 'Biologia', color: '#16A34A' },
    { id: 'sub-his', name: 'História', color: '#D97706' },
    { id: 'sub-red', name: 'Redação', color: '#BE123C' },
  ];
}

export function buildSeedTasks(): StudyTask[] {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const tomorrow = addDays(today, 1);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'task-seed-1',
      date: today,
      title: 'Resolver lista de exercícios de Funções Quadráticas',
      subjectId: 'sub-mat',
      priority: 'alta',
      estimatedMinutes: 60,
      spentSeconds: 58 * 60,
      completed: true,
      tags: ['Exercícios', 'Dúvida'],
      notes: `## Resumo rápido\n- Vértice da parábola: \`Xv = -b / (2a)\` e \`Yv = -Δ / (4a)\`\n- Concavidade: \`a > 0\` voltada para cima, \`a < 0\` voltada para baixo.\n\n## Dúvidas para revisar\n- [ ] Questão 14: montagem da função a partir do gráfico deslocado.\n- [x] Conferir sinais de \`b\` na fatoração.\n\n> Atenção: sempre verificar o domínio quando o problema envolver área ou tempo (valores não negativos).`,
      attachments: [
        {
          id: SAMPLE_ATTACHMENT_SUMMARY_ID,
          name: 'resumo-funcoes-quadraticas.txt',
          type: 'text/plain',
          size: 742,
          addedAt: nowIso,
          hasLocalBlob: true,
        },
      ],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-2',
      date: today,
      title: 'Assistir aula e fichar Cinemática (MRUV)',
      subjectId: 'sub-fis',
      priority: 'alta',
      estimatedMinutes: 45,
      spentSeconds: 47 * 60,
      completed: true,
      tags: ['Teoria', 'Resumo'],
      notes: `## Equações principais\n1. \`v = v₀ + a·t\`\n2. \`s = s₀ + v₀·t + (a·t²)/2\`\n3. Torricelli: \`v² = v₀² + 2·a·Δs\`\n\nUsar Torricelli quando o enunciado não informar o tempo.`,
      attachments: [
        {
          id: SAMPLE_ATTACHMENT_SVG_ID,
          name: 'mapa-formulas-mruv.svg',
          type: 'image/svg+xml',
          size: 1640,
          addedAt: nowIso,
          hasLocalBlob: true,
        },
      ],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-3',
      date: today,
      title: 'Revisar ligações químicas (iônica, covalente e metálica)',
      subjectId: 'sub-qui',
      priority: 'media',
      estimatedMinutes: 40,
      spentSeconds: 36 * 60,
      completed: true,
      tags: ['Revisão'],
      notes: `- **Iônica:** transferência de elétrons (metal + ametal). Elevado ponto de fusão.\n- **Covalente:** compartilhamento de pares eletrônicos (ametal + ametal).\n- **Metálica:** mar de elétrons deslocalizados.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-4',
      date: today,
      title: 'Praticar 10 questões de Citologia e organelas',
      subjectId: 'sub-bio',
      priority: 'media',
      estimatedMinutes: 35,
      spentSeconds: 12 * 60,
      completed: false,
      tags: ['Exercícios'],
      notes: `Focar nas diferenças entre **Retículo Endoplasmático Liso** e **Rugoso**, e no papel do **Complexo Golgiense** na secreção celular.\n\nLink útil: [Atlas de Biologia Celular](https://pt.wikipedia.org/wiki/C%C3%A9lula)`,
      attachments: [],
      createdAt: nowIso,
    },
    {
      id: 'task-seed-5',
      date: today,
      title: 'Rascunhar introdução e dois argumentos da redação semanal',
      subjectId: 'sub-red',
      priority: 'alta',
      estimatedMinutes: 50,
      completed: false,
      tags: ['Resumo', 'Dúvida'],
      notes: `## Estrutura planejada\n- **Repertório:** Constituição de 1988 (art. 6º — direitos sociais).\n- **Tese:** definir dois eixos claros (omissão estatal e lacuna educacional).\n- [ ] Checar conectivos de transição entre D1 e D2.`,
      attachments: [],
      createdAt: nowIso,
    },
    {
      id: 'task-seed-6',
      date: yesterday,
      title: 'Leitura dirigida: Era Vargas e industrialização',
      subjectId: 'sub-his',
      priority: 'media',
      estimatedMinutes: 50,
      spentSeconds: 52 * 60,
      completed: true,
      tags: ['Teoria', 'Resumo'],
      notes: `Principais marcos: Governo Provisório (1930-34), Estado Novo (1937-45), criação da CSN e promulgação da CLT.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-7',
      date: yesterday,
      title: 'Exercícios de Trigonometria no triângulo retângulo',
      subjectId: 'sub-mat',
      priority: 'baixa',
      estimatedMinutes: 40,
      spentSeconds: 38 * 60,
      completed: true,
      tags: ['Exercícios'],
      notes: `Ângulos notáveis (30°, 45°, 60°) fixados. Acertei 9 de 10 questões.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-8',
      date: twoDaysAgo,
      title: 'Revisão de Estequiometria e rendimento de reações',
      subjectId: 'sub-qui',
      priority: 'alta',
      estimatedMinutes: 60,
      spentSeconds: 65 * 60,
      completed: true,
      tags: ['Revisão', 'Exercícios'],
      notes: `Lembrar de sempre balancear a equação antes de montar a regra de três.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-9',
      date: tomorrow,
      title: 'Resolver questões antigas de Leis de Newton',
      subjectId: 'sub-fis',
      priority: 'alta',
      estimatedMinutes: 55,
      completed: false,
      tags: ['Exercícios'],
      notes: `Priorizar plano inclinado com atrito e sistemas de blocos com polias.`,
      attachments: [],
      createdAt: nowIso,
    },
    {
      id: 'task-seed-10',
      date: tomorrow,
      title: 'Mapa mental: Fotossíntese e respiração celular',
      subjectId: 'sub-bio',
      priority: 'media',
      estimatedMinutes: 35,
      completed: false,
      tags: ['Resumo', 'Teoria'],
      notes: `Comparar fase clara vs. fase escura (ciclo de Calvin) e saldo energético de ATP.`,
      attachments: [],
      createdAt: nowIso,
    },
    {
      id: 'task-seed-11',
      date: tomorrow,
      title: 'Revisar cronologia da República Velha',
      subjectId: 'sub-his',
      priority: 'baixa',
      estimatedMinutes: 30,
      completed: false,
      tags: ['Revisão'],
      notes: `Política do café com leite, coronelismo e principais revoltas (Canudos, Contestado, Vacina).`,
      attachments: [],
      createdAt: nowIso,
    },
    {
      id: 'task-seed-12',
      date: addDays(today, -3),
      title: 'Resolução de exercícios de Óptica Geométrica',
      subjectId: 'sub-fis',
      priority: 'media',
      estimatedMinutes: 45,
      spentSeconds: 51 * 60,
      completed: true,
      tags: ['Exercícios'],
      notes: `Espelhos esféricos e equação de Gauss revisados.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-13',
      date: addDays(today, -3),
      title: 'Fichamento de Genética Mendeliana (1ª Lei)',
      subjectId: 'sub-bio',
      priority: 'alta',
      estimatedMinutes: 50,
      spentSeconds: 44 * 60,
      completed: true,
      tags: ['Teoria', 'Resumo'],
      notes: `Dominância completa, heredogramas e cruzamento-teste.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-14',
      date: addDays(today, -4),
      title: 'Lista de Progressão Aritmética e Geométrica',
      subjectId: 'sub-mat',
      priority: 'alta',
      estimatedMinutes: 60,
      spentSeconds: 72 * 60,
      completed: true,
      tags: ['Exercícios'],
      notes: `Soma da PG infinita praticada com sucesso.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-15',
      date: addDays(today, -5),
      title: 'Análise de proposta e repertórios para Redação',
      subjectId: 'sub-red',
      priority: 'media',
      estimatedMinutes: 40,
      spentSeconds: 35 * 60,
      completed: true,
      tags: ['Teoria'],
      notes: `Banco de citações sobre tecnologia e educação atualizado.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
    {
      id: 'task-seed-16',
      date: addDays(today, -6),
      title: 'Exercícios de Termoquímica e Lei de Hess',
      subjectId: 'sub-qui',
      priority: 'alta',
      estimatedMinutes: 55,
      spentSeconds: 48 * 60,
      completed: true,
      tags: ['Exercícios', 'Revisão'],
      notes: `Atenção aos sinais de entalpia ao inverter equações.`,
      attachments: [],
      createdAt: nowIso,
      completedAt: nowIso,
    },
  ];
}

export async function seedSampleAttachmentBlobs(): Promise<void> {
  const summaryText = `RESUMO — FUNÇÕES QUADRÁTICAS (2º GRAU)
========================================

Forma geral: f(x) = ax² + bx + c  (a ≠ 0)

1. Concavidade
   • a > 0 : parábola voltada para cima (valor mínimo)
   • a < 0 : parábola voltada para baixo (valor máximo)

2. Discriminante (Delta)
   Δ = b² - 4ac
   • Δ > 0 : duas raízes reais distintas
   • Δ = 0 : uma raiz real dupla
   • Δ < 0 : não possui raízes reais

3. Coordenadas do Vértice
   • Xv = -b / (2a)
   • Yv = -Δ / (4a)

4. Relações de Girard (Soma e Produto)
   • x₁ + x₂ = -b / a
   • x₁ · x₂ = c / a

Dúvida pendente:
Revisar questão 14 da lista (modelagem da receita máxima com desconto progressivo).
`;

  const diagramSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="460" viewBox="0 0 840 460">
  <rect width="840" height="460" fill="#F8FAFC"/>
  <rect x="28" y="28" width="784" height="404" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="64" y="84" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#0F172A">Mapa de Fórmulas — MRUV</text>
  <text x="64" y="110" font-family="system-ui, sans-serif" font-size="13" fill="#64748B">Movimento Retilíneo Uniformemente Variado (aceleração constante)</text>

  <line x1="64" y1="132" x2="776" y2="132" stroke="#E2E8F0" stroke-width="1"/>

  <rect x="64" y="160" width="224" height="120" rx="8" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1"/>
  <text x="84" y="192" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#0284C7">Velocidade pelo tempo</text>
  <text x="84" y="232" font-family="monospace" font-size="20" font-weight="700" fill="#0F172A">v = v₀ + a · t</text>
  <text x="84" y="260" font-family="system-ui, sans-serif" font-size="11.5" fill="#475569">Não depende da posição (Δs)</text>

  <rect x="308" y="160" width="224" height="120" rx="8" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1"/>
  <text x="328" y="192" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#0284C7">Posição pelo tempo</text>
  <text x="328" y="232" font-family="monospace" font-size="16" font-weight="700" fill="#0F172A">s = s₀ + v₀t + at²/2</text>
  <text x="328" y="260" font-family="system-ui, sans-serif" font-size="11.5" fill="#475569">Não depende de v final</text>

  <rect x="552" y="160" width="224" height="120" rx="8" fill="#EEF2FF" stroke="#A5B4FC" stroke-width="1"/>
  <text x="572" y="192" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#3B5BDB">Equação de Torricelli</text>
  <text x="572" y="232" font-family="monospace" font-size="17.5" font-weight="700" fill="#0F172A">v² = v₀² + 2 · a · Δs</text>
  <text x="572" y="260" font-family="system-ui, sans-serif" font-size="11.5" fill="#3730A3">Ideal quando falta o tempo (t)</text>

  <rect x="64" y="308" width="712" height="92" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
  <text x="84" y="338" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#0F172A">Unidades no Sistema Internacional (SI)</text>
  <text x="84" y="366" font-family="monospace" font-size="12.5" fill="#475569">s, Δs → metros (m)   |   t → segundos (s)   |   v, v₀ → m/s (÷3,6 de km/h)   |   a → m/s²</text>
  <text x="84" y="388" font-family="system-ui, sans-serif" font-size="11.5" fill="#64748B">Aceleração &gt; 0 e velocidade &gt; 0: movimento acelerado. Sinais opostos: movimento retardado.</text>
</svg>`;

  try {
    const summaryBlob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    await saveAttachmentBlob(
      SAMPLE_ATTACHMENT_SUMMARY_ID,
      'resumo-funcoes-quadraticas.txt',
      'text/plain',
      summaryBlob
    );

    const svgBlob = new Blob([diagramSvg], { type: 'image/svg+xml' });
    await saveAttachmentBlob(
      SAMPLE_ATTACHMENT_SVG_ID,
      'mapa-formulas-mruv.svg',
      'image/svg+xml',
      svgBlob
    );
  } catch {
    // Ignore if IndexedDB is blocked in private mode
  }
}

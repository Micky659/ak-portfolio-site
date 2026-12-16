// The timetable. One row per system; `slug` links to the case study in src/content/work.
export type Row = {
  no: string;
  slug: string;
  system: string;
  status: string;
  live?: boolean;
  role: string;
  signal: string;
  summary: string;
};

export const rows: Row[] = [
  {
    no: '01',
    slug: 'calibragate',
    system: 'CalibraGate',
    status: 'PyPI 0.2.0',
    role: 'Author',
    signal: 'κ 0.95',
    summary:
      'A CI gate for AI agents. It replays recorded runs offline, corrects the LLM judge with blind human labels, and returns PASS, REGRESSION or INCONCLUSIVE with a confidence interval.',
  },
  {
    no: '04',
    slug: 'agent-runtime',
    system: 'Agent runtime, DLR',
    status: 'In production',
    role: 'Lead engineer',
    signal: '24 agents',
    summary:
      'A Python orchestration runtime with plans, checkpoints, quality and human gates, replanning and tracing.',
  },
  {
    no: '02',
    slug: 'avant',
    system: 'Avant AI Platform',
    status: 'Live',
    live: true,
    role: 'Author',
    signal: 'Human gates',
    summary:
      'Agent pipelines you plan, approve and audit. A planner and a critic design the pipeline; a policy engine validates it; the approved plan runs with human gates and a citation verifier.',
  },
  {
    no: '03',
    slug: 'text-to-3d',
    system: 'Text-to-3D scenes',
    status: 'M.Sc. thesis',
    role: 'Author',
    signal: 'Grade 1.0',
    summary:
      'LLM spatial planning with a verifier, a modified MeshGPT transformer and dual-mode texturing. Scenes in 1–5 minutes with mapping-based texturing, 4–17 with diffusion; mesh inference 29–39% faster than MeshGPT.',
  },
  {
    no: '05',
    slug: 'berlin-twin',
    system: 'berlin-twin',
    status: 'Spin-off, 2026',
    role: 'Founding team',
    signal: '14 rules',
    summary:
      'Smartphone video to a 3D twin of a street, with a rule engine from Berlin street law and DIN standards that re-checks every placement.',
  },
];

export type Also = { what: string; where: string; year: string; note: string; href?: string };

export const also: Also[] = [
  {
    what: 'Station redesign kiosk',
    where: 'DLR',
    year: '2026',
    note: 'Voice to image in English, German and Hindi: Whisper, an LLM safety and prompt-rewriting layer, SDXL and FLUX with LoRA adapters, human moderation, under 8 s. Shown at IAA Hannover 2026.',
  },
  {
    what: 'Foresight pipeline',
    where: 'DLR',
    year: '2024–2026',
    note: '10 steps from news to source-cited scenarios through a co-occurrence knowledge graph (NetworkX, Louvain, PageRank) and LLM edge classification.',
  },
  {
    what: 'Source connectors and NLP',
    where: 'DLR',
    year: '2024–2026',
    note: '8 news, research and parliamentary sources, including GDELT via BigQuery, Common Crawl News, OpenAlex and Bundestag DIP. NER and Wikidata linking over a 20-year news corpus.',
  },
  {
    what: 'nordbahn-claims-agent',
    where: 'Open source',
    year: '2026',
    note: 'Three agents and three tools on a fictional rail claims desk, with 33 hard test cases. The proving ground for CalibraGate.',
    href: 'https://github.com/Micky659/nordbahn-claims-agent',
  },
  {
    what: 'Vichar',
    where: 'Open source',
    year: '2026',
    note: 'A private AI companion that runs the language model on the phone: Expo, React Native, llama.rn and on-device SQLite memory.',
    href: 'https://github.com/Micky659/Private-AI-companion-app',
  },
  {
    what: 'FSR-AI, BTU Cottbus',
    where: 'Student council',
    year: '2023–2025',
    note: 'First vice president. Hosted the university’s largest tech event in December 2024, with a live hackathon.',
  },
  {
    what: 'Earlier models',
    where: 'Open source',
    year: '2021–2023',
    note: 'GANs in PyTorch, information extraction into a Neo4j knowledge graph with spaCy, a NEAT agent for Breakout, one-shot face matching, YOLO people detection.',
    href: 'https://github.com/Micky659?tab=repositories',
  },
];

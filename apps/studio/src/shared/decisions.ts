export interface DecisionComponentLink {
  name: string;
  slug: string;
}

export interface DecisionFileLink {
  path: string;
  reason: 'Referenced in decision' | `Mentions ${string}`;
}

export interface DecisionFindingLink {
  check: string;
  file: string | null;
  message: string;
  severity: string;
  label: 'Live from last check';
}

export interface DecisionRecord {
  id: string;
  date: string;
  title: string;
  status: string;
  heading: string;
  source: string;
  line: number;
  rationale: string;
  body: string;
  components: DecisionComponentLink[];
  files: DecisionFileLink[];
  findings: DecisionFindingLink[];
}

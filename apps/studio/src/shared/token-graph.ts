export type TokenTier = 'foundation' | 'semantic' | 'component';
export type TokenMode = 'all' | 'light' | 'dark';
export type TokenEdgeKind = 'alias' | 'usage';
export type TokenIssue = 'cycle' | 'unresolved';

export interface TokenRaw {
  base?: string;
  light?: string;
  dark?: string;
}

export interface TokenResolved {
  light: string | null;
  dark: string | null;
}

export interface TokenNode {
  id: string;
  name: string;
  tier: TokenTier;
  category: string;
  raw: TokenRaw;
  resolved: TokenResolved;
  source: string;
  line: number | null;
  upstream: string[];
  downstream: string[];
  issues: TokenIssue[];
}

export interface TokenEdge {
  from: string;
  to: string;
  mode?: TokenMode;
  kind: TokenEdgeKind;
}

export interface TokenGraphSummary {
  nodes: number;
  edges: number;
  tiers: Record<TokenTier, number>;
  categories: string[];
  cycles: string[][];
  unresolved: Array<{ id: string; ref: string; mode: TokenMode }>;
}

export interface TokenGraph {
  nodes: TokenNode[];
  edges: TokenEdge[];
  summary: TokenGraphSummary;
}

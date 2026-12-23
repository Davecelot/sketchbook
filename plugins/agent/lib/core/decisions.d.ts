export interface DecisionCheck {
    allowed: boolean;
    reason?: string;
}
export declare function settledDecisions(content: string): string[];
export declare function inspectDecisionWrite(current: string, next: string): DecisionCheck;
export interface DecisionEdit {
    oldString?: string;
    newString?: string;
}
export declare function inspectDecisionEdits(current: string, edits: DecisionEdit[]): DecisionCheck;

export declare const PROTECTED_PATH_PATTERNS: readonly ["generated/**", "src/components/*/*.styles.ts", "src/index.ts", "spec/tokens/foundation/**", "spec/tokens/interface.json"];
export interface ProtectedPath {
    protected: boolean;
    pattern?: string;
}
export declare function inspectProtectedPath(root: string, target: string): ProtectedPath;
export declare function isProtectedPath(root: string, target: string): boolean;

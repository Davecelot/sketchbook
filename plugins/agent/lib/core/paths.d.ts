export declare function isWithin(root: string, target: string): boolean;
export declare function existingRealpath(path: string): string;
export declare function canonicalRoot(root: string): string;
export declare function resolveInside(root: string, target: string): string;
export declare class PathEscapeError extends Error {
    readonly target: string;
    readonly code = "SKETCHBOOK_PATH_ESCAPE";
    constructor(target: string);
}

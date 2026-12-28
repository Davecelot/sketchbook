export class Terminal {
  constructor(options?: { convertEol?: boolean; fontSize?: number; cursorBlink?: boolean });
  open(parent: HTMLElement): void;
  write(data: string): void;
  onData(handler: (data: string) => void): void;
  dispose(): void;
}

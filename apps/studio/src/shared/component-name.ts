export const COMPONENT_NAME = /^[A-Za-z][A-Za-z0-9 _-]*$/;

export function isComponentName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && trimmed.length <= 64 && COMPONENT_NAME.test(trimmed);
}

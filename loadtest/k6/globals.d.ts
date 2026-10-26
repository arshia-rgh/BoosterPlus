// Globals provided by the k6 runtime that @types/k6 does not declare.
declare const console: {
  log(...values: unknown[]): void;
  warn(...values: unknown[]): void;
  error(...values: unknown[]): void;
};

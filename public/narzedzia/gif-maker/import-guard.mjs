export function createImportGuard() {
  let generation = 0;
  return Object.freeze({
    begin() {
      generation += 1;
      return generation;
    },
    isCurrent(token) {
      return Number.isSafeInteger(token) && token === generation;
    },
  });
}

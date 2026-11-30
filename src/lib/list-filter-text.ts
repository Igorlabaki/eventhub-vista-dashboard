export function settleCommittedText<T extends { searchTerm: string; page: number }>(state: T, raw: string): T {
  const next = raw.trim();
  if (state.searchTerm === next) return state;
  return { ...state, searchTerm: next, page: 1 };
}

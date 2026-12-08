export function businessUnitDeleteBlockers(counts: {
  areas: number;
  employees: number;
}): string | null {
  const blockers = [
    counts.areas > 0 ? 'áreas' : null,
    counts.employees > 0 ? 'colaboradores' : null,
  ].filter((item): item is string => Boolean(item));
  if (blockers.length === 0) return null;
  return `No se puede eliminar la unidad de negocio porque tiene ${blockers.join(', ')}.`;
}

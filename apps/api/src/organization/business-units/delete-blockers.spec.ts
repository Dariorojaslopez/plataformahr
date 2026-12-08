import { businessUnitDeleteBlockers } from './delete-blockers';

describe('businessUnitDeleteBlockers', () => {
  it('allows delete when the unit is empty', () => {
    expect(businessUnitDeleteBlockers({ areas: 0, employees: 0 })).toBeNull();
  });

  it('lists the records that block delete', () => {
    expect(businessUnitDeleteBlockers({ areas: 2, employees: 1 })).toBe(
      'No se puede eliminar la unidad de negocio porque tiene áreas, colaboradores.',
    );
  });
});

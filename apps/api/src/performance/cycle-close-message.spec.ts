import { closeCycleBlockedMessage } from './cycle-close-message';

describe('closeCycleBlockedMessage', () => {
  it('names one active participant in Spanish', () => {
    expect(closeCycleBlockedMessage(1)).toBe(
      'No se puede cerrar el ciclo mientras 1 participante sigue activo. Calcula los resultados o exclúyelos primero.',
    );
  });

  it('names several active participants in Spanish', () => {
    expect(closeCycleBlockedMessage(5)).toContain(
      '5 participantes siguen activos',
    );
    expect(closeCycleBlockedMessage(5)).not.toMatch(/ACTIVE|Cannot close/i);
  });
});

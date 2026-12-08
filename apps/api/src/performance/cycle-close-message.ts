export function closeCycleBlockedMessage(activeParticipants: number): string {
  const who =
    activeParticipants === 1
      ? '1 participante sigue activo'
      : `${activeParticipants} participantes siguen activos`;
  return `No se puede cerrar el ciclo mientras ${who}. Calcula los resultados o exclúyelos primero.`;
}

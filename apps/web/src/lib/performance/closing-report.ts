export type ClosingReportGoal = {
  title: string;
  type: string;
  weight: string | null;
  ratings: Array<{
    type: string;
    label: string | null;
    value: number | null;
  }>;
};

export type ClosingReportInput = {
  employeeName: string;
  overallScore: string | null;
  competencyScore: string | null;
  goalsAchievement: string | null;
  goals: ClosingReportGoal[];
  competencies: Array<{ name: string; score: string }>;
  strengthsOpportunities: string;
  comments: string;
  accepted: boolean;
};

export function goalFinalScore(goal: ClosingReportGoal): string {
  const manager = goal.ratings.find((rating) => rating.type === "MANAGER");
  const self = goal.ratings.find((rating) => rating.type === "SELF");
  const row = manager ?? self ?? goal.ratings[0];
  if (!row) return "—";
  const label = row.label?.trim();
  if (label && label !== String(row.value ?? "")) return label;
  if (row.value != null) return String(row.value);
  return label || "—";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function goalItems(goals: ClosingReportGoal[]): string {
  if (goals.length === 0) return "<p>Sin objetivos en este grupo.</p>";
  return `<ul>${goals
    .map((goal) => {
      const weight = goal.weight ? ` · peso ${escapeHtml(goal.weight)}` : "";
      return `<li><strong>${escapeHtml(goal.title)}</strong>${weight} · puntaje final ${escapeHtml(goalFinalScore(goal))}</li>`;
    })
    .join("")}</ul>`;
}

export function buildClosingReportHtml(input: ClosingReportInput): string {
  const organizational = input.goals.filter((goal) => goal.type === "COMPANY");
  const individual = input.goals.filter((goal) => goal.type !== "COMPANY");
  const competencies =
    input.competencies.length === 0
      ? "<p>Sin competencias calificadas.</p>"
      : `<ul>${input.competencies
          .map(
            (item) =>
              `<li><strong>${escapeHtml(item.name)}</strong> · puntaje final ${escapeHtml(item.score || "—")}</li>`,
          )
          .join("")}</ul>`;
  const comments = input.comments.trim()
    ? `<h2>Comentarios</h2><p>${escapeHtml(input.comments.trim())}</p>`
    : "";
  return `<!doctype html><html><head><title>Resultado de evaluación</title></head><body>
    <h1>Resultado de evaluación</h1>
    <p>${escapeHtml(input.employeeName)}</p>
    <p>Resultado general: ${escapeHtml(input.overallScore ?? "—")}</p>
    <p>Competencias: ${escapeHtml(input.competencyScore ?? "—")}</p>
    <p>Objetivos: ${escapeHtml(input.goalsAchievement ?? "—")}</p>
    <h2>Objetivos organizacionales</h2>${goalItems(organizational)}
    <h2>Objetivos individuales</h2>${goalItems(individual)}
    <h2>Competencias</h2>${competencies}
    <h2>Fortalezas y oportunidades</h2><p>${escapeHtml(input.strengthsOpportunities.trim() || "—")}</p>
    ${comments}
    <p>${input.accepted ? "El colaborador aceptó los resultados obtenidos." : "Pendiente de aceptación del colaborador."}</p>
  </body></html>`;
}

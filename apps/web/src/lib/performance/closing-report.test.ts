import { describe, expect, it } from "vitest";
import {
  buildClosingReportHtml,
  goalFinalScore,
} from "@/lib/performance/closing-report";

describe("closing report", () => {
  it("uses the leader score as the final goal score", () => {
    expect(
      goalFinalScore({
        title: "Ventas",
        type: "INDIVIDUAL",
        weight: "40",
        ratings: [
          { type: "SELF", label: "80", value: 80 },
          { type: "MANAGER", label: "90", value: 90 },
        ],
      }),
    ).toBe("90");
  });

  it("splits organizational and individual goals and lists competency scores", () => {
    const html = buildClosingReportHtml({
      employeeName: "Ana Pérez",
      overallScore: "88",
      competencyScore: "4",
      goalsAchievement: "91",
      goals: [
        {
          title: "Meta compañía",
          type: "COMPANY",
          weight: "20",
          ratings: [{ type: "MANAGER", label: "Alto", value: 3 }],
        },
        {
          title: "Meta propia",
          type: "INDIVIDUAL",
          weight: "80",
          ratings: [{ type: "MANAGER", label: null, value: 95 }],
        },
      ],
      competencies: [{ name: "Liderazgo", score: "4" }],
      strengthsOpportunities: "Comunica con claridad",
      comments: "",
      accepted: true,
    });

    const org = html.indexOf("Objetivos organizacionales");
    const own = html.indexOf("Objetivos individuales");
    expect(org).toBeGreaterThan(-1);
    expect(own).toBeGreaterThan(org);
    expect(html.slice(org, own)).toContain("Meta compañía");
    expect(html.slice(own)).toContain("Meta propia");
    expect(html).toContain("Liderazgo");
    expect(html).toContain("puntaje final 4");
    expect(html).toContain("El colaborador aceptó los resultados obtenidos.");
    expect(html).not.toMatch(/plan de desarrollo|PDI/i);
    expect(html).not.toContain("<h2>Comentarios</h2>");
  });
});

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FormSelect } from "@/components/organization/form-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCompanyId } from "@/hooks/use-company-id";
import { getErrorMessage } from "@/lib/api/errors";
import { performanceApi, performanceKeys } from "@/lib/api/performance";
import {
  GOAL_PROGRESS_STATUS_LABELS,
  PDI_STATUS_LABELS,
  SCALE_KIND_LABELS,
  clampProgressPercent,
  pdiStatusFromPercent,
} from "@/lib/performance/goal-progress";
import { notifyError, notifySuccess } from "@/lib/ui/notify";
import {
  findGoalDefinitionScale,
  formatGoalTarget,
  goalTargetBounds,
  goalTargetHint,
  goalTargetPrefix,
  goalTargetStep,
  goalTargetSuffix,
  hasIndividualGoalTarget,
  isQualitativeGoalScale,
  parseGoalTargetValue,
} from "@/lib/performance/goal-target";
import type {
  GoalDefinitionGoal,
  GoalDefinitionScale,
  GoalDefinitionWorkspace,
  GoalProgressStatus,
  SaveGoalDefinitionInput,
} from "@/types/performance";

type DraftGoal = {
  key: string;
  id?: string;
  title: string;
  description: string;
  scaleId: string;
  progressStatus: GoalProgressStatus;
  targetValue: string;
  targetScaleLevelId: string;
  startDate: string;
  endDate: string;
  followUpComment: string;
  confirmClose: boolean;
  parentGoalId?: string;
  assigneeEmployeeId?: string;
};

type DraftPdi = {
  name: string;
  competencyId: string;
  actions70: string;
  actions20: string;
  actions10: string;
  observations: string;
  progressNotes: string;
  strengths: string;
  improvements: string;
  progressPercent: number;
};

function goalRowTouched(row: DraftGoal, cascade: boolean): boolean {
  return Boolean(
    row.title.trim() ||
      row.description.trim() ||
      row.scaleId ||
      row.targetValue.trim() ||
      row.targetScaleLevelId ||
      row.startDate ||
      row.endDate ||
      (cascade && (row.parentGoalId || row.assigneeEmployeeId)),
  );
}

function emptyGoal(): DraftGoal {
  return {
    key: crypto.randomUUID(),
    title: "",
    description: "",
    scaleId: "",
    progressStatus: "NOT_STARTED",
    targetValue: "",
    targetScaleLevelId: "",
    startDate: "",
    endDate: "",
    followUpComment: "",
    confirmClose: false,
  };
}

function fromApiGoal(
  goal: GoalDefinitionGoal,
  extra?: Partial<DraftGoal>,
): DraftGoal {
  return {
    key: goal.id,
    id: goal.id,
    title: goal.title,
    description: goal.description ?? "",
    scaleId: goal.scaleId ?? "",
    progressStatus: goal.progressStatus,
    targetValue: goal.targetValue ?? "",
    targetScaleLevelId: goal.targetScaleLevelId ?? "",
    startDate: goal.startDate ?? "",
    endDate: goal.endDate ?? "",
    followUpComment: goal.followUpComment ?? "",
    confirmClose: Boolean(goal.closedInFollowUp),
    ...extra,
  };
}

function draftsFromWorkspace(data: GoalDefinitionWorkspace) {
  return {
    individual: data.individualGoals.map((goal) => fromApiGoal(goal)),
    cascaded: data.cascadedGoals.map((goal) =>
      fromApiGoal(goal, {
        parentGoalId: goal.parentGoalId ?? "",
        assigneeEmployeeId: goal.assignee?.id ?? "",
      }),
    ),
    pdi: data.pdi
      ? {
          name: data.pdi.name,
          competencyId: data.pdi.competencyId ?? "",
          actions70: data.pdi.actions70 ?? "",
          actions20: data.pdi.actions20 ?? "",
          actions10: data.pdi.actions10 ?? "",
          observations: data.pdi.observations ?? "",
          progressNotes: data.pdi.progressNotes ?? "",
          strengths: data.pdi.strengths ?? "",
          improvements: data.pdi.improvements ?? "",
          progressPercent: data.pdi.progressPercent,
        }
      : emptyPdi(),
  };
}

function emptyPdi(): DraftPdi {
  return {
    name: "",
    competencyId: "",
    actions70: "",
    actions20: "",
    actions10: "",
    observations: "",
    progressNotes: "",
    strengths: "",
    improvements: "",
    progressPercent: 0,
  };
}

export function GoalDefinitionForm({
  cycleId,
  followUpMode = false,
  forceReadOnly = false,
  pdiOnly = false,
}: {
  cycleId: string;
  followUpMode?: boolean;
  forceReadOnly?: boolean;
  pdiOnly?: boolean;
}) {
  const companyId = useCompanyId();
  const query = useQuery({
    queryKey: performanceKeys.goalDefinition(companyId, cycleId),
    queryFn: () => performanceApi.getGoalDefinition(cycleId),
  });

  if (query.isLoading) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="No se pudo cargar la definición de objetivos"
        description={getErrorMessage(query.error, "Error al cargar.")}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data.cycle.goalCycleId) {
    return (
      <p className="text-sm text-muted-foreground">
        Este ciclo no tiene un periodo de objetivos vinculado.
      </p>
    );
  }

  return (
    <GoalDefinitionFormBody
      key={cycleId}
      cycleId={cycleId}
      followUpMode={followUpMode}
      forceReadOnly={forceReadOnly}
      pdiOnly={pdiOnly}
      data={query.data}
    />
  );
}

function GoalDefinitionFormBody({
  cycleId,
  followUpMode = false,
  forceReadOnly = false,
  pdiOnly = false,
  data,
}: {
  cycleId: string;
  followUpMode?: boolean;
  forceReadOnly?: boolean;
  pdiOnly?: boolean;
  data: GoalDefinitionWorkspace;
}) {
  const companyId = useCompanyId();
  const queryClient = useQueryClient();
  const initial = draftsFromWorkspace(data);
  const [individual, setIndividual] = useState(initial.individual);
  const [cascaded, setCascaded] = useState(initial.cascaded);
  const [pdi, setPdi] = useState(initial.pdi);
  const [followUpDate, setFollowUpDate] = useState(data.followUpDate ?? "");
  const returnedForEdit =
    data.reviewStatus === "REJECTED" && !data.submittedAt;
  const structureEditable =
    (Boolean(data.editable) && !forceReadOnly) || returnedForEdit;
  const progressEditable =
    Boolean(data?.progressEditable || data?.editable) &&
    !forceReadOnly &&
    !pdiOnly &&
    !data.followUpLocked;
  const pdiEditable = !forceReadOnly;
  const canAddFinished =
    Boolean(followUpMode && data?.canAddFinishedGoal) && !forceReadOnly;
  const readOnly = !structureEditable && !progressEditable && !pdiEditable;
  const [editComment, setEditComment] = useState("");

  function applyWorkspace(workspace: GoalDefinitionWorkspace) {
    const next = draftsFromWorkspace(workspace);
    setIndividual(next.individual);
    setCascaded(next.cascaded);
    setPdi(next.pdi);
    queryClient.setQueryData(
      performanceKeys.goalDefinition(companyId, cycleId),
      workspace,
    );
  }

  const saveMutation = useMutation({
    mutationFn: (body: SaveGoalDefinitionInput) =>
      performanceApi.saveGoalDefinition(cycleId, body),
    onSuccess: async (workspace) => {
      applyWorkspace(workspace);
      notifySuccess("Definición guardada");
      await queryClient.invalidateQueries({
        queryKey: performanceKeys.goalDefinition(companyId, cycleId),
      });
    },
    onError: (error) => notifyError(error, "No se pudo guardar la definición."),
  });

  const submitMutation = useMutation({
    mutationFn: (body: SaveGoalDefinitionInput) =>
      performanceApi.submitGoalDefinition(cycleId, body),
    onSuccess: async (workspace) => {
      applyWorkspace(workspace);
      notifySuccess("Definición enviada a aprobación");
      await queryClient.invalidateQueries({
        queryKey: performanceKeys.goalDefinition(companyId, cycleId),
      });
    },
    onError: (error) =>
      notifyError(error, "No se pudo enviar la definición a aprobación."),
  });

  const suggestMutation = useMutation({
    mutationFn: () =>
      performanceApi.suggestGoalPdi(cycleId, {
        individualGoals: individual
          .filter((row) => row.title.trim())
          .map((row) => ({
            title: row.title.trim(),
            description: row.description.trim() || null,
          })),
        cascadedGoals: cascaded
          .filter((row) => row.title.trim())
          .map((row) => ({
            title: row.title.trim(),
            description: row.description.trim() || null,
          })),
      }),
    onSuccess: (suggestion) => {
      setPdi((current) => ({
        ...current,
        name: suggestion.name || current.name,
        competencyId: suggestion.competencyId ?? "",
        actions70: suggestion.actions70,
        actions20: suggestion.actions20,
        actions10: suggestion.actions10,
        observations: suggestion.observations,
      }));
      notifySuccess("Revisa la sugerencia y guarda si te sirve.");
    },
    onError: (error) =>
      notifyError(error, "No se pudo generar el PDI."),
  });

  const requestEditMutation = useMutation({
    mutationFn: () => performanceApi.requestGoalEdit(cycleId, editComment),
    onSuccess: async () => {
      notifySuccess("Solicitud enviada a tu líder");
      setEditComment("");
      await queryClient.invalidateQueries({
        queryKey: performanceKeys.goalDefinition(companyId, cycleId),
      });
    },
    onError: (error) =>
      notifyError(error, "No se pudo solicitar la edición."),
  });

  const scaleOptions = data.scales.map((scale) => ({
    value: scale.id,
    label: `${scale.name} (${SCALE_KIND_LABELS[scale.kind]})`,
  }));
  const orgOptions = data.organizationalGoals.map((goal) => ({
    value: goal.id,
    label: goal.title,
  }));
  const reportOptions = data.directReports.map((row) => ({
    value: row.id,
    label: `${row.firstName} ${row.lastName}`.trim(),
  }));
  const statusOptions = (
    Object.keys(GOAL_PROGRESS_STATUS_LABELS) as GoalProgressStatus[]
  ).map((value) => ({
    value,
    label: GOAL_PROGRESS_STATUS_LABELS[value],
  }));

  function validate(strict: boolean): string | null {
    const own = individual.filter((row) => goalRowTouched(row, false));
    const extra = cascaded.filter((row) => goalRowTouched(row, true));
    if (own.some((row) => !row.title.trim())) {
      return "Cada objetivo individual necesita un título para guardarse.";
    }
    if (
      extra.some(
        (row) => !row.title.trim() || !row.parentGoalId || !row.assigneeEmployeeId,
      )
    ) {
      return "Cada acción cascadeada necesita título, objetivo origen y colaborador.";
    }
    if (
      data?.cycle.maxObjectives != null &&
      own.length > data.cycle.maxObjectives
    ) {
      return `El máximo de objetivos individuales es ${data.cycle.maxObjectives}.`;
    }
    if (
      own.some(
        (row) =>
          row.startDate &&
          row.endDate &&
          row.startDate > row.endDate,
      )
    ) {
      return "La fecha de inicio no puede ser posterior a la fecha fin.";
    }
    if (!strict) return null;
    if (own.some((row) => !row.startDate || !row.endDate)) {
      return "Cada objetivo individual necesita fecha de inicio y fecha fin.";
    }
    if (
      own.some((row) => {
        const scale = findGoalDefinitionScale(data.scales, row.scaleId);
        return (
          !row.scaleId ||
          !hasIndividualGoalTarget(scale, row.targetValue, row.targetScaleLevelId)
        );
      })
    ) {
      return "Para enviar a aprobación, cada objetivo individual necesita escala y meta.";
    }
    if (extra.some((row) => !row.scaleId)) {
      return "Para enviar a aprobación, cada acción cascadeada necesita una escala.";
    }
    return null;
  }

  function draftPayload(): SaveGoalDefinitionInput {
    const body = buildPayload(
      individual.filter((row) => goalRowTouched(row, false)),
      cascaded.filter((row) => goalRowTouched(row, true)),
      pdi,
    );
    if (followUpMode && !pdiOnly && !data.followUpLocked) {
      body.followUpDate = followUpDate || null;
      body.lockFollowUp = true;
    }
    return body;
  }

  function handleSave() {
    if (followUpMode && !pdiOnly && !data.followUpLocked && !followUpDate) {
      notifyError(
        new Error("Selecciona la fecha del seguimiento."),
        "Selecciona la fecha del seguimiento.",
      );
      return;
    }
    const message = pdiOnly ? null : validate(false);
    if (message) {
      notifyError(new Error(message), message);
      return;
    }
    saveMutation.mutate(draftPayload());
  }

  function handleSubmit() {
    const message = validate(true);
    if (message) {
      notifyError(new Error(message), message);
      return;
    }
    submitMutation.mutate(draftPayload());
  }

  return (
    <div className="space-y-6">
      {pdiOnly ? (
        <p className="text-sm text-muted-foreground">
          El plan de desarrollo sigue editable en esta fase.
        </p>
      ) : data.submittedAt ? (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          {data.reviewStatus === "APPROVED"
            ? "Tu líder aprobó los objetivos. Quedaron bloqueados. El plan de desarrollo sigue editable."
            : "Definición enviada a aprobación. Los objetivos quedaron bloqueados. El plan de desarrollo sigue editable."}
          {data.followUpLocked
            ? ` El seguimiento quedó registrado${data.followUpDate ? ` el ${data.followUpDate}` : ""} y quedó bloqueado.`
            : progressEditable
              ? " Puedes actualizar el estado de avance en el seguimiento."
              : null}
        </p>
      ) : data.reviewStatus === "REJECTED" ? (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          Tu líder rechazó la definición
          {data.reviewComment ? `: ${data.reviewComment}` : "."} Corrige los
          objetivos y vuelve a enviarlos.
        </p>
      ) : structureEditable ? (
        <p className="text-sm text-muted-foreground">
          Define tus objetivos individuales. Guarda el avance o envía a
          aprobación para bloquear la edición.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Esta fase es de solo lectura.
        </p>
      )}

      {followUpMode && !pdiOnly ? (
        <div className="space-y-2">
          <Label htmlFor="follow-up-date">Fecha del seguimiento</Label>
          <Input
            id="follow-up-date"
            type="date"
            value={followUpDate}
            disabled={Boolean(data.followUpLocked)}
            onChange={(event) => setFollowUpDate(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Al guardar, el seguimiento queda bloqueado. El plan de desarrollo
            sigue editable.
          </p>
        </div>
      ) : null}

      {!pdiOnly && data.organizationalGoals.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Objetivos organizacionales</h3>
          <p className="text-xs text-muted-foreground">
            Solo consulta. No se editan en esta fase.
          </p>
          <ul className="space-y-2">
            {data.organizationalGoals.map((goal) => (
              <li
                key={goal.id}
                className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm"
              >
                <p className="font-medium">{goal.title}</p>
                {goal.description ? (
                  <p className="text-muted-foreground">{goal.description}</p>
                ) : null}
                {goal.areaName ? (
                  <p className="text-xs text-muted-foreground">{goal.areaName}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!pdiOnly && data.assignedFromCascade.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Objetivos asignados</h3>
          <p className="text-xs text-muted-foreground">
            Acciones que tu líder cascadeó hacia ti.
          </p>
          <ul className="space-y-2">
            {data.assignedFromCascade.map((goal) => {
              const assignedTarget = formatGoalTarget({
                targetValue: goal.targetValue,
                targetScaleLevel: goal.targetScaleLevel,
                scale: goal.scale,
              });
              return (
              <li
                key={goal.id}
                className="rounded-lg border border-border px-3 py-2 text-sm"
              >
                <p className="font-medium">{goal.title}</p>
                {goal.parentGoalTitle ? (
                  <p className="text-xs text-muted-foreground">
                    Origen: {goal.parentGoalTitle}
                  </p>
                ) : null}
                {assignedTarget ? (
                  <p className="text-xs text-muted-foreground">
                    Meta: {assignedTarget}
                  </p>
                ) : null}
                <Badge variant="outline" className="mt-1">
                  {GOAL_PROGRESS_STATUS_LABELS[goal.progressStatus]}
                </Badge>
              </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {!pdiOnly ? (
      <>
      <GoalDraftList
        title="Objetivos individuales"
        description="Crea los objetivos propios de este ciclo."
        rows={individual}
        onChange={setIndividual}
        structureEditable={structureEditable}
        progressEditable={progressEditable}
        allowAdd={structureEditable || canAddFinished}
        scaleOptions={scaleOptions}
        statusOptions={statusOptions}
        scales={data.scales}
        showTarget
        followUpMode={followUpMode}
        unlockedGoalIds={data.unlockedGoalIds ?? []}
        onAdd={() => setIndividual((rows) => [...rows, emptyGoal()])}
        addLabel="Agregar objetivo individual"
      />

      {data.cascadeEnabled ? (
        <GoalDraftList
          title="Cascadeo a colaboradores"
          description="Asigna una acción de un objetivo organizacional a un reporte directo. Para esa persona aparecerá como objetivo asignado."
          rows={cascaded}
          onChange={setCascaded}
          structureEditable={structureEditable}
          progressEditable={progressEditable}
          scaleOptions={scaleOptions}
          statusOptions={statusOptions}
          scales={data.scales}
          orgOptions={orgOptions}
          reportOptions={reportOptions}
          onAdd={() =>
            setCascaded((rows) => [
              ...rows,
              {
                ...emptyGoal(),
                parentGoalId: orgOptions[0]?.value ?? "",
                assigneeEmployeeId: "",
              },
            ])
          }
          addLabel="Agregar acción cascadeada"
          cascade
        />
      ) : null}
      </>
      ) : null}

      {structureEditable ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => suggestMutation.mutate()}
            disabled={suggestMutation.isPending}
          >
            {suggestMutation.isPending
              ? "Generando el PDI…"
              : "Sugerir PDI con Gemini"}
          </Button>
        </div>
      ) : null}
      <PdiFields
        pdi={pdi}
        onChange={setPdi}
        competencies={data.competencies}
        structureEditable={structureEditable}
        progressEditable={progressEditable}
        pdiEditable={pdiEditable}
        followUpMode={followUpMode}
        showNotes={followUpMode || pdiOnly}
      />

      {readOnly ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleSave}
            disabled={saveMutation.isPending || submitMutation.isPending}
          >
            Guardar
          </Button>
          {structureEditable ? (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={saveMutation.isPending || submitMutation.isPending}
            >
              Enviar a aprobación
            </Button>
          ) : null}
        </div>
      )}

      {followUpMode && !pdiOnly && data.canRequestEdit ? (
        <div className="space-y-2 rounded-lg border border-border p-4">
          <Label htmlFor="edit-request">Solicitar edición al líder</Label>
          <p className="text-sm text-muted-foreground">
            Si requieres editar tus objetivos luego de la aprobación debes
            pedir aprobación a tu líder.
          </p>
          <Textarea
            id="edit-request"
            value={editComment}
            rows={3}
            onChange={(event) => setEditComment(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => requestEditMutation.mutate()}
            disabled={requestEditMutation.isPending}
          >
            Solicitar modificación
          </Button>
        </div>
      ) : null}
      {!pdiOnly && data.pendingEditRequest ? (
        <p className="text-sm text-muted-foreground">
          Solicitud de edición pendiente de tu líder.
        </p>
      ) : null}
    </div>
  );
}

function GoalDraftList({
  title,
  description,
  rows,
  onChange,
  structureEditable,
  progressEditable,
  scaleOptions,
  statusOptions,
  scales = [],
  showTarget = false,
  orgOptions,
  reportOptions,
  onAdd,
  addLabel,
  cascade = false,
  allowAdd,
  followUpMode = false,
  unlockedGoalIds = [],
}: {
  title: string;
  description: string;
  rows: DraftGoal[];
  onChange: (rows: DraftGoal[]) => void;
  structureEditable: boolean;
  progressEditable: boolean;
  allowAdd?: boolean;
  scaleOptions: Array<{ value: string; label: string }>;
  statusOptions: Array<{ value: string; label: string }>;
  scales?: GoalDefinitionScale[];
  showTarget?: boolean;
  orgOptions?: Array<{ value: string; label: string }>;
  reportOptions?: Array<{ value: string; label: string }>;
  onAdd: () => void;
  addLabel: string;
  cascade?: boolean;
  followUpMode?: boolean;
  unlockedGoalIds?: string[];
}) {
  function patch(key: string, next: Partial<DraftGoal>) {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...next } : row)));
  }
  const canAdd = allowAdd ?? structureEditable;
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const previousCount = useRef(rows.length);
  useEffect(() => {
    if (rows.length > previousCount.current) {
      setEditingKey(rows[rows.length - 1]?.key ?? null);
    }
    previousCount.current = rows.length;
  }, [rows]);
  const editing = rows.find((row) => row.key === editingKey) ?? null;

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aún no hay objetivos.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Escala</TableHead>
                {showTarget ? <TableHead>Meta</TableHead> : null}
                {cascade ? <TableHead>Colaborador</TableHead> : null}
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const rowStructure =
                  structureEditable ||
                  !row.id ||
                  unlockedGoalIds.includes(row.id);
                const scale = findGoalDefinitionScale(scales, row.scaleId);
                const target = formatGoalTarget({
                  targetValue: row.targetValue || null,
                  targetScaleLevel:
                    scale?.levels?.find(
                      (level) => level.id === row.targetScaleLevelId,
                    ) ?? null,
                  scale,
                });
                const assignee =
                  reportOptions?.find(
                    (option) => option.value === row.assigneeEmployeeId,
                  )?.label ?? "—";
                return (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium">
                      {row.title.trim() || "Sin título"}
                    </TableCell>
                    <TableCell>{scale?.name ?? "—"}</TableCell>
                    {showTarget ? <TableCell>{target || "—"}</TableCell> : null}
                    {cascade ? <TableCell>{assignee}</TableCell> : null}
                    <TableCell>
                      {GOAL_PROGRESS_STATUS_LABELS[row.progressStatus]}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setEditingKey((current) =>
                              current === row.key ? null : row.key,
                            )
                          }
                        >
                          {editingKey === row.key ? "Cerrar" : "Editar"}
                        </Button>
                        {rowStructure ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              onChange(
                                rows.filter((item) => item.key !== row.key),
                              );
                              if (editingKey === row.key) setEditingKey(null);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                            Quitar
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {editing ? (
        <div className="space-y-3 rounded-lg border border-border p-4">
          <p className="text-sm font-medium">
            {editing.title.trim() || "Nuevo objetivo"}
          </p>
          {(() => {
            const row = editing;
            const rowStructure =
              structureEditable ||
              !row.id ||
              unlockedGoalIds.includes(row.id);
            return (
            <>
              <div className="space-y-2">
                <Label htmlFor={`goal-title-${row.key}`}>Título</Label>
                <Input
                  id={`goal-title-${row.key}`}
                  value={row.title}
                  disabled={!rowStructure}
                  onChange={(event) =>
                    patch(row.key, { title: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`goal-desc-${row.key}`}>Descripción</Label>
                <Textarea
                  id={`goal-desc-${row.key}`}
                  value={row.description}
                  disabled={!rowStructure}
                  rows={2}
                  onChange={(event) =>
                    patch(row.key, { description: event.target.value })
                  }
                />
              </div>
              {!cascade ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`goal-start-${row.key}`}>Fecha de inicio</Label>
                    <Input
                      id={`goal-start-${row.key}`}
                      type="date"
                      value={row.startDate}
                      disabled={!rowStructure}
                      onChange={(event) =>
                        patch(row.key, { startDate: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`goal-end-${row.key}`}>Fecha fin</Label>
                    <Input
                      id={`goal-end-${row.key}`}
                      type="date"
                      value={row.endDate}
                      disabled={!rowStructure}
                      onChange={(event) =>
                        patch(row.key, { endDate: event.target.value })
                      }
                    />
                  </div>
                </div>
              ) : null}
              {followUpMode && row.endDate && row.endDate < new Date().toISOString().slice(0, 10) ? (
                <div className="space-y-2">
                  <Label htmlFor={`goal-follow-${row.key}`}>
                    Comentario de cierre
                  </Label>
                  <Textarea
                    id={`goal-follow-${row.key}`}
                    value={row.followUpComment}
                    rows={2}
                    onChange={(event) =>
                      patch(row.key, { followUpComment: event.target.value })
                    }
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={row.confirmClose}
                      onChange={(event) =>
                        patch(row.key, { confirmClose: event.target.checked })
                      }
                    />
                    Confirmo el cierre de este objetivo
                  </label>
                </div>
              ) : null}
              {cascade ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormSelect
                    id={`goal-parent-${row.key}`}
                    label="Objetivo organizacional"
                    value={row.parentGoalId ?? ""}
                    onChange={(value) => patch(row.key, { parentGoalId: value })}
                    options={orgOptions ?? []}
                    disabled={!rowStructure}
                    required
                  />
                  <FormSelect
                    id={`goal-assignee-${row.key}`}
                    label="Colaborador (reporte directo)"
                    value={row.assigneeEmployeeId ?? ""}
                    onChange={(value) =>
                      patch(row.key, { assigneeEmployeeId: value })
                    }
                    options={reportOptions ?? []}
                    disabled={!rowStructure}
                    required
                    placeholder="Seleccionar colaborador"
                  />
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <FormSelect
                  id={`goal-scale-${row.key}`}
                  label="Escala de evaluación"
                  value={row.scaleId}
                  onChange={(value) =>
                    patch(row.key, {
                      scaleId: value,
                      targetValue: "",
                      targetScaleLevelId: "",
                    })
                  }
                  options={scaleOptions}
                  disabled={!rowStructure}
                  required
                />
                <FormSelect
                  id={`goal-status-${row.key}`}
                  label="Estado"
                  value={row.progressStatus}
                  onChange={(value) =>
                    patch(row.key, {
                      progressStatus: value as GoalProgressStatus,
                    })
                  }
                  options={statusOptions}
                  disabled={!progressEditable}
                />
              </div>
              {showTarget ? (
                <GoalTargetField
                  row={row}
                  scale={findGoalDefinitionScale(scales, row.scaleId)}
                  disabled={!rowStructure}
                  onChange={(next) => patch(row.key, next)}
                />
              ) : null}
            </>
            );
          })()}
        </div>
      ) : null}
      {canAdd ? (
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus className="h-4 w-4" />
          {addLabel}
        </Button>
      ) : null}
    </section>
  );
}

function GoalTargetField({
  row,
  scale,
  disabled,
  onChange,
}: {
  row: DraftGoal;
  scale: GoalDefinitionScale | undefined;
  disabled: boolean;
  onChange: (next: Partial<DraftGoal>) => void;
}) {
  const qualitative = isQualitativeGoalScale(scale) && Boolean(scale);
  const prefix = goalTargetPrefix(scale);
  const suffix = goalTargetSuffix(scale);
  const bounds = goalTargetBounds(scale);
  const hint = goalTargetHint(scale);

  if (qualitative && scale) {
    return (
      <FormSelect
        id={`goal-target-${row.key}`}
        label="Meta"
        value={row.targetScaleLevelId}
        onChange={(value) => onChange({ targetScaleLevelId: value })}
        options={(scale.levels ?? []).map((level) => ({
          value: level.id,
          label: level.label,
        }))}
        disabled={disabled}
        required
        placeholder="Seleccionar nivel"
        hint={hint}
      />
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`goal-target-${row.key}`}>Meta *</Label>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
            {prefix}
          </span>
        ) : null}
        <Input
          id={`goal-target-${row.key}`}
          type="number"
          inputMode="decimal"
          value={row.targetValue}
          disabled={disabled || !scale}
          min={bounds.min}
          max={bounds.max}
          step={goalTargetStep(scale)}
          placeholder={scale ? undefined : "Selecciona una escala"}
          className={prefix ? "pl-14" : suffix ? "pr-10" : undefined}
          onChange={(event) => onChange({ targetValue: event.target.value })}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function PdiFields({
  pdi,
  onChange,
  competencies,
  structureEditable,
  progressEditable,
  pdiEditable,
  followUpMode = false,
  showNotes = false,
}: {
  pdi: DraftPdi;
  onChange: (next: DraftPdi) => void;
  competencies: GoalDefinitionWorkspace["competencies"];
  structureEditable: boolean;
  progressEditable: boolean;
  pdiEditable?: boolean;
  followUpMode?: boolean;
  showNotes?: boolean;
}) {
  const status = pdiStatusFromPercent(pdi.progressPercent);
  const percent = clampProgressPercent(pdi.progressPercent);
  const bodyEditable = pdiEditable ?? structureEditable;
  const progressOpen = bodyEditable || progressEditable;

  return (
    <section className="space-y-4 rounded-lg border border-border p-4">
      <div>
        <h3 className="text-sm font-semibold">
          Plan de desarrollo individual (PDI)
        </h3>
        <p className="text-xs text-muted-foreground">
          Acciones 70-20-10 y avance del plan. El slider define el estado.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="pdi-name">Nombre del plan de desarrollo individual</Label>
        <Input
          id="pdi-name"
          value={pdi.name}
          disabled={!bodyEditable}
          onChange={(event) => onChange({ ...pdi, name: event.target.value })}
        />
      </div>
      <FormSelect
        id="pdi-competency"
        label="Competencia a desarrollar"
        value={pdi.competencyId}
        onChange={(value) => onChange({ ...pdi, competencyId: value })}
        options={competencies.map((item) => ({
          value: item.id,
          label: item.name,
        }))}
        allowEmpty
        emptyLabel="Ninguna"
        disabled={!bodyEditable}
      />
      <div className="space-y-2">
        <Label htmlFor="pdi-70">Acciones del 70 (experiencia)</Label>
        <Textarea
          id="pdi-70"
          value={pdi.actions70}
          disabled={!bodyEditable}
          rows={3}
          onChange={(event) =>
            onChange({ ...pdi, actions70: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pdi-20">Acciones del 20 (exposición)</Label>
        <Textarea
          id="pdi-20"
          value={pdi.actions20}
          disabled={!bodyEditable}
          rows={3}
          onChange={(event) =>
            onChange({ ...pdi, actions20: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pdi-10">Acciones del 10 (formación)</Label>
        <Textarea
          id="pdi-10"
          value={pdi.actions10}
          disabled={!bodyEditable}
          rows={3}
          onChange={(event) =>
            onChange({ ...pdi, actions10: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pdi-obs">Observaciones generales</Label>
        <Textarea
          id="pdi-obs"
          value={pdi.observations}
          disabled={!bodyEditable}
          rows={3}
          onChange={(event) =>
            onChange({ ...pdi, observations: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="pdi-progress">Avance del plan</Label>
          <Badge variant="outline">{PDI_STATUS_LABELS[status]}</Badge>
        </div>
        <input
          id="pdi-progress"
          type="range"
          min={0}
          max={100}
          value={percent}
          disabled={!progressOpen}
          onChange={(event) =>
            onChange({
              ...pdi,
              progressPercent: Number(event.target.value),
            })
          }
          className="h-2 w-full cursor-pointer appearance-none rounded-full"
          style={{
            background: `linear-gradient(to right, #dc2626 0%, #eab308 50%, #16a34a 100%)`,
          }}
        />
        <p className="text-xs text-muted-foreground tabular-nums">
          {percent}% · Inicio: No iniciado · Con avance: En proceso · Final:
          Completado
        </p>
      </div>
      {followUpMode || showNotes ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="pdi-notes">Avances</Label>
            <Textarea
              id="pdi-notes"
              value={pdi.progressNotes}
              disabled={!progressOpen}
              rows={3}
              onChange={(event) =>
                onChange({ ...pdi, progressNotes: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pdi-strengths">Fortalezas</Label>
            <Textarea
              id="pdi-strengths"
              value={pdi.strengths}
              disabled={!progressOpen}
              rows={3}
              onChange={(event) =>
                onChange({ ...pdi, strengths: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pdi-improvements">Oportunidades de mejora</Label>
            <Textarea
              id="pdi-improvements"
              value={pdi.improvements}
              disabled={!progressOpen}
              rows={3}
              onChange={(event) =>
                onChange({ ...pdi, improvements: event.target.value })
              }
            />
          </div>
        </>
      ) : null}
    </section>
  );
}

function buildPayload(
  individual: DraftGoal[],
  cascaded: DraftGoal[],
  pdi: DraftPdi,
): SaveGoalDefinitionInput {
  const body: SaveGoalDefinitionInput = {
    individualGoals: individual.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      title: row.title.trim(),
      description: row.description.trim() || null,
      scaleId: row.scaleId || null,
      progressStatus: row.progressStatus,
      targetValue: parseGoalTargetValue(row.targetValue),
      targetScaleLevelId: row.targetScaleLevelId || null,
      startDate: row.startDate || null,
      endDate: row.endDate || null,
      followUpComment: row.followUpComment || null,
      confirmClose: row.confirmClose,
    })),
    cascadedGoals: cascaded.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      title: row.title.trim(),
      description: row.description.trim() || null,
      scaleId: row.scaleId || null,
      progressStatus: row.progressStatus,
      parentGoalId: row.parentGoalId ?? "",
      assigneeEmployeeId: row.assigneeEmployeeId ?? "",
    })),
  };
  if (pdi.name.trim()) {
    body.pdi = {
      name: pdi.name.trim(),
      competencyId: pdi.competencyId || null,
      actions70: pdi.actions70.trim() || null,
      actions20: pdi.actions20.trim() || null,
      actions10: pdi.actions10.trim() || null,
      observations: pdi.observations.trim() || null,
      progressNotes: pdi.progressNotes.trim() || null,
      strengths: pdi.strengths.trim() || null,
      improvements: pdi.improvements.trim() || null,
      progressPercent: clampProgressPercent(pdi.progressPercent),
    };
  }
  return body;
}

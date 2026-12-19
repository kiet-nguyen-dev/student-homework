import { promises as fs } from "fs";
import path from "path";
import type { AssignmentDocument } from "@/lib/assignment-types";
import { computeExamMaxScore } from "@/lib/grading";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

const ASSIGNMENTS_DIR = path.join(process.cwd(), "assignments");

function useDatabase(): boolean {
  if (canUseDatabase()) return true;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Supabase must be configured in production. Local JSON assignment storage is disabled.",
    );
  }
  return false;
}

function asDocument(value: unknown, maxScore?: number): AssignmentDocument | null {
  if (!value || typeof value !== "object") return null;
  const doc = value as AssignmentDocument;
  if (!doc.id || !doc.title || !Array.isArray(doc.questions)) return null;
  const computed = computeExamMaxScore(doc);
  doc.maxScore =
    typeof maxScore === "number" && Number.isFinite(maxScore) ? maxScore : computed;
  return doc;
}

function examRowFromDocument(doc: AssignmentDocument, createdBy?: string) {
  const maxScore = computeExamMaxScore(doc);
  return {
    id: doc.id,
    title: doc.title,
    description: doc.description ?? "",
    duration_minutes: doc.durationMinutes,
    passing_score: doc.passingScore,
    max_score: maxScore,
    exam_json: { ...doc, maxScore },
    ...(createdBy ? { created_by: createdBy } : {}),
  };
}

async function loadAssignmentFromFile(
  id: string,
): Promise<AssignmentDocument | null> {
  const filePath = path.join(ASSIGNMENTS_DIR, `${id}.json`);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const doc = asDocument(JSON.parse(raw));
    if (doc && doc.id !== id) doc.id = id;
    return doc;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

async function loadAllFromFiles(): Promise<AssignmentDocument[]> {
  const entries = await fs.readdir(ASSIGNMENTS_DIR);
  const files = entries.filter(
    (name) => name.endsWith(".json") && !name.startsWith("_"),
  );
  const docs: AssignmentDocument[] = [];
  for (const file of files) {
    const doc = await loadAssignmentFromFile(file.replace(/\.json$/, ""));
    if (doc) docs.push(doc);
  }
  return docs.sort((a, b) => a.title.localeCompare(b.title, "vi"));
}

async function seedExamsFromFiles() {
  const supabase = createDataClient();
  const { count, error } = await supabase
    .from("exams")
    .select("id", { count: "exact", head: true });

  if (error) {
    throw new Error(`Could not check exam records before seeding: ${error.message}`);
  }
  if ((count ?? 0) > 0) return;

  const docs = await loadAllFromFiles();
  if (docs.length === 0) return;

  const { error: seedError } = await supabase
    .from("exams")
    .upsert(docs.map((doc) => examRowFromDocument(doc)), { onConflict: "id" });

  if (seedError) {
    throw new Error(`Could not seed exams from local files: ${seedError.message}`);
  }
}

export async function loadAssignmentById(
  id: string,
): Promise<AssignmentDocument | null> {
  if (useDatabase()) {
    await seedExamsFromFiles();
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("exams")
      .select("exam_json, max_score")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`Could not load assignment: ${error.message}`);
    return data?.exam_json ? asDocument(data.exam_json, Number(data.max_score)) : null;
  }

  return loadAssignmentFromFile(id);
}

export async function loadAllAssignments(): Promise<AssignmentDocument[]> {
  if (useDatabase()) {
    await seedExamsFromFiles();
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("exams")
      .select("exam_json, max_score")
      .order("title");

    if (error) throw new Error(`Could not load assignments: ${error.message}`);
    return (data ?? [])
      .map((row) => asDocument(row.exam_json, Number(row.max_score)))
      .filter((doc): doc is AssignmentDocument => Boolean(doc));
  }

  return loadAllFromFiles();
}

export type SaveAssignmentResult = {
  id: string;
  createdNewVersion: boolean;
};

async function examHasAttempts(examId: string): Promise<boolean> {
  const supabase = createDataClient();
  const { count, error } = await supabase
    .from("attempts")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", examId);

  if (error) {
    throw new Error(`Could not check exam attempts: ${error.message}`);
  }
  return (count ?? 0) > 0;
}

async function nextExamVersionId(baseId: string): Promise<string> {
  const supabase = createDataClient();
  const stem = baseId.replace(/-v\d+$/, "");
  const { data, error } = await supabase.from("exams").select("id");
  if (error) {
    throw new Error(`Could not allocate a new exam id: ${error.message}`);
  }
  const used = new Set((data ?? []).map((row) => row.id));
  let version = 2;
  while (used.has(`${stem}-v${version}`)) version += 1;
  return `${stem}-v${version}`;
}

export async function saveAssignment(
  doc: AssignmentDocument,
  createdBy?: string,
): Promise<SaveAssignmentResult> {
  if (!useDatabase()) {
    throw new Error("Saving exams requires a configured Supabase database.");
  }

  const supabase = createDataClient();
  const { data: existing, error: lookupError } = await supabase
    .from("exams")
    .select("id")
    .eq("id", doc.id)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`Could not check existing assignment: ${lookupError.message}`);
  }

  if (existing && (await examHasAttempts(doc.id))) {
    const newId = await nextExamVersionId(doc.id);
    const newDoc = { ...doc, id: newId };
    const { error } = await supabase
      .from("exams")
      .insert(examRowFromDocument(newDoc, createdBy));
    if (error) throw new Error(`Could not save assignment: ${error.message}`);
    return { id: newId, createdNewVersion: true };
  }

  const row = examRowFromDocument(doc, existing ? undefined : createdBy);
  const { error } = existing
    ? await supabase.from("exams").update(row).eq("id", doc.id)
    : await supabase.from("exams").insert(row);

  if (error) throw new Error(`Could not save assignment: ${error.message}`);
  return { id: doc.id, createdNewVersion: false };
}

export async function deleteAssignment(id: string) {
  if (!useDatabase()) {
    throw new Error("Deleting exams requires a configured Supabase database.");
  }

  const supabase = createDataClient();
  const { error } = await supabase.from("exams").delete().eq("id", id);
  if (error) throw new Error(`Could not delete assignment: ${error.message}`);
}
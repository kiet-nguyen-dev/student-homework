import { promises as fs } from "fs";
import path from "path";
import type { AssignmentDocument } from "@/lib/assignment-types";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

const ASSIGNMENTS_DIR = path.join(process.cwd(), "assignments");

export function getAssignmentsDirectory() {
  return ASSIGNMENTS_DIR;
}

function jsonFileName(id: string) {
  return `${id}.json`;
}

function asDocument(value: unknown): AssignmentDocument | null {
  if (!value || typeof value !== "object") return null;
  const doc = value as AssignmentDocument;
  if (!doc.id || !doc.title || !Array.isArray(doc.questions)) return null;
  return doc;
}

export async function listAssignmentFiles(): Promise<string[]> {
  const entries = await fs.readdir(ASSIGNMENTS_DIR);
  return entries.filter(
    (name) => name.endsWith(".json") && !name.startsWith("_"),
  );
}

async function loadAssignmentFromFile(
  id: string,
): Promise<AssignmentDocument | null> {
  const filePath = path.join(ASSIGNMENTS_DIR, jsonFileName(id));
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const doc = asDocument(JSON.parse(raw));
    if (doc && doc.id !== id) doc.id = id;
    return doc;
  } catch {
    return null;
  }
}

async function loadAllFromFiles(): Promise<AssignmentDocument[]> {
  const files = await listAssignmentFiles();
  const docs: AssignmentDocument[] = [];
  for (const file of files) {
    const id = file.replace(/\.json$/, "");
    const doc = await loadAssignmentFromFile(id);
    if (doc) docs.push(doc);
  }
  return docs.sort((a, b) => a.title.localeCompare(b.title, "vi"));
}

async function writeAssignmentFile(doc: AssignmentDocument) {
  const filePath = path.join(ASSIGNMENTS_DIR, jsonFileName(doc.id));
  await fs.writeFile(filePath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
}

function examRowFromDocument(doc: AssignmentDocument, createdBy?: string) {
  return {
    id: doc.id,
    title: doc.title,
    description: doc.description ?? "",
    duration_minutes: doc.durationMinutes,
    passing_score: doc.passingScore,
    json_file: jsonFileName(doc.id),
    exam_json: doc,
    ...(createdBy ? { created_by: createdBy } : {}),
  };
}

async function seedExamsFromFiles() {
  const supabase = createDataClient();
  const { count, error } = await supabase
    .from("exams")
    .select("id", { count: "exact", head: true });
  if (error || (count ?? 0) > 0) return;

  const docs = await loadAllFromFiles();
  if (docs.length === 0) return;

  await supabase.from("exams").upsert(
    docs.map((doc) => examRowFromDocument(doc, "user-admin")),
    { onConflict: "id" },
  );
}

export async function loadAssignmentById(
  id: string,
): Promise<AssignmentDocument | null> {
  if (canUseDatabase()) {
    await seedExamsFromFiles();
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("exams")
      .select("exam_json")
      .eq("id", id)
      .maybeSingle();
    if (!error && data?.exam_json) {
      const doc = asDocument(data.exam_json);
      if (doc) return doc;
    }
  }

  return loadAssignmentFromFile(id);
}

export async function loadAllAssignments(): Promise<AssignmentDocument[]> {
  if (canUseDatabase()) {
    await seedExamsFromFiles();
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("exams")
      .select("exam_json")
      .order("title");
    if (!error && data?.length) {
      return data
        .map((row) => asDocument(row.exam_json))
        .filter((doc): doc is AssignmentDocument => Boolean(doc));
    }
  }

  return loadAllFromFiles();
}

export async function saveAssignment(
  doc: AssignmentDocument,
  createdBy?: string,
) {
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data: existing } = await supabase
      .from("exams")
      .select("id")
      .eq("id", doc.id)
      .maybeSingle();
    const row = examRowFromDocument(doc, existing ? undefined : createdBy);
    const { error } = existing
      ? await supabase.from("exams").update(row).eq("id", doc.id)
      : await supabase.from("exams").insert(row);
    if (error) {
      throw new Error(error.message);
    }
  }

  try {
    await writeAssignmentFile(doc);
  } catch {
    // Database is the source of truth; local JSON is a best-effort backup.
  }
}

export async function deleteAssignmentFile(id: string) {
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { error } = await supabase.from("exams").delete().eq("id", id);
    if (error) {
      throw new Error(error.message);
    }
  }

  const filePath = path.join(ASSIGNMENTS_DIR, jsonFileName(id));
  try {
    await fs.unlink(filePath);
  } catch {
    // File may already be gone when the exam lived only in the database.
  }
}
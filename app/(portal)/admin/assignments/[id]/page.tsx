import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentJsonEditor } from "@/components/assignment-json-editor";
import { loadAssignmentById } from "@/lib/assignments/loader";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditAssignmentPage({ params }: PageProps) {
  const { id } = await params;
  const assignment = await loadAssignmentById(id);
  if (!assignment) notFound();

  return (
    <div className="portal-page">
      <Link href="/admin" className="text-sm underline">
        ← Quản lý đề
      </Link>
      <h1 className="mt-3 text-xl font-semibold">Sửa: {assignment.title}</h1>
      <div className="mt-6">
        <AssignmentJsonEditor initialDoc={assignment} />
      </div>
    </div>
  );
}
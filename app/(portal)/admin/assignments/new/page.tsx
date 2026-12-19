import Link from "next/link";
import { AssignmentJsonEditor } from "@/components/assignment-json-editor";

export default function NewAssignmentPage() {
  return (
    <div className="portal-page">
      <Link href="/admin" className="text-sm underline">
        ← Quản lý đề
      </Link>
      <h1 className="mt-3 text-xl font-semibold">Tạo đề mới</h1>
      <div className="mt-6">
        <AssignmentJsonEditor isNew />
      </div>
    </div>
  );
}
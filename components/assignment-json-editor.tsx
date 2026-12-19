"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AssignmentDocument } from "@/lib/assignment-types";

type AssignmentJsonEditorProps = {
  initialDoc?: AssignmentDocument;
  isNew?: boolean;
};

export function AssignmentJsonEditor({
  initialDoc,
  isNew = false,
}: AssignmentJsonEditorProps) {
  const router = useRouter();
  const [text, setText] = useState(
    JSON.stringify(
      initialDoc ??
        {
          id: "de-moi",
          title: "Đề mới",
          description: "",
          durationMinutes: 45,
          passingScore: 8,
          maxScore: 0,
          sections: [{ id: "part-a", title: "Phần A" }],
          questions: [],
        },
      null,
      2,
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    setError(null);
    let doc: AssignmentDocument;
    try {
      doc = JSON.parse(text) as AssignmentDocument;
    } catch {
      setError("JSON không hợp lệ.");
      setPending(false);
      return;
    }

    const response = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    });

    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      id?: string;
      createdNewVersion?: boolean;
    } | null;

    if (!response.ok) {
      setError(payload?.error ?? "Không lưu được đề.");
      setPending(false);
      return;
    }

    if (payload?.createdNewVersion && payload.id) {
      router.push(`/admin/assignments/${payload.id}`);
    } else {
      router.push("/admin");
    }
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Xóa đề này?")) return;
    await fetch(`/api/assignments?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    router.push("/admin");
    router.refresh();
  }

  const parsedId = (() => {
    try {
      return (JSON.parse(text) as AssignmentDocument).id;
    } catch {
      return initialDoc?.id;
    }
  })();

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-500">
        Dán JSON đề thi. Nếu đề đã có bài nộp, hệ thống tạo đề mới (không sửa đề
        cũ). Không tạo file JSON local.
      </p>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={24}
        className="w-full rounded-xl border border-zinc-300 bg-white p-4 font-mono text-xs"
      />
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => void save()}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
        >
          {pending ? "Đang lưu..." : isNew ? "Tạo đề" : "Lưu thay đổi"}
        </button>
        {!isNew && parsedId ? (
          <button
            type="button"
            onClick={() => void remove(parsedId)}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700"
          >
            Xóa đề
          </button>
        ) : null}
      </div>
    </div>
  );
}
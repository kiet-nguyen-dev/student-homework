import { NextResponse } from "next/server";
import { testSupabaseConnection } from "@/lib/supabase/connection";

export async function GET() {
  const status = await testSupabaseConnection();

  return NextResponse.json(status, {
    status: status.connected ? 200 : status.configured ? 503 : 503,
  });
}
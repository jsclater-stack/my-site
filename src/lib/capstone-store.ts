import { createClient } from "@supabase/supabase-js";
import type { CapstoneAnswer, CapstoneProblem, CapstoneSummary } from "@/lib/capstone";

export type LatestCapstone = {
  problem: CapstoneProblem;
  answer: CapstoneAnswer;
  summary: CapstoneSummary;
} | null;

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/** Save your own problem's answer (only problems marked "yours": true). */
export async function saveLatest(
  problem: CapstoneProblem,
  answer: CapstoneAnswer,
  summary: CapstoneSummary
): Promise<void> {
  const client = supabase();
  if (!client) return;
  const { error } = await client.from("capstone_latest").upsert({
    id: 1,
    problem,
    answer,
    summary,
    updated_at: new Date().toISOString(),
  });
  if (error) console.error(`Could not persist the capstone answer: ${error.message}`);
}

export async function loadLatest(): Promise<LatestCapstone> {
  const client = supabase();
  if (!client) return null;
  const { data, error } = await client
    .from("capstone_latest")
    .select("problem, answer, summary")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return null;
  return {
    problem: data.problem as CapstoneProblem,
    answer: data.answer as CapstoneAnswer,
    summary: data.summary as CapstoneSummary,
  };
}

import { NextResponse } from "next/server";
import { looksLikeProblem, solveProblem } from "@/lib/capstone";
import { saveLatest } from "@/lib/capstone-store";

export const maxDuration = 10;

export async function POST(req: Request) {
  const problem = await req.json().catch(() => null);
  if (!looksLikeProblem(problem)) {
    return NextResponse.json(
      { error: "expected a capstone-decision problem with scenario, candidates, limit and dag" },
      { status: 400 }
    );
  }

  const { answer, summary } = solveProblem(problem);
  if (problem.yours === true) await saveLatest(problem, answer, summary);
  return NextResponse.json(answer);
}

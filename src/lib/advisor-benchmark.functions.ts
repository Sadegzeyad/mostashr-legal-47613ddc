import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BenchmarkQuestionResult } from "@/lib/advisor-benchmark-types";

async function assertAdminContext(context: {
  userId: string;
  supabase: {
    rpc: (
      fn: "has_role",
      args: { _user_id: string; _role: "admin" },
    ) => PromiseLike<{ data: unknown; error: unknown }>;
  };
}) {
  const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (roleError || !admin) {
    throw new Error("هذه الوظيفة متاحة للمشرف المخوّل فقط.");
  }
}

export const listAdvisorBenchmarkRunsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdminContext(context);
    const { listBenchmarkRunsFromDatabase } = await import("@/lib/advisor-benchmark.server");
    return listBenchmarkRunsFromDatabase(15);
  });

export const runBenchmarkQuestionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        questionId: z.number().int().min(1).max(30),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdminContext(context);
    const { runSingleAdvisorBenchmarkQuestionServer } =
      await import("@/lib/advisor-benchmark.server");
    return runSingleAdvisorBenchmarkQuestionServer(data.questionId);
  });

export const saveAdvisorBenchmarkRunFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        results: z.array(z.custom<BenchmarkQuestionResult>()).min(1).max(30),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdminContext(context);
    const { saveBenchmarkRunToDatabase } = await import("@/lib/advisor-benchmark.server");
    return saveBenchmarkRunToDatabase({
      results: data.results,
      createdBy: context.userId,
    });
  });

export const runFullAdvisorBenchmarkFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        delayMs: z.number().int().min(0).max(5000).optional(),
      })
      .optional()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdminContext(context);
    const { runFullAdvisorBenchmarkServer } = await import("@/lib/advisor-benchmark.server");
    return runFullAdvisorBenchmarkServer({
      delayMs: data?.delayMs ?? 450,
      createdBy: context.userId,
    });
  });

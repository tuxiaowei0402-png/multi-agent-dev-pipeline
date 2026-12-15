import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cancelPipeline, serializeRun } from "@/lib/pipeline/orchestrator";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const run = await db.run.findUnique({
    where: { id },
    include: {
      steps: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!run) {
    return NextResponse.json({ error: "任务记录不存在" }, { status: 404 });
  }

  return NextResponse.json({ run: serializeRun(run) });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  cancelPipeline(id);

  const existing = await db.run.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "任务记录不存在" }, { status: 404 });
  }

  await db.run.delete({ where: { id } });
  return NextResponse.json({ deletedId: id });
}

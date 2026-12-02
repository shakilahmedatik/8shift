import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ProgramTemplate } from "@/models/ProgramTemplate";

export async function PATCH(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const body = await req.json();
    if (!Array.isArray(body.days)) {
      return NextResponse.json({ error: "days array is required" }, { status: 400 });
    }

    const updated = await ProgramTemplate.findOneAndUpdate(
      { key: "transform8" },
      {
        $set: {
          key: "transform8",
          name: body.name || "TRANSFORM8 8-Week Blueprint",
          days: body.days,
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return NextResponse.json({ program: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

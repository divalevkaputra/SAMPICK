import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { wasteMaterials } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const updateMaterialSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    price: z.number().int().min(0).optional(),
    points: z.number().int().min(0).optional(),
    preparation: z.string().trim().min(5).max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Minimal satu kolom harus diubah.");

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const db = getDb();
    const [item] = await db
      .select()
      .from(wasteMaterials)
      .where(eq(wasteMaterials.id, id))
      .limit(1);

    if (!item) {
      return Response.json({ error: "Material tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ data: item });
  } catch (e) {
    console.error("GET /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal memuat material." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return Response.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }
    if (auth.role !== "operator") {
      return Response.json({ error: "Akses khusus operator." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = updateMaterialSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(wasteMaterials)
      .set(parsed)
      .where(eq(wasteMaterials.id, id))
      .returning();

    if (!updated) {
      return Response.json({ error: "Material tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ data: updated });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Data pembaruan tidak valid." },
        { status: 400 },
      );
    }
    console.error("PATCH /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal memperbarui material." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return Response.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }
    if (auth.role !== "operator") {
      return Response.json({ error: "Akses khusus operator." }, { status: 403 });
    }

    const { id } = await params;
    const db = getDb();
    const [deleted] = await db
      .delete(wasteMaterials)
      .where(eq(wasteMaterials.id, id))
      .returning({ id: wasteMaterials.id });

    if (!deleted) {
      return Response.json({ error: "Material tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ deleted: true, id: deleted.id });
  } catch (e: any) {
    if (e?.code === "23503") {
      return Response.json(
        { error: "Material masih digunakan dalam riwayat pesanan." },
        { status: 409 },
      );
    }
    console.error("DELETE /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal menghapus material." }, { status: 500 });
  }
}

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  claims,
  events,
  ledger,
  orderItems,
  orders,
  tickets,
  users,
} from "@/db/schema";
import { ensureSeedData } from "@/db/seed";
import { getAuthUser, type AuthUser } from "@/lib/auth";
import { materials, missionProgress, missions, stages } from "@/lib/domain";

export const dynamic = "force-dynamic";

const json = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });

type Context = {
  auth: AuthUser;
  db: ReturnType<typeof getDb>;
};

async function context(): Promise<Context | null> {
  const auth = await getAuthUser();
  if (!auth) return null;
  await ensureSeedData();
  return { auth, db: getDb() };
}

async function snapshot(c: Context) {
  const { auth, db } = c;
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      address: users.address,
      role: users.role,
      quizPassed: users.quizPassed,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, auth.id))
    .limit(1);

  const os = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, auth.id))
    .orderBy(desc(orders.createdAt));

  const cs = await db
    .select()
    .from(claims)
    .where(eq(claims.userId, auth.id));

  const ls = await db
    .select()
    .from(ledger)
    .where(eq(ledger.userId, auth.id))
    .orderBy(desc(ledger.createdAt));

  const ts = await db
    .select()
    .from(tickets)
    .where(eq(tickets.userId, auth.id))
    .orderBy(desc(tickets.createdAt));

  const hydrated = await Promise.all(
    os.map(async (o) => ({
      ...o,
      items: await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, o.id)),
      events: await db
        .select()
        .from(events)
        .where(eq(events.orderId, o.id))
        .orderBy(events.createdAt),
    })),
  );

  const operatorQueue =
    user.role === "operator"
      ? await Promise.all(
          (
            await db
              .select()
              .from(orders)
              .orderBy(desc(orders.createdAt))
              .limit(100)
          ).map(async (o) => ({
            ...o,
            customer: (
              await db
                .select({ name: users.name, phone: users.phone })
                .from(users)
                .where(eq(users.id, o.userId))
                .limit(1)
            )[0],
            items: await db
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, o.id)),
          })),
        )
      : [];

  const operatorTickets =
    user.role === "operator"
      ? await db
          .select()
          .from(tickets)
          .orderBy(desc(tickets.createdAt))
          .limit(100)
      : [];

  return {
    operatorQueue,
    operatorTickets,
    user,
    orders: hydrated,
    claims: cs,
    ledger: ls,
    tickets: ts,
    points: ls.reduce((a, x) => a + x.points, 0),
    balance: ls.reduce((a, x) => a + x.cash, 0),
  };
}

export async function GET() {
  try {
    const c = await context();
    if (!c) return json({ authenticated: false }, 401);
    return json(await snapshot(c));
  } catch (e) {
    console.error("GET /api/action error:", e);
    return json({ error: "Data belum dapat dimuat. Coba kembali." }, 503);
  }
}

export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (origin && origin !== new URL(req.url).origin) {
      return json({ error: "Asal permintaan tidak valid." }, 403);
    }
    if (Number(req.headers.get("content-length") || 0) > 20000) {
      return json({ error: "Permintaan terlalu besar." }, 413);
    }

    const c = await context();
    if (!c) return json({ error: "Silakan masuk terlebih dahulu." }, 401);

    const { auth, db } = c;
    const b: any = await req.json();

    if (b.action === "profile") {
      const p = z
        .object({
          name: z.string().trim().min(2).max(80),
          phone: z.string().regex(/^(\+62|0)[0-9]{8,13}$/),
          address: z.string().trim().min(10).max(500),
        })
        .parse(b);
      await db.update(users).set(p).where(eq(users.id, auth.id));
    } else if (b.action === "book") {
      const p = z
        .object({
          requestKey: z.string().uuid(),
          service: z.enum(["Reguler", "Terjadwal"]),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          slot: z.enum([
            "08.00–10.00",
            "10.00–12.00",
            "13.00–15.00",
            "15.00–17.00",
          ]),
          address: z.string().trim().min(10).max(500),
          notes: z.string().max(500),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          accuracy: z.number().positive().nullable(),
          items: z
            .array(
              z.object({
                materialId: z.enum([
                  "pet",
                  "cardboard",
                  "paper",
                  "metal",
                  "oil",
                  "glass",
                ]),
                weight: z.number().min(0.1).max(100),
              }),
            )
            .min(1)
            .max(6),
        })
        .parse(b);

      if (!auth.name || !auth.phone) {
        throw Error(
          "Lengkapi nama dan nomor telepon pada profil sebelum memesan.",
        );
      }

      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
      }).format(new Date());

      if (
        !Number.isFinite(Date.parse(p.date + "T12:00:00+07:00")) ||
        new Date(p.date + "T12:00:00+07:00").toISOString().slice(0, 10) !==
          p.date
      ) {
        throw Error("Tanggal tidak valid.");
      }

      if (
        p.date < today ||
        p.date > new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10)
      ) {
        throw Error("Pilih tanggal dalam 30 hari ke depan.");
      }

      if (
        p.date === today &&
        Number(p.slot.slice(0, 2)) <=
          Number(
            new Intl.DateTimeFormat("en-GB", {
              hour: "2-digit",
              timeZone: "Asia/Jakarta",
              hour12: false,
            }).format(new Date()),
          )
      ) {
        throw Error("Jam penjemputan telah lewat. Pilih slot berikutnya.");
      }

      if (new Set(p.items.map((x) => x.materialId)).size !== p.items.length) {
        throw Error("Jenis sampah tidak boleh berulang.");
      }

      if (p.lat < -1.15 || p.lat > -0.7 || p.lng < 100.2 || p.lng > 100.6) {
        throw Error("Titik berada di luar area rintisan Kota Padang.");
      }

      await db.transaction(async (tx) => {
        const existing = await tx
          .select({ id: orders.id })
          .from(orders)
          .where(
            and(
              eq(orders.userId, auth.id),
              eq(orders.requestKey, p.requestKey),
            ),
          )
          .limit(1);

        if (existing.length > 0) return;

        const [createdOrder] = await tx
          .insert(orders)
          .values({
            userId: auth.id,
            requestKey: p.requestKey,
            service: p.service,
            date: p.date,
            slot: p.slot,
            address: p.address,
            notes: p.notes,
            lat: p.lat,
            lng: p.lng,
            accuracy: p.accuracy,
            fee: p.service === "Reguler" ? 15000 : 12000,
          })
          .returning({ id: orders.id });

        await tx.insert(orderItems).values(
          p.items.map((x) => {
            const m = materials.find((item) => item.id === x.materialId)!;
            return {
              orderId: createdOrder.id,
              materialId: m.id,
              estimatedWeight: x.weight,
              priceSnapshot: m.price,
              pointsSnapshot: m.points,
            };
          }),
        );

        await tx.insert(events).values({
          orderId: createdOrder.id,
          status: "Diajukan",
          actorId: auth.id,
        });
      });
    } else if (b.action === "quiz") {
      if (JSON.stringify(b.answers) !== JSON.stringify(["b", "c", "a"])) {
        throw Error(
          "Masih ada jawaban yang kurang tepat. Baca kembali panduan pemilahan.",
        );
      }
      await db
        .update(users)
        .set({ quizPassed: 1 })
        .where(eq(users.id, auth.id));
    } else if (b.action === "claim") {
      const s = await snapshot(c);
      const m = missions.find((item) => item.id === b.missionId);
      if (!m || missionProgress(m, s.user, s.orders) < m.target) {
        throw Error("Misi belum selesai.");
      }
      await db.transaction(async (tx) => {
        await tx.insert(claims).values({
          userId: auth.id,
          missionId: m.id,
        });
        await tx.insert(ledger).values({
          userId: auth.id,
          reference: `${auth.id}:mission:${m.id}`,
          title: `Misi: ${m.title}`,
          points: m.reward,
          cash: 0,
        });
      });
    } else if (
      b.action === "cancel" ||
      b.action === "reschedule" ||
      b.action === "rate"
    ) {
      const orderId = z.string().uuid().parse(b.orderId);
      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, auth.id)))
        .limit(1);

      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);

      if (b.action === "rate") {
        if (o.status !== "Selesai" || o.rating) {
          throw Error("Ulasan hanya untuk pesanan selesai yang belum dinilai.");
        }
        const rating = z.number().int().min(1).max(5).parse(b.rating);
        await db
          .update(orders)
          .set({ rating })
          .where(and(eq(orders.id, o.id), eq(orders.status, "Selesai")));
      } else {
        if (o.status !== "Diajukan") {
          throw Error(
            "Pesanan sudah diproses. Hubungi bantuan untuk perubahan.",
          );
        }
        if (b.action === "cancel") {
          await db.transaction(async (tx) => {
            const updated = await tx
              .update(orders)
              .set({ status: "Dibatalkan" })
              .where(and(eq(orders.id, o.id), eq(orders.status, "Diajukan")))
              .returning({ id: orders.id });
            if (updated.length > 0) {
              await tx.insert(events).values({
                orderId: o.id,
                status: "Dibatalkan",
                actorId: auth.id,
              });
            }
          });
        } else {
          const date = z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .parse(b.date);
          if (
            !Number.isFinite(Date.parse(date + "T12:00:00+07:00")) ||
            new Date(date + "T12:00:00+07:00").toISOString().slice(0, 10) !==
              date
          ) {
            throw Error("Tanggal tidak valid.");
          }
          if (
            date <= new Date().toISOString().slice(0, 10) ||
            date > new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10)
          ) {
            throw Error("Pilih jadwal besok hingga 30 hari ke depan.");
          }
          await db
            .update(orders)
            .set({ date })
            .where(and(eq(orders.id, o.id), eq(orders.status, "Diajukan")));
        }
      }
    } else if (b.action === "ticket") {
      const message = z.string().trim().min(10).max(2000).parse(b.message);
      await db.insert(tickets).values({ userId: auth.id, message });
    } else if (b.action === "resolveTicket") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus operator." }, 403);
      }
      await db
        .update(tickets)
        .set({ status: "Selesai" })
        .where(eq(tickets.id, z.string().uuid().parse(b.ticketId)));
    } else if (b.action === "operate") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus operator." }, 403);
      }
      const orderId = z.string().uuid().parse(b.orderId);
      const [o] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      if (!o) throw Error("Pesanan tidak ditemukan.");
      if (["Selesai", "Dibatalkan"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      const next = stages[stages.indexOf(o.status) + 1];
      if (!next || b.status !== next) {
        throw Error("Urutan status tidak valid.");
      }

      if (next === "Selesai") {
        const measured = z
          .array(
            z.object({
              materialId: z.enum([
                "pet",
                "cardboard",
                "paper",
                "metal",
                "oil",
                "glass",
              ]),
              weight: z.number().positive().max(100),
            }),
          )
          .min(1)
          .max(6)
          .parse(b.items);

        const quoted = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, o.id));

        if (
          measured.length !== quoted.length ||
          new Set(measured.map((i) => i.materialId)).size !== measured.length ||
          measured.some(
            (i) => !quoted.find((q) => q.materialId === i.materialId),
          )
        ) {
          throw Error("Hasil penimbangan harus sesuai jenis sampah pesanan.");
        }

        const total = measured.reduce(
          (a, i) => {
            const q = quoted.find((item) => item.materialId === i.materialId)!;
            return {
              weight: a.weight + i.weight,
              cash: a.cash + i.weight * q.priceSnapshot,
              points: a.points + Math.floor(i.weight * q.pointsSnapshot),
            };
          },
          { weight: 0, cash: 0, points: 0 },
        );
        const cash = Math.max(0, Math.round(total.cash) - o.fee);

        await db.transaction(async (tx) => {
          const updated = await tx
            .update(orders)
            .set({
              status: "Selesai",
              actualWeight: total.weight,
              actualCash: cash,
              actualPoints: total.points,
            })
            .where(and(eq(orders.id, o.id), eq(orders.status, "Penimbangan")))
            .returning({ id: orders.id });

          if (updated.length === 0) {
            throw Error("Pesanan sudah diproses oleh petugas lain.");
          }

          await tx
            .insert(ledger)
            .values({
              userId: o.userId,
              reference: `settlement:${o.id}`,
              title: `Penjemputan ${o.id.slice(0, 8)}`,
              points: total.points,
              cash,
            })
            .onConflictDoNothing();

          for (const item of measured) {
            await tx
              .update(orderItems)
              .set({ actualWeight: item.weight })
              .where(
                and(
                  eq(orderItems.orderId, o.id),
                  eq(orderItems.materialId, item.materialId),
                ),
              );
          }

          await tx.insert(events).values({
            orderId: o.id,
            status: next,
            actorId: auth.id,
          });
        });
      } else {
        await db.transaction(async (tx) => {
          const updated = await tx
            .update(orders)
            .set({ status: next })
            .where(and(eq(orders.id, o.id), eq(orders.status, o.status)))
            .returning({ id: orders.id });

          if (updated.length === 0) {
            throw Error("Status pesanan sudah berubah.");
          }

          await tx.insert(events).values({
            orderId: o.id,
            status: next,
            actorId: auth.id,
          });
        });
      }
    } else {
      throw Error("Tindakan tidak tersedia.");
    }

    return json(await snapshot(c));
  } catch (e: any) {
    if (e instanceof z.ZodError) {
      return json(
        {
          error:
            "Periksa isian. Nama, telepon, alamat, tanggal, dan berat harus valid.",
        },
        400,
      );
    }
    if (e?.code === "23505" || /unique|constraint/i.test(e?.message || "")) {
      return json(
        {
          error:
            "Tindakan sudah tercatat. Muat ulang untuk melihat data terbaru.",
        },
        409,
      );
    }
    if (/DATABASE_URL|ECONNREFUSED|connection/i.test(e?.message || "")) {
      return json(
        { error: "Layanan data belum tersedia. Silakan coba kembali." },
        503,
      );
    }
    return json(
      { error: e?.message || "Permintaan gagal. Silakan coba kembali." },
      400,
    );
  }
}

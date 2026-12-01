import { getDb } from "@/db";
import { missionDefinitions, wasteMaterials } from "@/db/schema";
import { materials, missions } from "@/lib/domain";

let seeded = false;

export async function ensureSeedData() {
  if (seeded) return;
  const db = getDb();
  await db
    .insert(wasteMaterials)
    .values(
      materials.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        price: m.price,
        points: m.points,
        preparation: m.prep,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(missionDefinitions)
    .values(
      missions.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.desc,
        reward: m.reward,
        target: m.target,
        kind: m.kind,
      })),
    )
    .onConflictDoNothing();

  seeded = true;
}

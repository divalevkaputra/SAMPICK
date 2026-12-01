
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";

export async function GET() {
  try {
    const db = getDb();

    const result = await db.execute(
      sql`SELECT current_database() AS database, current_user AS user`
    );

    return NextResponse.json({
      success: true,
      message: "Koneksi database berhasil!",
      data: result.rows,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Koneksi database gagal!",
      },
      { status: 500 }
    );
  }
}
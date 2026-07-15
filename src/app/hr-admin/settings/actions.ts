"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function saveSettings(formData: FormData) {
  const bonus = (formData.get("salaryBonus") as string) || "0";
  await prisma.appSetting.upsert({ where: { key: "salary.defaultBonus" }, update: { value: String(bonus) }, create: { key: "salary.defaultBonus", value: String(bonus) } });
  revalidatePath("/hr-admin/settings");
  return { success: true };
}

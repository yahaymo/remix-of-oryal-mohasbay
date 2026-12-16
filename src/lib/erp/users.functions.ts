import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidUsername, loginToEmail } from "./login";
import { ROLES, type AppRole } from "./permissions";
import { userRemovalBlock } from "./user-admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type CreateUserInput = { email: string; password: string; fullName: string; role: AppRole };

/** Admin-only: create a confirmed account with a password and assign its role. */
export const createAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: CreateUserInput) => {
    const raw = String(input?.email ?? "");
    if (!isValidUsername(raw)) throw new Error("اسم الدخول غير صحيح: بريد إلكتروني أو اسم مستخدم بالأحرف الإنجليزية/الأرقام (3 أحرف على الأقل)");
    const email = loginToEmail(raw);
    const password = String(input?.password ?? "");
    const fullName = String(input?.fullName ?? "").trim();
    const role = input?.role;
    if (password.length < 6) throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
    if (!fullName) throw new Error("اكتب اسم المستخدم");
    if (!ROLES.includes(role)) throw new Error("الدور غير صحيح");
    return { email, password, fullName, role };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr || !isAdmin) throw new Error("هذه العملية متاحة لمدير النظام فقط");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) {
      const msg = error?.message ?? "";
      if (/already/i.test(msg)) throw new Error("اسم الدخول هذا مستخدم مسبقاً");
      if (/weak|pwned|short/i.test(msg)) throw new Error("كلمة المرور ضعيفة أو مكشوفة سابقاً — اختر كلمة أقوى");
      throw new Error("تعذّر إنشاء المستخدم: " + msg);
    }
    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: created.user.id, role: data.role }, { onConflict: "user_id,role" });
    if (insErr) throw new Error("تم إنشاء الحساب لكن تعذّر تعيين الدور");
    return { id: created.user.id };
  });

async function assertAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("هذه العملية متاحة لمدير النظام فقط");
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Admin-only: permanently delete another user's account (their past documents stay). */
export const deleteAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    const userId = String(input?.userId ?? "");
    if (!UUID.test(userId)) throw new Error("مستخدم غير صحيح");
    return { userId };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: admins, error: aErr } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
    if (aErr) throw new Error("تعذّر التحقق من مديري النظام");
    const ids = new Set((admins ?? []).map((r) => r.user_id));
    const block = userRemovalBlock(context.userId, data.userId, ids.has(data.userId), ids.size);
    if (block) throw new Error(block);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("تعذّر حذف المستخدم: " + error.message);
    await supabaseAdmin.from("user_page_blocks").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_presence").delete().eq("user_id", data.userId);
    return { ok: true };
  });

/** Admin-only: set a new password for another user (e.g. an employee who forgot it). */
export const resetUserPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; password: string }) => {
    const userId = String(input?.userId ?? "");
    const password = String(input?.password ?? "");
    if (!UUID.test(userId)) throw new Error("مستخدم غير صحيح");
    if (password.length < 6) throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
    return { userId, password };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error(/weak|pwned|short/i.test(error.message) ? "كلمة المرور ضعيفة أو مكشوفة سابقاً — اختر كلمة أقوى" : "تعذّر تغيير كلمة المرور: " + error.message);
    return { ok: true };
  });

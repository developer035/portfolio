import { connection } from "next/server";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { isAdminServerSessionValid } from "@/lib/auth/admin";
import { getAdminBootstrapData } from "@/lib/cms/repository";
import { getSiteConfig } from "@/lib/config";
import { isMongoConfigured } from "@/lib/db/mongo";
import { isR2Configured } from "@/lib/media/r2";

export async function AdminShell() {
  await connection();
  const [authenticated, siteConfig] = await Promise.all([
    isAdminServerSessionValid(),
    getSiteConfig(),
  ]);

  const defaultTheme = siteConfig.appearance.defaultTheme;
  const adminConfigured = Boolean(process.env.ADMIN_API_SECRET?.trim());

  if (!authenticated) {
    return (
      <AdminLogin
        adminConfigured={adminConfigured}
        mongoConfigured={isMongoConfigured()}
        r2Configured={isR2Configured()}
        defaultTheme={defaultTheme}
      />
    );
  }

  const initialData = await getAdminBootstrapData();
  return <AdminDashboard initialData={initialData} defaultTheme={defaultTheme} />;
}

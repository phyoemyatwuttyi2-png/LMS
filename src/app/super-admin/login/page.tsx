import { redirect } from "next/navigation";

export const metadata = {
  title: "Login | Skylark LMS",
};

export default function SuperAdminLoginPage() {
  redirect("/login");
}

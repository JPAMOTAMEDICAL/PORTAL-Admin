"use client";

import { ReactNode } from "react";
import { AdminShell } from "@/components/admin/Shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

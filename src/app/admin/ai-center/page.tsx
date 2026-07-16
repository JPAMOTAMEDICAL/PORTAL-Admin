"use client";

import { PlaceholderPage } from "@/components/admin/PlaceholderPage";

export default function AiCenterPage() {
  return (
    <PlaceholderPage
      title="AI Center"
      description="Review AI-generated insights, missed collection predictions, debt-risk alerts, and operational recommendations."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "AI Center" },
      ]}
      primaryAction={{ label: "Open reports", href: "/admin/reports" }}
      secondaryAction={{ label: "Service monitoring", href: "/admin/service-monitoring" }}
      stats={[
        { label: "Insights", value: "22", tone: "green" },
        { label: "Recommendations", value: "09", tone: "orange" },
        { label: "Critical Alerts", value: "02", tone: "red" },
        { label: "Forecast Confidence", value: "87%", tone: "neutral" },
      ]}
      tableHead={["AI Signal", "Module", "Facility", "Confidence", "Owner", "Status"]}
      tableRows={[
        ["Missed pickup risk", "Service Monitoring", "Marigold Hospital", "92%", "Operations", "OPEN"],
        ["Invoice delay warning", "Finance", "Avon Clinic", "85%", "Accountant", "PENDING"],
        ["Default probability", "Collections", "Havana Diagnostics", "88%", "Client Service", "OPEN"],
      ]}
      empty="No AI insight records are available for this selection."
    />
  );
}

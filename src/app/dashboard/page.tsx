"use client";

import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Brain,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Megaphone,
  Menu,
  MoonStar,
  Palette,
  Receipt,
  RefreshCw,
  Route,
  Scale,
  Settings2,
  ShieldCheck,
  SunMedium,
  Truck,
  UserCircle2,
  Users2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  DRIVER_QUEUE_KEY,
  apiFetch,
  applyThemeMode,
  buildBrandingFromSettings,
  canManageCollections,
  canManageFacilities,
  canManageFinance,
  canManageOnboarding,
  canManageSettings,
  canReviewApprovals,
  clearSession,
  filesToDataUrls,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  loadBranding,
  loadSession,
  loadThemeMode,
  saveBranding,
  saveThemeMode,
  type BrandingConfig,
  type Role,
  type Session,
  type ThemeMode,
} from "@/lib/portal";

type Summary = {
  facilities: number;
  totalCollectedKg: number;
  openInvoices: number;
  totalPayments: number;
};

type Facility = {
  id: string;
  name: string;
  code: string;
  type: string;
  billingType: string;
  collectionFrequency: string;
  outstandingBalance: number;
  status: string;
  contactPerson: string;
  phone: string;
  email: string;
};

type Collection = {
  id: string;
  facilityId: string;
  weightKg: number;
  binCount: number;
  wasteType: string;
  manifestNo: string;
  syncStatus: string;
  collectionTime: string;
  facility?: { name: string } | null;
};

type Visit = {
  id: string;
  facilityId: string;
  purpose: string;
  notes?: string | null;
  status: string;
  createdAt: string;
  facility?: { name: string } | null;
  staff?: { fullName: string } | null;
};

type Invoice = {
  id: string;
  invoiceNo: string;
  facilityId: string;
  amountDue: number;
  status: string;
  dueDate: string;
  createdAt: string;
  facility?: { name: string } | null;
};

type Payment = {
  id: string;
  amount: number;
  paymentDate: string;
  reference: string;
  method: string;
  status: string;
  receiptNumber?: string | null;
  invoice?: { invoiceNo: string; facility?: { name: string } | null } | null;
};

type Complaint = {
  id: string;
  reference: string;
  type: string;
  description: string;
  status: string;
  createdAt: string;
  facility?: { name: string } | null;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  channel: string;
  status: string;
  createdAt: string;
  readAt?: string | null;
};

type StaffUser = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  phone?: string | null;
};

type Approval = {
  id: string;
  type: string;
  entityName: string;
  reason: string;
  status: string;
  createdAt: string;
  facility?: { name: string } | null;
  requestedBy?: { fullName: string } | null;
};

type SignupRequest = {
  id: string;
  facilityName: string;
  facilityType: string;
  contactPerson: string;
  email: string;
  phone: string;
  status: string;
  createdAt: string;
  generatedUsername?: string | null;
  generatedPassword?: string | null;
};

type Settings = {
  companyName: string;
  address: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  mainLogo?: string | null;
  invoiceLogo?: string | null;
  reportLogo?: string | null;
  kgRate?: number;
  invoicePrefix?: string;
  timezone?: string;
  dateFormat?: string;
};

type AiAssistant = {
  overdueCollections: Array<Record<string, unknown>>;
  overduePayments: Array<Record<string, unknown>>;
  missingInvoices: Array<Record<string, unknown>>;
  totals?: Record<string, number>;
};

type ServiceMonitoring = {
  facilityId: string;
  slaScore: number;
  complianceRate: number;
  missedCollections: number;
  serviceStatus: string;
  lastCollectionDate: string;
};

type DashboardData = {
  summary: Summary;
  report: {
    totals: {
      totalCollectedKg: number;
      collections: number;
      visits: number;
      payments: number;
      invoices: number;
      complaints: number;
      totalPayments: number;
    };
  };
  facilities: Facility[];
  collections: Collection[];
  visits: Visit[];
  invoices: Invoice[];
  payments: Payment[];
  complaints: Complaint[];
  notifications: Notification[];
  staff: StaffUser[];
  approvals: Approval[];
  signups: SignupRequest[];
  settings: Settings | null;
  dailyAssistant: AiAssistant;
  weeklyAssistant: AiAssistant;
  monthlyAssistant: AiAssistant;
  serviceMonitoring: ServiceMonitoring[];
};

type OfflineQueueItem = {
  id: string;
  kind: "collection" | "visit";
  clientReference: string;
  status: "PENDING_SYNC" | "SYNCING" | "COMPLETED" | "FAILED_SYNC";
  createdAt: string;
  error?: string;
  payload: Record<string, unknown>;
};

type ActionMessage = {
  tone: "success" | "error";
  text: string;
};

const defaultDashboardData: DashboardData = {
  summary: {
    facilities: 0,
    totalCollectedKg: 0,
    openInvoices: 0,
    totalPayments: 0,
  },
  report: {
    totals: {
      totalCollectedKg: 0,
      collections: 0,
      visits: 0,
      payments: 0,
      invoices: 0,
      complaints: 0,
      totalPayments: 0,
    },
  },
  facilities: [],
  collections: [],
  visits: [],
  invoices: [],
  payments: [],
  complaints: [],
  notifications: [],
  staff: [],
  approvals: [],
  signups: [],
  settings: null,
  dailyAssistant: {
    overdueCollections: [],
    overduePayments: [],
    missingInvoices: [],
  },
  weeklyAssistant: {
    overdueCollections: [],
    overduePayments: [],
    missingInvoices: [],
  },
  monthlyAssistant: {
    overdueCollections: [],
    overduePayments: [],
    missingInvoices: [],
  },
  serviceMonitoring: [],
};

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<DashboardData>(defaultDashboardData);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ActionMessage | null>(null);
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<OfflineQueueItem[]>([]);
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [branding, setBranding] = useState<BrandingConfig>(() => loadBranding());

  const [facilityForm, setFacilityForm] = useState({
    name: "",
    code: "",
    type: "HOSPITAL",
    address: "",
    city: "Lagos",
    state: "Lagos",
    lga: "Ikeja",
    contactPerson: "",
    phone: "",
    email: "",
    billingType: "KG_BASED",
    ratePerKg: "400",
    collectionFrequency: "WEEKLY",
  });
  const [collectionForm, setCollectionForm] = useState({
    facilityId: "",
    weightKg: "12",
    binCount: "2",
    wasteType: "INFECTIOUS",
    manifestNo: buildReference("MAN"),
    notes: "Captured through admin portal.",
  });
  const [visitForm, setVisitForm] = useState({
    facilityId: "",
    purpose: "RELATIONSHIP_VISIT",
    notes: "Routine facility engagement.",
    gpsCoordinates: "6.6018,3.3515",
  });
  const [invoiceForm, setInvoiceForm] = useState({
    facilityId: "",
    amountDue: "50000",
    totalWeight: "0",
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
  });
  const [paymentForm, setPaymentForm] = useState({
    invoiceId: "",
    amount: "25000",
    method: "Bank Transfer",
    notes: "Received and pending verification.",
  });
  const [complaintForm, setComplaintForm] = useState({
    facilityId: "",
    type: "SERVICE",
    description: "Collection delay complaint logged for follow-up.",
  });
  const [approvalForm, setApprovalForm] = useState({
    facilityId: "",
    reason: "Pricing adjustment pending approval.",
    oldValue: "400",
    newValue: "450",
  });
  const [settingsForm, setSettingsForm] = useState({
    companyName: "",
    address: "",
    kgRate: "400",
    invoicePrefix: "JPA-INV-",
  });
  const [brandingForm, setBrandingForm] = useState<BrandingConfig>(() => loadBranding());
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "SuperAdmin@123",
    newPassword: "SuperAdmin@123",
  });
  const [offlineCollection, setOfflineCollection] = useState({
    facilityId: "",
    weightKg: "8",
    binCount: "1",
    wasteType: "INFECTIOUS",
    manifestNo: buildReference("OFF"),
    notes: "Offline collection capture.",
    signatureName: "Driver Confirmation",
    gpsLocation: "6.6018,3.3515",
    photoUrls: [] as string[],
  });
  const [offlineVisit, setOfflineVisit] = useState({
    facilityId: "",
    purpose: "WASTE_COLLECTION",
    notes: "Offline visit record.",
    gpsCoordinates: "6.6018,3.3515",
    photoUrls: [] as string[],
  });

  useEffect(() => {
    const activeSession = loadSession();
    if (!activeSession) {
      router.replace("/login");
      return;
    }
    setSession(activeSession);
    setOnline(window.navigator.onLine);
    setQueue(loadOfflineQueue());
    const storedMode = loadThemeMode(activeSession.user.id);
    setThemeMode(storedMode);
    applyThemeMode(storedMode);

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [router]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const workspaceTitle = useMemo(() => {
    switch (session?.user.role) {
      case "OPERATIONS_MANAGER":
        return "Operations Dashboard";
      case "CLIENT_SERVICE_OFFICER":
        return "Client Service Dashboard";
      case "ACCOUNTANT":
        return "Accountant Dashboard";
      case "DRIVER":
        return "Collection Dashboard";
      case "SUPER_ADMIN":
      default:
        return "Admin Dashboard";
    }
  }, [session?.user.role]);

  const refreshDashboard = useCallback(async () => {
    if (!session) {
      return;
    }

    setLoading(true);
    try {
      const token = session!.accessToken;
      const [
        summary,
        report,
        facilities,
        collections,
        visits,
        invoices,
        payments,
        complaints,
        notifications,
        staff,
        approvals,
        signups,
        settings,
        dailyAssistant,
        weeklyAssistant,
        monthlyAssistant,
      ] = await Promise.all([
        apiFetch<Summary>("/reports/dashboard-summary", undefined, token),
        apiFetch<DashboardData["report"]>(
          "/reports/operational?range=daily",
          undefined,
          token,
        ),
        apiFetch<Facility[]>("/facilities", undefined, token),
        apiFetch<Collection[]>("/collections", undefined, token),
        apiFetch<Visit[]>("/visits", undefined, token),
        apiFetch<Invoice[]>("/invoices", undefined, token),
        apiFetch<Payment[]>("/payments", undefined, token),
        apiFetch<Complaint[]>("/complaints", undefined, token),
        apiFetch<Notification[]>(
          `/notifications?userId=${session.user.id}`,
          undefined,
          token,
        ),
        apiFetch<StaffUser[]>("/users", undefined, token).catch(() => []),
        apiFetch<Approval[]>("/approvals", undefined, token).catch(() => []),
        apiFetch<SignupRequest[]>(
          "/signup-requests",
          undefined,
          token,
        ).catch(() => []),
        apiFetch<Settings | null>("/settings", undefined, token).catch(
          () => null,
        ),
        apiFetch<AiAssistant>("/ai/daily-assistant", undefined, token),
        apiFetch<AiAssistant>("/ai/weekly-assistant", undefined, token),
        apiFetch<AiAssistant>("/ai/monthly-assistant", undefined, token),
      ]);

      const monitoring = await Promise.all(
        facilities.slice(0, 6).map((facility) =>
          apiFetch<ServiceMonitoring>(
            `/facilities/${facility.id}/service-monitoring`,
            undefined,
            token,
          ),
        ),
      );

      setData({
        summary,
        report,
        facilities,
        collections,
        visits,
        invoices,
        payments,
        complaints,
        notifications,
        staff,
        approvals,
        signups,
        settings,
        dailyAssistant,
        weeklyAssistant,
        monthlyAssistant,
        serviceMonitoring: monitoring,
      });

      if (settings) {
        setSettingsForm({
          companyName: settings.companyName ?? "",
          address: settings.address ?? "",
          kgRate: String(settings.kgRate ?? 400),
          invoicePrefix: settings.invoicePrefix ?? "INV-",
        });
      }
      const nextBranding = buildBrandingFromSettings(settings, loadBranding());
      setBranding(nextBranding);
      setBrandingForm(nextBranding);
      saveBranding(nextBranding);
    } catch (dashboardError) {
      setMessage({
        tone: "error",
        text:
          dashboardError instanceof Error
            ? dashboardError.message
            : "Could not load the dashboard.",
      });
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => {
    if (session && online && queue.some((item) => item.status !== "COMPLETED")) {
      void syncOfflineQueue();
    }
  }, [online, queue, session]);

  async function runAction(action: () => Promise<void>, successText: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ tone: "success", text: successText });
      await refreshDashboard();
    } catch (actionError) {
      setMessage({
        tone: "error",
        text:
          actionError instanceof Error
            ? actionError.message
            : "Action failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFacility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/facilities",
        {
          method: "POST",
          body: JSON.stringify({
            ...facilityForm,
            ratePerKg: Number(facilityForm.ratePerKg),
          }),
        },
        session.accessToken,
      );
      setFacilityForm((current) => ({ ...current, name: "", code: "", contactPerson: "", phone: "", email: "" }));
    }, "Facility created successfully.");
  }

  async function handleCreateCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/collections",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: collectionForm.facilityId,
            driverId: session.user.id,
            weightKg: Number(collectionForm.weightKg),
            binCount: Number(collectionForm.binCount),
            wasteType: collectionForm.wasteType,
            manifestNo: collectionForm.manifestNo,
            notes: collectionForm.notes,
          }),
        },
        session.accessToken,
      );
      setCollectionForm((current) => ({
        ...current,
        manifestNo: buildReference("MAN"),
      }));
    }, "Collection recorded successfully.");
  }

  async function handleCreateVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/visits",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: visitForm.facilityId,
            staffId: session.user.id,
            purpose: visitForm.purpose,
            notes: visitForm.notes,
            gpsCoordinates: visitForm.gpsCoordinates,
          }),
        },
        session.accessToken,
      );
    }, "Visit created successfully.");
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      const today = new Date();
      await apiFetch(
        "/invoices",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: invoiceForm.facilityId,
            amountDue: Number(invoiceForm.amountDue),
            totalWeight: Number(invoiceForm.totalWeight),
            dueDate: invoiceForm.dueDate,
            periodStart: new Date(today.getFullYear(), today.getMonth(), 1).toISOString(),
            periodEnd: today.toISOString(),
            generatedById: session.user.id,
          }),
        },
        session.accessToken,
      );
    }, "Invoice generated successfully.");
  }

  async function handleCreatePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/payments",
        {
          method: "POST",
          body: JSON.stringify({
            invoiceId: paymentForm.invoiceId,
            amount: Number(paymentForm.amount),
            method: paymentForm.method,
            notes: paymentForm.notes,
          }),
        },
        session.accessToken,
      );
    }, "Payment recorded successfully.");
  }

  async function handleCreateComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/complaints",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: complaintForm.facilityId,
            submittedById: session.user.id,
            type: complaintForm.type,
            description: complaintForm.description,
          }),
        },
        session.accessToken,
      );
    }, "Complaint logged successfully.");
  }

  async function handleCreateApproval(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/approvals",
        {
          method: "POST",
          body: JSON.stringify({
            type: "FACILITY_PRICING_UPDATE",
            entityName: "facility-pricing",
            entityId: approvalForm.facilityId,
            requestedById: session.user.id,
            facilityId: approvalForm.facilityId,
            oldValues: { ratePerKg: Number(approvalForm.oldValue) },
            newValues: { ratePerKg: Number(approvalForm.newValue) },
            reason: approvalForm.reason,
          }),
        },
        session.accessToken,
      );
    }, "Approval request submitted.");
  }

  async function handleUpdateSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/settings",
        {
          method: "PUT",
          body: JSON.stringify({
            companyName: settingsForm.companyName,
            address: settingsForm.address,
            kgRate: Number(settingsForm.kgRate),
            invoicePrefix: settingsForm.invoicePrefix,
          }),
        },
        session.accessToken,
      );
    }, "System settings updated.");
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/auth/change-password",
        {
          method: "POST",
          body: JSON.stringify(passwordForm),
        },
        session.accessToken,
      );
    }, "Password changed successfully.");
  }

  async function handleVerifyPayment(paymentId: string) {
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        `/payments/${paymentId}/verify`,
        {
          method: "POST",
          body: JSON.stringify({ verifiedById: session.user.id }),
        },
        session.accessToken,
      );
    }, "Payment verified successfully.");
  }

  async function handleReviewApproval(approvalId: string, decision: "APPROVED" | "REJECTED") {
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        `/approvals/${approvalId}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reviewedById: session.user.id,
            decision,
          }),
        },
        session.accessToken,
      );
    }, `Approval ${decision.toLowerCase()} successfully.`);
  }

  async function handleReviewSignup(signupId: string, approve: boolean) {
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        `/signup-requests/${signupId}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reviewedById: session.user.id,
            approve,
          }),
        },
        session.accessToken,
      );
    }, approve ? "Signup approved and account generated." : "Signup rejected.");
  }

  async function handleMarkNotificationRead(notificationId: string) {
    if (!session) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        `/notifications/${notificationId}/read`,
        { method: "POST" },
        session.accessToken,
      );
    }, "Notification marked as read.");
  }

  async function handleOfflineCollectionFiles(files: FileList | null) {
    const photoUrls = await filesToDataUrls(files);
    setOfflineCollection((current) => ({ ...current, photoUrls }));
  }

  async function handleOfflineVisitFiles(files: FileList | null) {
    const photoUrls = await filesToDataUrls(files);
    setOfflineVisit((current) => ({ ...current, photoUrls }));
  }

  function addOfflineCollection() {
    if (!session) {
      return;
    }

    const item: OfflineQueueItem = {
      id: crypto.randomUUID(),
      kind: "collection",
      clientReference: buildReference("offline-col"),
      status: "PENDING_SYNC",
      createdAt: new Date().toISOString(),
      payload: {
        facilityId: offlineCollection.facilityId,
        driverId: session.user.id,
        weightKg: Number(offlineCollection.weightKg),
        binCount: Number(offlineCollection.binCount),
        wasteType: offlineCollection.wasteType,
        manifestNo: offlineCollection.manifestNo,
        notes: offlineCollection.notes,
        photoUrls: offlineCollection.photoUrls,
        gpsLocation: offlineCollection.gpsLocation,
        signatureUrl: `signature://${offlineCollection.signatureName}`,
      },
    };

    const nextQueue = [item, ...queue];
    updateQueue(nextQueue);
    setMessage({
      tone: "success",
      text: "Offline collection saved locally as Pending Sync.",
    });
    setOfflineCollection((current) => ({
      ...current,
      manifestNo: buildReference("OFF"),
      photoUrls: [],
    }));
  }

  function addOfflineVisit() {
    if (!session) {
      return;
    }

    const clientReference = buildReference("offline-visit");
    const item: OfflineQueueItem = {
      id: crypto.randomUUID(),
      kind: "visit",
      clientReference,
      status: "PENDING_SYNC",
      createdAt: new Date().toISOString(),
      payload: {
        facilityId: offlineVisit.facilityId,
        staffId: session.user.id,
        purpose: offlineVisit.purpose,
        notes: offlineVisit.notes,
        gpsCoordinates: offlineVisit.gpsCoordinates,
        photos: offlineVisit.photoUrls,
        clientReference,
      },
    };

    const nextQueue = [item, ...queue];
    updateQueue(nextQueue);
    setMessage({
      tone: "success",
      text: "Offline visit saved locally as Pending Sync.",
    });
    setOfflineVisit((current) => ({ ...current, photoUrls: [] }));
  }

  async function syncOfflineQueue() {
    if (!session) {
      return;
    }

    const pendingItems = queue.filter((item) => item.status !== "COMPLETED");
    if (!pendingItems.length || !online) {
      return;
    }

    const syncingItems = queue.map((item) =>
      item.status === "COMPLETED"
        ? item
        : { ...item, status: "SYNCING" as const, error: undefined },
    );
    updateQueue(syncingItems);

    try {
      const collectionsToSync = syncingItems.filter(
        (item) => item.kind === "collection" && item.status === "SYNCING",
      );
      const visitsToSync = syncingItems.filter(
        (item) => item.kind === "visit" && item.status === "SYNCING",
      );

      const [collectionResults, visitResults] = await Promise.all([
        collectionsToSync.length
          ? apiFetch<Array<{ clientReference: string; status: string }>>(
              "/collections/offline-sync",
              {
                method: "POST",
                body: JSON.stringify({
                  collections: collectionsToSync.map((item) => ({
                    ...item.payload,
                    clientReference: item.clientReference,
                  })),
                }),
              },
              session.accessToken,
            )
          : Promise.resolve([]),
        visitsToSync.length
          ? apiFetch<Array<{ clientReference: string; status: string }>>(
              "/visits/offline-sync",
              {
                method: "POST",
                body: JSON.stringify({
                  visits: visitsToSync.map((item) => ({
                    ...item.payload,
                    clientReference: item.clientReference,
                  })),
                }),
              },
              session.accessToken,
            )
          : Promise.resolve([]),
      ]);

      const resultMap = new Map<string, string>();
      for (const result of [...collectionResults, ...visitResults]) {
        resultMap.set(result.clientReference, result.status);
      }

      updateQueue(
        syncingItems.map((item) => {
          if (item.status !== "SYNCING") {
            return item;
          }

          const status = resultMap.get(item.clientReference);
          return status === "SYNCED" || status === "DUPLICATE"
            ? { ...item, status: "COMPLETED" as const }
            : {
                ...item,
                status: "FAILED_SYNC" as const,
                error: "Sync response missing for queued record.",
              };
        }),
      );

      setMessage({
        tone: "success",
        text: "Offline queue synchronized successfully.",
      });
      await refreshDashboard();
    } catch (syncError) {
      updateQueue(
        syncingItems.map((item) =>
          item.status === "SYNCING"
            ? {
                ...item,
                status: "FAILED_SYNC" as const,
                error:
                  syncError instanceof Error
                    ? syncError.message
                    : "Sync failed.",
              }
            : item,
        ),
      );
      setMessage({
        tone: "error",
        text:
          syncError instanceof Error
            ? syncError.message
            : "Offline sync failed.",
      });
    }
  }

  function updateQueue(nextQueue: OfflineQueueItem[]) {
    setQueue(nextQueue);
    window.localStorage.setItem(DRIVER_QUEUE_KEY, JSON.stringify(nextQueue));
  }

  function clearCompletedQueue() {
    const nextQueue = queue.filter((item) => item.status !== "COMPLETED");
    updateQueue(nextQueue);
  }

  async function handleBrandingUpload(
    field:
      | "primaryLogo"
      | "secondaryLogo"
      | "governmentLogo"
      | "partnerLogo"
      | "adminHeroImage"
      | "clientHeroImage",
    files: FileList | null,
  ) {
    const [asset] = await filesToDataUrls(files);
    if (!asset) {
      return;
    }
    setBrandingForm((current) => ({ ...current, [field]: asset }));
  }

  function handleSaveBranding() {
    saveBranding(brandingForm);
    setBranding(brandingForm);
    setMessage({
      tone: "success",
      text: "Branding assets saved for admin and client portal surfaces.",
    });
  }

  function toggleTheme() {
    if (!session) {
      return;
    }
    const nextMode: ThemeMode = themeMode === "light" ? "dark" : "light";
    setThemeMode(nextMode);
    applyThemeMode(nextMode);
    saveThemeMode(nextMode, session.user.id);
  }

  function scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
    setSidebarOpen(false);
  }

  function logout() {
    clearSession();
    router.replace("/login");
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="rounded-3xl border border-white/10 bg-slate-900/80 px-6 py-5 text-sm text-slate-300">
          Loading authenticated workspace...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-transparent">
      <div
        className={`fixed inset-0 z-40 bg-black/45 transition lg:hidden ${
          sidebarOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[288px] flex-col bg-[#111111] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{branding.systemName}</p>
            <p className="truncate text-xs text-slate-400">{branding.companyName}</p>
          </div>
          <button
            className="rounded-2xl border border-white/10 p-2 text-slate-300 transition hover:bg-white/5 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
          <SidebarGroup
            title="Dashboard"
            items={[
              { label: "Executive Overview", icon: LayoutDashboard, onClick: () => scrollToSection("top") },
              { label: "AI Recommendations", icon: Brain, onClick: () => scrollToSection("ai-center") },
            ]}
          />
          <SidebarGroup
            title="Facilities"
            items={[
              { label: "All Facilities", icon: Building2, onClick: () => scrollToSection("facilities") },
              { label: "Onboarding Requests", icon: ClipboardList, onClick: () => scrollToSection("onboarding") },
              { label: "Facility Visits", icon: MapPinned, onClick: () => scrollToSection("operations") },
            ]}
          />
          <SidebarGroup
            title="Operations"
            items={[
              { label: "Collections", icon: Truck, onClick: () => scrollToSection("operations") },
              { label: "Route Management", icon: Route, onClick: () => scrollToSection("operations") },
              { label: "Driver Offline Mode", icon: RefreshCw, onClick: () => scrollToSection("offline") },
            ]}
          />
          <SidebarGroup
            title="Finance"
            items={[
              { label: "Invoices", icon: Receipt, onClick: () => scrollToSection("finance") },
              { label: "Payments", icon: Wallet, onClick: () => scrollToSection("finance") },
              { label: "Outstanding Balances", icon: AlertTriangle, onClick: () => scrollToSection("finance") },
            ]}
          />
          <SidebarGroup
            title="Administration"
            items={[
              { label: "Settings", icon: Settings2, onClick: () => scrollToSection("settings") },
              { label: "Branding", icon: Palette, onClick: () => scrollToSection("branding") },
              { label: "Staff", icon: Users2, onClick: () => scrollToSection("staff") },
            ]}
          />
        </div>
        <div className="border-t border-white/10 px-4 py-4">
          <button
            className="flex w-full items-center gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm text-white transition hover:bg-white/5"
            onClick={logout}
            type="button"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="lg:pl-[288px]">
        <div className="mx-auto flex min-h-screen max-w-[1680px] flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <header
            id="top"
            className="rounded-[2rem] border border-[var(--border)] bg-[color:color-mix(in_srgb,var(--surface)_90%,transparent)] p-6 shadow-[var(--shadow-soft)] backdrop-blur"
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="flex items-start gap-3">
                <button
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] transition hover:shadow-[var(--shadow-card)] lg:hidden"
                  onClick={() => setSidebarOpen(true)}
                  type="button"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="rounded-2xl bg-[var(--primary)] p-3 text-white shadow-[var(--shadow-soft)]">
                  <LayoutDashboard className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--primary)]">
                    {workspaceTitle}
                  </p>
                  <h1 className="mt-2 text-3xl font-semibold text-[var(--foreground)]">
                    Enterprise healthcare operations command center
                  </h1>
                  <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">
                    Signed in as {session.user.fullName} ({formatRole(session.user.role)}). Light mode is the default workspace and every active workflow keeps the existing business logic intact.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button className={buttonClassName} onClick={() => scrollToSection("facilities")} type="button">
                      <Building2 className="h-4 w-4" />
                      <span>New Facility</span>
                    </button>
                    <button className={ghostButtonClassName} onClick={() => scrollToSection("finance")} type="button">
                      <Receipt className="h-4 w-4" />
                      <span>Generate Invoice</span>
                    </button>
                    <button className={ghostButtonClassName} onClick={() => scrollToSection("branding")} type="button">
                      <Palette className="h-4 w-4" />
                      <span>Branding</span>
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Badge label={online ? "Online" : "Offline"} tone={online ? "green" : "amber"} />
                <Badge label={themeMode === "light" ? "Light Mode" : "Dark Mode"} tone="blue" />
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-right">
                  <p className="text-xs uppercase tracking-[0.22em] text-[var(--muted)]">Africa/Lagos</p>
                  <p className="text-sm font-semibold text-[var(--foreground)]">{formatPortalClock(clock)}</p>
                </div>
                <button className={ghostButtonClassName} onClick={toggleTheme} type="button">
                  {themeMode === "light" ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" />}
                  <span>Switch Theme</span>
                </button>
                <button className={ghostButtonClassName} onClick={() => void refreshDashboard()} type="button">
                  <RefreshCw className="h-4 w-4" />
                  <span>Refresh</span>
                </button>
                <Link className={ghostButtonClassName} href="/">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Home</span>
                </Link>
                <button className={ghostButtonClassName} onClick={logout} type="button">
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </header>

          {message ? (
            <div
              className={`rounded-2xl border px-4 py-3 text-sm shadow-[var(--shadow-soft)] ${
                message.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {message.text}
            </div>
          ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Facilities"
          value={String(data.summary.facilities)}
          detail={`${data.serviceMonitoring.filter((item) => item.serviceStatus === "RED").length} overdue SLAs`}
        />
        <StatCard
          title="Collected KG"
          value={formatNumber(data.summary.totalCollectedKg)}
          detail={`${data.report.totals.collections} collections in daily report`}
        />
        <StatCard
          title="Open Invoices"
          value={String(data.summary.openInvoices)}
          detail={`${data.dailyAssistant.missingInvoices.length} missing invoices flagged`}
        />
        <StatCard
          title="Payments"
          value={formatCurrency(data.summary.totalPayments)}
          detail={`${data.dailyAssistant.overduePayments.length} overdue payments`}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel id="ai-center" title="AI Assistant Engine" subtitle="Daily, weekly, and monthly monitoring snapshots">
          <div className="grid gap-4 md:grid-cols-3">
            <MiniMetric
              label="Missing Collections"
              value={String(data.dailyAssistant.overdueCollections.length)}
              help="Daily assistant"
            />
            <MiniMetric
              label="Overdue Payments"
              value={String(data.weeklyAssistant.overduePayments.length)}
              help="Weekly assistant"
            />
            <MiniMetric
              label="Missing Invoices"
              value={String(data.monthlyAssistant.missingInvoices.length)}
              help="Monthly assistant"
            />
          </div>
          <div className="mt-4 grid gap-3">
            {data.dailyAssistant.overdueCollections.slice(0, 4).map((item, index) => (
              <ListRow
                key={`ai-${index}`}
                title={String(item.facilityName ?? "Facility")}
                meta={`Overdue by ${String(item.daysSinceCollection ?? 0)} days`}
              />
            ))}
            {!data.dailyAssistant.overdueCollections.length ? (
              <EmptyState text="No overdue collection detected by the daily assistant." />
            ) : null}
          </div>
        </Panel>

        <Panel title="Service Monitoring" subtitle="Automatic SLA engine output">
          <div className="space-y-3">
            {data.serviceMonitoring.map((item) => (
              <ListRow
                key={item.facilityId}
                title={
                  data.facilities.find((facility) => facility.id === item.facilityId)?.name ??
                  "Facility"
                }
                meta={`SLA ${item.slaScore}% | Compliance ${item.complianceRate}% | Missed ${item.missedCollections}`}
                trailing={<Badge label={item.serviceStatus} tone={toneFromStatus(item.serviceStatus)} />}
              />
            ))}
            {!data.serviceMonitoring.length ? (
              <EmptyState text="No service monitoring data available." />
            ) : null}
          </div>
        </Panel>
      </section>

      <section id="facilities" className="grid gap-6 xl:grid-cols-3">
        <Panel title="Facilities" subtitle="Create and track active healthcare facilities">
          {canManageFacilities(session.user.role) ? (
            <form className="space-y-3" onSubmit={handleCreateFacility}>
              <Input label="Facility name" value={facilityForm.name} onChange={(value) => setFacilityForm((current) => ({ ...current, name: value }))} />
              <Input label="Facility code" value={facilityForm.code} onChange={(value) => setFacilityForm((current) => ({ ...current, code: value.toUpperCase() }))} />
              <Input label="Contact person" value={facilityForm.contactPerson} onChange={(value) => setFacilityForm((current) => ({ ...current, contactPerson: value }))} />
              <Input label="Phone" value={facilityForm.phone} onChange={(value) => setFacilityForm((current) => ({ ...current, phone: value }))} />
              <Input label="Email" value={facilityForm.email} onChange={(value) => setFacilityForm((current) => ({ ...current, email: value }))} />
              <Input label="Address" value={facilityForm.address} onChange={(value) => setFacilityForm((current) => ({ ...current, address: value }))} />
              <button className={buttonClassName} disabled={busy} type="submit">
                {busy ? "Saving..." : "Create facility"}
              </button>
            </form>
          ) : (
            <EmptyState text="This role has read-only facility access." />
          )}
          <div className="mt-4 space-y-3">
            {data.facilities.slice(0, 4).map((facility) => (
              <ListRow
                key={facility.id}
                title={`${facility.name} (${facility.code})`}
                meta={`${facility.type} | ${facility.collectionFrequency} | Outstanding ${formatCurrency(
                  facility.outstandingBalance,
                )}`}
              />
            ))}
          </div>
        </Panel>

        <Panel id="operations" title="Collections And Visits" subtitle="Live capture and field operations">
          {canManageCollections(session.user.role) ? (
            <>
              <form className="space-y-3" onSubmit={handleCreateCollection}>
                <SelectField
                  label="Collection facility"
                  value={collectionForm.facilityId}
                  onChange={(value) =>
                    setCollectionForm((current) => ({ ...current, facilityId: value }))
                  }
                  options={data.facilities.map((facility) => ({
                    label: facility.name,
                    value: facility.id,
                  }))}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Weight (KG)" value={collectionForm.weightKg} onChange={(value) => setCollectionForm((current) => ({ ...current, weightKg: value }))} />
                  <Input label="Bin count" value={collectionForm.binCount} onChange={(value) => setCollectionForm((current) => ({ ...current, binCount: value }))} />
                </div>
                <Input label="Manifest number" value={collectionForm.manifestNo} onChange={(value) => setCollectionForm((current) => ({ ...current, manifestNo: value }))} />
                <Input label="Waste type" value={collectionForm.wasteType} onChange={(value) => setCollectionForm((current) => ({ ...current, wasteType: value }))} />
                <Textarea label="Collection notes" value={collectionForm.notes} onChange={(value) => setCollectionForm((current) => ({ ...current, notes: value }))} />
                <button className={buttonClassName} disabled={busy} type="submit">
                  Record collection
                </button>
              </form>

              <form className="mt-6 space-y-3" onSubmit={handleCreateVisit}>
                <SelectField
                  label="Visit facility"
                  value={visitForm.facilityId}
                  onChange={(value) =>
                    setVisitForm((current) => ({ ...current, facilityId: value }))
                  }
                  options={data.facilities.map((facility) => ({
                    label: facility.name,
                    value: facility.id,
                  }))}
                />
                <SelectField
                  label="Purpose"
                  value={visitForm.purpose}
                  onChange={(value) =>
                    setVisitForm((current) => ({ ...current, purpose: value }))
                  }
                  options={[
                    "WASTE_COLLECTION",
                    "RELATIONSHIP_VISIT",
                    "PAYMENT_FOLLOW_UP",
                    "COMPLIANCE_INSPECTION",
                  ].map((value) => ({ label: value, value }))}
                />
                <Input label="GPS coordinates" value={visitForm.gpsCoordinates} onChange={(value) => setVisitForm((current) => ({ ...current, gpsCoordinates: value }))} />
                <Textarea label="Visit notes" value={visitForm.notes} onChange={(value) => setVisitForm((current) => ({ ...current, notes: value }))} />
                <button className={buttonClassName} disabled={busy} type="submit">
                  Create visit
                </button>
              </form>
            </>
          ) : (
            <EmptyState text="This role cannot create collections or visits." />
          )}
        </Panel>

        <Panel id="finance" title="Finance" subtitle="Invoice, payment, and outstanding balance workflows">
          {canManageFinance(session.user.role) ? (
            <>
              <form className="space-y-3" onSubmit={handleCreateInvoice}>
                <SelectField
                  label="Invoice facility"
                  value={invoiceForm.facilityId}
                  onChange={(value) =>
                    setInvoiceForm((current) => ({ ...current, facilityId: value }))
                  }
                  options={data.facilities.map((facility) => ({
                    label: facility.name,
                    value: facility.id,
                  }))}
                />
                <Input label="Amount due" value={invoiceForm.amountDue} onChange={(value) => setInvoiceForm((current) => ({ ...current, amountDue: value }))} />
                <Input label="Total weight" value={invoiceForm.totalWeight} onChange={(value) => setInvoiceForm((current) => ({ ...current, totalWeight: value }))} />
                <label className="block">
                  <span className="mb-2 block text-sm text-slate-300">Due date</span>
                  <input
                    className={inputClassName}
                    onChange={(event) =>
                      setInvoiceForm((current) => ({
                        ...current,
                        dueDate: event.target.value,
                      }))
                    }
                    type="date"
                    value={invoiceForm.dueDate}
                  />
                </label>
                <button className={buttonClassName} disabled={busy} type="submit">
                  Generate invoice
                </button>
              </form>

              <form className="mt-6 space-y-3" onSubmit={handleCreatePayment}>
                <SelectField
                  label="Invoice"
                  value={paymentForm.invoiceId}
                  onChange={(value) =>
                    setPaymentForm((current) => ({ ...current, invoiceId: value }))
                  }
                  options={data.invoices.map((invoice) => ({
                    label: `${invoice.invoiceNo} - ${formatCurrency(invoice.amountDue)}`,
                    value: invoice.id,
                  }))}
                />
                <Input label="Amount received" value={paymentForm.amount} onChange={(value) => setPaymentForm((current) => ({ ...current, amount: value }))} />
                <Input label="Payment method" value={paymentForm.method} onChange={(value) => setPaymentForm((current) => ({ ...current, method: value }))} />
                <Textarea label="Payment notes" value={paymentForm.notes} onChange={(value) => setPaymentForm((current) => ({ ...current, notes: value }))} />
                <button className={buttonClassName} disabled={busy} type="submit">
                  Record payment
                </button>
              </form>
            </>
          ) : (
            <EmptyState text="This role has no finance creation access." />
          )}
        </Panel>
      </section>

      <section id="onboarding" className="grid gap-6 xl:grid-cols-3">
        <Panel title="Complaints" subtitle="Complaint center and follow-up logging">
          <form className="space-y-3" onSubmit={handleCreateComplaint}>
            <SelectField
              label="Facility"
              value={complaintForm.facilityId}
              onChange={(value) =>
                setComplaintForm((current) => ({ ...current, facilityId: value }))
              }
              options={data.facilities.map((facility) => ({
                label: facility.name,
                value: facility.id,
              }))}
            />
            <SelectField
              label="Complaint type"
              value={complaintForm.type}
              onChange={(value) =>
                setComplaintForm((current) => ({ ...current, type: value }))
              }
              options={["SERVICE", "BILLING", "STAFF", "ENVIRONMENTAL"].map((value) => ({
                label: value,
                value,
              }))}
            />
            <Textarea
              label="Description"
              value={complaintForm.description}
              onChange={(value) =>
                setComplaintForm((current) => ({ ...current, description: value }))
              }
            />
            <button className={buttonClassName} disabled={busy} type="submit">
              Submit complaint
            </button>
          </form>
          <div className="mt-4 space-y-3">
            {data.complaints.slice(0, 4).map((complaint) => (
              <ListRow
                key={complaint.id}
                title={`${complaint.reference} - ${complaint.type}`}
                meta={`${complaint.facility?.name ?? "Facility"} | ${complaint.status}`}
              />
            ))}
          </div>
        </Panel>

        <Panel title="Approvals" subtitle="Protected changes require Super Admin review">
          <form className="space-y-3" onSubmit={handleCreateApproval}>
            <SelectField
              label="Facility"
              value={approvalForm.facilityId}
              onChange={(value) =>
                setApprovalForm((current) => ({ ...current, facilityId: value }))
              }
              options={data.facilities.map((facility) => ({
                label: facility.name,
                value: facility.id,
              }))}
            />
            <Input label="Current KG rate" value={approvalForm.oldValue} onChange={(value) => setApprovalForm((current) => ({ ...current, oldValue: value }))} />
            <Input label="Requested KG rate" value={approvalForm.newValue} onChange={(value) => setApprovalForm((current) => ({ ...current, newValue: value }))} />
            <Textarea label="Reason" value={approvalForm.reason} onChange={(value) => setApprovalForm((current) => ({ ...current, reason: value }))} />
            <button className={buttonClassName} disabled={busy} type="submit">
              Request approval
            </button>
          </form>
          <div className="mt-4 space-y-3">
            {data.approvals.slice(0, 5).map((approval) => (
              <div
                key={approval.id}
                className="rounded-2xl border border-white/10 bg-slate-950/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{approval.type}</p>
                    <p className="mt-1 text-sm text-slate-300">{approval.reason}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      Requested by {approval.requestedBy?.fullName ?? "Unknown"} on{" "}
                      {formatDateTime(approval.createdAt)}
                    </p>
                  </div>
                  <Badge label={approval.status} tone={toneFromStatus(approval.status)} />
                </div>
                {canReviewApprovals(session.user.role) &&
                approval.status === "PENDING_APPROVAL" ? (
                  <div className="mt-3 flex gap-2">
                    <button
                      className={buttonClassName}
                      onClick={() => void handleReviewApproval(approval.id, "APPROVED")}
                      type="button"
                    >
                      Approve
                    </button>
                    <button
                      className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-100 transition hover:bg-rose-500/20"
                      onClick={() => void handleReviewApproval(approval.id, "REJECTED")}
                      type="button"
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Onboarding Workflow" subtitle="Hospital signup review and credential generation">
          {canManageOnboarding(session.user.role) ? (
            <div className="space-y-3">
              {data.signups.map((signup) => (
                <div
                  key={signup.id}
                  className="rounded-2xl border border-white/10 bg-slate-950/50 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">{signup.facilityName}</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {signup.facilityType} | {signup.contactPerson} | {signup.email}
                      </p>
                    </div>
                    <Badge label={signup.status} tone={toneFromStatus(signup.status)} />
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Requested {formatDateTime(signup.createdAt)}
                  </p>
                  {signup.generatedUsername ? (
                    <p className="mt-2 text-xs text-emerald-100">
                      Generated credentials: {signup.generatedUsername} / {signup.generatedPassword}
                    </p>
                  ) : null}
                  {signup.status !== "APPROVED" && signup.status !== "REJECTED" ? (
                    <div className="mt-3 flex gap-2">
                      <button
                        className={buttonClassName}
                        onClick={() => void handleReviewSignup(signup.id, true)}
                        type="button"
                      >
                        Approve
                      </button>
                      <button
                        className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-100 transition hover:bg-rose-500/20"
                        onClick={() => void handleReviewSignup(signup.id, false)}
                        type="button"
                      >
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
              {!data.signups.length ? (
                <EmptyState text="No onboarding requests available." />
              ) : null}
            </div>
          ) : (
            <EmptyState text="This role has no onboarding review access." />
          )}
        </Panel>
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Panel id="communication" title="Notifications" subtitle="In-app notification center">
          <div className="space-y-3">
            {data.notifications.map((notification) => (
              <div
                key={notification.id}
                className="rounded-2xl border border-white/10 bg-slate-950/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{notification.title}</p>
                    <p className="mt-1 text-sm text-slate-300">{notification.message}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {notification.channel} | {formatDateTime(notification.createdAt)}
                    </p>
                  </div>
                  <Badge
                    label={notification.readAt ? "READ" : notification.status}
                    tone={notification.readAt ? "green" : toneFromStatus(notification.status)}
                  />
                </div>
                {!notification.readAt ? (
                  <button
                    className="mt-3 rounded-2xl border border-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/5"
                    onClick={() => void handleMarkNotificationRead(notification.id)}
                    type="button"
                  >
                    Mark as read
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel id="staff" title="Staff" subtitle="Role visibility and seeded demo accounts">
          <div className="space-y-3">
            {data.staff.map((staffMember) => (
              <ListRow
                key={staffMember.id}
                title={staffMember.fullName}
                meta={`${staffMember.role} | ${staffMember.email}`}
              />
            ))}
            {!data.staff.length ? (
              <EmptyState text="Staff listing unavailable for this role." />
            ) : null}
          </div>
        </Panel>

        <Panel title="Reports" subtitle="Daily report center and operational exports">
          <div className="grid gap-3 sm:grid-cols-2">
            <MiniMetric
              label="Collections"
              value={String(data.report.totals.collections)}
              help="Daily report"
            />
            <MiniMetric
              label="Visits"
              value={String(data.report.totals.visits)}
              help="Daily report"
            />
            <MiniMetric
              label="Invoices"
              value={String(data.report.totals.invoices)}
              help="Daily report"
            />
            <MiniMetric
              label="Complaints"
              value={String(data.report.totals.complaints)}
              help="Daily report"
            />
          </div>
          <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-sm text-slate-300">
            Generated {formatDateTime(new Date())} using Nigerian date and time
            format. Use the backend `/reports/operational` endpoint for daily,
            weekly, and monthly exports.
          </div>
        </Panel>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <Panel id="offline" title="Driver Offline Mode" subtitle="Store collections, visits, photos, and signatures locally">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <SelectField
                label="Offline collection facility"
                value={offlineCollection.facilityId}
                onChange={(value) =>
                  setOfflineCollection((current) => ({ ...current, facilityId: value }))
                }
                options={data.facilities.map((facility) => ({
                  label: facility.name,
                  value: facility.id,
                }))}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Weight (KG)" value={offlineCollection.weightKg} onChange={(value) => setOfflineCollection((current) => ({ ...current, weightKg: value }))} />
                <Input label="Bin count" value={offlineCollection.binCount} onChange={(value) => setOfflineCollection((current) => ({ ...current, binCount: value }))} />
              </div>
              <Input label="Manifest number" value={offlineCollection.manifestNo} onChange={(value) => setOfflineCollection((current) => ({ ...current, manifestNo: value }))} />
              <Input label="Signature name" value={offlineCollection.signatureName} onChange={(value) => setOfflineCollection((current) => ({ ...current, signatureName: value }))} />
              <Input label="GPS coordinates" value={offlineCollection.gpsLocation} onChange={(value) => setOfflineCollection((current) => ({ ...current, gpsLocation: value }))} />
              <Textarea label="Notes" value={offlineCollection.notes} onChange={(value) => setOfflineCollection((current) => ({ ...current, notes: value }))} />
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Collection photos</span>
                <input
                  className={inputClassName}
                  onChange={(event) => void handleOfflineCollectionFiles(event.target.files)}
                  type="file"
                  accept="image/*"
                  multiple
                />
              </label>
              <button className={buttonClassName} onClick={addOfflineCollection} type="button">
                Save collection offline
              </button>
            </div>

            <div className="space-y-3">
              <SelectField
                label="Offline visit facility"
                value={offlineVisit.facilityId}
                onChange={(value) =>
                  setOfflineVisit((current) => ({ ...current, facilityId: value }))
                }
                options={data.facilities.map((facility) => ({
                  label: facility.name,
                  value: facility.id,
                }))}
              />
              <SelectField
                label="Visit purpose"
                value={offlineVisit.purpose}
                onChange={(value) =>
                  setOfflineVisit((current) => ({ ...current, purpose: value }))
                }
                options={[
                  "WASTE_COLLECTION",
                  "PAYMENT_FOLLOW_UP",
                  "RELATIONSHIP_VISIT",
                  "COMPLIANCE_INSPECTION",
                ].map((value) => ({ label: value, value }))}
              />
              <Input label="GPS coordinates" value={offlineVisit.gpsCoordinates} onChange={(value) => setOfflineVisit((current) => ({ ...current, gpsCoordinates: value }))} />
              <Textarea label="Notes" value={offlineVisit.notes} onChange={(value) => setOfflineVisit((current) => ({ ...current, notes: value }))} />
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Visit photos</span>
                <input
                  className={inputClassName}
                  onChange={(event) => void handleOfflineVisitFiles(event.target.files)}
                  type="file"
                  accept="image/*"
                  multiple
                />
              </label>
              <div className="flex gap-2">
                <button className={buttonClassName} onClick={addOfflineVisit} type="button">
                  Save visit offline
                </button>
                <button
                  className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-white transition hover:bg-white/5"
                  onClick={() => void syncOfflineQueue()}
                  type="button"
                >
                  Sync now
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {queue.map((item) => (
              <ListRow
                key={item.id}
                title={`${item.kind === "collection" ? "Collection" : "Visit"} - ${item.clientReference}`}
                meta={`${formatDateTime(item.createdAt)} | ${item.error ?? "Queued for synchronization"}`}
                trailing={<Badge label={labelForSync(item.status)} tone={toneForSync(item.status)} />}
              />
            ))}
            {!queue.length ? (
              <EmptyState text="No offline records queued." />
            ) : null}
          </div>
          {queue.some((item) => item.status === "COMPLETED") ? (
            <button
              className="mt-4 rounded-2xl border border-white/10 px-4 py-3 text-sm text-white transition hover:bg-white/5"
              onClick={clearCompletedQueue}
              type="button"
            >
              Clear completed sync records
            </button>
          ) : null}
        </Panel>

        <Panel id="settings" title="Security And Settings" subtitle="Change password and maintain platform configuration">
          <form className="space-y-3" onSubmit={handleChangePassword}>
            <Input label="Current password" type="password" value={passwordForm.currentPassword} onChange={(value) => setPasswordForm((current) => ({ ...current, currentPassword: value }))} />
            <Input label="New password" type="password" value={passwordForm.newPassword} onChange={(value) => setPasswordForm((current) => ({ ...current, newPassword: value }))} />
            <div className="flex flex-wrap gap-3">
              <button className={buttonClassName} disabled={busy} type="submit">
                <ShieldCheck className="h-4 w-4" />
                <span>Change password</span>
              </button>
              <button className={ghostButtonClassName} onClick={toggleTheme} type="button">
                {themeMode === "light" ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" />}
                <span>Switch theme</span>
              </button>
            </div>
          </form>

          {canManageSettings(session.user.role) ? (
            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <form className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4" onSubmit={handleUpdateSettings}>
                <Input label="Company name" value={settingsForm.companyName} onChange={(value) => setSettingsForm((current) => ({ ...current, companyName: value }))} />
                <Input label="Address" value={settingsForm.address} onChange={(value) => setSettingsForm((current) => ({ ...current, address: value }))} />
                <Input label="Default KG rate" value={settingsForm.kgRate} onChange={(value) => setSettingsForm((current) => ({ ...current, kgRate: value }))} />
                <Input label="Invoice prefix" value={settingsForm.invoicePrefix} onChange={(value) => setSettingsForm((current) => ({ ...current, invoicePrefix: value }))} />
                <button className={buttonClassName} disabled={busy} type="submit">
                  <Settings2 className="h-4 w-4" />
                  <span>Update settings</span>
                </button>
              </form>

              <div id="branding" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <Input label="Brand company name" value={brandingForm.companyName} onChange={(value) => setBrandingForm((current) => ({ ...current, companyName: value }))} />
                <Input label="System name" value={brandingForm.systemName} onChange={(value) => setBrandingForm((current) => ({ ...current, systemName: value }))} />
                <Textarea label="Tagline" value={brandingForm.tagline} onChange={(value) => setBrandingForm((current) => ({ ...current, tagline: value }))} />
                <label className="block">
                  <span className="mb-2 block text-sm text-[var(--foreground)]">Primary logo</span>
                  <input className={inputClassName} type="file" accept="image/*" onChange={(event) => void handleBrandingUpload("primaryLogo", event.target.files)} />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm text-[var(--foreground)]">Admin illustration</span>
                  <input className={inputClassName} type="file" accept="image/*" onChange={(event) => void handleBrandingUpload("adminHeroImage", event.target.files)} />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm text-[var(--foreground)]">Client illustration</span>
                  <input className={inputClassName} type="file" accept="image/*" onChange={(event) => void handleBrandingUpload("clientHeroImage", event.target.files)} />
                </label>
                <button className={buttonClassName} onClick={handleSaveBranding} type="button">
                  <Palette className="h-4 w-4" />
                  <span>Save branding</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState text="Only Super Admin can update core settings." />
            </div>
          )}
        </Panel>
      </section>

          {loading ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)] shadow-[var(--shadow-soft)]">
          Refreshing module data...
        </div>
      ) : null}
        </div>
      </div>
    </main>
  );
}

function loadOfflineQueue(): OfflineQueueItem[] {
  const raw = window.localStorage.getItem(DRIVER_QUEUE_KEY);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as OfflineQueueItem[];
  } catch {
    return [];
  }
}

function buildReference(prefix: string) {
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

function toneFromStatus(status: string): "green" | "amber" | "red" | "blue" {
  if (["APPROVED", "COMPLETED", "READ", "ACTIVE", "GREEN", "VERIFIED"].includes(status)) {
    return "green";
  }
  if (["PENDING", "PENDING_APPROVAL", "UNDER_REVIEW", "AMBER", "SENT", "OPEN"].includes(status)) {
    return "amber";
  }
  if (["REJECTED", "FAILED", "RED", "OVERDUE"].includes(status)) {
    return "red";
  }
  return "blue";
}

function toneForSync(status: OfflineQueueItem["status"]): "green" | "amber" | "red" | "blue" {
  switch (status) {
    case "COMPLETED":
      return "green";
    case "SYNCING":
      return "blue";
    case "FAILED_SYNC":
      return "red";
    default:
      return "amber";
  }
}

function labelForSync(status: OfflineQueueItem["status"]) {
  switch (status) {
    case "PENDING_SYNC":
      return "Pending Sync";
    case "SYNCING":
      return "Syncing";
    case "FAILED_SYNC":
      return "Failed Sync";
    default:
      return "Completed";
  }
}

function Panel({
  id,
  title,
  subtitle,
  children,
}: {
  id?: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="rounded-[1.75rem] border border-[var(--border)] bg-[color:color-mix(in_srgb,var(--surface)_94%,transparent)] p-6 shadow-[var(--shadow-card)] backdrop-blur"
    >
      <h2 className="text-xl font-semibold text-[var(--foreground)]">{title}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function StatCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-2 text-3xl font-semibold text-[var(--foreground)]">{value}</h2>
      <p className="mt-2 text-sm text-[var(--muted)]">{detail}</p>
    </article>
  );
}

function MiniMetric({
  label,
  value,
  help,
}: {
  label: string;
  value: string;
  help: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-[var(--foreground)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">{help}</p>
    </div>
  );
}

function ListRow({
  title,
  meta,
  trailing,
}: {
  title: string;
  meta: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div>
        <p className="font-medium text-[var(--foreground)]">{title}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">{meta}</p>
      </div>
      {trailing}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-5 text-sm text-[var(--muted)]">
      {text}
    </div>
  );
}

function Badge({
  label,
  tone,
}: {
  label: string;
  tone: "green" | "amber" | "red" | "blue";
}) {
  const classes = {
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    red: "border-rose-200 bg-rose-50 text-rose-700",
    blue: "border-sky-200 bg-sky-50 text-sky-700",
  }[tone];

  return (
    <span className={`rounded-full border px-3 py-1 text-xs font-medium ${classes}`}>
      {label}
    </span>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "password";
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-[var(--foreground)]">{label}</span>
      <input
        className={inputClassName}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

function Textarea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-[var(--foreground)]">{label}</span>
      <textarea
        className={`${inputClassName} min-h-24 resize-y`}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-[var(--foreground)]">{label}</span>
      <select
        className={inputClassName}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function SidebarGroup({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; icon: LucideIcon; onClick: () => void }>;
}) {
  return (
    <div>
      <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
        {title}
      </p>
      <div className="space-y-1">
        {items.map((item) => (
          <button
            key={item.label}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm text-slate-200 transition hover:bg-white/7 hover:text-white"
            onClick={item.onClick}
            type="button"
          >
            <item.icon className="h-4 w-4" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function formatRole(role: Role) {
  return role
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatPortalClock(value: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(value);
}

const inputClassName =
  "w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]";
const buttonClassName =
  "inline-flex items-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-3 text-sm font-medium text-white transition hover:bg-[var(--primary-strong)] disabled:cursor-not-allowed disabled:opacity-60";
const ghostButtonClassName =
  "inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]";

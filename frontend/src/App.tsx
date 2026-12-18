import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertCircle, AlertTriangle, ArrowUpRight, Bell,
  Check, CheckCircle2, ChevronRight, FileCheck2, FileText, Filter, LayoutDashboard, Menu, MoreHorizontal,
  Plus, RefreshCw, Search, Settings2, ShieldCheck, UploadCloud, X, Eye,
  ClipboardCheck, Building2, CalendarDays, Hash, IndianRupee, ScanLine
} from "lucide-react";
import {
  getInvoices,
  getInvoice,
  uploadInvoice,
  verifyInvoice,
  createInvoice,
  approveInvoice,
  updateInvoice,
  reExtractInvoiceFields
} from "./services/api";

type VerificationLog = {
  id?: number;
  check_type?: string;
  status?: string;
  message?: string;
  created_at?: string;
};

type Invoice = {
  id: number;
  vendor_name: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date?: string | null;
  subtotal?: string | number | null;
  tax_amount?: string | number | null;
  total_amount: string | number | null;
  currency?: string | null;
  extraction_status: string;
  verification_status: string;
  original_filename: string | null;
  created_at: string;
  extracted_text?: string | null;
  items?: unknown[];
  verification_logs?: VerificationLog[];
};

type VerificationResult = {
  invoice_id: number;
  verification_status: string;
  financial_validation: {
    passed: boolean;
    checks: string[];
    issues: string[];
  };
  duplicate_count: number;
  duplicates: {
    invoice_id: number;
    vendor_name: string;
    invoice_number: string;
    amount_matches: boolean;
    previous_filename: string | null;
  }[];
  human_approval_required: boolean;
  message: string;
};

type View = "overview" | "invoices" | "review" | "history" | "settings";
type FilterTab = "all" | "needs_review" | "low_risk" | "duplicate_alert" | "pending" | "approved";

const statusLabel = (status?: string) =>
  (status || "pending").replaceAll("_", " ");

function StatusPill({ status }: { status: string }) {
  const key = status === "low_risk" || status === "passed" || status === "approved"
    ? "safe"
    : status === "duplicate_alert"
      ? "danger"
      : status === "needs_review"
        ? "review"
        : "pending";
  return <span className={`status-pill ${key}`}><span className="pill-dot" />{statusLabel(status)}</span>;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "UN";
}

function formatAmount(amount: string | number | null, currency?: string | null) {
  if (amount === null || amount === undefined || amount === "") return "Not extracted";
  const value = Number(amount);
  if (!Number.isFinite(value)) return String(amount);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2
    }).format(value);
  } catch {
    return `₹${value.toLocaleString("en-IN")}`;
  }
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [view, setView] = useState<View>("overview");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    vendor_name: "", invoice_number: "", invoice_date: "", due_date: "",
    subtotal: "", tax_amount: "", total_amount: "", currency: "INR"
  });
  const [reviewerName, setReviewerName] = useState("");
  const [approvalNote, setApprovalNote] = useState("");
  const [acknowledgeRisks, setAcknowledgeRisks] = useState(false);
  const [manualForm, setManualForm] = useState({
    vendor_name: "", invoice_number: "", invoice_date: "", due_date: "",
    subtotal: "", tax_amount: "", total_amount: "", currency: "INR"
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function loadInvoices(showSpinner = false) {
    if (showSpinner) setRefreshing(true);
    setError("");
    try {
      const data = await getInvoices();
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoices.");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => { void loadInvoices(); }, []);

  async function openInvoice(id: number) {
    setError("");
    setVerification(null);
    try {
      const invoice = await getInvoice(id);
      setSelected(invoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open invoice.");
    }
  }

  async function handleUpload() {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("This file is larger than 10 MB. Choose a smaller document.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await uploadInvoice(file);
      setNotice("Invoice uploaded. Extraction is ready for review.");
      setFile(null);
      setUploadOpen(false);
      if (fileInput.current) fileInput.current.value = "";
      await loadInvoices();
      if (result?.invoice_id) {
        await openInvoice(result.invoice_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(id: number) {
    setLoading(true);
    setError("");
    setNotice("");
    setVerification(null);
    try {
      const result: VerificationResult = await verifyInvoice(id);
      setVerification(result);
      await loadInvoices();
      const updated = await getInvoice(id);
      setSelected(updated);
      setNotice(`Verification finished: ${statusLabel(result.verification_status)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleManualCreate() {
    const total = Number(manualForm.total_amount);
    if (!manualForm.vendor_name.trim() || !manualForm.invoice_number.trim() || !Number.isFinite(total) || total <= 0) {
      setError("Vendor, invoice number and a valid total amount are required.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await createInvoice({
        vendor_name: manualForm.vendor_name.trim(),
        invoice_number: manualForm.invoice_number.trim(),
        invoice_date: manualForm.invoice_date || null,
        due_date: manualForm.due_date || null,
        subtotal: manualForm.subtotal === "" ? null : Number(manualForm.subtotal),
        tax_amount: manualForm.tax_amount === "" ? null : Number(manualForm.tax_amount),
        total_amount: total,
        currency: manualForm.currency
      });
      setManualOpen(false);
      setManualForm({ vendor_name: "", invoice_number: "", invoice_date: "", due_date: "", subtotal: "", tax_amount: "", total_amount: "", currency: "INR" });
      setNotice("Manual invoice created. Run verification before making an approval decision.");
      await loadInvoices();
      if (created?.id) await openInvoice(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the invoice.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRecoverFields() {
    if (!selected) return;
    setLoading(true);
    setError("");
    try {
      const result = await reExtractInvoiceFields(selected.id);
      await loadInvoices();
      const refreshed = await getInvoice(selected.id);
      setSelected(refreshed);
      setNotice(result.recovered_fields?.length
        ? `Recovered fields: ${result.recovered_fields.join(", ")}. Review them and run verification again.`
        : "No additional fields could be recovered from the saved document text.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not re-read the saved document text.");
    } finally {
      setLoading(false);
    }
  }

  function startEditing() {
    if (!selected || selected.verification_status === "approved") return;
    setEditForm({
      vendor_name: selected.vendor_name || "",
      invoice_number: selected.invoice_number || "",
      invoice_date: selected.invoice_date ? selected.invoice_date.slice(0, 10) : "",
      due_date: selected.due_date ? selected.due_date.slice(0, 10) : "",
      subtotal: selected.subtotal == null ? "" : String(selected.subtotal),
      tax_amount: selected.tax_amount == null ? "" : String(selected.tax_amount),
      total_amount: selected.total_amount == null ? "" : String(selected.total_amount),
      currency: selected.currency || "INR"
    });
    setError("");
    setEditOpen(true);
  }

  async function handleEditSave() {
    if (!selected) return;
    if (!editForm.vendor_name.trim() || !editForm.invoice_number.trim()) {
      setError("Vendor name and invoice number are required.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await updateInvoice(selected.id, {
        vendor_name: editForm.vendor_name.trim(),
        invoice_number: editForm.invoice_number.trim(),
        invoice_date: editForm.invoice_date || null,
        due_date: editForm.due_date || null,
        subtotal: editForm.subtotal === "" ? null : Number(editForm.subtotal),
        tax_amount: editForm.tax_amount === "" ? null : Number(editForm.tax_amount),
        total_amount: editForm.total_amount === "" ? null : Number(editForm.total_amount),
        currency: editForm.currency
      });
      setEditOpen(false);
      setVerification(null);
      await loadInvoices();
      const refreshed = await getInvoice(selected.id);
      setSelected(refreshed);
      setNotice("Invoice updated. Verification was reset; run checks again before approval.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update invoice.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove() {
    if (!selected) return;
    const flagged = ["needs_review", "duplicate_alert"].includes(selected.verification_status);
    if (!reviewerName.trim()) {
      setError("Enter the name of the person recording this decision.");
      return;
    }
    if (flagged && !acknowledgeRisks) {
      setError("Acknowledge the outstanding review flags before recording approval.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await approveInvoice(selected.id, {
        reviewer_name: reviewerName.trim(),
        note: approvalNote.trim() || undefined,
        acknowledge_risks: acknowledgeRisks
      });
      setApprovalOpen(false);
      setReviewerName("");
      setApprovalNote("");
      setAcknowledgeRisks(false);
      await loadInvoices();
      const updated = await getInvoice(selected.id);
      setSelected(updated);
      setNotice("Human approval recorded. No payment was initiated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record approval.");
    } finally {
      setLoading(false);
    }
  }

  const counts = useMemo(() => ({
    total: invoices.length,
    review: invoices.filter((item) => item.verification_status === "needs_review").length,
    safe: invoices.filter((item) => item.verification_status === "low_risk").length,
    duplicate: invoices.filter((item) => item.verification_status === "duplicate_alert").length,
    pending: invoices.filter((item) => item.verification_status === "pending").length,
    approved: invoices.filter((item) => item.verification_status === "approved").length
  }), [invoices]);

  const visibleInvoices = useMemo(() => {
    let rows = [...invoices];
    if (view === "review") {
      rows = rows.filter((item) => ["needs_review", "duplicate_alert", "pending"].includes(item.verification_status));
    } else if (filter !== "all") {
      rows = rows.filter((item) => item.verification_status === filter);
    }
    const term = search.trim().toLowerCase();
    if (term) {
      rows = rows.filter((item) =>
        [item.vendor_name, item.invoice_number, item.original_filename, String(item.id)]
          .some((value) => String(value || "").toLowerCase().includes(term))
      );
    }
    return rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [invoices, search, filter, view]);

  const activityEntries = useMemo(() => invoices.flatMap((invoice) =>
    (invoice.verification_logs || []).map((log, index) => ({
      id: `${invoice.id}-${log.id ?? index}`,
      invoiceId: invoice.id,
      vendor: invoice.vendor_name || "Unknown vendor",
      invoiceNumber: invoice.invoice_number || "—",
      type: log.check_type || "activity",
      status: log.status || "recorded",
      message: log.message || "Activity recorded.",
      createdAt: log.created_at || invoice.created_at
    }))
  ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [invoices]);

  const pageTitle = view === "overview" ? "Accounts payable" :
    view === "invoices" ? "Invoices" :
    view === "review" ? "Review queue" :
    view === "history" ? "Verification history" : "Workspace settings";

  function navigate(next: View) {
    setView(next);
    setMobileNavOpen(false);
    setSearch("");
    if (next === "review") setFilter("all");
  }

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "All invoices", count: counts.total },
    { id: "needs_review", label: "Needs review", count: counts.review },
    { id: "low_risk", label: "Low risk", count: counts.safe },
    { id: "duplicate_alert", label: "Duplicates", count: counts.duplicate },
    { id: "pending", label: "Pending", count: counts.pending },
    { id: "approved", label: "Approved", count: counts.approved }
  ];

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><FileCheck2 size={19} strokeWidth={2.4} /></div>
          <div className="brand-copy"><strong>Invoice Trust</strong><span>ACCOUNTS WORKSPACE</span></div>
          <button className="mobile-close icon-button" onClick={() => setMobileNavOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <div className="nav-section-label">WORKSPACE</div>
        <nav className="side-nav">
          <button className={`nav-link ${view === "overview" ? "active" : ""}`} onClick={() => navigate("overview")}><LayoutDashboard size={17} /><span>Overview</span></button>
          <button className={`nav-link ${view === "invoices" ? "active" : ""}`} onClick={() => navigate("invoices")}><FileText size={17} /><span>Invoices</span><span className="nav-count">{counts.total}</span></button>
          <button className={`nav-link ${view === "review" ? "active" : ""}`} onClick={() => navigate("review")}><ClipboardCheck size={17} /><span>Review queue</span>{counts.review + counts.duplicate > 0 && <span className="nav-alert">{counts.review + counts.duplicate}</span>}</button>
          <button className={`nav-link ${view === "history" ? "active" : ""}`} onClick={() => navigate("history")}><Activity size={17} /><span>Verification history</span></button>
        </nav>

        <div className="nav-section-label insights-label">MANAGE</div>
        <nav className="side-nav">
          <button className={`nav-link ${view === "settings" ? "active" : ""}`} onClick={() => navigate("settings")}><Settings2 size={17} /><span>Settings</span></button>
        </nav>

        <div className="sidebar-spacer" />
        <div className="human-card">
          <div className="human-card-icon"><ShieldCheck size={17} /></div>
          <div><strong>Human oversight</strong><p>Every invoice requires a person's approval before payment.</p></div>
        </div>
        <div className="profile-row">
          <div className="profile-avatar">AT</div>
          <div className="profile-copy"><strong>Accounts team</strong><span>Finance workspace</span></div>
          <MoreHorizontal size={18} className="profile-more" />
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={19} /></button>
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={13} /><strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-actions">
            <span className="connection-state"><span className="connection-dot" /> API connected</span>
            <button className="icon-button notification-button" aria-label="Notifications" title="Notifications"><Bell size={17} /><i /></button>
            <button className="button button-primary top-upload" onClick={() => { setError(""); setUploadOpen(true); }}><Plus size={16} /> New invoice</button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">FINANCE OPERATIONS <span>·</span> {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }).toUpperCase()}</div>
              <h1>{pageTitle}</h1>
              <p>{view === "overview" ? "A clear view of incoming invoices, checks and items that need attention." :
                view === "review" ? "Work through exceptions before an invoice moves any further." :
                view === "history" ? "A chronological audit trail of invoice creation, edits, verification and approval decisions." :
                view === "settings" ? "Workspace information and the safeguards used during invoice checks." :
                "Search and inspect every invoice submitted to this workspace."}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-secondary" onClick={() => void loadInvoices(true)} disabled={refreshing}><RefreshCw size={15} className={refreshing ? "spin" : ""} /> Refresh</button>
              <button className="button button-secondary" onClick={() => { setError(""); setManualOpen(true); }}><Plus size={15} /> Add manually</button><button className="button button-primary" onClick={() => { setError(""); setUploadOpen(true); }}><Plus size={16} /> New invoice</button>
            </div>
          </div>

          {error && <div className="feedback feedback-error"><AlertCircle size={16} />{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
          {notice && <div className="feedback feedback-success"><CheckCircle2 size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}

          {view === "settings" ? (
            <section className="settings-grid">
              <div className="settings-card"><div className="settings-icon"><ShieldCheck size={19} /></div><h3>Human approval policy</h3><p>Automated verification is decision support only. This workspace does not approve or initiate payments.</p><span className="settings-state"><CheckCircle2 size={14} /> Always required</span></div>
              <div className="settings-card"><div className="settings-icon"><ScanLine size={19} /></div><h3>Document extraction</h3><p>Uploaded PDF and image documents are processed by the connected extraction service.</p><span className="settings-state neutral-state"><Activity size={14} /> Backend configured</span></div>
              <div className="settings-card"><div className="settings-icon"><Building2 size={19} /></div><h3>Workspace</h3><p>Invoice Trust · Accounts verification workspace</p><span className="settings-state neutral-state">Local environment</span></div>
            </section>
          ) : (
            <>
              <section className="metrics-grid">
                <article className="metric-card">
                  <div className="metric-top"><span>INVOICES RECEIVED</span><span className="metric-icon neutral-metric"><FileText size={16} /></span></div>
                  <div className="metric-value">{counts.total}</div><div className="metric-foot"><span className="metric-foot-dot neutral-dot" /> Total records in workspace</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>NEEDS REVIEW</span><span className="metric-icon amber-metric"><AlertTriangle size={16} /></span></div>
                  <div className="metric-value amber-text">{counts.review}</div><div className="metric-foot"><span className="metric-foot-dot amber-dot" /> Manual investigation needed</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>LOW RISK</span><span className="metric-icon green-metric"><CheckCircle2 size={16} /></span></div>
                  <div className="metric-value green-text">{counts.safe}</div><div className="metric-foot"><span className="metric-foot-dot green-dot" /> Automated checks passed</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>DUPLICATE ALERTS</span><span className="metric-icon red-metric"><AlertCircle size={16} /></span></div>
                  <div className="metric-value red-text">{counts.duplicate}</div><div className="metric-foot"><span className="metric-foot-dot red-dot" /> Possible repeat submissions</div>
                </article>
              </section>

              {view === "overview" && (
                <section className="attention-banner">
                  <div className="attention-symbol"><ShieldCheck size={17} /></div>
                  <div><strong>Keep payment decisions with your team.</strong><span>Invoice Trust highlights exceptions and possible duplicates. It never authorizes a payment automatically.</span></div>
                  <button onClick={() => navigate("review")}>Open review queue <ArrowUpRight size={14} /></button>
                </section>
              )}

              {view === "history" ? (
                <section className="queue-panel">
                  <div className="queue-heading"><div><h2>Activity history</h2><p>{activityEntries.length} recorded events across {invoices.length} invoices</p></div><button className="button button-secondary compact-refresh" onClick={() => void loadInvoices(true)} disabled={refreshing}><RefreshCw size={14} /> Refresh</button></div>
                  <div className="activity-list">
                    {activityEntries.map((event) => <article className="activity-row" key={event.id}>
                      <div className="activity-icon"><Activity size={15} /></div>
                      <div className="activity-copy"><strong>{event.type.replaceAll("_", " ")}</strong><p>{event.message}</p><span>#{event.invoiceId} · {event.vendor} · {event.invoiceNumber}</span></div>
                      <div className="activity-meta"><StatusPill status={event.status} /><time>{new Date(event.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time><button className="row-action" onClick={() => void openInvoice(event.invoiceId)}>View invoice</button></div>
                    </article>)}
                    {activityEntries.length === 0 && <div className="empty-state"><strong>No activity recorded yet</strong><p>Invoice creation and review actions will appear here.</p></div>}
                  </div>
                </section>
              ) : (
              <section className="queue-panel">
                <div className="queue-heading">
                  <div><h2>{view === "review" ? "Items requiring attention" : view === "history" ? "Verification records" : "Invoice queue"}</h2><p>{visibleInvoices.length} {visibleInvoices.length === 1 ? "record" : "records"} shown</p></div>
                  <button className="button button-secondary compact-refresh" onClick={() => void loadInvoices(true)} disabled={refreshing}><RefreshCw size={14} className={refreshing ? "spin" : ""} /> Refresh</button>
                </div>

                {view !== "history" && view !== "review" && (
                  <div className="queue-tabs" role="tablist" aria-label="Filter invoices">
                    {tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={filter === tab.id} className={`queue-tab ${filter === tab.id ? "selected" : ""}`} onClick={() => setFilter(tab.id)}>{tab.label}<span>{tab.count}</span></button>)}
                  </div>
                )}

                <div className="table-toolbar">
                  <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search vendor, invoice number..." /><kbd>⌘ K</kbd></label>
                  <div className="toolbar-right"><span className="result-count">Showing {visibleInvoices.length} of {invoices.length}</span><button className="icon-button filter-button" title="Filters are available through the status tabs" aria-label="Filter options"><Filter size={16} /></button></div>
                </div>

                <div className="invoice-table-wrap">
                  <table className="invoice-table">
                    <thead><tr><th className="check-col"><input type="checkbox" aria-label="Select all invoices" disabled title="Bulk actions are not enabled" /></th><th>VENDOR / DOCUMENT</th><th>INVOICE NO.</th><th>AMOUNT</th><th>INVOICE DATE</th><th>STATUS</th><th className="action-col">ACTION</th></tr></thead>
                    <tbody>
                      {visibleInvoices.map((invoice) => {
                        const vendor = invoice.vendor_name || "Unknown vendor";
                        return <tr key={invoice.id}>
                          <td className="check-col"><input type="checkbox" aria-label={`Select invoice ${invoice.id}`} disabled title="Bulk actions are not enabled" /></td>
                          <td><div className="vendor-cell"><div className={`vendor-avatar avatar-${invoice.id % 5}`}>{initials(vendor)}</div><div className="vendor-meta"><strong>{vendor}</strong><span>{invoice.original_filename || `Invoice #${invoice.id}`}</span></div></div></td>
                          <td className="invoice-number">{invoice.invoice_number || <span className="muted">Not identified</span>}</td>
                          <td className="amount-cell">{formatAmount(invoice.total_amount, invoice.currency)}</td>
                          <td className="date-cell">{formatDate(invoice.invoice_date)}</td>
                          <td><StatusPill status={invoice.verification_status} /></td>
                          <td className="action-col"><button className="row-action" onClick={() => void openInvoice(invoice.id)}><Eye size={14} /> Review</button></td>
                        </tr>;
                      })}
                      {visibleInvoices.length === 0 && <tr><td colSpan={7}><div className="empty-state"><div className="empty-icon"><FileText size={22} /></div><strong>{search ? "No matching invoices" : "Nothing to show here yet"}</strong><p>{search ? "Try a different vendor name or invoice number." : "Upload an invoice to start your verification workflow."}</p>{!search && <button className="button button-primary" onClick={() => setUploadOpen(true)}><Plus size={15} /> Add an invoice</button>}</div></td></tr>}
                    </tbody>
                  </table>
                </div>
                <div className="table-footer"><span>Invoice records are retained in your local workspace.</span><span>{visibleInvoices.length} results</span></div>
              </section>
              )}
            </>
          )}

          <footer className="page-footer"><span>INVOICE TRUST <span className="footer-separator">/</span> ACCOUNTS WORKSPACE</span><span><ShieldCheck size={13} /> Human approval required for every payment</span></footer>
        </div>
      </main>

      {manualOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setManualOpen(false); }}>
        <section className="modal-card manual-modal" role="dialog" aria-modal="true" aria-labelledby="manual-title">
          <div className="modal-heading"><div><span className="modal-kicker">MANUAL ENTRY</span><h2 id="manual-title">Add invoice details</h2><p>Create an invoice record without uploading a document.</p></div><button className="icon-button" onClick={() => setManualOpen(false)} aria-label="Close"><X size={18} /></button></div>
          <div className="manual-form-grid">
            <label>Vendor name<input value={manualForm.vendor_name} onChange={(e) => setManualForm({ ...manualForm, vendor_name: e.target.value })} placeholder="e.g. Acme Supplies" /></label>
            <label>Invoice number<input value={manualForm.invoice_number} onChange={(e) => setManualForm({ ...manualForm, invoice_number: e.target.value })} placeholder="e.g. INV-2026-001" /></label>
            <label>Invoice date<input type="date" value={manualForm.invoice_date} onChange={(e) => setManualForm({ ...manualForm, invoice_date: e.target.value })} /></label>
            <label>Due date<input type="date" value={manualForm.due_date} onChange={(e) => setManualForm({ ...manualForm, due_date: e.target.value })} /></label>
            <label>Subtotal<input type="number" min="0" step="0.01" value={manualForm.subtotal} onChange={(e) => setManualForm({ ...manualForm, subtotal: e.target.value })} placeholder="Optional" /></label>
            <label>Tax amount<input type="number" min="0" step="0.01" value={manualForm.tax_amount} onChange={(e) => setManualForm({ ...manualForm, tax_amount: e.target.value })} placeholder="Optional" /></label>
            <label>Total amount<input type="number" min="0.01" step="0.01" value={manualForm.total_amount} onChange={(e) => setManualForm({ ...manualForm, total_amount: e.target.value })} placeholder="Required" /></label>
            <label>Currency<select value={manualForm.currency} onChange={(e) => setManualForm({ ...manualForm, currency: e.target.value })}><option value="INR">INR — Indian Rupee</option><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option></select></label>
          </div>
          <div className="upload-safety"><ShieldCheck size={16} /><span>Manually entered invoices are saved as pending. Run verification before recording a human approval.</span></div>
          <div className="modal-actions"><button className="button button-secondary" onClick={() => setManualOpen(false)}>Cancel</button><button className="button button-primary" disabled={loading} onClick={() => void handleManualCreate()}>{loading ? "Saving..." : "Create invoice"}</button></div>
        </section>
      </div>}

      {uploadOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setUploadOpen(false); }}>
        <section className="modal-card upload-modal" role="dialog" aria-modal="true" aria-labelledby="upload-title">
          <div className="modal-heading"><div><span className="modal-kicker">DOCUMENT INTAKE</span><h2 id="upload-title">Add a new invoice</h2><p>Upload a PDF or image. We'll extract the details for your team to check.</p></div><button className="icon-button" onClick={() => setUploadOpen(false)} aria-label="Close"><X size={18} /></button></div>
          <button className={`drop-zone ${file ? "has-file" : ""}`} onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const dropped = event.dataTransfer.files?.[0]; if (dropped) setFile(dropped); }}>
            <div className="drop-icon"><UploadCloud size={23} /></div><strong>{file ? file.name : "Choose a document to upload"}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Ready to upload` : "Drag and drop or browse files"}</span><small>PDF, PNG or JPG · Maximum 10 MB</small>
          </button>
          <input ref={fileInput} className="visually-hidden" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          <div className="upload-safety"><ShieldCheck size={16} /><span>Files are analyzed for extraction and verification. Results are advisory; a person must review every payment.</span></div>
          <div className="modal-actions"><button className="button button-secondary" onClick={() => { setUploadOpen(false); setFile(null); }}>Cancel</button><button className="button button-primary" disabled={!file || loading} onClick={() => void handleUpload()}>{loading ? <><RefreshCw size={15} className="spin" /> Uploading...</> : <><UploadCloud size={15} /> Upload invoice</>}</button></div>
        </section>
      </div>}

      {selected && <div className="modal-backdrop detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section className="modal-card detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
          <div className="modal-heading"><div><span className="modal-kicker">INVOICE REVIEW · #{selected.id}</span><h2 id="detail-title">{selected.vendor_name || "Unknown vendor"}</h2><p>{selected.original_filename || "Uploaded document"}</p></div><button className="icon-button" onClick={() => { setSelected(null); setVerification(null); }} aria-label="Close"><X size={18} /></button></div>
          <div className="detail-status-row"><StatusPill status={selected.verification_status} /><span className="detail-file-state"><ScanLine size={14} /> Extraction: {statusLabel(selected.extraction_status)}</span></div>
          <div className="detail-facts">
            <div><span><Hash size={13} /> Invoice number</span><strong>{selected.invoice_number || "Not identified"}</strong></div>
            <div><span><CalendarDays size={13} /> Invoice date</span><strong>{formatDate(selected.invoice_date)}</strong></div>
            <div><span><CalendarDays size={13} /> Due date</span><strong>{formatDate(selected.due_date)}</strong></div>
            <div><span><IndianRupee size={13} /> Total amount</span><strong>{formatAmount(selected.total_amount, selected.currency)}</strong></div>
          </div>

          {verification && <div className="verification-result">
            <div className="result-heading"><div><span className="modal-kicker">LATEST CHECK</span><h3>Verification result</h3></div><StatusPill status={verification.verification_status} /></div>
            <p className="result-message">{verification.message}</p>
            <div className="result-columns">
              <div><h4><CheckCircle2 size={14} /> Checks passed ({verification.financial_validation.checks.length})</h4>{verification.financial_validation.checks.length ? verification.financial_validation.checks.map((check, index) => <p className="result-line pass-line" key={index}>{check}</p>) : <p className="result-muted">No checks passed.</p>}</div>
              <div><h4><AlertTriangle size={14} /> Issues ({verification.financial_validation.issues.length})</h4>{verification.financial_validation.issues.length ? verification.financial_validation.issues.map((issue, index) => <p className="result-line issue-line" key={index}>{issue}</p>) : <p className="result-muted">No issues identified.</p>}</div>
            </div>
            <h4 className="duplicates-title"><AlertCircle size={14} /> Possible duplicates ({verification.duplicate_count})</h4>
            {verification.duplicates.length ? verification.duplicates.map((duplicate) => <div className="duplicate-row" key={duplicate.invoice_id}><strong>Invoice #{duplicate.invoice_id}</strong><span>{duplicate.vendor_name || "Unknown vendor"}</span><span>{duplicate.invoice_number || "No invoice number"}</span><em>{duplicate.amount_matches ? "Amount matches" : "Amount differs"}</em></div>) : <p className="result-muted">No matching invoices found.</p>}
            {verification.human_approval_required && <div className="human-required"><ShieldCheck size={16} /><span>Human approval required. This result does not authorize payment.</span></div>}
          </div>}

          <div className="detail-section"><div className="detail-section-title"><h3>Verification history</h3><span>{selected.verification_logs?.length || 0} events</span></div>
            {selected.verification_logs?.length ? selected.verification_logs.map((log, index) => <div className="log-row" key={log.id ?? index}><span className="log-marker"><Check size={12} /></span><div><strong>{statusLabel(log.check_type)}</strong><p>{log.message || "Verification event recorded."}</p></div><StatusPill status={log.status || "pending"} /></div>) : <p className="result-muted">No verification history recorded yet.</p>}
          </div>
          <div className="detail-section"><div className="detail-section-title"><h3>Extracted document text</h3></div><pre className="extracted-text">{selected.extracted_text || "No extracted text available."}</pre></div>
          <div className="detail-bottom-note"><ShieldCheck size={15} /><span>{selected.verification_status === "approved" ? "This invoice is approved and locked. Editing and re-verification are disabled." : "Automated checks are decision support only. Human approval is required before payment."}</span></div>
          <div className="modal-actions detail-actions"><button className="button button-secondary" onClick={() => { setSelected(null); setVerification(null); }}>Close</button>{selected.verification_status !== "approved" && <button className="button button-secondary" disabled={loading} onClick={startEditing}><FileText size={14} /> Edit invoice</button>}{selected.verification_status !== "approved" && selected.extracted_text && <button className="button button-secondary" disabled={loading} onClick={() => void handleRecoverFields()}><RefreshCw size={14} /> Recover from document</button>}{selected.verification_status !== "approved" && selected.verification_status !== "pending" && <button className="button button-approve" disabled={loading} onClick={() => { setError(""); setApprovalOpen(true); }}><CheckCircle2 size={15} /> Record approval</button>}{selected.verification_status !== "approved" && <button className="button button-primary" disabled={loading} onClick={() => void handleVerify(selected.id)}>{loading ? <><RefreshCw size={15} className="spin" /> Checking...</> : <><ClipboardCheck size={15} /> Run verification</>}</button>}</div>
        </section>
      </div>}
      {editOpen && selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditOpen(false); }}>
        <section className="modal-card manual-modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">
          <div className="modal-heading"><div><span className="modal-kicker">EDIT INVOICE · #{selected.id}</span><h2 id="edit-title">Update invoice details</h2><p>Changes are recorded in the activity history and verification must be rerun.</p></div><button className="icon-button" onClick={() => setEditOpen(false)} aria-label="Close"><X size={18} /></button></div>
          <div className="manual-form-grid">
            <label>Vendor name<input value={editForm.vendor_name} onChange={(e) => setEditForm({ ...editForm, vendor_name: e.target.value })} /></label>
            <label>Invoice number<input value={editForm.invoice_number} onChange={(e) => setEditForm({ ...editForm, invoice_number: e.target.value })} /></label>
            <label>Invoice date<input type="date" value={editForm.invoice_date} onChange={(e) => setEditForm({ ...editForm, invoice_date: e.target.value })} /></label>
            <label>Due date<input type="date" value={editForm.due_date} onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })} /></label>
            <label>Subtotal<input type="number" min="0" step="0.01" value={editForm.subtotal} onChange={(e) => setEditForm({ ...editForm, subtotal: e.target.value })} /></label>
            <label>Tax amount<input type="number" min="0" step="0.01" value={editForm.tax_amount} onChange={(e) => setEditForm({ ...editForm, tax_amount: e.target.value })} /></label>
            <label>Total amount<input type="number" min="0" step="0.01" value={editForm.total_amount} onChange={(e) => setEditForm({ ...editForm, total_amount: e.target.value })} /></label>
            <label>Currency<select value={editForm.currency} onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}><option value="INR">INR — Indian Rupee</option><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option></select></label>
          </div>
          <div className="upload-safety"><ShieldCheck size={16} /><span>Saving changes resets verification to pending. Approved invoices are locked against edits.</span></div>
          <div className="modal-actions"><button className="button button-secondary" onClick={() => setEditOpen(false)}>Cancel</button><button className="button button-primary" disabled={loading} onClick={() => void handleEditSave()}>{loading ? "Saving..." : "Save changes"}</button></div>
        </section>
      </div>}

      {approvalOpen && selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setApprovalOpen(false); }}>
        <section className="modal-card approval-modal" role="dialog" aria-modal="true" aria-labelledby="approval-title">
          <div className="modal-heading"><div><span className="modal-kicker">HUMAN DECISION · INVOICE #{selected.id}</span><h2 id="approval-title">Record invoice approval</h2><p>This records an internal approval decision only. It does not make or schedule a payment.</p></div><button className="icon-button" onClick={() => setApprovalOpen(false)} aria-label="Close"><X size={18} /></button></div>
          <div className="approval-summary"><strong>{selected.vendor_name || "Unknown vendor"}</strong><span>{selected.invoice_number || "No invoice number"} · {formatAmount(selected.total_amount, selected.currency)}</span><StatusPill status={selected.verification_status} /></div>
          <label className="approval-field">Reviewer name<input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Name of person reviewing this invoice" /></label>
          <label className="approval-field">Decision note (optional)<textarea value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} placeholder="Add context for the audit trail..." rows={3} /></label>
          {["needs_review", "duplicate_alert"].includes(selected.verification_status) && <label className="risk-acknowledge"><input type="checkbox" checked={acknowledgeRisks} onChange={(e) => setAcknowledgeRisks(e.target.checked)} /><span>I have reviewed the outstanding warnings and accept responsibility for recording this approval.</span></label>}
          <div className="upload-safety"><ShieldCheck size={16} /><span>Approval will be added to this invoice's verification history with the reviewer name and note.</span></div>
          <div className="modal-actions"><button className="button button-secondary" onClick={() => setApprovalOpen(false)}>Cancel</button><button className="button button-approve" disabled={loading || !reviewerName.trim() || (["needs_review", "duplicate_alert"].includes(selected.verification_status) && !acknowledgeRisks)} onClick={() => void handleApprove()}>{loading ? "Recording..." : "Confirm approval"}</button></div>
        </section>
      </div>}
    </div>
  );
}

export default App;


import { useEffect, useState } from "react";
import {
  getInvoices,
  getInvoice,
  uploadInvoice,
  verifyInvoice
} from "./services/api";

type Invoice = {
  id: number;
  vendor_name: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date?: string | null;
  subtotal?: string | null;
  tax_amount?: string | null;
  total_amount: string | null;
  currency: string;
  extraction_status: string;
  verification_status: string;
  original_filename: string | null;
  created_at: string;
  extracted_text?: string | null;
  items: any[];
  verification_logs: any[];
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

function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [verification, setVerification] =
    useState<VerificationResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadInvoices(): Promise<Invoice[]> {
    try {
      const data = await getInvoices();
      setInvoices(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoices");
      return [];
    }
  }

  useEffect(() => {
    loadInvoices();
  }, []);

  async function openInvoice(id: number) {
    setError("");
    setMessage("");
    setVerification(null);

    try {
      const invoice = await getInvoice(id);
      setSelected(invoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open invoice");
    }
  }

  async function handleUpload() {
    if (!file) {
      setError("Please select an invoice first.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await uploadInvoice(file);

      setMessage(`Uploaded successfully. Invoice ID: ${result.invoice_id}`);
      setFile(null);

      await loadInvoices();
      await openInvoice(result.invoice_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(id: number) {
    setLoading(true);
    setError("");
    setMessage("");
    setVerification(null);

    try {
      const result: VerificationResult = await verifyInvoice(id);

      setVerification(result);
      setMessage(
        `Verification completed: ${result.verification_status.replaceAll("_", " ")}`
      );

      await loadInvoices();

      const updatedInvoice = await getInvoice(id);
      setSelected(updatedInvoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  const lowRisk = invoices.filter(
    (i) => i.verification_status === "low_risk"
  ).length;

  const review = invoices.filter(
    (i) => i.verification_status === "needs_review"
  ).length;

  const duplicates = invoices.filter(
    (i) => i.verification_status === "duplicate_alert"
  ).length;

  const pending = invoices.filter(
    (i) => i.verification_status === "pending"
  ).length;

  const formatAmount = (amount: string | null, currency: string) =>
    amount === null
      ? "Not extracted"
      : new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: currency || "INR"
        }).format(Number(amount));

  const statusClass = (status: string) => {
    if (status === "low_risk" || status === "passed") return "success";
    if (status === "duplicate_alert") return "danger";
    if (status === "needs_review") return "warning";
    return "neutral";
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">IT</div>
          <div>
            <h2>Invoice Trust</h2>
            <span>Accounts verification</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <div className="nav-item active">▦ Dashboard</div>
        <div className="nav-item">⇧ Invoice processing</div>
        <div className="nav-item">✓ Verification history</div>

        <div className="sidebar-bottom">
          <span>Human approval is always required.</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / Dashboard</span>
            <h1>Invoice overview</h1>
          </div>
          <div className="system-status">
            <span className="status-dot"></span> System connected
          </div>
        </header>

        <section className="welcome">
          <div>
            <h2>Good day, Accounts Team</h2>
            <p>
              Review invoices, identify discrepancies and catch
              potential duplicate payments.
            </p>
          </div>
          <div className="welcome-icon">▤</div>
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>Total invoices</span>
            <strong>{invoices.length}</strong>
            <small>All submitted records</small>
          </div>

          <div className="stat-card">
            <span>Low risk</span>
            <strong className="green">{lowRisk}</strong>
            <small>Checks passed</small>
          </div>

          <div className="stat-card">
            <span>Needs review</span>
            <strong className="orange">{review}</strong>
            <small>Manual investigation</small>
          </div>

          <div className="stat-card">
            <span>Duplicate alerts</span>
            <strong className="red">{duplicates}</strong>
            <small>Possible duplicate records</small>
          </div>
        </section>

        <section className="panel upload-panel">
          <div className="section-heading">
            <div>
              <h2>Upload an invoice</h2>
              <p>Submit a PDF or image for automated checks.</p>
            </div>
          </div>

          <label className="upload-zone">
            <div className="upload-icon">⇧</div>
            <strong>
              {file ? file.name : "Choose an invoice to upload"}
            </strong>
            <span>PDF, PNG or JPG · Maximum 10 MB</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <button
            className="primary-button"
            onClick={handleUpload}
            disabled={!file || loading}
          >
            {loading ? "Processing..." : "Upload and analyze"}
          </button>

          {message && <p className="message">{message}</p>}
          {error && <p className="error-message">{error}</p>}
        </section>

        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Invoice history</h2>
              <p>
                {pending} pending · {invoices.length} total records
              </p>
            </div>

            <button className="secondary-button" onClick={loadInvoices}>
              Refresh
            </button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Vendor</th>
                  <th>Invoice number</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>INV-{invoice.id}</td>
                    <td>{invoice.vendor_name || "Unknown vendor"}</td>
                    <td>{invoice.invoice_number || "Not identified"}</td>
                    <td>
                      {formatAmount(invoice.total_amount, invoice.currency)}
                    </td>
                    <td>
                      <span className={`badge ${statusClass(invoice.verification_status)}`}>
                        {invoice.verification_status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => openInvoice(invoice.id)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}

                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty">
                      No invoices submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {selected && (
          <section className="panel detail-panel">
            <div className="section-heading">
              <div>
                <h2>Invoice details — #{selected.id}</h2>
                <p>{selected.original_filename || "Manual entry"}</p>
              </div>

              <button
                className="secondary-button"
                onClick={() => {
                  setSelected(null);
                  setVerification(null);
                }}
              >
                Close
              </button>
            </div>

            <div className="detail-grid">
              <div>
                <span>Vendor</span>
                <strong>{selected.vendor_name || "Unknown"}</strong>
              </div>

              <div>
                <span>Invoice number</span>
                <strong>{selected.invoice_number || "Missing"}</strong>
              </div>

              <div>
                <span>Invoice date</span>
                <strong>{selected.invoice_date || "Missing"}</strong>
              </div>

              <div>
                <span>Total amount</span>
                <strong>
                  {formatAmount(selected.total_amount, selected.currency)}
                </strong>
              </div>

              <div>
                <span>Extraction</span>
                <strong>{selected.extraction_status}</strong>
              </div>

              <div>
                <span>Verification</span>
                <strong>
                  <span className={`badge ${statusClass(selected.verification_status)}`}>
                    {selected.verification_status.replaceAll("_", " ")}
                  </span>
                </strong>
              </div>
            </div>

            {verification && (
              <div className="verification-summary">
                <h3>Latest verification result</h3>

                <p>
                  Status:{" "}
                  <strong>
                    {verification.verification_status.replaceAll("_", " ")}
                  </strong>
                </p>

                <h4>Financial checks passed</h4>
                {verification.financial_validation.checks.length ? (
                  verification.financial_validation.checks.map((check, index) => (
                    <p className="check-line" key={index}>✓ {check}</p>
                  ))
                ) : (
                  <p>No financial checks passed.</p>
                )}

                <h4>Issues identified</h4>
                {verification.financial_validation.issues.length ? (
                  verification.financial_validation.issues.map((issue, index) => (
                    <p className="issue-line" key={index}>! {issue}</p>
                  ))
                ) : (
                  <p>No financial inconsistencies identified.</p>
                )}

                <h4>Possible duplicates ({verification.duplicate_count})</h4>
                {verification.duplicates.length ? (
                  verification.duplicates.map((duplicate) => (
                    <div className="duplicate-item" key={duplicate.invoice_id}>
                      <strong>Invoice #{duplicate.invoice_id}</strong>
                      <span>{duplicate.vendor_name}</span>
                      <span>{duplicate.invoice_number}</span>
                      <span>
                        Amount match: {duplicate.amount_matches ? "Yes" : "No"}
                      </span>
                    </div>
                  ))
                ) : (
                  <p>No matching invoices found.</p>
                )}

                <p className="human-note">
                  {verification.message} Human approval is always required.
                </p>
              </div>
            )}

            <h3>Verification history</h3>

            {selected.verification_logs?.length ? (
              selected.verification_logs.map((log) => (
                <div className="log-item" key={log.id}>
                  <strong>{log.check_type.replaceAll("_", " ")}</strong>
                  <span className={`badge ${statusClass(log.status)}`}>
                    {log.status.replaceAll("_", " ")}
                  </span>
                  <p>{log.message}</p>
                </div>
              ))
            ) : (
              <p>No verification history yet.</p>
            )}

            <h3>Extracted document text</h3>

            <pre className="extracted-text">
              {selected.extracted_text || "No extracted text available."}
            </pre>

            <button
              className="primary-button"
              disabled={loading}
              onClick={() => handleVerify(selected.id)}
            >
              {loading ? "Checking..." : "Run verification"}
            </button>

            <p className="human-note">
              Automated results are decision support only. Human approval
              is required before payment.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;

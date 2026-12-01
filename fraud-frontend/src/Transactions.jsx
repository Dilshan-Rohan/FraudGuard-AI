
import { useEffect, useRef, useState } from "react";
import "./Transactions.css";

const API_URL = "http://127.0.0.1:8000";
const LIMIT = 10;

const FILTERS = [
  { value: "all", label: "All" },
  { value: "fraud", label: "Fraud" },
  { value: "legitimate", label: "Legitimate" },
  { value: "false_positive", label: "False Positive" },
  { value: "false_negative", label: "False Negative" }
];

function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Historical test-set replay simulation
  const [simulationStatus, setSimulationStatus] = useState(null);
  const [simulationTransactions, setSimulationTransactions] = useState([]);
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationError, setSimulationError] = useState("");
  const simulationRequestInFlight = useRef(false);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          limit: String(LIMIT),
          offset: String(offset),
          status,
          search
        });

        const response = await fetch(
          `${API_URL}/transactions?${params}`
        );

        if (!response.ok) {
          throw new Error("Unable to load transactions.");
        }

        const data = await response.json();

        if (data.error) {
          throw new Error(data.error);
        }

        setTransactions(data.transactions);
        setSummary(data.summary);
        setTotalFiltered(data.total_filtered);

      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, [status, search, offset]);

  // Load the current simulation progress when the page opens.
  useEffect(() => {
    const fetchSimulationStatus = async () => {
      try {
        const response = await fetch(`${API_URL}/simulation/status`);
        if (!response.ok) {
          throw new Error("Unable to load simulation status.");
        }
        const data = await response.json();
        setSimulationStatus(data);
        setSimulationError("");
      } catch (err) {
        setSimulationError(err.message);
      }
    };

    fetchSimulationStatus();
  }, []);

  // Replay one held-out test transaction at a time while the simulation is running.
  useEffect(() => {
    if (!simulationRunning) return undefined;

    const processNextTransaction = async () => {
      if (simulationRequestInFlight.current) return;
      simulationRequestInFlight.current = true;

      try {
        const response = await fetch(`${API_URL}/simulation/next`);
        if (!response.ok) {
          throw new Error("Unable to process the next simulation transaction.");
        }

        const data = await response.json();

        if (data.status) {
          setSimulationStatus(data.status);
        }

        if (data.transaction) {
          setSimulationTransactions((previous) => [
            {
              ...data.transaction,
              fraud_probability: data.transaction.fraud_score
            },
            ...previous
          ].slice(0, 50));
        }

        if (data.completed) {
          setSimulationRunning(false);
        }
      } catch (err) {
        setSimulationError(err.message);
        setSimulationRunning(false);
      } finally {
        simulationRequestInFlight.current = false;
      }
    };

    const intervalId = window.setInterval(processNextTransaction, 1500);
    return () => window.clearInterval(intervalId);
  }, [simulationRunning]);

  const handleSimulationReset = async () => {
    setSimulationRunning(false);
    setSimulationError("");

    try {
      const response = await fetch(`${API_URL}/simulation/reset`, {
        method: "POST"
      });

      if (!response.ok) {
        throw new Error("Unable to reset the simulation.");
      }

      await response.json();
      setSimulationTransactions([]);

      const statusResponse = await fetch(`${API_URL}/simulation/status`);
      if (!statusResponse.ok) {
        throw new Error("Simulation reset, but status could not be refreshed.");
      }

      const statusData = await statusResponse.json();
      setSimulationStatus(statusData);
      setSimulationError("");
    } catch (err) {
      setSimulationError(err.message);
    }
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setOffset(0);
    setSearch(searchInput.trim());
  };

  const handleFilter = (value) => {
    setStatus(value);
    setOffset(0);
  };

  const formatAmount = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "EUR"
    }).format(amount);
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  };

  const getResultType = (transaction) => {
    if (
      transaction.predicted_result === transaction.actual_result
    ) {
      return "Correct Prediction";
    }

    return transaction.predicted_result === "Fraud"
      ? "False Positive"
      : "False Negative";
  };

  const getRiskLevel = (score) => {
    if (score >= 80) return "High Risk";
    if (score >= 50) return "Medium Risk";
    return "Low Risk";
  };

  const getRiskClass = (score) => {
    if (score >= 80) return "risk-high";
    if (score >= 50) return "risk-medium";
    return "risk-low";
  };

  const getPredictionClass = (transaction) => {
    if (
      transaction.predicted_result === transaction.actual_result
    ) {
      return "result-correct";
    }

    return "result-incorrect";
  };

  const closeModal = () => {
    setSelectedTransaction(null);
  };

  return (
    <div className="transactions-page">

      {/* Page heading */}

      <div className="transactions-intro">
        <div>
          <p className="eyebrow">TRANSACTION MONITORING</p>
          <h2>Transaction History</h2>
          <p>
            Monitor historical transactions and inspect model predictions.
          </p>
        </div>

        <span className="history-badge">
          HISTORICAL DATASET
        </span>
      </div>

      {/* Summary cards */}

      {summary && (
        <div className="transaction-stats">

          <div className="transaction-stat-card">
            <span>Total Transactions</span>
            <h2>
              {summary.total_transactions.toLocaleString("en-IN")}
            </h2>
            <small>Complete dataset</small>
          </div>

          <div className="transaction-stat-card">
            <span>Actual Fraud</span>
            <h2 className="fraud-text">
              {summary.actual_fraud.toLocaleString("en-IN")}
            </h2>
            <small>Ground-truth fraud cases</small>
          </div>

          <div className="transaction-stat-card">
            <span>Predicted Fraud</span>
            <h2 className="fraud-text">
              {summary.predicted_fraud.toLocaleString("en-IN")}
            </h2>
            <small>Model classifications</small>
          </div>

          <div className="transaction-stat-card">
            <span>Actual Legitimate</span>
            <h2 className="legitimate-text">
              {summary.actual_legitimate.toLocaleString("en-IN")}
            </h2>
            <small>Ground-truth legitimate cases</small>
          </div>

          <div className="transaction-stat-card error-stat">
            <span>False Positives</span>
            <h2 className="fraud-text">
              {summary.false_positives.toLocaleString("en-IN")}
            </h2>
            <small>Legitimate wrongly flagged</small>
          </div>

          <div className="transaction-stat-card error-stat">
            <span>False Negatives</span>
            <h2 className="warning-text">
              {summary.false_negatives.toLocaleString("en-IN")}
            </h2>
            <small>Fraud cases missed</small>
          </div>

        </div>
      )}

      {/* Historical test-set replay simulation */}
      <section className="simulation-panel">
        <div className="simulation-heading">
          <div>
            <p className="eyebrow">MODEL REPLAY</p>
            <h3>Live Monitoring Simulation</h3>
            <p>
              Replays held-out test transactions one at a time. This is a
              historical dataset simulation, not a live banking feed.
            </p>
          </div>

          <span className={`simulation-state ${
            simulationStatus?.completed
              ? "simulation-complete"
              : simulationRunning
                ? "simulation-active"
                : "simulation-paused"
          }`}>
            {simulationStatus?.completed
              ? "COMPLETED"
              : simulationRunning
                ? "RUNNING"
                : "PAUSED"}
          </span>
        </div>

        <div className="simulation-controls">
          <button
            className="simulation-start-button"
            onClick={() => {
              setSimulationError("");
              setSimulationRunning(true);
            }}
            disabled={
              simulationRunning ||
              !simulationStatus ||
              simulationStatus.completed ||
              simulationStatus.remaining === 0
            }
          >
            {simulationStatus?.processed > 0 ? "Resume Replay" : "Start Replay"}
          </button>

          <button
            className="simulation-pause-button"
            onClick={() => setSimulationRunning(false)}
            disabled={!simulationRunning}
          >
            Pause
          </button>

          <button
            className="simulation-reset-button"
            onClick={handleSimulationReset}
          >
            Reset
          </button>

          <span className="simulation-speed-note">
            One transaction every 1.5 seconds
          </span>
        </div>

        {simulationError && (
          <div className="simulation-error">{simulationError}</div>
        )}

        {simulationStatus ? (
          <>
            <div className="simulation-progress-section">
              <div className="simulation-progress-label">
                <span>Replay progress</span>
                <strong>
                  {simulationStatus.processed.toLocaleString("en-IN")} /{" "}
                  {simulationStatus.total.toLocaleString("en-IN")}
                </strong>
              </div>
              <div
                className="simulation-progress-track"
                role="progressbar"
                aria-valuenow={simulationStatus.processed}
                aria-valuemin={0}
                aria-valuemax={simulationStatus.total}
                aria-label="Simulation replay progress"
              >
                <div
                  className="simulation-progress-fill"
                  style={{
                    width: `${
                      simulationStatus.total
                        ? (simulationStatus.processed / simulationStatus.total) * 100
                        : 0
                    }%`
                  }}
                />
              </div>
              <small>
                {simulationStatus.remaining.toLocaleString("en-IN")} transactions remaining
              </small>
            </div>

            <div className="simulation-stats">
              <div className="simulation-stat">
                <span>Processed</span>
                <strong>{simulationStatus.counts.processed.toLocaleString("en-IN")}</strong>
              </div>
              <div className="simulation-stat">
                <span>Fraud Alerts</span>
                <strong className="fraud-text">
                  {simulationStatus.counts.fraud_alerts.toLocaleString("en-IN")}
                </strong>
              </div>
              <div className="simulation-stat">
                <span>Legitimate</span>
                <strong className="legitimate-text">
                  {simulationStatus.counts.legitimate.toLocaleString("en-IN")}
                </strong>
              </div>
              <div className="simulation-stat">
                <span>True Positives</span>
                <strong>{simulationStatus.counts.true_positive.toLocaleString("en-IN")}</strong>
              </div>
              <div className="simulation-stat">
                <span>False Positives</span>
                <strong className="fraud-text">
                  {simulationStatus.counts.false_positive.toLocaleString("en-IN")}
                </strong>
              </div>
              <div className="simulation-stat">
                <span>False Negatives</span>
                <strong className="warning-text">
                  {simulationStatus.counts.false_negative.toLocaleString("en-IN")}
                </strong>
              </div>
              <div className="simulation-stat">
                <span>True Negatives</span>
                <strong>{simulationStatus.counts.true_negative.toLocaleString("en-IN")}</strong>
              </div>
            </div>
          </>
        ) : (
          <div className="transaction-message">Loading simulation status...</div>
        )}

        <div className="simulation-feed-heading">
          <div>
            <h4>Incoming Transaction Feed</h4>
            <p>Latest replayed transactions appear first.</p>
          </div>
          <span>{simulationTransactions.length} shown</span>
        </div>

        {simulationTransactions.length === 0 ? (
          <div className="simulation-empty">
            Start the replay to watch test transactions arrive here.
          </div>
        ) : (
          <div className="transaction-table-wrapper">
            <table className="transaction-table simulation-table">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Amount</th>
                  <th>Fraud Score</th>
                  <th>Prediction</th>
                  <th>Actual Label</th>
                  <th>Model Outcome</th>
                </tr>
              </thead>
              <tbody>
                {simulationTransactions.map((transaction, index) => (
                  <tr key={`${transaction.transaction_id}-${index}`}>
                    <td className="transaction-id">#{transaction.transaction_id}</td>
                    <td>{formatAmount(transaction.amount)}</td>
                    <td>
                      <span className={`risk-score ${
                        transaction.fraud_score >= 80
                          ? "risk-high"
                          : transaction.fraud_score >= 50
                            ? "risk-medium"
                            : "risk-low"
                      }`}>
                        {transaction.fraud_score.toFixed(2)}%
                      </span>
                    </td>
                    <td>
                      <span className={`transaction-status ${
                        transaction.predicted_result === "Fraud"
                          ? "status-fraud"
                          : "status-legitimate"
                      }`}>
                        {transaction.predicted_result}
                      </span>
                    </td>
                    <td>
                      <span className={`transaction-status ${
                        transaction.actual_result === "Fraud"
                          ? "status-fraud"
                          : "status-legitimate"
                      }`}>
                        {transaction.actual_result}
                      </span>
                    </td>
                    <td>
                      <span className={`prediction-badge ${
                        transaction.outcome === "true_positive" ||
                        transaction.outcome === "true_negative"
                          ? "prediction-correct"
                          : "prediction-incorrect"
                      }`}>
                        {transaction.outcome.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Transaction table panel */}

      <div className="transaction-panel">

        <div className="transaction-toolbar">
          <div>
            <h3>All Transactions</h3>
            <p>
              {totalFiltered.toLocaleString("en-IN")} matching records
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="transaction-search"
          >
            <input
              type="text"
              placeholder="Search ID or amount..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />

            <button type="submit">Search</button>
          </form>
        </div>

        {/* Filters */}

        <div className="transaction-filters">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              className={
                status === filter.value ? "filter-active" : ""
              }
              onClick={() => handleFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Table states */}

        {loading ? (
          <div className="transaction-message">
            Loading transactions...
          </div>
        ) : error ? (
          <div className="transaction-message error-message">
            {error}
          </div>
        ) : transactions.length === 0 ? (
          <div className="transaction-message">
            No transactions found.
          </div>
        ) : (

          <div className="transaction-table-wrapper">
            <table className="transaction-table">

              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Time</th>
                  <th>Amount</th>
                  <th>Fraud Risk</th>
                  <th>Prediction</th>
                  <th>Actual Label</th>
                  <th>Model Result</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((transaction) => {
                  const score = transaction.fraud_probability;
                  const resultType = getResultType(transaction);

                  return (
                    <tr
                      key={transaction.transaction_id}
                      className="clickable-row"
                      onClick={() => setSelectedTransaction(transaction)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          setSelectedTransaction(transaction);
                        }
                      }}
                    >

                      <td className="transaction-id">
                        #{transaction.transaction_id}
                      </td>

                      <td>{formatTime(transaction.time)}</td>

                      <td>{formatAmount(transaction.amount)}</td>

                      <td>
                        <div className="risk-cell">
                          <div className="risk-label">
                            <span>{score.toFixed(2)}%</span>
                            <small>{getRiskLevel(score)}</small>
                          </div>

                          <div
                            className="risk-track"
                            role="progressbar"
                            aria-valuenow={score}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Fraud score ${score}%`}
                          >
                            <div
                              className={`risk-fill ${getRiskClass(score)}`}
                              style={{
                                width: `${Math.min(100, Math.max(0, score))}%`
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`transaction-status ${
                            transaction.predicted_result === "Fraud"
                              ? "status-fraud"
                              : "status-legitimate"
                          }`}
                        >
                          {transaction.predicted_result}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`transaction-status ${
                            transaction.actual_result === "Fraud"
                              ? "status-fraud"
                              : "status-legitimate"
                          }`}
                        >
                          {transaction.actual_result}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`prediction-badge ${
                            resultType === "Correct Prediction"
                              ? "prediction-correct"
                              : "prediction-incorrect"
                          }`}
                        >
                          {resultType === "Correct Prediction"
                            ? "Correct"
                            : resultType === "False Positive"
                              ? "False Positive"
                              : "False Negative"}
                        </span>
                      </td>

                    </tr>
                  );
                })}
              </tbody>

            </table>
          </div>
        )}

        {/* Pagination */}

        <div className="transaction-pagination">

          <span>
            Showing {totalFiltered === 0 ? 0 : offset + 1}–
            {Math.min(offset + transactions.length, totalFiltered)}
            {" "}of {totalFiltered.toLocaleString("en-IN")}
          </span>

          <div>
            <button
              disabled={offset === 0 || loading}
              onClick={() => setOffset(Math.max(0, offset - LIMIT))}
            >
              ← Previous
            </button>

            <button
              disabled={
                offset + LIMIT >= totalFiltered || loading
              }
              onClick={() => setOffset(offset + LIMIT)}
            >
              Next →
            </button>
          </div>

        </div>

      </div>

      {/* Transaction details modal */}

      {selectedTransaction && (
        <div
          className="transaction-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="transaction-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="modal-header">
              <div>
                <p className="eyebrow">TRANSACTION DETAILS</p>
                <h2>
                  Transaction #{selectedTransaction.transaction_id}
                </h2>
              </div>

              <button
                className="modal-close"
                onClick={closeModal}
                aria-label="Close transaction details"
              >
                ×
              </button>
            </div>

            <div className={`modal-result ${
              getPredictionClass(selectedTransaction)
            }`}>
              <strong>
                {getResultType(selectedTransaction)}
              </strong>

              <p>
                {getResultType(selectedTransaction) === "Correct Prediction"
                  ? "The model correctly classified this transaction."
                  : getResultType(selectedTransaction) === "False Positive"
                    ? "The model incorrectly flagged a legitimate transaction as fraud."
                    : "The model failed to detect an actual fraudulent transaction."}
              </p>
            </div>

            <div className="modal-risk-section">
              <div className="modal-risk-heading">
                <span>Fraud Score</span>
                <strong>
                  {selectedTransaction.fraud_probability.toFixed(2)}%
                </strong>
              </div>

              <div className="modal-risk-track">
                <div
                  className={`risk-fill ${getRiskClass(
                    selectedTransaction.fraud_probability
                  )}`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, selectedTransaction.fraud_probability)
                    )}%`
                  }}
                />
              </div>

              <small>
                {getRiskLevel(selectedTransaction.fraud_probability)}
              </small>
            </div>

            <div className="modal-details-grid">

              <div>
                <span>Transaction ID</span>
                <strong>
                  #{selectedTransaction.transaction_id}
                </strong>
              </div>

              <div>
                <span>Transaction Amount</span>
                <strong>
                  {formatAmount(selectedTransaction.amount)}
                </strong>
              </div>

              <div>
                <span>Elapsed Time</span>
                <strong>
                  {formatTime(selectedTransaction.time)}
                </strong>
              </div>

              <div>
                <span>Model Prediction</span>
                <strong>
                  {selectedTransaction.predicted_result}
                </strong>
              </div>

              <div>
                <span>Actual Dataset Label</span>
                <strong>
                  {selectedTransaction.actual_result}
                </strong>
              </div>

              <div>
                <span>Model Result</span>
                <strong>
                  {getResultType(selectedTransaction)}
                </strong>
              </div>

            </div>

            <button
              className="modal-done"
              onClick={closeModal}
            >
              Close Details
            </button>

          </div>
        </div>
      )}

      <p className="transaction-disclaimer">
        Historical dataset records. Predictions are generated by the
        trained Logistic Regression model. Fraud scores are model estimates,
        not calibrated real-world probabilities.
      </p>

    </div>
  );
}

export default Transactions;

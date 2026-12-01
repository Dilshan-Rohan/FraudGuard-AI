
import { useEffect, useState } from 'react';
import './Overview.css';

const API_URL = 'http://127.0.0.1:8000';

function Overview() {
  const [backendStatus, setBackendStatus] = useState('checking');
  const [transactions, setTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadOverview() {
      try {
        const response = await fetch(`${API_URL}/`);
        if (!response.ok) throw new Error('Backend unavailable');

        if (!cancelled) setBackendStatus('connected');
      } catch {
        if (!cancelled) setBackendStatus('disconnected');
      }

      try {
        const response = await fetch(
          `${API_URL}/transactions?limit=5&offset=0&status=fraud`
        );

        if (!response.ok) throw new Error('Could not load transactions');

        const data = await response.json();

        if (!cancelled) {
          setTransactions(data.transactions || data.records || []);
        }
      } catch (error) {
        console.error('Overview transaction loading error:', error);
      } finally {
        if (!cancelled) setLoadingTransactions(false);
      }
    }

    loadOverview();

    return () => {
      cancelled = true;
    };
  }, []);

  const stats = [
    {
      title: 'Total Transactions',
      value: '284,807',
      description: 'Historical dataset records',
      icon: '💳',
      color: 'purple',
    },
    {
      title: 'Actual Fraud Cases',
      value: '492',
      description: '0.17% of all transactions',
      icon: '🚨',
      color: 'red',
    },
    {
      title: 'Model Precision',
      value: '82.76%',
      description: 'Untouched test-set result',
      icon: '🎯',
      color: 'green',
    },
    {
      title: 'Model Recall',
      value: '75.79%',
      description: 'Untouched test-set result',
      icon: '🛡️',
      color: 'orange',
    },
  ];

  const performance = [
    { name: 'Precision', value: 82.76 },
    { name: 'Recall', value: 75.79 },
    { name: 'F1 Score', value: 79.12 },
    { name: 'ROC-AUC', value: 96.64 },
  ];

  function formatAmount(amount) {
    return `€${Number(amount || 0).toFixed(2)}`;
  }

  function getRiskClass(score) {
    if (score >= 80) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
  }

  return (
    <div className="overview-page">

      <section className="overview-welcome">
        <div>
          <p className="overview-eyebrow">
            ARTIFICIAL INTELLIGENCE · FRAUD MONITORING
          </p>

          <h2>
            Welcome to <span>FraudGuard AI.</span>
          </h2>

          <p>
            Intelligent transaction monitoring and machine learning-powered
            fraud risk analysis.
          </p>
        </div>

        <div className="overview-shield">🛡️</div>
      </section>

      {/* KPI CARDS */}
      <section className="overview-stats">
        {stats.map(stat => (
          <div className="overview-stat-card" key={stat.title}>
            <div className="overview-stat-top">
              <span>{stat.title}</span>
              <span className={`overview-stat-icon ${stat.color}`}>
                {stat.icon}
              </span>
            </div>

            <h3>{stat.value}</h3>
            <p>{stat.description}</p>
          </div>
        ))}
      </section>

      {/* CHARTS */}
      <section className="overview-chart-grid">

        <div className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>Transaction Distribution</h3>
              <p>Original historical dataset composition</p>
            </div>
            <span className="overview-tag">DATASET</span>
          </div>

          <div className="distribution-chart">
            <div className="distribution-total">
              <strong>284,807</strong>
              <span>Total records</span>
            </div>

            <div className="distribution-bar">
              <div className="distribution-legitimate"></div>
              <div className="distribution-fraud"></div>
            </div>

            <div className="distribution-legend">
              <div>
                <span className="legend-dot legitimate-dot"></span>
                <div>
                  <strong>284,315</strong>
                  <small>Legitimate · 99.83%</small>
                </div>
              </div>

              <div>
                <span className="legend-dot fraud-dot"></span>
                <div>
                  <strong>492</strong>
                  <small>Fraud · 0.17%</small>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>Model Performance</h3>
              <p>Final untouched test-set evaluation</p>
            </div>
            <span className="overview-tag">LOGISTIC REGRESSION</span>
          </div>

          <div className="performance-list">
            {performance.map(metric => (
              <div className="performance-item" key={metric.name}>
                <div className="performance-label">
                  <span>{metric.name}</span>
                  <strong>{metric.value.toFixed(2)}%</strong>
                </div>

                <div className="performance-track">
                  <div
                    className="performance-fill"
                    style={{ width: `${metric.value}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          <p className="performance-note">
            Metrics are calculated on the held-out test dataset.
          </p>
        </div>

      </section>

      {/* LOWER SECTION */}
      <section className="overview-bottom-grid">

        <div className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>Flagged Transactions</h3>
              <p>Historical records classified as fraud by the model</p>
            </div>
            <span className="overview-tag warning-tag">REVIEW</span>
          </div>

          {loadingTransactions ? (
            <p className="overview-message">Loading flagged transactions...</p>
          ) : transactions.length === 0 ? (
            <p className="overview-message">
              No flagged transactions available.
            </p>
          ) : (
            <div className="overview-flagged-list">
              {transactions.slice(0, 5).map(transaction => {
                const score = Number(transaction.fraud_probability || 0);

                return (
                  <div
                    className="overview-flagged-item"
                    key={transaction.transaction_id}
                  >
                    <div>
                      <strong>
                        Transaction #{transaction.transaction_id}
                      </strong>
                      <small>{formatAmount(transaction.amount)}</small>
                    </div>

                    <div className="overview-risk">
                      <span className={`risk-label ${getRiskClass(score)}`}>
                        {score.toFixed(2)}%
                      </span>
                      <small>Model score</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="overview-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>System Status</h3>
              <p>Backend connectivity and model information</p>
            </div>
            <span className="overview-tag">SYSTEM</span>
          </div>

          <div className="system-status-list">
            <div>
              <span>FastAPI Backend</span>
              <strong className={`connection-status ${backendStatus}`}>
                <span></span>
                {backendStatus === 'connected'
                  ? 'Connected'
                  : backendStatus === 'disconnected'
                    ? 'Disconnected'
                    : 'Checking...'}
              </strong>
            </div>

            <div>
              <span>ML Algorithm</span>
              <strong>Logistic Regression</strong>
            </div>

            <div>
              <span>Input Features</span>
              <strong>30</strong>
            </div>

            <div>
              <span>Decision Threshold</span>
              <strong>0.965595</strong>
            </div>
          </div>
        </div>

      </section>

      <div className="overview-disclaimer">
        <span>ⓘ</span>
        Historical dataset statistics and independent test-set model metrics
        are displayed separately. Flagged records are historical predictions,
        not live banking transactions. Fraud scores are model estimates and
        are not verified real-world probabilities.
      </div>

    </div>
  );
}

export default Overview;

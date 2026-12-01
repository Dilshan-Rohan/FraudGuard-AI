
import { useEffect, useState } from 'react';
import './Analytics.css';

const API_URL = 'http://127.0.0.1:8000';

function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadAnalytics() {
      try {
        const response = await fetch(`${API_URL}/analytics`);

        if (!response.ok) {
          throw new Error('Unable to load model evaluation data.');
        }

        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAnalytics();
  }, []);

  if (loading) {
    return <div className="analytics-message">Loading model evaluation...</div>;
  }

  if (error) {
    return (
      <div className="analytics-message analytics-error">
        {error}
        <p>Check that your FastAPI backend is running.</p>
      </div>
    );
  }

  const metrics = [
    { name: 'Accuracy', value: data.metrics.accuracy, description: 'Overall correct predictions' },
    { name: 'Precision', value: data.metrics.precision, description: 'Reliability of fraud alerts' },
    { name: 'Recall', value: data.metrics.recall, description: 'Fraud cases successfully detected' },
    { name: 'F1 Score', value: data.metrics.f1_score, description: 'Balance between precision and recall' },
    { name: 'ROC-AUC', value: data.metrics.roc_auc, description: 'Ability to distinguish both classes' },
    { name: 'PR-AUC', value: data.metrics.pr_auc, description: 'Precision-recall performance' },
  ];

  const matrix = data.confusion_matrix;

  function CurveChart({ title, description, points, xLabel, yLabel, baseline }) {
    const width = 600;
    const height = 320;
    const left = 55;
    const right = 20;
    const top = 20;
    const bottom = 45;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    const coordinates = points.map(point => {
      const x = left + point.x * plotWidth;
      const y = top + (1 - point.y) * plotHeight;
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="analytics-panel">
        <div className="analytics-panel-heading">
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </div>

        <div className="curve-container">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="curve-svg"
            role="img"
            aria-label={title}
          >
            {[0, 0.25, 0.5, 0.75, 1].map(value => {
              const y = top + (1 - value) * plotHeight;
              const x = left + value * plotWidth;

              return (
                <g key={value}>
                  <line
                    x1={left}
                    y1={y}
                    x2={width - right}
                    y2={y}
                    className="chart-grid-line"
                  />
                  <line
                    x1={x}
                    y1={top}
                    x2={x}
                    y2={height - bottom}
                    className="chart-grid-line"
                  />
                  <text x={left - 10} y={y + 4} className="chart-axis-text" textAnchor="end">
                    {value.toFixed(2)}
                  </text>
                  <text x={x} y={height - bottom + 20} className="chart-axis-text" textAnchor="middle">
                    {value.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {baseline && (
              <line
                x1={left}
                y1={height - bottom}
                x2={width - right}
                y2={top}
                className="chart-baseline"
              />
            )}

            <line
              x1={left}
              y1={top}
              x2={left}
              y2={height - bottom}
              className="chart-axis"
            />

            <line
              x1={left}
              y1={height - bottom}
              x2={width - right}
              y2={height - bottom}
              className="chart-axis"
            />

            <polyline
              points={coordinates}
              className="curve-line"
            />

            <text
              x={left + plotWidth / 2}
              y={height - 5}
              className="chart-axis-title"
              textAnchor="middle"
            >
              {xLabel}
            </text>

            <text
              transform={`translate(15 ${top + plotHeight / 2}) rotate(-90)`}
              className="chart-axis-title"
              textAnchor="middle"
            >
              {yLabel}
            </text>
          </svg>
        </div>

        {baseline && (
          <p className="chart-note">
            The diagonal line represents random classification.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="analytics-page">

      <div className="analytics-intro">
        <div>
          <p className="analytics-eyebrow">MODEL EVALUATION</p>
          <h2>Analytics & Performance</h2>
          <p>
            Evaluation of the Logistic Regression model on unseen test data.
          </p>
        </div>

        <span className="analytics-dataset-badge">
          HELD-OUT TEST SET
        </span>
      </div>

      {/* EVALUATION METRICS */}
      <section className="analytics-metrics">
        {metrics.map(metric => (
          <div className="analytics-metric-card" key={metric.name}>
            <span>{metric.name}</span>
            <h3>{metric.value.toFixed(2)}%</h3>
            <p>{metric.description}</p>
          </div>
        ))}
      </section>

      {/* CONFUSION MATRIX */}
      <section className="analytics-panel">
        <div className="analytics-panel-heading">
          <div>
            <h3>Confusion Matrix</h3>
            <p>How correctly the model classified test transactions</p>
          </div>
          <span className="analytics-small-badge">THRESHOLD: {data.threshold}</span>
        </div>

        <div className="matrix-wrapper">
          <div className="matrix-axis-label">ACTUAL CLASS</div>

          <table className="confusion-matrix">
            <thead>
              <tr>
                <th></th>
                <th>Predicted Legitimate</th>
                <th>Predicted Fraud</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <th>Actual Legitimate</th>
                <td className="matrix-tn">
                  <strong>{matrix.true_negative.toLocaleString()}</strong>
                  <span>True Negative</span>
                </td>
                <td className="matrix-fp">
                  <strong>{matrix.false_positive.toLocaleString()}</strong>
                  <span>False Positive</span>
                </td>
              </tr>

              <tr>
                <th>Actual Fraud</th>
                <td className="matrix-fn">
                  <strong>{matrix.false_negative.toLocaleString()}</strong>
                  <span>False Negative</span>
                </td>
                <td className="matrix-tp">
                  <strong>{matrix.true_positive.toLocaleString()}</strong>
                  <span>True Positive</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="matrix-summary">
          <div>
            <strong>{data.evaluation_dataset.total_transactions.toLocaleString()}</strong>
            <span>Test transactions</span>
          </div>
          <div>
            <strong>{data.evaluation_dataset.actual_fraud}</strong>
            <span>Actual fraud cases</span>
          </div>
          <div>
            <strong>{matrix.false_positive + matrix.false_negative}</strong>
            <span>Total classification errors</span>
          </div>
        </div>
      </section>

      {/* CURVES */}
      <section className="analytics-curves">
        <CurveChart
          title="ROC Curve"
          description={`Area under curve: ${data.metrics.roc_auc.toFixed(2)}%`}
          points={data.roc_curve}
          xLabel="False Positive Rate"
          yLabel="True Positive Rate"
          baseline={true}
        />

        <CurveChart
          title="Precision–Recall Curve"
          description={`Average precision: ${data.metrics.pr_auc.toFixed(2)}%`}
          points={data.precision_recall_curve}
          xLabel="Recall"
          yLabel="Precision"
          baseline={false}
        />
      </section>

      {/* ERROR ANALYSIS */}
      <section className="analytics-panel">
        <div className="analytics-panel-heading">
          <div>
            <h3>Error Analysis</h3>
            <p>Understanding the model's incorrect predictions</p>
          </div>
        </div>

        <div className="error-analysis-grid">
          <div className="error-card false-positive-card">
            <h4>False Positives</h4>
            <strong>{matrix.false_positive}</strong>
            <p>
              Legitimate transactions incorrectly classified as fraud.
              These can cause unnecessary alerts.
            </p>
          </div>

          <div className="error-card false-negative-card">
            <h4>False Negatives</h4>
            <strong>{matrix.false_negative}</strong>
            <p>
              Fraudulent transactions classified as legitimate.
              These represent missed fraud cases.
            </p>
          </div>
        </div>
      </section>

      <div className="analytics-disclaimer">
        Evaluation metrics and curves are calculated from the untouched
        held-out test dataset. The test set contains{' '}
        {data.evaluation_dataset.total_transactions.toLocaleString()} transactions.
      </div>

    </div>
  );
}

export default Analytics;


import { useEffect, useState } from "react";

function FraudDetection() {
  const [amount, setAmount] = useState("");
  const [time, setTime] = useState("");
  const [features, setFeatures] = useState(Array(28).fill(""));
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const [samples, setSamples] = useState(null);
  const [samplesLoading, setSamplesLoading] = useState(true);
  const [sampleError, setSampleError] = useState("");
  const [expectedLabel, setExpectedLabel] = useState("");
  const [selectedSample, setSelectedSample] = useState("");

  // Fetch sample transactions from FastAPI
  useEffect(() => {
    const fetchSamples = async () => {
      try {
        const response = await fetch("http://127.0.0.1:8000/samples");

        if (!response.ok) {
          throw new Error("Could not load sample transactions.");
        }

        const data = await response.json();
        setSamples(data);
      } catch (error) {
        setSampleError(error.message);
      } finally {
        setSamplesLoading(false);
      }
    };

    fetchSamples();
  }, []);

  // Load selected sample into the form
  const loadSample = (type) => {
    if (!samples || !samples[type]) return;

    const sample = samples[type];

    setTime(String(sample.time));
    setAmount(String(sample.amount));
    setFeatures(sample.features.slice(1, 29).map(String));

    setExpectedLabel(sample.expected_label);
    setSelectedSample(type);
    setResult(null);
  };

  const updateFeature = (index, value) => {
    const updated = [...features];
    updated[index] = value;
    setFeatures(updated);
  };

  // Send transaction to the prediction API
  const handlePredict = async () => {
    if (
      amount === "" ||
      time === "" ||
      features.some(value => value === "")
    ) {
      alert("Please enter all 30 transaction features.");
      return;
    }

    const values = [time, ...features, amount].map(Number);

    if (values.some(value => !Number.isFinite(value))) {
      alert("Please enter valid numerical values.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch("http://127.0.0.1:8000/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ features: values })
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Prediction failed");
      }

      setResult(data);
    } catch (error) {
      alert("Backend error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const predictionMatches =
    result &&
    expectedLabel &&
    ((result.prediction === 1 && expectedLabel === "Fraud") ||
     (result.prediction === 0 && expectedLabel === "Legitimate"));

  return (
    <div className="fraud-page">

      <div className="fraud-heading">
        <p className="eyebrow">AI-POWERED TRANSACTION ANALYSIS</p>
        <h2>Transaction Risk Analysis</h2>
        <p>Submit transaction details for machine learning analysis.</p>
      </div>

      <div className="fraud-form">

        <h3>Transaction Testing Playground</h3>
        <p>
          Load a real transaction from the dataset or enter its
          30 numerical features manually.
        </p>

        <div className="sample-controls">
          <button
            type="button"
            className="sample-button legitimate-sample"
            onClick={() => loadSample("legitimate")}
            disabled={samplesLoading || !samples || loading}
          >
            {samplesLoading
              ? "Loading samples..."
              : "Load Legitimate Sample"}
          </button>

          <button
            type="button"
            className="sample-button fraudulent-sample"
            onClick={() => loadSample("fraudulent")}
            disabled={samplesLoading || !samples || loading}
          >
            Load Fraudulent Sample
          </button>
        </div>

        {sampleError && (
          <p className="sample-error">
            Unable to load samples: {sampleError}
          </p>
        )}

        {selectedSample && (
          <p className="sample-info">
            Loaded {expectedLabel} transaction from the original dataset.
          </p>
        )}

        <h3 className="feature-title">Transaction Details</h3>
        <p>Enter the 30 features in the same order as the training dataset.</p>

        <div className="basic-inputs">
          <label>
            Transaction Time
            <input
              type="number"
              value={time}
              onChange={e => {
                setTime(e.target.value);
                setResult(null);
              }}
              placeholder="Enter time"
            />
          </label>

          <label>
            Transaction Amount (€)
            <input
              type="number"
              value={amount}
              onChange={e => {
                setAmount(e.target.value);
                setResult(null);
              }}
              placeholder="Enter amount"
            />
          </label>
        </div>

        <h3 className="feature-title">PCA Transaction Features</h3>

        <div className="feature-grid">
          {features.map((value, index) => (
            <label key={index}>
              V{index + 1}
              <input
                type="number"
                step="any"
                value={value}
                onChange={e => {
                  updateFeature(index, e.target.value);
                  setResult(null);
                }}
                placeholder={`V${index + 1}`}
              />
            </label>
          ))}
        </div>

        <button
          className="primary-button predict-button"
          onClick={handlePredict}
          disabled={loading}
        >
          {loading ? "Analysing Transaction..." : "Analyse Transaction →"}
        </button>

        {result && (
          <div className="prediction-result">
            <h3>Prediction Result</h3>

            <h2 className={result.prediction === 1 ? "fraud-text" : "safe-text"}>
              {result.result}
            </h2>

            <p>
              Fraud Probability: {result.fraud_probability}%
            </p>

            {expectedLabel && (
              <div className="comparison-result">
                <h3>Model Evaluation</h3>

                <p>Dataset Label: <strong>{expectedLabel}</strong></p>

                <p>
                  Model Prediction: <strong>{result.result}</strong>
                </p>

                <p className={predictionMatches ? "safe-text" : "fraud-text"}>
                  {predictionMatches
                    ? "Prediction matches the dataset label."
                    : "Prediction does not match the dataset label."}
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default FraudDetection;

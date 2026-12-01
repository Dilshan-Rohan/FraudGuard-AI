# FraudGuard AI -- Real-Time Financial Fraud Detection

FraudGuard AI is a machine-learning project that classifies credit-card
transactions as **potentially fraudulent** or **legitimate**. It
combines a scikit-learn model, a FastAPI backend, and a React dashboard
to demonstrate transaction scoring, model evaluation, historical
transaction inspection, and a replay-based monitoring simulation.

> **Important:** This is an educational portfolio project built with a
> public, historical credit-card dataset. It is not connected to a bank
> or payment processor, does not process live customer transactions, and
> is not a production fraud-prevention system.

## Features

-   **Fraud prediction:** Submit a transaction's 30 input features and
    receive a model prediction and fraud score.
-   **Interactive dashboard:** View project overview, transaction
    history, fraud detection, and model analytics.
-   **Transaction inspection:** Search and filter historical records,
    inspect model predictions, and review false positives and false
    negatives.
-   **Model evaluation:** View precision, recall, F1-score, ROC-AUC,
    PR-AUC, and a confusion matrix on a held-out test set.
-   **Monitoring simulation:** Replay held-out test transactions one at
    a time, with progress counters and an incoming transaction feed.
-   **API documentation:** Explore and test endpoints through FastAPI's
    Swagger UI.

## Technology Stack

  Area                       Tools
  -------------------------- -----------------------------------------------
  Programming language       Python, JavaScript
  Machine learning           pandas, NumPy, scikit-learn, imbalanced-learn
  Model                      Logistic Regression
  API                        FastAPI, Uvicorn
  Frontend                   React, Vite, CSS
  Imbalanced-data handling   SMOTE
  Model persistence          joblib / pickle-based model files

## System Architecture

``` mermaid
flowchart TD
    A[Historical credit-card dataset] --> B[Preprocessing and train/test split]
    B --> C[Feature scaling]
    C --> D[SMOTE on training data only]
    D --> E[Logistic Regression training]
    E --> F[Saved model, scaler and threshold]
    F --> G[FastAPI backend]
    G --> H[React dashboard]
    H --> I[Prediction and transaction views]
    H --> J[Analytics and replay simulation]
```

## Machine-Learning Workflow

1.  Load the historical credit-card transaction dataset.
2.  Remove duplicate feature-and-label rows for the evaluation workflow.
3.  Split the data into stratified training and test sets using an 80/20
    split and `random_state=42`.
4.  Fit `StandardScaler` using the training features.
5.  Apply SMOTE to the training data only, using
    `sampling_strategy=0.1`.
6.  Train a Logistic Regression classifier.
7.  Select a decision threshold using a validation subset of the
    training data, rather than tuning against the final test set.
8.  Evaluate the final model on the untouched test set and save the
    model, scaler, and threshold.

The model uses 30 input features: `Time`, `V1` through `V28`, and
`Amount`. The `V1`--`V28` columns are PCA-transformed/anonymized
features from the source dataset; they should not be interpreted as
ordinary human-readable transaction attributes.

## Evaluation Results

The final held-out test set contains **56,746 transactions**, including
**95 fraud cases** and **56,651 legitimate cases**.

The selected decision threshold is **0.965595**.

  Metric        Test result
  ----------- -------------
  Precision          82.76%
  Recall             75.79%
  F1-score           79.12%
  ROC-AUC            96.64%
  PR-AUC             69.18%
  Accuracy           99.93%

Confusion matrix:

                            Predicted legitimate   Predicted fraud
  ----------------------- ---------------------- -----------------
  **Actual legitimate**                   56,636                15
  **Actual fraud**                            23                72

**Metric interpretation:** Precision measures how many transactions
flagged as fraud were actually fraud. Recall measures how many actual
fraud cases the model detected. F1-score balances precision and recall.
ROC-AUC measures ranking performance across thresholds, while PR-AUC is
especially informative when the positive class is rare.

Accuracy alone is not sufficient for this imbalanced dataset. The
decision threshold trades off false alerts against missed fraud cases.

### Probability and calibration note

The API returns a model score derived from `predict_proba`. Because
SMOTE was used during training and no separate probability-calibration
stage has been established, this score should be treated as a
**model-estimated fraud score**, not a calibrated real-world
probability.

## Project Structure

``` text
FraudDetection/
├── backend/
│   └── main.py
├── dataset/
│   ├── creditcard.csv
│   └── notebooks/
│       └── analysis.ipynb
├── models/
│   ├── fraud_model.pkl
│   ├── scaler.pkl
│   └── threshold.json
└── fraud-frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── Overview.jsx
    │   ├── Transactions.jsx
    │   ├── FraudDetection.jsx
    │   └── Analytics.jsx
    └── package.json
```

The `.venv` virtual environment is local to the development machine and
should not be committed to Git.

## Setup and Run Locally

### 1. Prerequisites

-   Python 3.10 or newer (use a version compatible with the installed
    scikit-learn and imbalanced-learn packages).
-   Node.js and npm.
-   The project dataset file at `dataset/creditcard.csv`.
-   The trained model artifacts in `models/`.

### 2. Start the backend

From the project root:

``` bash
# Create and activate a virtual environment (Windows PowerShell)
python -m venv .venv
.venv\Scripts\Activate.ps1

# Install backend dependencies
pip install fastapi uvicorn pandas numpy scikit-learn imbalanced-learn joblib

# Start the API
uvicorn backend.main:app --reload
```

If the project already has a working virtual environment with
dependencies installed, activate it and start Uvicorn without
reinstalling packages.

Backend base URL: `http://127.0.0.1:8000`

Interactive API documentation: `http://127.0.0.1:8000/docs`

### 3. Start the frontend

Open a second terminal:

``` bash
cd fraud-frontend
npm install
npm run dev
```

Open the local URL printed by Vite (commonly `http://localhost:5173`).

Keep both the backend and frontend terminals running while using the
dashboard.

## API Endpoints

The backend currently exposes the following project workflows:

  -----------------------------------------------------------------------
  Endpoint                Method                  Purpose
  ----------------------- ----------------------- -----------------------
  `/`                     GET                     Backend health check

  `/predict`              POST                    Predict a transaction
                                                  from the required 30
                                                  input features

  `/analytics`            GET                     Return held-out test
                                                  metrics, confusion
                                                  matrix, and curve data

  `/samples`              GET                     Return example
                                                  legitimate and fraud
                                                  samples

  `/transactions`         GET                     Return paginated and
                                                  filterable historical
                                                  transaction records

  `/simulation/status`    GET                     Read replay progress
                                                  and counters

  `/simulation/reset`     POST                    Reset the replay to the
                                                  beginning

  `/simulation/next`      GET                     Process the next
                                                  held-out test
                                                  transaction
  -----------------------------------------------------------------------

The exact request schema for `/predict` and optional query parameters
for `/transactions` can be inspected in Swagger UI at `/docs`.

## Monitoring Simulation

The dashboard's monitoring simulation replays the held-out test set one
transaction at a time. Each replayed record includes the model
prediction and the known dataset label, allowing the interface to count
true positives, false positives, false negatives, and true negatives.

This is a **historical replay simulation**, not a live transaction
stream. The current backend simulation state is held in memory, so it is
intended for a single-user local demonstration. Restarting the backend
resets in-memory simulation state.

## Limitations

-   The dataset is historical and does not represent a live banking
    feed.
-   `V1`--`V28` are anonymized PCA components, limiting direct business
    interpretation.
-   The model is trained and evaluated on one public dataset;
    performance may differ on new data, other institutions, or changing
    fraud patterns.
-   The returned fraud score is not established as a calibrated
    real-world probability.
-   The current replay simulation uses in-memory state and is not
    designed for concurrent production users.
-   The project is a portfolio demonstration, not a deployable financial
    decision system.

## Future Improvements

-   Calibrate model scores and evaluate calibration quality.
-   Compare additional models and threshold strategies.
-   Add automated tests for API endpoints and frontend workflows.
-   Improve input validation, API error handling, and configuration
    management.
-   Add persistent, session-aware simulation state.
-   Package the backend with a reproducible dependency file and
    deployment configuration.

## Author

Add your name, contact details, and portfolio links here before
publishing the repository.

------------------------------------------------------------------------

**Disclaimer:** This project is for learning and demonstration purposes
only. It must not be used to make real financial, credit, or fraud
decisions.

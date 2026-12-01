
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    average_precision_score,
    confusion_matrix,
    roc_curve,
    precision_recall_curve,
)


# ==========================================
# 1. INITIALIZE API
# ==========================================

app = FastAPI(title="AI Fraud Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# 2. PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "models" / "fraud_model.pkl"
SCALER_PATH = BASE_DIR / "models" / "scaler.pkl"
THRESHOLD_PATH = BASE_DIR / "models" / "threshold.json"
DATASET_PATH = BASE_DIR / "dataset" / "creditcard.csv"


# ==========================================
# 3. LOAD MODEL, SCALER AND THRESHOLD
# ==========================================

model = joblib.load(MODEL_PATH)
scaler = joblib.load(SCALER_PATH)

with open(THRESHOLD_PATH) as file:
    THRESHOLD = json.load(file)["threshold"]


# ==========================================
# 4. LOAD DATASET
# ==========================================

df = pd.read_csv(DATASET_PATH)

FEATURE_COLUMNS = [
    "Time",
    *[f"V{i}" for i in range(1, 29)],
    "Amount"
]


# ==========================================
# 5. GENERATE HISTORICAL PREDICTIONS
# ==========================================

scaled_dataset = scaler.transform(df[FEATURE_COLUMNS])

df["Fraud_Score"] = model.predict_proba(
    scaled_dataset
)[:, 1]

df["Predicted_Class"] = (
    df["Fraud_Score"] >= THRESHOLD
).astype(int)

df["Transaction_ID"] = np.arange(1, len(df) + 1)


# ==========================================
# 6. RECONSTRUCT UNTOUCHED TEST SET
# ==========================================

# The original ML workflow removed duplicates
# before performing its stratified train/test split.

evaluation_df = df.drop_duplicates(
    subset=[*FEATURE_COLUMNS, "Class"]
).copy()

X = evaluation_df[FEATURE_COLUMNS]
y = evaluation_df["Class"]

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

# The final saved model and scaler were trained
# using the complete training partition.

X_test_scaled = scaler.transform(X_test)

y_test_scores = model.predict_proba(
    X_test_scaled
)[:, 1]

y_test_predictions = (
    y_test_scores >= THRESHOLD
).astype(int)


# ==========================================
# 7. CALCULATE TEST-SET METRICS
# ==========================================

tn, fp, fn, tp = confusion_matrix(
    y_test,
    y_test_predictions,
    labels=[0, 1]
).ravel()

evaluation_metrics = {
    "accuracy": round(
        float(accuracy_score(y_test, y_test_predictions)) * 100, 2
    ),
    "precision": round(
        float(precision_score(
            y_test, y_test_predictions, zero_division=0
        )) * 100, 2
    ),
    "recall": round(
        float(recall_score(
            y_test, y_test_predictions, zero_division=0
        )) * 100, 2
    ),
    "f1_score": round(
        float(f1_score(
            y_test, y_test_predictions, zero_division=0
        )) * 100, 2
    ),
    "roc_auc": round(
        float(roc_auc_score(y_test, y_test_scores)) * 100, 2
    ),
    "pr_auc": round(
        float(average_precision_score(
            y_test, y_test_scores
        )) * 100, 2
    )
}

confusion_matrix_data = {
    "true_negative": int(tn),
    "false_positive": int(fp),
    "false_negative": int(fn),
    "true_positive": int(tp)
}


# ==========================================
# 8. GENERATE ROC AND PRECISION-RECALL CURVES
# ==========================================

def sample_curve(x_values, y_values, max_points=150):
    """
    Reduce chart points while preserving the overall
    shape of the curve and its endpoints.
    """

    indices = np.linspace(
        0,
        len(x_values) - 1,
        min(max_points, len(x_values)),
        dtype=int
    )

    return [
        {
            "x": round(float(x_values[i]), 6),
            "y": round(float(y_values[i]), 6)
        }
        for i in indices
    ]


roc_fpr, roc_tpr, _ = roc_curve(
    y_test,
    y_test_scores
)

pr_precision, pr_recall, _ = precision_recall_curve(
    y_test,
    y_test_scores
)

roc_curve_data = sample_curve(
    roc_fpr,
    roc_tpr
)

# precision_recall_curve returns one extra precision
# value, so pair precision[:-1] with recall.

pr_curve_data = sample_curve(
    pr_recall[:-1],
    pr_precision[:-1]
)

# ==========================================
# SIMULATION DATA
# ==========================================

simulation_df = evaluation_df.loc[X_test.index].copy()

simulation_records = []

for position, (_, row) in enumerate(simulation_df.iterrows()):

    score = float(y_test_scores[position])
    prediction = int(y_test_predictions[position])
    actual = int(y_test.iloc[position])

    if prediction == 1 and actual == 1:
        outcome = "true_positive"
    elif prediction == 1 and actual == 0:
        outcome = "false_positive"
    elif prediction == 0 and actual == 1:
        outcome = "false_negative"
    else:
        outcome = "true_negative"

    simulation_records.append({
        "transaction_id": int(row["Transaction_ID"]),
        "time": float(row["Time"]),
        "amount": float(row["Amount"]),
        "fraud_score": round(score * 100, 2),
        "predicted_result": "Fraud" if prediction == 1 else "Legitimate",
        "actual_result": "Fraud" if actual == 1 else "Legitimate",
        "outcome": outcome
    })

simulation_pointer = 0



# ==========================================
# 9. TRANSACTION INPUT STRUCTURE
# ==========================================

class Transaction(BaseModel):
    features: list[float]


# ==========================================
# 10. HOME ENDPOINT
# ==========================================

@app.get("/")
def home():
    return {
        "message": "AI Fraud Detection API is running!",
        "threshold": THRESHOLD
    }


# ==========================================
# 11. ANALYTICS ENDPOINT
# ==========================================

@app.get("/analytics")
def get_analytics():

    return {
        "evaluation_dataset": {
            "total_transactions": int(len(y_test)),
            "actual_fraud": int((y_test == 1).sum()),
            "actual_legitimate": int((y_test == 0).sum())
        },
        "threshold": THRESHOLD,
        "metrics": evaluation_metrics,
        "confusion_matrix": confusion_matrix_data,
        "roc_curve": roc_curve_data,
        "precision_recall_curve": pr_curve_data
    }

# ==========================================
# LIVE MONITORING SIMULATION ENDPOINTS
# ==========================================

simulation_counts = {
    "processed": 0,
    "fraud_alerts": 0,
    "legitimate": 0,
    "true_positive": 0,
    "false_positive": 0,
    "false_negative": 0,
    "true_negative": 0
}


@app.get("/simulation/status")
def simulation_status():

    return {
        "total": len(simulation_records),
        "processed": simulation_pointer,
        "remaining": len(simulation_records) - simulation_pointer,
        "completed": simulation_pointer >= len(simulation_records),
        "counts": simulation_counts
    }


@app.post("/simulation/reset")
def reset_simulation():

    global simulation_pointer

    simulation_pointer = 0

    for key in simulation_counts:
        simulation_counts[key] = 0

    return {
        "message": "Simulation reset successfully",
        "total": len(simulation_records),
        "processed": 0
    }


@app.get("/simulation/next")
def next_simulation_transaction():

    global simulation_pointer

    if simulation_pointer >= len(simulation_records):
        return {
            "completed": True,
            "message": "All test transactions have been processed",
            "status": simulation_status()
        }

    transaction = simulation_records[simulation_pointer]

    simulation_pointer += 1

    outcome = transaction["outcome"]

    simulation_counts["processed"] += 1
    simulation_counts[outcome] += 1

    if transaction["predicted_result"] == "Fraud":
        simulation_counts["fraud_alerts"] += 1
    else:
        simulation_counts["legitimate"] += 1

    return {
        "completed": False,
        "transaction": transaction,
        "status": simulation_status()
    }


# ==========================================
# 12. SAMPLE TRANSACTIONS ENDPOINT
# ==========================================

@app.get("/samples")
def get_samples():

    legitimate = df[df["Class"] == 0].iloc[0]
    fraudulent = df[df["Class"] == 1].iloc[0]

    def format_sample(row, label):
        return {
            "expected_label": label,
            "time": float(row["Time"]),
            "amount": float(row["Amount"]),
            "features": [
                float(row[column])
                for column in FEATURE_COLUMNS
            ]
        }

    return {
        "legitimate": format_sample(
            legitimate, "Legitimate"
        ),
        "fraudulent": format_sample(
            fraudulent, "Fraud"
        )
    }


# ==========================================
# 13. TRANSACTION HISTORY ENDPOINT
# ==========================================

@app.get("/transactions")
def get_transactions(
    limit: int = 50,
    offset: int = 0,
    status: str = "all",
    search: str = ""
):

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 100"
        )

    if offset < 0:
        raise HTTPException(
            status_code=400,
            detail="Offset cannot be negative"
        )

    valid_statuses = [
        "all",
        "fraud",
        "legitimate",
        "false_positive",
        "false_negative"
    ]

    if status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid status filter"
        )

    filtered = df

    if status == "fraud":
        filtered = filtered[
            filtered["Predicted_Class"] == 1
        ]

    elif status == "legitimate":
        filtered = filtered[
            filtered["Predicted_Class"] == 0
        ]

    elif status == "false_positive":
        filtered = filtered[
            (filtered["Predicted_Class"] == 1) &
            (filtered["Class"] == 0)
        ]

    elif status == "false_negative":
        filtered = filtered[
            (filtered["Predicted_Class"] == 0) &
            (filtered["Class"] == 1)
        ]

    if search.strip():

        search = search.strip()

        if search.isdigit():
            filtered = filtered[
                filtered["Transaction_ID"] == int(search)
            ]

        else:
            filtered = filtered[
                filtered["Amount"].astype(str).str.contains(
                    search,
                    case=False,
                    regex=False
                )
            ]

    summary = {
        "total_transactions": int(len(df)),
        "actual_fraud": int((df["Class"] == 1).sum()),
        "actual_legitimate": int((df["Class"] == 0).sum()),
        "predicted_fraud": int(
            (df["Predicted_Class"] == 1).sum()
        ),
        "predicted_legitimate": int(
            (df["Predicted_Class"] == 0).sum()
        ),
        "false_positives": int(
            (
                (df["Predicted_Class"] == 1) &
                (df["Class"] == 0)
            ).sum()
        ),
        "false_negatives": int(
            (
                (df["Predicted_Class"] == 0) &
                (df["Class"] == 1)
            ).sum()
        )
    }

    total_filtered = len(filtered)

    page = filtered.iloc[
        offset:offset + limit
    ]

    transactions = []

    for _, row in page.iterrows():

        transactions.append({
            "transaction_id": int(row["Transaction_ID"]),
            "time": float(row["Time"]),
            "amount": float(row["Amount"]),
            "fraud_probability": round(
                float(row["Fraud_Score"]) * 100,
                2
            ),
            "predicted_result": (
                "Fraud"
                if row["Predicted_Class"] == 1
                else "Legitimate"
            ),
            "actual_result": (
                "Fraud"
                if row["Class"] == 1
                else "Legitimate"
            )
        })

    return {
        "summary": summary,
        "total_filtered": int(total_filtered),
        "limit": limit,
        "offset": offset,
        "transactions": transactions
    }


# ==========================================
# 14. FRAUD PREDICTION ENDPOINT
# ==========================================

@app.post("/predict")
def predict(transaction: Transaction):

    if len(transaction.features) != 30:
        raise HTTPException(
            status_code=400,
            detail="Exactly 30 features are required"
        )

    data = pd.DataFrame(
        [transaction.features],
        columns=FEATURE_COLUMNS
    )

    scaled_data = scaler.transform(data)

    fraud_score = float(
        model.predict_proba(scaled_data)[0][1]
    )

    prediction = int(fraud_score >= THRESHOLD)

    return {
        "prediction": prediction,
        "result": (
            "Fraud" if prediction == 1 else "Legitimate"
        ),
        "fraud_probability": round(
            fraud_score * 100, 2
        ),
        "threshold": THRESHOLD
    }

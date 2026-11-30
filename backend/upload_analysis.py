
# backend/upload_analysis.py

from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import numpy as np
import io
import re

router = APIRouter()

def clean_name(name):
    return re.sub(r"[^a-z0-9]", "", str(name).lower())

def find_column(df, keywords):
    for col in df.columns:
        normalized = clean_name(col)
        if any(clean_name(k) in normalized for k in keywords):
            return col
    return None

def safe_num(series):
    return pd.to_numeric(series, errors="coerce")

@router.post("/analyze-upload")
async def analyze_upload(file: UploadFile = File(...)):
    name = (file.filename or "").lower()

    if not name.endswith((".csv", ".xlsx", ".xls")):
        raise HTTPException(400, "Please upload a CSV or Excel file.")

    try:
        content = await file.read()

        if name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_excel(io.BytesIO(content))

    except Exception as e:
        raise HTTPException(400, f"Unable to read this file: {str(e)}")

    if df.empty:
        raise HTTPException(400, "Your file has no data.")

    if len(df.columns) < 1:
        raise HTTPException(400, "No columns found.")

    df.columns = [str(c).strip() for c in df.columns]
    df = df.replace([np.inf, -np.inf], np.nan)

    rows, cols = df.shape
    missing = int(df.isna().sum().sum())
    total_cells = max(rows * cols, 1)
    missing_pct = round((missing / total_cells) * 100, 1)
    duplicates = int(df.duplicated().sum())

    preview = df.head(8).copy()
    preview = preview.astype(object).where(pd.notna(preview), None)

    numeric_cols = df.select_dtypes(include="number").columns.tolist()
    categorical_cols = df.select_dtypes(
        include=["object", "category", "bool"]
    ).columns.tolist()

    date_col = find_column(
        df, ["date", "time", "timestamp", "month", "orderdate"]
    )

    revenue_col = find_column(
        df, ["revenue", "sales", "totalamount", "amount", "income"]
    )

    quantity_col = find_column(
        df, ["quantity", "units", "orders", "ordercount", "count"]
    )

    customer_col = find_column(
        df, ["customer", "client", "user", "visitor", "userid"]
    )

    product_col = find_column(
        df, ["product", "item", "sku", "category"]
    )

    insights = []
    charts = {}
    metrics = []

    metrics.extend([
        {"label": "Records analysed", "value": f"{rows:,}",
         "detail": f"{cols} data fields"},
        {"label": "Missing data", "value": f"{missing_pct}%",
         "detail": f"{missing:,} empty cells"},
        {"label": "Duplicate rows", "value": f"{duplicates:,}",
         "detail": "Exact row duplicates"},
    ])

    if revenue_col:
        revenue = safe_num(df[revenue_col])
        valid_revenue = revenue.dropna()

        if len(valid_revenue):
            total = float(valid_revenue.sum())
            avg = float(valid_revenue.mean())

            metrics.append({
                "label": "Total value",
                "value": f"{total:,.2f}",
                "detail": f"From {revenue_col}"
            })

            insights.append({
                "title": f"Total {revenue_col} recorded",
                "description": (
                    f"The dataset contains {total:,.2f} in "
                    f"{revenue_col}, across {len(valid_revenue):,} "
                    "non-empty records."
                ),
                "type": "value",
                "evidence": f"Sum of {revenue_col}: {total:,.2f}"
            })

            insights.append({
                "title": "Average value per record",
                "description": (
                    f"The average {revenue_col} is {avg:,.2f} "
                    "per record."
                ),
                "type": "average",
                "evidence": f"Mean {revenue_col}: {avg:,.2f}"
            })

    if quantity_col:
        q = safe_num(df[quantity_col]).dropna()
        if len(q):
            metrics.append({
                "label": "Total volume",
                "value": f"{q.sum():,.0f}",
                "detail": f"From {quantity_col}"
            })

    if missing_pct > 0:
        insights.append({
            "title": "Data completeness needs attention",
            "description": (
                f"{missing_pct}% of all cells are empty. "
                "Check the affected fields before using them "
                "for decisions or predictive modelling."
            ),
            "type": "quality",
            "evidence": f"{missing:,} missing cells out of {total_cells:,}"
        })

    if duplicates > 0:
        insights.append({
            "title": "Duplicate records detected",
            "description": (
                f"{duplicates:,} rows are exact duplicates. "
                "Review them before aggregating results."
            ),
            "type": "quality",
            "evidence": f"{duplicates:,} exact duplicate rows"
        })

    # Numeric distribution
    if numeric_cols:
        numeric_data = []
        for col in numeric_cols[:8]:
            series = safe_num(df[col]).dropna()
            if len(series):
                numeric_data.append({
                    "name": str(col),
                    "mean": round(float(series.mean()), 2),
                    "median": round(float(series.median()), 2),
                    "min": round(float(series.min()), 2),
                    "max": round(float(series.max()), 2),
                })

        charts["numeric"] = numeric_data

        for col in numeric_cols[:3]:
            series = safe_num(df[col]).dropna()
            if len(series) >= 3:
                mean = series.mean()
                std = series.std()

                if std and std > 0:
                    high = int((series > mean + std).sum())
                    low = int((series < mean - std).sum())

                    insights.append({
                        "title": f"Variation in {col}",
                        "description": (
                            f"{high} observations are above one standard "
                            f"deviation from the average, while {low} "
                            "are below one standard deviation. "
                            "Investigate these records to understand "
                            "what distinguishes them."
                        ),
                        "type": "pattern",
                        "evidence": (
                            f"Mean: {mean:.2f}; standard deviation: "
                            f"{std:.2f}"
                        )
                    })

    # Category breakdown
    category_col = product_col or (
        categorical_cols[0] if categorical_cols else None
    )

    if category_col:
        counts = df[category_col].astype(str).value_counts().head(10)
        charts["category"] = [
            {"name": str(k), "value": int(v)}
            for k, v in counts.items()
        ]

        if len(counts):
            top = counts.index[0]
            top_count = int(counts.iloc[0])
            share = round(top_count / max(rows, 1) * 100, 1)

            insights.append({
                "title": f"{top} leads this breakdown",
                "description": (
                    f"{top} appears in {top_count:,} records, "
                    f"representing {share}% of the dataset. "
                    "Consider investigating why this segment is "
                    "more represented than others."
                ),
                "type": "segment",
                "evidence": (
                    f"{category_col}: {top} ({top_count:,} records)"
                )
            })

    # Revenue by category
    if revenue_col and category_col and revenue_col != category_col:
        rev = safe_num(df[revenue_col])
        temp = pd.DataFrame({
            "category": df[category_col].astype(str),
            "value": rev
        }).dropna()

        grouped = temp.groupby("category")["value"].sum().sort_values(
            ascending=False
        ).head(8)

        charts["revenue_by_category"] = [
            {"name": str(k), "value": round(float(v), 2)}
            for k, v in grouped.items()
        ]

        if len(grouped) >= 2:
            insights.append({
                "title": "Value is distributed across segments",
                "description": (
                    f"{grouped.index[0]} has the highest recorded "
                    f"{revenue_col} in this breakdown. Compare "
                    "segments before allocating additional resources."
                ),
                "type": "segment",
                "evidence": (
                    f"{grouped.index[0]}: {grouped.iloc[0]:,.2f}"
                )
            })

    # Date-based analysis
    if date_col:
        parsed = pd.to_datetime(df[date_col], errors="coerce")
        temp = pd.DataFrame({"date": parsed}).dropna()

        if len(temp) >= 3:
            temp["period"] = temp["date"].dt.strftime("%Y-%m")
            trend = temp["period"].value_counts().sort_index()

            charts["trend"] = [
                {"name": str(k), "value": int(v)}
                for k, v in trend.items()
            ]

            if len(trend) >= 2:
                first = int(trend.iloc[0])
                last = int(trend.iloc[-1])

                insights.append({
                    "title": "Activity changes over time",
                    "description": (
                        f"Record counts changed from {first:,} in "
                        f"{trend.index[0]} to {last:,} in "
                        f"{trend.index[-1]}. This is a change in "
                        "record volume, not necessarily revenue or "
                        "customer demand."
                    ),
                    "type": "trend",
                    "evidence": (
                        f"{trend.index[0]}: {first:,}; "
                        f"{trend.index[-1]}: {last:,}"
                    )
                })

    # Recommendations grounded in available fields
    recommendations = []

    if missing_pct > 5:
        recommendations.append({
            "title": "Improve data completeness",
            "description": (
                "Review the columns with the highest missing values. "
                "Prioritize fields required for revenue, customer or "
                "product analysis."
            ),
            "priority": "High"
        })

    if duplicates > 0:
        recommendations.append({
            "title": "Audit duplicate records",
            "description": (
                "Check whether repeated rows represent genuine events "
                "or accidental duplication before calculating totals."
            ),
            "priority": "High"
        })

    if category_col:
        recommendations.append({
            "title": "Investigate your leading segment",
            "description": (
                f"Examine {category_col} segments to understand "
                "which products, groups or categories are driving "
                "the observed distribution."
            ),
            "priority": "Medium"
        })

    if date_col:
        recommendations.append({
            "title": "Monitor changes over time",
            "description": (
                "Compare activity across periods and investigate "
                "unusual changes rather than relying on a single "
                "snapshot."
            ),
            "priority": "Medium"
        })

    if revenue_col:
        recommendations.append({
            "title": "Compare performance, not just volume",
            "description": (
                "Compare revenue or sales across segments. "
                "High record counts do not always translate into "
                "higher value."
            ),
            "priority": "Medium"
        })

    if not recommendations:
        recommendations.append({
            "title": "Explore the patterns in your dataset",
            "description": (
                "Review the numeric distributions and segment "
                "breakdowns to identify useful follow-up questions."
            ),
            "priority": "Medium"
        })

    # Avoid claiming a prediction where there isn't a compatible model.
    return {
        "filename": file.filename,
        "rows": rows,
        "columns": cols,
        "column_names": [str(c) for c in df.columns],
        "missing": missing,
        "missing_percent": missing_pct,
        "duplicates": duplicates,
        "preview": __import__("json").loads(preview.to_json(orient="records")),
        "metrics": metrics,
        "insights": insights,
        "recommendations": recommendations,
        "charts": charts,
        "detected": {
            "date": str(date_col) if date_col else None,
            "revenue": str(revenue_col) if revenue_col else None,
            "quantity": str(quantity_col) if quantity_col else None,
            "customer": str(customer_col) if customer_col else None,
            "category": str(category_col) if category_col else None,
        }
    }

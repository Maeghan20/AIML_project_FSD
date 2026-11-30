# WhyLeave

**Turn business data into decisions you can actually make.**

WhyLeave is a data-driven business analytics tool designed to help small business owners understand what's happening in their business, identify patterns in their data, and make more informed decisions without needing a background in analytics or machine learning.

Instead of simply displaying numbers and charts, WhyLeave aims to bridge the gap between raw business data and practical business understanding.

## The Problem

Small businesses often collect data about sales, customers, products and transactions, but interpreting that data can be difficult.

Traditional dashboards show what happened, but they don't always help business owners understand:

- Which factors may be influencing business outcomes?
- What patterns exist within their data?
- Which variables are associated with better or worse outcomes?
- Where should they focus their attention?
- Can historical data help anticipate future outcomes?

WhyLeave addresses this gap by combining exploratory data analysis, machine learning and business-oriented explanations into one accessible interface.

## What WhyLeave Does

- **Data Analysis:** Upload business datasets and automatically explore their structure, statistics and patterns.
- **Data Profiling:** Identify data types, missing values, numerical distributions and relevant dataset characteristics.
- **Business Insights:** Translate statistical patterns into understandable observations about the uploaded data.
- **Machine Learning:** Train predictive models using selected business outcomes and relevant input features.
- **Model Comparison:** Evaluate alternative models and compare their predictive performance.
- **Feature Importance:** Identify which input variables contributed most to a trained model's predictions.
- **Business Interpretation:** Present analytical and predictive findings in a more accessible, decision-oriented format.

## How Machine Learning Is Used

WhyLeave integrates machine learning to move beyond descriptive analytics.

The user can select a target variable from the dataset, allowing the system to identify a prediction task based on the type of outcome being analyzed.

The machine learning workflow includes:

1. Selecting a prediction target.
2. Preparing the dataset for model training.
3. Identifying usable features and handling preprocessing requirements.
4. Training and evaluating machine learning models.
5. Comparing model performance.
6. Examining feature importance.
7. Interpreting model results in the context of the uploaded data.

The intention is to make machine learning understandable and useful to business users, rather than exposing them to technical metrics without context.

## Tech Stack

**Frontend**
- React
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- Pandas
- NumPy
- Scikit-learn

**Data Processing & Machine Learning**
- Exploratory Data Analysis
- Data preprocessing
- Classification and regression workflows
- Model evaluation
- Feature importance analysis

## Project Structure

```text
WhyLeave/
├── backend/
│   ├── main.py
│   ├── ...
│   └── ...
│
├── whyleave-frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```


## Project Objective

WhyLeave explores how machine learning and data analytics can be made more accessible to small businesses by focusing not only on analytical results but also on their interpretation.

The project focuses on building a system that connects business data, predictive modelling and understandable insights within a single workflow.

## Status

**In Development**

WhyLeave is an evolving project. Its analytical workflows, predictive capabilities and business interpretation features are being iteratively developed and refined.

---

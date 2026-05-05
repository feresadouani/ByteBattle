"""
Run this script ONCE from the project root to train and save the ML models.
Usage:  python ml_service/save_models.py
Requires: daily_coding_habits_dataset.csv in the current directory.
"""
import os
import pandas as pd
import numpy as np
import joblib
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans

os.makedirs("ml_service/models", exist_ok=True)

df = pd.read_csv("daily_coding_habits_dataset.csv")
df["date"] = pd.to_datetime(df["date"])
df = df.drop(columns=["date", "user_id"])

df["difficulty_level"] = df["difficulty_level"].map({"Beginner": 1, "Intermediate": 2, "Advanced": 3})
df = df.dropna()
df["productivity"] = df["problems_solved"] / df["daily_coding_time_minutes"]
df["productivity"] = df["productivity"].replace([np.inf, -np.inf], 0)

FEATURES = ["daily_coding_time_minutes", "difficulty_level", "streak_days", "productivity"]
X = df[FEATURES]

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

pca = PCA(n_components=2)
X_pca = pca.fit_transform(X_scaled)

kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
kmeans.fit(X_pca)

joblib.dump(scaler, "ml_service/models/scaler.pkl")
joblib.dump(pca, "ml_service/models/pca.pkl")
joblib.dump(kmeans, "ml_service/models/kmeans.pkl")

# Print cluster profiles so we can verify the label mapping
profiles = df.copy()
X_pca_full = pca.transform(scaler.transform(df[FEATURES]))
profiles["cluster"] = kmeans.predict(X_pca_full)
print("\nCluster profiles (means):")
print(profiles.groupby("cluster")[FEATURES].mean().round(3))
print("\nModels saved to ml_service/models/")

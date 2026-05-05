"""
Run this script ONCE from the project root to train and save the win predictor model.
Usage:  python ml_service/train_win_predictor.py

The model learns from synthetic data that encodes realistic win probability rules:
  - Higher XP / level / win-rate / rank-points → higher win chance for player 1
Once you have real competition history you can retrain on actual match data.
"""
import os
import numpy as np
import joblib
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split

os.makedirs("ml_service/models", exist_ok=True)

np.random.seed(42)
N = 10_000

# Feature differences: player1_stat - player2_stat
xp_diff           = np.random.normal(0, 2500, N)
level_diff        = np.random.normal(0, 4, N)
win_rate_diff     = np.random.uniform(-0.8, 0.8, N)
rank_points_diff  = np.random.normal(0, 600, N)
streak_diff       = np.random.normal(0, 20, N)
productivity_diff = np.random.normal(0, 0.1, N)

# Logit encodes domain knowledge: win rate is the strongest signal
logit = (
    0.00025 * xp_diff
    + 0.10   * level_diff
    + 3.20   * win_rate_diff
    + 0.0010 * rank_points_diff
    + 0.018  * streak_diff
    + 1.80   * productivity_diff
)
prob_p1_wins = 1 / (1 + np.exp(-logit))
y = (np.random.random(N) < prob_p1_wins).astype(int)

X = np.column_stack([
    xp_diff, level_diff, win_rate_diff,
    rank_points_diff, streak_diff, productivity_diff,
])

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

scaler = StandardScaler()
X_train_s = scaler.fit_transform(X_train)
X_test_s  = scaler.transform(X_test)

clf = LogisticRegression(max_iter=1000, random_state=42)
clf.fit(X_train_s, y_train)

print(f"Train accuracy : {clf.score(X_train_s, y_train):.3f}")
print(f"Test  accuracy : {clf.score(X_test_s,  y_test):.3f}")

joblib.dump(scaler, "ml_service/models/win_predictor_scaler.pkl")
joblib.dump(clf,    "ml_service/models/win_predictor.pkl")
print("Win predictor model saved to ml_service/models/")

from pathlib import Path

import joblib
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator
from pydantic import BaseModel

app = FastAPI(title="LeagueOfCode ML Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

Instrumentator(
    should_group_status_codes=True,
    should_ignore_untemplated=True,
    should_instrument_requests_inprogress=True,
).instrument(app).expose(app, include_in_schema=False)

MODELS_DIR = Path(__file__).parent / "models"
scaler = joblib.load(MODELS_DIR / "scaler.pkl")
pca = joblib.load(MODELS_DIR / "pca.pkl")
kmeans = joblib.load(MODELS_DIR / "kmeans.pkl")

win_scaler = joblib.load(MODELS_DIR / "win_predictor_scaler.pkl")
win_clf    = joblib.load(MODELS_DIR / "win_predictor.pkl")

# Cluster 0 → Intense Sprinter  (high time, hard problems, low streak)
# Cluster 1 → Consistent Learner (medium time, easy problems, high streak)
# Cluster 2 → Efficient Solver   (low time, high productivity)
CLUSTER_INFO = {
    0: {
        "label": "Intense Sprinter",
        "description": "You tackle hard problems with high intensity but in short bursts. Building daily consistency will maximize your progress.",
        "tip": "Try shorter daily sessions instead of occasional long ones.",
        "color": "#e05f3f",
        "icon": "⚡",
    },
    1: {
        "label": "Consistent Learner",
        "description": "You show up every day and build steady coding habits. Push yourself toward harder challenges to level up faster.",
        "tip": "Gradually increase difficulty — you are ready for the next level.",
        "color": "#2ea87e",
        "icon": "📅",
    },
    2: {
        "label": "Efficient Solver",
        "description": "You solve problems quickly and get the most out of every minute you spend coding.",
        "tip": "Consider tackling competitive programming or mentoring others.",
        "color": "#1f6fad",
        "icon": "🎯",
    },
}


class UserStats(BaseModel):
    daily_coding_time_minutes: float
    difficulty_level: float  # 1 = easy, 2 = medium, 3 = hard
    streak_days: float
    productivity: float  # problems_solved / daily_coding_time_minutes


@app.post("/cluster")
def cluster(stats: UserStats):
    features = np.array([[
        stats.daily_coding_time_minutes,
        stats.difficulty_level,
        stats.streak_days,
        stats.productivity,
    ]])
    scaled = scaler.transform(features)
    pca_coords = pca.transform(scaled)
    cluster_id = int(kmeans.predict(pca_coords)[0])
    return {"cluster": cluster_id, **CLUSTER_INFO[cluster_id]}


class WinPredictInput(BaseModel):
    xp_diff: float            # player1.xp - player2.xp
    level_diff: float         # player1.level - player2.level
    win_rate_diff: float      # player1.winRate - player2.winRate  (0–1 each)
    rank_points_diff: float   # player1.rankPoints - player2.rankPoints
    streak_diff: float        # player1.streakDays - player2.streakDays
    productivity_diff: float  # player1.productivity - player2.productivity


@app.post("/predict-winner")
def predict_winner(data: WinPredictInput):
    features = np.array([[
        data.xp_diff,
        data.level_diff,
        data.win_rate_diff,
        data.rank_points_diff,
        data.streak_diff,
        data.productivity_diff,
    ]])
    scaled = win_scaler.transform(features)
    proba = win_clf.predict_proba(scaled)[0]
    p1_pct = round(float(proba[1]) * 100, 1)
    p2_pct = round(100 - p1_pct, 1)
    return {
        "player1WinProbability": p1_pct,
        "player2WinProbability": p2_pct,
        "favorite": "player1" if p1_pct >= 50 else "player2",
    }


@app.get("/health")
def health():
    return {"status": "ok"}

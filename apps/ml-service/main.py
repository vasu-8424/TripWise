"""
TripWise AI — ML Service
FastAPI application for budget scoring and dynamic hotel ranking.
"""

import os
import pickle
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Literal, Optional

import pandas as pd
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ── Destination Cost Tier Helper ─────────────────────────────────────────────
DESTINATION_COST_TIERS = {
    # Expensive destinations (Tier 2)
    "tokyo": 2, "kyoto": 2, "paris": 2, "swiss alps": 2, "zermatt": 2,
    "new york": 2, "london": 2, "reykjavik": 2, "iceland": 2, "dubai": 2,
    "san francisco": 2, "singapore": 2, "toronto": 2,
    # Medium cost destinations (Tier 1)
    "rome": 1, "amalfi coast": 1, "santorini": 1, "barcelona": 1,
    "sydney": 1, "banff": 1, "frankfurt": 1, "seoul": 1, "cape town": 1,
    # Budget / Affordable destinations (Tier 0)
    "bali": 0, "bangkok": 0, "mumbai": 0, "rio de janeiro": 0, "phuket": 0,
}

def get_cost_tier(dest_name: str) -> int:
    name_lower = (dest_name or "").lower().strip()
    for key, tier in DESTINATION_COST_TIERS.items():
        if key in name_lower:
            return tier
    return 1  # Default to Medium cost tier

# Global model holder
budget_model = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global budget_model
    model_path = os.path.join(os.path.dirname(__file__), "model.pkl")
    if os.path.exists(model_path):
        try:
            with open(model_path, "rb") as f:
                budget_model = pickle.load(f)
            print(f"[ML] Loaded budget allocation model from {model_path}")
        except Exception as e:
            print(f"[ML] Failed to load model.pkl: {e}. Will use rule baseline fallback.")
    else:
        print("[ML] model.pkl not found at startup. Will use rule baseline fallback.")
    yield

app = FastAPI(
    title="TripWise ML Service",
    description="Budget allocation and hotel ranking API for TripWise AI.",
    version="0.2.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    )

# ── Schemas for Budget ───────────────────────────────────────────────────────
BudgetCategoryType = Literal["transport", "stay", "food", "activities", "buffer"]

class CategoryAllocation(BaseModel):
    category: BudgetCategoryType
    percentage: float = Field(..., description="Percentage of total budget allocated (0-100)")
    amount: float = Field(..., description="Monetary amount allocated in trip currency")

class BudgetAllocateRequest(BaseModel):
    total_budget: float = Field(..., gt=0, description="Total trip budget in the given currency")
    currency: str = Field(default="USD", max_length=5, description="ISO currency code (e.g. USD, EUR)")
    trip_duration_days: int = Field(default=7, gt=0, description="Trip duration in days")
    num_travelers: int = Field(default=1, gt=0, description="Number of travelers in the party")
    destination_name: str = Field(..., description="Destination name (e.g. Kyoto, Japan)")
    travel_style: str = Field(default="mixed", description="Travel style: adventure, relaxation, culture, food, mixed")

class BudgetAllocateResponse(BaseModel):
    total_budget: float
    currency: str
    categories: List[CategoryAllocation]
    model_used: str
    timestamp: str

# ── Schemas for Hotel Ranking ────────────────────────────────────────────────
class HotelCandidate(BaseModel):
    id: str = Field(..., description="Unique ID or external ID")
    name: str = Field(..., description="Hotel name")
    price_per_night: float = Field(..., gt=0, description="Price per night in trip currency")
    rating: float = Field(default=4.5, ge=0.0, le=5.0, description="Review rating from 0.0 to 5.0")
    amenities: List[str] = Field(default=[], description="List of amenities")
    distance_from_center: float = Field(default=1.5, ge=0.0, description="Distance from city center in kilometers")
    photo_url: Optional[str] = Field(default=None, description="Hotel cover photo")

class RankedHotel(BaseModel):
    id: str
    name: str
    price_per_night: float
    rating: float
    amenities: List[str]
    distance_from_center: float
    photo_url: Optional[str]
    score: float = Field(..., ge=0.0, le=100.0, description="Overall match score (0-100)")
    why_recommended: str = Field(..., description="Key factors explaining why this hotel was recommended")
    score_breakdown: dict = Field(..., description="Individual factor scores (budget, rating, amenities, proximity)")

class HotelRankRequest(BaseModel):
    candidates: List[HotelCandidate] = Field(..., description="List of hotel candidates to rank")
    stay_budget: float = Field(..., gt=0, description="Total allocated stay budget for the trip")
    trip_duration_days: int = Field(default=7, gt=0, description="Trip duration in days")
    travel_style: str = Field(default="mixed", description="Travel style: relaxation, adventure, culture, food, luxury, budget, mixed")

class HotelRankResponse(BaseModel):
    ranked_hotels: List[RankedHotel]
    target_price_per_night: float
    travel_style: str
    total_candidates: int
    timestamp: str

# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health", tags=["System"])
async def health() -> dict:
    """Health check endpoint."""
    return {
        "status": "ok",
        "service": "ml-service",
        "model_loaded": budget_model is not None,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }

@app.post("/budget/allocate", response_model=BudgetAllocateResponse, tags=["Budget ML"])
async def allocate_budget(req: BudgetAllocateRequest):
    """
    Computes an AI-adjusted budget split across 5 categories
    (transport, stay, food, activities, buffer) based on destination cost tier,
    travel style, party size, and trip duration.
    """
    category_keys: List[BudgetCategoryType] = ["transport", "stay", "food", "activities", "buffer"]
    cost_tier = get_cost_tier(req.destination_name)
    style = req.travel_style.lower().strip()
    
    # 1. Prediction using Scikit-Learn Model if loaded
    model_used = "Rule-based baseline"
    raw_percentages = None
    
    if budget_model is not None:
        try:
            X_df = pd.DataFrame([{
                "total_budget": float(req.total_budget),
                "trip_duration_days": int(req.trip_duration_days),
                "num_travelers": int(req.num_travelers),
                "cost_tier": int(cost_tier),
                "travel_style": style,
            }])
            pred = budget_model.predict(X_df)[0]
            raw_percentages = np.clip(pred, 2.0, 70.0)
            model_used = "RandomForestRegressor (model.pkl)"
        except Exception as err:
            print(f"Prediction error: {err}. Falling back to rule baseline.")
            raw_percentages = None
            
    # 2. Rule-based baseline fallback if model is not loaded or failed
    if raw_percentages is None:
        transport = 30.0
        stay = 35.0
        food = 20.0
        activities = 10.0
        buffer = 5.0
        
        if cost_tier == 2:
            stay += 8.0
            transport -= 4.0
            activities -= 4.0
        elif cost_tier == 0:
            stay -= 6.0
            food += 3.0
            activities += 3.0
            
        if style == "adventure":
            activities += 12.0
            stay -= 6.0
            transport += 2.0
            food -= 8.0
        elif style == "food":
            food += 12.0
            stay -= 5.0
            activities -= 7.0
        elif style == "relaxation":
            stay += 7.0
            activities -= 5.0
            
        raw_percentages = np.array([transport, stay, food, activities, buffer])
        
    # 3. Normalize percentages so sum is exactly 100.0%
    normalized = (raw_percentages / np.sum(raw_percentages)) * 100.0
    rounded_pcts = [round(float(p), 1) for p in normalized]
    
    diff = round(100.0 - sum(rounded_pcts), 1)
    rounded_pcts[0] = round(rounded_pcts[0] + diff, 1)
    
    # 4. Compute monetary amounts per category
    allocations: List[CategoryAllocation] = []
    for cat_name, pct in zip(category_keys, rounded_pcts):
        amount = round((req.total_budget * pct) / 100.0, 2)
        allocations.append(CategoryAllocation(
            category=cat_name,
            percentage=pct,
            amount=amount,
        ))
        
    return BudgetAllocateResponse(
        total_budget=req.total_budget,
        currency=req.currency.upper(),
        categories=allocations,
        model_used=model_used,
        timestamp=datetime.utcnow().isoformat() + "Z",
    )

# ── Hotel Content-Based Ranking Logic ────────────────────────────────────────

STYLE_AMENITY_KEYWORDS = {
    "relaxation": ["spa", "pool", "wellness", "beach", "beachfront", "sauna", "garden", "massage", "resort", "hot tub", "quiet"],
    "adventure": ["mountain view", "bike rental", "hiking", "tour desk", "parking", "equipment storage", "shuttle", "breakfast"],
    "culture": ["central", "historic", "walking tours", "concierge", "city view", "museum", "traditional", "landmark"],
    "food": ["restaurant", "gourmet", "breakfast included", "bar", "lounge", "room service", "wine tasting", "cafe"],
    "luxury": ["5-star", "butler", "valet", "rooftop pool", "fine dining", "ocean view", "spa", "infinity pool", "suites"],
    "budget": ["free wifi", "laundry", "shared kitchen", "free breakfast", "air conditioning", "metro", "central"],
    "mixed": ["free wifi", "breakfast included", "pool", "central location", "air conditioning", "restaurant"],
}

STYLE_WEIGHTS = {
    "budget": {"budget": 0.45, "rating": 0.25, "amenities": 0.15, "proximity": 0.15},
    "luxury": {"budget": 0.10, "rating": 0.35, "amenities": 0.35, "proximity": 0.20},
    "relaxation": {"budget": 0.20, "rating": 0.30, "amenities": 0.35, "proximity": 0.15},
    "culture": {"budget": 0.20, "rating": 0.30, "amenities": 0.15, "proximity": 0.35},
    "adventure": {"budget": 0.20, "rating": 0.30, "amenities": 0.30, "proximity": 0.20},
    "food": {"budget": 0.20, "rating": 0.30, "amenities": 0.35, "proximity": 0.15},
    "mixed": {"budget": 0.30, "rating": 0.30, "amenities": 0.25, "proximity": 0.15},
}

@app.post("/hotels/rank", response_model=HotelRankResponse, tags=["Hotel ML"])
async def rank_hotels(req: HotelRankRequest):
    """
    Ranks hotel candidates using a multi-factor content-based scoring function:
    - Budget Fit Score (how closely price/night aligns with target stay budget)
    - Rating Score (normalized guest reviews)
    - Amenity Match Score (alignment with user's travel style)
    - Proximity Score (distance to city center)
    Returns sorted hotels with transparent match score and 'why recommended' explanation.
    """
    if not req.candidates:
        return HotelRankResponse(
            ranked_hotels=[],
            target_price_per_night=0.0,
            travel_style=req.travel_style,
            total_candidates=0,
            timestamp=datetime.utcnow().isoformat() + "Z",
        )

    # 1. Compute target price per night from allocated stay budget
    days = max(1, req.trip_duration_days)
    target_price = round(req.stay_budget / float(days), 2)
    style = req.travel_style.lower().strip()
    weights = STYLE_WEIGHTS.get(style, STYLE_WEIGHTS["mixed"])
    style_keywords = STYLE_AMENITY_KEYWORDS.get(style, STYLE_AMENITY_KEYWORDS["mixed"])

    ranked_list: List[RankedHotel] = []

    for h in req.candidates:
        # A. Budget Fit Score (0 - 100)
        price = max(1.0, h.price_per_night)
        if price <= target_price:
            ratio = price / target_price
            if ratio >= 0.65:
                # Sweet spot in budget range
                score_budget = 95.0 + (ratio - 0.65) * 14.0
            else:
                # Very cheap relative to target
                score_budget = 82.0 + ratio * 15.0
        else:
            # Over budget penalty
            overshoot = (price - target_price) / target_price
            score_budget = max(10.0, 100.0 - overshoot * 110.0)
        score_budget = min(100.0, max(0.0, score_budget))

        # B. Rating Score (0 - 100)
        score_rating = min(100.0, max(0.0, (h.rating / 5.0) * 100.0))

        # C. Amenity Match Score (0 - 100)
        amenities_lower = [a.lower() for a in h.amenities]
        matched_amenities = []
        for kw in style_keywords:
            for a in amenities_lower:
                if kw in a and kw not in matched_amenities:
                    matched_amenities.append(kw)
        
        match_count = len(matched_amenities)
        score_amenities = min(100.0, 50.0 + match_count * 15.0)

        # D. Proximity Score (0 - 100)
        # Closer than 1km -> 95-100; drops gradually with distance
        dist = max(0.0, h.distance_from_center)
        score_proximity = min(100.0, max(20.0, 100.0 - dist * 12.0))

        # Overall Weighted Score (0 - 100)
        total_score = (
            score_budget * weights["budget"] +
            score_rating * weights["rating"] +
            score_amenities * weights["amenities"] +
            score_proximity * weights["proximity"]
        )
        total_score = round(min(99.4, max(45.0, total_score)), 1)

        # Generate "Why Recommended" Explanation from top scoring factors
        reasons = []
        if score_budget >= 90:
            reasons.append(f"Optimal ${price:.0f}/night budget fit (Target: ${target_price:.0f})")
        elif price < target_price:
            reasons.append(f"Under budget at ${price:.0f}/night")

        if h.rating >= 4.7:
            reasons.append(f"Exceptional {h.rating:.1f} guest rating")
        elif h.rating >= 4.3:
            reasons.append(f"Highly rated ({h.rating:.1f} stars)")

        if matched_amenities:
            top_kw = [k.capitalize() for k in matched_amenities[:2]]
            reasons.append(f"Features {', '.join(top_kw)} for {style}")

        if dist <= 1.5:
            reasons.append(f"Prime location ({dist:.1f} km to center)")

        why_text = " • ".join(reasons[:3]) if reasons else f"Great match for your {style} trip"

        ranked_list.append(RankedHotel(
            id=h.id,
            name=h.name,
            price_per_night=h.price_per_night,
            rating=h.rating,
            amenities=h.amenities,
            distance_from_center=h.distance_from_center,
            photo_url=h.photo_url,
            score=total_score,
            why_recommended=why_text,
            score_breakdown={
                "budget_fit": round(score_budget, 1),
                "rating": round(score_rating, 1),
                "amenity_match": round(score_amenities, 1),
                "proximity": round(score_proximity, 1),
            },
        ))

    # Sort descending by score
    ranked_list.sort(key=lambda x: x.score, reverse=True)

    return HotelRankResponse(
        ranked_hotels=ranked_list,
        target_price_per_night=target_price,
        travel_style=style,
        total_candidates=len(ranked_list),
        timestamp=datetime.utcnow().isoformat() + "Z",
    )

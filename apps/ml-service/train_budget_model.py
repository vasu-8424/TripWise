"""
TripWise AI — Budget Allocation ML Model Training Script
Generates 200 synthetic rows reflecting realistic travel budget allocations
based on duration, travelers, destination cost tier, and travel style.
Trains a scikit-learn pipeline and exports model.pkl.
"""

import os
import pickle
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# Destination cost tier mapping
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

def generate_synthetic_data(num_samples: int = 200, random_seed: int = 42):
    np.random.seed(random_seed)
    
    styles = ["adventure", "relaxation", "culture", "food", "mixed"]
    currencies = ["USD", "EUR", "GBP", "JPY", "INR", "AUD", "CAD"]
    
    records = []
    targets = []
    
    sample_destinations = list(DESTINATION_COST_TIERS.keys())
    
    for _ in range(num_samples):
        dest = np.random.choice(sample_destinations)
        cost_tier = DESTINATION_COST_TIERS[dest]
        travel_style = np.random.choice(styles)
        currency = np.random.choice(currencies)
        
        duration_days = int(np.random.choice([3, 4, 5, 7, 8, 10, 12, 14, 18, 21]))
        num_travelers = int(np.random.choice([1, 2, 2, 2, 4, 4, 6]))
        daily_base = np.random.uniform(120, 450) * (1.0 + 0.35 * cost_tier)
        total_budget = float(round(daily_base * duration_days * num_travelers, -1))
        
        # Rule baseline split: transport 30%, stay 35%, food 20%, activities 10%, buffer 5%
        transport = 30.0
        stay = 35.0
        food = 20.0
        activities = 10.0
        buffer = 5.0
        
        # 1. Cost tier effect: Expensive shifts stay% up
        if cost_tier == 2:
            stay += np.random.uniform(6.0, 10.0)
            transport -= np.random.uniform(2.0, 4.0)
            activities -= np.random.uniform(2.0, 4.0)
        elif cost_tier == 0:
            stay -= np.random.uniform(5.0, 8.0)
            food += np.random.uniform(3.0, 5.0)
            activities += np.random.uniform(3.0, 5.0)
            
        # 2. Travel style effect
        if travel_style == "adventure":
            activities += np.random.uniform(8.0, 14.0)
            stay -= np.random.uniform(4.0, 7.0)
            transport += np.random.uniform(1.0, 3.0)
            food -= np.random.uniform(2.0, 5.0)
        elif travel_style == "food":
            food += np.random.uniform(10.0, 15.0)
            stay -= np.random.uniform(3.0, 6.0)
            activities -= np.random.uniform(2.0, 5.0)
        elif travel_style == "relaxation":
            stay += np.random.uniform(5.0, 9.0)
            activities -= np.random.uniform(4.0, 6.0)
        elif travel_style == "culture":
            activities += np.random.uniform(4.0, 7.0)
            food += np.random.uniform(1.0, 3.0)
            stay -= np.random.uniform(2.0, 4.0)
            
        # 3. Trip duration effect (Longer trips lower transport % amortized)
        if duration_days > 10:
            transport -= np.random.uniform(4.0, 7.0)
            stay += np.random.uniform(2.0, 4.0)
            food += np.random.uniform(2.0, 4.0)
        elif duration_days <= 4:
            transport += np.random.uniform(3.0, 6.0)
            stay -= np.random.uniform(2.0, 4.0)
            
        # Add slight noise
        raw_vals = np.array([transport, stay, food, activities, buffer])
        noise = np.random.normal(0, 0.8, size=5)
        noisy_vals = np.clip(raw_vals + noise, 3.0, 70.0)
        
        # Normalize to sum exactly to 100.0%
        normalized_target = (noisy_vals / np.sum(noisy_vals)) * 100.0
        
        records.append({
            "total_budget": total_budget,
            "trip_duration_days": duration_days,
            "num_travelers": num_travelers,
            "cost_tier": cost_tier,
            "travel_style": travel_style,
        })
        targets.append(normalized_target)
        
    return records, np.array(targets)

def train_and_save_model():
    print("Generating 200 synthetic travel budget records...")
    records, targets = generate_synthetic_data(num_samples=200)
    
    # Feature columns
    numeric_features = ["total_budget", "trip_duration_days", "num_travelers", "cost_tier"]
    categorical_features = ["travel_style"]
    
    # Extract feature matrix
    import pandas as pd
    X = pd.DataFrame(records)
    y = targets
    
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), numeric_features),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
        ]
    )
    
    model_pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("regressor", RandomForestRegressor(n_estimators=60, max_depth=8, random_state=42)),
        ]
    )
    
    print("Fitting RandomForestRegressor model pipeline...")
    model_pipeline.fit(X, y)
    
    # Save model artifact
    output_path = os.path.join(os.path.dirname(__file__), "model.pkl")
    with open(output_path, "wb") as f:
        pickle.dump(model_pipeline, f)
        
    print(f"Model successfully trained and exported to: {output_path}")

if __name__ == "__main__":
    train_and_save_model()

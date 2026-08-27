from fastapi.testclient import TestClient
from main import app

def test_allocate():
    with TestClient(app) as client:
        res = client.post("/budget/allocate", json={
            "total_budget": 4500.0,
            "currency": "USD",
            "trip_duration_days": 9,
            "num_travelers": 2,
            "destination_name": "Kyoto, Japan",
            "travel_style": "adventure"
        })
        print("Status code (budget):", res.status_code)
        data = res.json()
        print("Response model used:", data["model_used"])
        print("Categories:", data["categories"])
        assert res.status_code == 200
        assert len(data["categories"]) == 5
        total_pct = sum(c["percentage"] for c in data["categories"])
        print(f"Total percentage: {total_pct}%")
        assert abs(total_pct - 100.0) < 0.1
        print("[SUCCESS] /budget/allocate test passed successfully!")

def test_hotel_rank():
    with TestClient(app) as client:
        res = client.post("/hotels/rank", json={
            "candidates": [
                {
                    "id": "h-1",
                    "name": "Grand Palace Hotel",
                    "price_per_night": 220.0,
                    "rating": 4.8,
                    "amenities": ["Spa", "Pool", "Free WiFi", "Breakfast Included"],
                    "distance_from_center": 0.8
                },
                {
                    "id": "h-2",
                    "name": "Budget Backpacker Inn",
                    "price_per_night": 65.0,
                    "rating": 4.1,
                    "amenities": ["Free WiFi", "Shared Kitchen"],
                    "distance_from_center": 4.5
                },
                {
                    "id": "h-3",
                    "name": "Zen Luxury Ryokan & Onsen",
                    "price_per_night": 290.0,
                    "rating": 4.9,
                    "amenities": ["Spa", "Sauna", "Hot Tub", "Garden", "Gourmet Restaurant"],
                    "distance_from_center": 1.2
                }
            ],
            "stay_budget": 1600.0,
            "trip_duration_days": 7,
            "travel_style": "relaxation"
        })
        print("Status code (hotel rank):", res.status_code)
        data = res.json()
        print("Target price per night:", data["target_price_per_night"])
        print("Ranked hotels count:", len(data["ranked_hotels"]))
        for h in data["ranked_hotels"]:
            print(f" - {h['name']} | Score: {h['score']}% | Why: {h['why_recommended']}")
        assert res.status_code == 200
        assert len(data["ranked_hotels"]) == 3
        # First hotel should have high score
        assert data["ranked_hotels"][0]["score"] > 80
        print("[SUCCESS] /hotels/rank test passed successfully!")

if __name__ == "__main__":
    test_allocate()
    test_hotel_rank()

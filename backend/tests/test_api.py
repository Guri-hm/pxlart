import io
import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from app import Nonogram, create_app, db


class ApiTest(unittest.TestCase):
    def setUp(self):
        self.app = create_app({
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": "sqlite://",
            "DATABASE_FILE": None,
        })
        self.context = self.app.app_context()
        self.context.push()
        db.create_all()
        self.client = self.app.test_client()
        self.stroke = {"c": 0, "r": 0, "color": {"r": 0, "g": 0, "b": 0, "a": 1}, "mode": "draw"}
        self.payload = {"title": "test", "answer": "test", "threshold": 0, "strokes": [self.stroke]}

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.context.pop()

    def test_registration_read_update_evaluate_and_delete(self):
        registered = self.client.post("/app/pxlart/regist", json=self.payload).get_json()
        self.assertEqual(registered["result"], "true")
        uuid, code = registered["uuid"], registered["code"]
        restored = self.client.get("/app/pxlart/getNonogram", query_string={"id": uuid}).get_json()
        self.assertEqual(restored["strokes"], [self.stroke])
        self.assertEqual(restored["threshold"], 0)
        self.assertEqual(self.client.get("/app/pxlart/updateDt", query_string={"id": uuid}).get_json()["result"], "true")
        self.assertEqual(self.client.post("/app/pxlart/evaluation", json={"uuid": uuid, "evaluation": 2}).get_json()["result"], "true")
        self.assertEqual(self.client.get("/app/pxlart/evaluation", query_string={"id": uuid}).get_json()["evaluation"], 2)
        listing = self.client.get("/app/pxlart/getNonograms").get_json()
        self.assertEqual((listing[0]["uuid"], listing[0]["view_count"], listing[0]["evaluation"]), (uuid, 1, 2))
        self.assertEqual(self.client.post("/app/pxlart/delete", json={"uuid": uuid, "code": "wrong"}).get_json()["result"], "false")
        self.assertEqual(self.client.post("/app/pxlart/delete", json={"uuid": uuid, "code": code}).get_json()["result"], "true")
        self.assertEqual(self.client.get("/app/pxlart/getNonogram", query_string={"id": uuid}).get_json()["result"], "false")

    def test_registration_enforces_30_cell_limit(self):
        self.payload["strokes"] = [{**self.stroke, "c": 29, "r": 29}]
        self.assertEqual(self.client.post("/app/pxlart/regist", json=self.payload).get_json()["result"], "true")
        self.payload["strokes"] = [{**self.stroke, "c": 30}]
        self.assertEqual(self.client.post("/app/pxlart/regist", json=self.payload).get_json()["result"], "false")
        self.payload["strokes"] = [self.stroke, self.stroke]
        self.assertEqual(self.client.post("/app/pxlart/regist", json=self.payload).get_json()["result"], "false")

    def test_full_size_puzzle_round_trip(self):
        strokes = [{**self.stroke, "c": col, "r": row} for row in range(30) for col in range(30)]
        self.payload["strokes"] = strokes
        registered = self.client.post("/app/pxlart/regist", json=self.payload).get_json()
        self.assertEqual(registered["result"], "true")
        restored = self.client.get("/app/pxlart/getNonogram", query_string={"id": registered["uuid"]}).get_json()
        self.assertEqual(restored["strokes"], strokes)

    def test_listing_dimensions_match_visible_puzzle_without_exposing_strokes(self):
        self.payload["threshold"] = 180
        self.payload["strokes"] = [
            {**self.stroke, "c": 6, "r": 3},
            {**self.stroke, "c": 20, "r": 20, "color": {"r": 255, "g": 255, "b": 255, "a": 1}},
        ]
        uuid = self.client.post("/app/pxlart/regist", json=self.payload).get_json()["uuid"]
        item = next(item for item in self.client.get("/app/pxlart/getNonograms").get_json() if item["uuid"] == uuid)
        self.assertEqual((item["rows"], item["cols"]), (5, 7))
        self.assertNotIn("strokes", item)
        self.assertNotIn("threshold", item)

    def test_listing_keeps_other_items_when_a_puzzle_has_invalid_data(self):
        db.session.add(Nonogram(title="bad", answer="bad", uuid="bad", code="code",
                                strokes="not json", threshold=180))
        db.session.commit()
        uuid = self.client.post("/app/pxlart/regist", json=self.payload).get_json()["uuid"]
        items = {item["uuid"]: item for item in self.client.get("/app/pxlart/getNonograms").get_json()}
        self.assertEqual((items["bad"]["rows"], items["bad"]["cols"]), (None, None))
        self.assertEqual((items[uuid]["rows"], items[uuid]["cols"]), (5, 5))
        self.assertNotIn("strokes", items["bad"])

    def test_missing_database_does_not_create_empty_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "missing.sqlite"
            isolated = create_app({
                "TESTING": True,
                "DATABASE_FILE": path,
                "SQLALCHEMY_DATABASE_URI": f"sqlite:///{path.as_posix()}",
            })
            response = isolated.test_client().get("/app/pxlart/getNonograms")
            self.assertEqual(response.status_code, 503)
            self.assertFalse(path.exists())

    def test_stored_data_is_not_executed(self):
        item = Nonogram(title="test", answer="test", uuid="test", code="code",
                        strokes="1 + 1", threshold=0)
        db.session.add(item)
        db.session.commit()
        self.assertEqual(self.client.get("/app/pxlart/getNonogram", query_string={"id": "test"}).get_json()["result"], "false")
        item.strokes = "null"
        db.session.commit()
        self.assertEqual(self.client.get("/app/pxlart/getNonogram", query_string={"id": "test"}).get_json()["result"], "false")

    def test_small_grayscale_image_and_invalid_image(self):
        image = np.zeros((3, 2), dtype=np.uint8)
        ok, encoded = cv2.imencode(".png", image)
        self.assertTrue(ok)
        response = self.client.post("/app/pxlart/", data={"image": (io.BytesIO(encoded.tobytes()), "test.png")})
        pixels = response.get_json()
        self.assertEqual((len(pixels), len(pixels[0]), len(pixels[0][0])), (30, 20, 3))
        response = self.client.post("/app/pxlart/", data={"image": (io.BytesIO(b"bad"), "test.png")})
        self.assertEqual(response.get_json()["result"], "false")

    def test_pixelize_size_selection_and_validation(self):
        image = np.zeros((3, 2), dtype=np.uint8)
        _, encoded = cv2.imencode(".png", image)
        for size in (1, 50, 100):
            with self.subTest(size=size):
                response = self.client.post("/app/pxlart/", data={
                    "image": (io.BytesIO(encoded.tobytes()), "test.png"),
                    "max_size": str(size),
                })
                pixels = response.get_json()
                self.assertEqual((len(pixels), len(pixels[0])), (size, max(1, round(size * 2 / 3))))
        for size in ("0", "101", "-1", "1.5", "", "9" * 5000):
            with self.subTest(invalid_size=size):
                response = self.client.post("/app/pxlart/", data={
                    "image": (io.BytesIO(encoded.tobytes()), "test.png"),
                    "max_size": size,
                })
                self.assertEqual(response.get_json()["result"], "false")
        _, landscape = cv2.imencode(".png", np.zeros((2, 3), dtype=np.uint8))
        response = self.client.post("/app/pxlart/", data={
            "image": (io.BytesIO(landscape.tobytes()), "test.png"),
            "max_size": "100",
        })
        pixels = response.get_json()
        self.assertEqual((len(pixels), len(pixels[0])), (67, 100))


if __name__ == "__main__":
    unittest.main()

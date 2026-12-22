import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.moderation import ContentRejected, LocalModeration, ModerationUnavailable


class NexusOneApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.env = patch.dict(os.environ, {}, clear=True)
        self.env.start()

    def tearDown(self):
        self.env.stop()

    def test_health_is_available(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["ok"])

    def test_capabilities_are_disabled_by_default(self):
        response = self.client.get("/v1/capabilities")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["image_generation_enabled"])
        self.assertFalse(response.json()["video_generation_enabled"])

    def test_readiness_fails_closed_without_configuration(self):
        response = self.client.get("/ready")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ready"])
        self.assertFalse(response.json()["requirements"]["image_model_mounted"])
        self.assertFalse(response.json()["requirements"]["moderation_runtime_available"])
        self.assertFalse(response.json()["requirements"]["moderation_approved"])

    def test_missing_worker_token_fails_closed(self):
        response = self.client.post("/v1/image/generate", json={"prompt": "A mountain at sunrise"})
        self.assertEqual(response.status_code, 503)

    def test_bad_worker_token_is_rejected(self):
        os.environ["NEXUS_WORKER_API_TOKEN"] = "expected-secret"
        response = self.client.post(
            "/v1/image/generate",
            headers={"Authorization": "Bearer wrong-secret"},
            json={"prompt": "A mountain at sunrise"},
        )
        self.assertEqual(response.status_code, 401)

    def test_image_generation_fails_closed_without_real_moderation_runtime(self):
        os.environ["NEXUS_WORKER_API_TOKEN"] = "expected-secret"
        os.environ["NEXUS_IMAGE_GENERATION_ENABLED"] = "true"
        os.environ["NEXUS_CREATIVE_MODERATION_READY"] = "true"
        response = self.client.post(
            "/v1/image/generate",
            headers={"Authorization": "Bearer expected-secret"},
            json={"prompt": "A mountain at sunrise"},
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn("moderation", response.text.lower())

    def test_prompt_classifier_blocks_configured_unsafe_label(self):
        checker = LocalModeration()
        with self.assertRaises(ContentRejected):
            checker._check([{"label": "sexual", "score": 0.96}], {"sexual"}, 0.8, "Prompt")

    def test_prompt_classifier_fails_closed_on_unmapped_labels(self):
        checker = LocalModeration()
        with self.assertRaises(ModerationUnavailable):
            checker._check([{"label": "label_0", "score": 0.01}], {"sexual"}, 0.8, "Prompt")

    def test_moderation_checkpoint_label_map_must_match_config(self):
        checker = LocalModeration()
        class Config:
            id2label = {0: "safe", 1: "unsafe"}
        class Model:
            config = Config()
        class Pipeline:
            model = Model()
        checker._validate_label_mapping(Pipeline(), {"unsafe"}, "Image")
        with self.assertRaises(ModerationUnavailable):
            checker._validate_label_mapping(Pipeline(), {"nsfw"}, "Image")

    def test_video_generation_is_not_advertised_as_ready(self):
        os.environ["NEXUS_WORKER_API_TOKEN"] = "expected-secret"
        response = self.client.post(
            "/v1/video/generate",
            headers={"Authorization": "Bearer expected-secret"},
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn("not installed", response.text)


if __name__ == "__main__":
    unittest.main()

import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from app.gpu_preflight import verify_gpu_runtime


class FakeCuda:
    def __init__(self, available=True, memory=16 * 1024**3):
        self.available = available
        self.memory = memory

    def is_available(self):
        return self.available

    def device_count(self):
        return 1

    def get_device_properties(self, index):
        return SimpleNamespace(name="Test GPU", total_memory=self.memory)


class FakeTorch:
    def __init__(self, cuda):
        self.cuda = cuda


class GpuPreflightTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.model = Path(self.temp.name) / "checkpoint"
        self.model.mkdir()
        (self.model / "config.json").write_text("{}", encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def test_accepts_cuda_and_mounted_checkpoint(self):
        result = verify_gpu_runtime(FakeTorch(FakeCuda()), self.model, 8 * 1024**3)
        self.assertEqual(result["device"], "Test GPU")
        self.assertEqual(result["device_count"], 1)

    def test_rejects_cpu_fallback(self):
        with self.assertRaisesRegex(RuntimeError, "CPU fallback"):
            verify_gpu_runtime(FakeTorch(FakeCuda(available=False)), self.model, 1)

    def test_rejects_insufficient_vram(self):
        with self.assertRaisesRegex(RuntimeError, "below the configured minimum"):
            verify_gpu_runtime(FakeTorch(FakeCuda(memory=4 * 1024**3)), self.model, 8 * 1024**3)

    def test_rejects_missing_checkpoint(self):
        with self.assertRaisesRegex(RuntimeError, "checkpoint directory"):
            verify_gpu_runtime(FakeTorch(FakeCuda()), self.model / "missing", 1)


if __name__ == "__main__":
    unittest.main()

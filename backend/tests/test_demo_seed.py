from unittest.mock import Mock

import pytest
from pydantic import SecretStr

from app.core.config import settings
from app.db import seed_demo
from app.models import Assignment, User
from app.services import storage

DEMO_PASSWORD = "Example-demo-session!"
DEMO_VIDEO = b"demo video"


@pytest.fixture
def demo_upload(monkeypatch, tmp_path):
    source = tmp_path / "reference.mp4"
    source.write_bytes(DEMO_VIDEO)
    monkeypatch.setattr(seed_demo, "DEMO_VIDEO_DIR", tmp_path)
    monkeypatch.setattr(settings, "demo_video_file", source.name)
    monkeypatch.setattr(settings, "environment", "local")
    monkeypatch.setattr(settings, "seed_demo_data", True)
    monkeypatch.setattr(settings, "demo_doctor_email", "doctor@example.com")
    monkeypatch.setattr(settings, "demo_patient_email", "patient@example.com")
    monkeypatch.setattr(settings, "demo_password", SecretStr(DEMO_PASSWORD))
    upload = Mock()
    monkeypatch.setattr(storage, "upload_video", upload)
    return upload


def test_demo_seed_retries_and_provides_a_playable_assignment(api, db_session, demo_upload):
    demo_upload.side_effect = storage.StorageError("Upload failed")
    with pytest.raises(storage.StorageError):
        seed_demo.main()
    assert db_session.query(User).count() == 0

    def assert_local_file_uploaded(_key, video, _content_type):
        assert video.read() == DEMO_VIDEO

    demo_upload.reset_mock(side_effect=True)
    demo_upload.side_effect = assert_local_file_uploaded
    seed_demo.main()
    seed_demo.main()
    demo_upload.assert_called_once()
    key, _, content_type = demo_upload.call_args.args
    assert key == f"{seed_demo.DEMO_VIDEO_KEY_STEM}.mp4"
    assert content_type == "video/mp4"
    assert db_session.query(User).count() == 2

    def login(email):
        response = api.post("/api/v1/auth/login", json={"email": email, "password": DEMO_PASSWORD})
        assert response.status_code == 200
        return response.json()

    doctor = login(settings.demo_doctor_email)["user"]
    assert doctor["role"] == "therapist"
    patient = login(settings.demo_patient_email)
    assert patient["user"]["role"] == "patient"
    # Nobody can open the example mailboxes, so the demo accounts start confirmed.
    assert doctor["email_confirmed"] and patient["user"]["email_confirmed"]
    patient_headers = {"Authorization": f"Bearer {patient['access_token']}"}
    response = api.get("/api/v1/assignments/mine", headers=patient_headers)
    assert response.status_code == 200
    [assignment] = response.json()
    assert assignment["scheduled_today"]
    exercise_id = assignment["exercise"]["id"]
    response = api.get(f"/api/v1/exercises/{exercise_id}/video", headers=patient_headers)
    assert response.status_code == 200
    assert key in response.json()["url"]


def test_production_does_not_seed_even_when_enabled(monkeypatch, db_session, demo_upload):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(
        seed_demo, "_local_demo_video", Mock(side_effect=AssertionError("Unexpected file lookup"))
    )
    seed_demo.main()
    demo_upload.assert_not_called()
    assert db_session.query(User).count() == 0


def test_demo_preserves_an_existing_database(db_session, therapist, demo_upload):
    seed_demo.main()
    demo_upload.assert_not_called()
    assert db_session.query(User).one().id == therapist.id


def test_unset_video_file_skips_demo(monkeypatch, db_session, demo_upload):
    monkeypatch.setattr(settings, "demo_video_file", "")
    seed_demo.main()
    demo_upload.assert_not_called()
    assert db_session.query(User).count() == 0


def test_a_fresh_clone_without_the_video_still_gets_the_demo(
    monkeypatch, capsys, db_session, demo_upload
):
    monkeypatch.setattr(settings, "demo_video_file", "missing.mp4")
    seed_demo.main()
    demo_upload.assert_not_called()
    assert "no file 'missing.mp4'" in capsys.readouterr().out
    assert db_session.query(User).count() == 2
    assert db_session.query(Assignment).one().exercise.reference_video_key is None


def test_the_video_must_be_inside_its_folder(monkeypatch, db_session, demo_upload):
    monkeypatch.setattr(settings, "demo_video_file", "../secret.mp4")
    with pytest.raises(ValueError, match="inside DEMO_VIDEO_DIR"):
        seed_demo.main()
    assert db_session.query(User).count() == 0


def test_demo_video_uses_configured_local_file(monkeypatch, tmp_path):
    source = tmp_path / "reference exercise.MOV"
    source.write_bytes(DEMO_VIDEO)
    monkeypatch.setattr(seed_demo, "DEMO_VIDEO_DIR", tmp_path)

    path, content_type = seed_demo._local_demo_video(source.name)
    assert path == source.resolve()
    assert content_type == "video/quicktime"


@pytest.mark.parametrize(
    ("filename", "contents", "limit", "error"),
    [
        ("reference.txt", DEMO_VIDEO, len(DEMO_VIDEO), "MP4, MOV or WebM"),
        ("reference.webm", b"", len(DEMO_VIDEO), "empty"),
        ("reference.mp4", DEMO_VIDEO, len(DEMO_VIDEO) - 1, "MAX_VIDEO_MB"),
    ],
)
def test_demo_video_rejects_invalid_files(monkeypatch, tmp_path, filename, contents, limit, error):
    (tmp_path / filename).write_bytes(contents)
    monkeypatch.setattr(seed_demo, "DEMO_VIDEO_DIR", tmp_path)
    monkeypatch.setattr(storage, "max_video_bytes", lambda: limit)

    with pytest.raises(ValueError, match=error):
        seed_demo._local_demo_video(filename)

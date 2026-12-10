import io
import os
import sys

import pytest
from fastapi import UploadFile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.services.profile_files as pf


def _upload(data: bytes, name="cv.pdf") -> UploadFile:
    return UploadFile(file=io.BytesIO(data), filename=name)


def test_resume_must_be_a_real_pdf(tmp_path, monkeypatch):
    monkeypatch.setattr(pf, "_private_file_path", lambda p: tmp_path / p)
    with pytest.raises(pf.FileValidationError):
        pf.save_resume_upload(user_id="u", upload=_upload(b"MZ\x90\x00 not a pdf"))
    path, size = pf.save_resume_upload(user_id="u", upload=_upload(b"%PDF-1.7\n..."))
    assert size == len(b"%PDF-1.7\n...") and (tmp_path / path).read_bytes().startswith(b"%PDF-")


def test_resume_limit_is_10mb():
    assert pf.RESUME_MAX_BYTES == 10 * 1024 * 1024

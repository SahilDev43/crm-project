import uuid
from pathlib import Path

from fastapi import UploadFile

from app.common.exceptions import (
    FileTooLargeError,
    InvalidFileTypeError,
)


class StorageService:

    BASE_PATH = Path("storage")

    MAX_IMAGE_SIZE = 2 * 1024 * 1024

    @staticmethod
    def _detect_image_extension(content: bytes) -> str | None:
        """Identify the image type from the file's own bytes.

        The browser-supplied content type and filename are not trusted: a
        file is stored under the extension it is later served with, so an
        HTML or SVG file renamed to ``.png`` must never be accepted.
        """
        if content.startswith(b"\xff\xd8\xff"):
            return ".jpg"

        if content.startswith(b"\x89PNG\r\n\x1a\n"):
            return ".png"

        if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
            return ".webp"

        return None

    async def save_image(
        self,
        file: UploadFile,
        folder: str
    ) -> str:

        # Read one byte past the limit so oversized uploads are rejected
        # without loading the whole body into memory.
        content = await file.read(self.MAX_IMAGE_SIZE + 1)

        if len(content) > self.MAX_IMAGE_SIZE:
            raise FileTooLargeError()

        extension = self._detect_image_extension(content)

        if extension is None:
            raise InvalidFileTypeError()

        filename = f"{uuid.uuid4().hex}{extension}"

        directory = self.BASE_PATH / folder
        directory.mkdir(
            parents=True,
            exist_ok=True
        )

        file_path = directory / filename

        file_path.write_bytes(content)

        return str(file_path)

    def delete_file(
        self,
        file_path: str | None,
    ) -> None:

        if not file_path:
            return

        path = Path(file_path)

        if path.exists() and path.is_file():
            path.unlink()

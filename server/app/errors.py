class ApiError(Exception):
    """Any expected failure. main.py turns it into {"error": code, "detail": detail}."""

    def __init__(self, status: int, code: str, detail=None):
        super().__init__(code)
        self.status, self.code, self.detail = status, code, detail
from slowapi import Limiter
from slowapi.util import get_remote_address

# Shared by main.py (default limit) and routes that need a stricter one (login).
limiter = Limiter(key_func=get_remote_address, default_limits=["30/minute"])
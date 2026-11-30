from slowapi import Limiter
from slowapi.util import get_remote_address

# Shared by main.py (default limit) and routes that need a stricter one (login, AI calls).
# 120/min: two screens polling a visit every 3 s already use 40/min.
limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])
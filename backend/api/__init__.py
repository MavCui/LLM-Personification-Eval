# API package init for V2.0
# Export module routers for compatibility with different main.py import styles.
from . import config, sessions, evaluation_v2, reports

config_router = config.router
sessions_router = sessions.router
evaluation_router = evaluation_v2.router
reports_router = reports.router

__all__ = [
    "config",
    "sessions",
    "evaluation_v2",
    "reports",
    "config_router",
    "sessions_router",
    "evaluation_router",
    "reports_router",
]
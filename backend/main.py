from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import get_settings
from app.core.rate_limit import RateLimitMiddleware
from app.db.session import engine
from app.routers import academics, ai_tutor, auth, documents, exams, security_admin, users

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
)

# 1. Strict CORS allowlist (never allow "*" when credentials are enabled)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# 2. Sliding-window rate limiting
app.add_middleware(RateLimitMiddleware)


# 3. Security response headers on every API response
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if settings.ENABLE_HSTS:
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response


# 4. Safe global exception handler (never leak stack traces in production)
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please check server logs."},
    )


# 5. Mount routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(academics.router)
app.include_router(documents.router)
app.include_router(ai_tutor.router)
app.include_router(exams.router)
app.include_router(security_admin.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    db_ok = False
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        db_ok = False

    return {
        "service": "Ashustudy Hub API",
        "status": "ok" if db_ok else "degraded",
        "database_connected": db_ok,
        "ollama_base_url": settings.OLLAMA_BASE_URL,
    }

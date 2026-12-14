"""FastAPI application entry point for Smart Image Padding Studio."""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.analytics_routes import router as analytics_router
from api.image_routes import router as image_router
from api.padding_routes import router as padding_router
from api.report_routes import router as report_router
from core.config import settings
from utils.image_validation import ImageValidationError


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[
            "X-Original-Width",
            "X-Original-Height",
            "X-Output-Width",
            "X-Output-Height",
            "X-Padding-Top",
            "X-Padding-Bottom",
            "X-Padding-Left",
            "X-Padding-Right",
            "Content-Disposition",
        ],
    )

    @app.exception_handler(ImageValidationError)
    async def handle_validation_error(
        _request: Request, exc: ImageValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"detail": str(exc)},
        )

    @app.get("/api/health", tags=["health"])
    def health_check() -> dict[str, str]:
        return {
            "status": "ok",
            "service": settings.app_name,
            "version": settings.app_version,
        }

    app.include_router(image_router, prefix="/api")
    app.include_router(padding_router, prefix="/api")
    app.include_router(analytics_router, prefix="/api")
    app.include_router(report_router, prefix="/api")

    return app


app = create_app()

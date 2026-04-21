from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parent / ".env"

class Settings(BaseSettings):
    twilio_account_sid: str
    twilio_auth_token: str
    twilio_whatsapp_from: str
    internal_api_key: str
    app_env: str = "dev"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        extra="ignore",
        case_sensitive=False,
    )

settings = Settings()
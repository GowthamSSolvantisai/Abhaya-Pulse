from fastapi import Depends, FastAPI, Header, HTTPException
from .schemas import NotificationPayload
from .settings import settings
from .whatsapp import WhatsAppClient

app = FastAPI(title="WhatsApp Notification Service")
wa = WhatsAppClient()

def internal_guard(x_api_key: str | None = Header(default=None)):
    if settings.app_env.lower() == "dev":
        return True

    if x_api_key != settings.internal_api_key:
        raise HTTPException(status_code=401, detail="Invalid API key")

    return True

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/notifications/send")
def send_notification(
    payload: NotificationPayload,
    _: bool = Depends(internal_guard),
):
    body_parts = [payload.title, payload.message]

    if payload.company_name:
        body_parts.insert(0, f"Company: {payload.company_name}")

    if payload.link:
        body_parts.append(f"Open: {payload.link}")

    body = "\n".join(body_parts)

    sid = wa.send_message(payload.employee_phone, body)
    return {"ok": True, "message_sid": sid}
    
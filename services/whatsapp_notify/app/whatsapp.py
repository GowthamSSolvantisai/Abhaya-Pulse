from twilio.rest import Client
from .settings import settings

class WhatsAppClient:
    def __init__(self) -> None:
        self.client = Client(
            settings.twilio_account_sid,
            settings.twilio_auth_token,
        )
        self.from_number = settings.twilio_whatsapp_from

    def _normalize_to(self, phone: str) -> str:
        return phone if phone.startswith("whatsapp:") else f"whatsapp:{phone}"

    def send_message(self, to_phone: str, body: str) -> str:
        msg = self.client.messages.create(
            from_=self.from_number,
            to=self._normalize_to(to_phone),
            body=body,
        )
        return msg.sid
from typing import Optional
from pydantic import BaseModel

class NotificationPayload(BaseModel):
    event_type: str
    employee_phone: str
    employee_name: Optional[str] = None
    title: str
    message: str
    link: Optional[str] = None
    company_name: Optional[str] = None
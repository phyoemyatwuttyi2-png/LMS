from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DATA_DIR = BASE / "data"
DATA_DIR.mkdir(exist_ok=True)

EMP_FILE = DATA_DIR / "employees.json"
LEAVE_FILE = DATA_DIR / "leave_requests.json"

for f in (EMP_FILE, LEAVE_FILE):
    if not f.exists():
        f.write_text("[]")

app = FastAPI(title="HRIS (minimal)")


class Employee(BaseModel):
    id: str | None = None
    name: str
    email: str | None = None
    phone: str | None = None


def read_json(path: Path):
    try:
        return json.loads(path.read_text())
    except Exception:
        return []


def write_json(path: Path, data):
    path.write_text(json.dumps(data, indent=2))


@app.get("/")
def status():
    return {"status": "ok", "service": "hris"}


@app.get("/api/employees")
def list_employees():
    return read_json(EMP_FILE)


@app.post("/api/employees")
def create_employee(emp: Employee):
    data = read_json(EMP_FILE)
    record = emp.dict()
    data.append(record)
    write_json(EMP_FILE, data)
    return record


@app.get("/api/leaves/hr-queue")
def leaves_queue():
    return read_json(LEAVE_FILE)

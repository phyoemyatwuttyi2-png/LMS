# HRIS — Human Resources Information System

Full HRIS for HR administrators: dashboard, employee CRUD, payroll engine, leave rules, and approval workflow.

## Features

1. **HR Dashboard** — Staff counts, pending HR queue, approved leaves, department breakdown
2. **Staff CRUD** — Add and deactivate employees (never delete)
3. **Payroll** — Gross, un-leave bonus, unpaid leave, lateness tiers, net payable breakdown
4. **Leave matrix** — Tenure-based annual leave, casual 50%, medical/marriage/maternity rules & flags
5. **Workflow** — Staff submit leave on the Leaves tab → Pending HR Decision → Approve/Reject

## Quick start

```powershell
cd "c:\Users\User\OneDrive\Desktop\HR"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

Open **http://127.0.0.1:8000** in your browser.

Sample data is in `data/employees.json` and `data/leave_requests.json`.

## API (for assistants / integrations)

| Endpoint | Description |
|----------|-------------|
| `GET /api/dashboard/markdown` | Dashboard as Markdown table |
| `GET/POST /api/employees` | List / create employees |
| `GET /api/leaves/hr-queue` | HR intercept queue with alerts |
| `POST /api/leaves/hr-decision` | `{ "request_id", "decision": "Approve"\|"Reject" }` |
| `POST /api/payroll/calculate` | Itemized payroll |

Data persists in `data/*.json`.

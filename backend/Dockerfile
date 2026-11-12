FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.lock /app/requirements.lock
RUN pip install --no-cache-dir -r requirements.lock
COPY backend/__init__.py backend/main.py /app/backend/
COPY backend/api /app/backend/api
COPY backend/common /app/backend/common
COPY backend/modules /app/backend/modules
COPY backend/storage /app/backend/storage
EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4", "--no-access-log"]

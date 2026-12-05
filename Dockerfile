# Optional: for any host that runs Docker (Oracle Cloud VM, Koyeb, Fly.io, your own PC ...)
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 MPLBACKEND=Agg PORT=8000
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["sh", "-c", "uvicorn main:app --app-dir processing/backend --host 0.0.0.0 --port ${PORT}"]
